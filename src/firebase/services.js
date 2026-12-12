import { GOSSIP_POINTS, GOSSIP_MIN_WORDS, MAX_GOSSIP_LENGTH, ADMIN_PASSWORD, CONTACTS, MEDIA_UPLOAD_URL, ADMIN_NOTIFY_EMAIL, HELP_NOTIFY_WEBHOOK_URL, TELEGRAM_BOT_TOKEN, TELEGRAM_CHAT_ID, DEFAULT_TELEGRAM_SCREENS, RESET_EMAIL_WEBHOOK_URL, SITE_BRAND } from '../config/settings.js';
import {
  collection, doc, setDoc, addDoc, updateDoc, deleteDoc, onSnapshot, query, where, orderBy,
  serverTimestamp, increment, writeBatch, limit, getDoc, getDocs, runTransaction, arrayUnion,
} from 'firebase/firestore';
import {
  createUserWithEmailAndPassword, signInWithEmailAndPassword, sendPasswordResetEmail,
  verifyPasswordResetCode, confirmPasswordReset, signOut,
} from 'firebase/auth';
import { auth, db, getSecondaryAuth } from './config.js';
import { SEED_MISSIONS, LEGACY_SEED_TITLES } from '../data/missions.js';
import { parseScoreValue } from '../utils/format.js';
import { buildUserRewardPatch, coinsForPoints, s2048DocRef } from './wallet.js';
import { dispatchAdminAlert, sendBrandedEmail } from './notify.js';
import {
  buildEmailConfirmationHtmlEmail,
  buildPasswordResetHtmlEmail,
  buildRattieMailImageUrl,
  buildRattieResetImageUrl,
  buildRegistrationWelcomeHtmlEmail,
  buildRegistrationWelcomePlainText,
  buildResetActionUrl,
  getPublicBaseUrl,
  getRattieEmailBase64,
  getRattieMailStickerBase64,
} from '../utils/passwordResetEmail.js';

const list = (s) => s.docs.map((d) => ({ id: d.id, ...d.data() }));
// onErr — показує помилку бази на екрані замість тихого "нічого не відбувається"
const noop = () => {};

/* ---------- підписки (дані оновлюються в реальному часі) ---------- */
export const subscribeMissions = (cb, onErr = noop) =>
  onSnapshot(query(collection(db, 'missions'), orderBy('createdAt', 'asc')), (s) => cb(list(s)), onErr);

export const subscribeUsers = (cb, onErr = noop) =>
  onSnapshot(query(collection(db, 'users'), orderBy('score', 'desc')), (s) => cb(list(s)), onErr);

export const subscribeAllSubmissions = (cb, onErr = noop) =>
  onSnapshot(query(collection(db, 'submissions'), orderBy('createdAt', 'desc')), (s) => cb(list(s)), onErr);

export const subscribeMySubmissions = (uid, cb, onErr = noop) =>
  onSnapshot(query(collection(db, 'submissions'), where('userId', '==', uid)), (s) => cb(list(s)), onErr);

export const subscribePointsLog = (cb, onErr = noop) =>
  onSnapshot(query(collection(db, 'pointsLog'), orderBy('createdAt', 'desc'), limit(300)), (s) => cb(list(s)), onErr);

/* ---------- акаунти учасників ----------
   Participants self-register with Name + Email + Country + From-Project flag + Password (no secret word).
   Password hash lives in `credentials/{userId}` with Firebase Auth email sync + admin unlock fallback. */
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

async function sha256Hex(str) {
  const bytes = new TextEncoder().encode(str);
  const buf = await crypto.subtle.digest('SHA-256', bytes);
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

async function hashPassword(userId, password) {
  return sha256Hex(`erasmus-hub|${userId}|${password}`);
}

async function assignUserToSmallestReflectionTeam(userId) {
  if (!userId) return;
  const cfgRef = doc(db, 'settings', 'reflection');
  await runTransaction(db, async (tx) => {
    const cfgSnap = await tx.get(cfgRef);
    if (!cfgSnap.exists()) return;
    const cfg = cfgSnap.data() || {};
    const teams = Array.isArray(cfg.teams) ? cfg.teams : [];
    if (teams.length === 0) return;

    const alreadyAssigned = teams.some(
      (t) => Array.isArray(t.memberIds) && t.memberIds.includes(userId),
    );
    if (alreadyAssigned) return;

    let minIdx = 0;
    let minCount = Array.isArray(teams[0]?.memberIds) ? teams[0].memberIds.length : 0;
    for (let i = 1; i < teams.length; i += 1) {
      const cnt = Array.isArray(teams[i]?.memberIds) ? teams[i].memberIds.length : 0;
      if (cnt < minCount) {
        minCount = cnt;
        minIdx = i;
      }
    }

    const nextTeams = teams.map((t, i) => {
      if (i !== minIdx) return t;
      const prevIds = Array.isArray(t.memberIds) ? t.memberIds : [];
      return { ...t, memberIds: [...prevIds, userId] };
    });

    tx.update(cfgRef, { teams: nextTeams, updatedAt: serverTimestamp() });
  });
}

export async function registerAccount(userId, country, password) {
  const passHash = await hashPassword(userId, password);
  await runTransaction(db, async (tx) => {
    const uRef = doc(db, 'users', userId);
    const cRef = doc(db, 'credentials', userId);
    const [u, c] = await Promise.all([tx.get(uRef), tx.get(cRef)]);
    if (!u.exists()) throw new Error('This name no longer exists. Choose another one.');
    if (c.exists()) throw new Error('This name is already registered. Use "Sign in" instead.');
    tx.set(cRef, { passHash, createdAt: serverTimestamp() });
    tx.update(uRef, { country, registered: true, allowPasswordReset: false });
  });
  await assignUserToSmallestReflectionTeam(userId).catch(() => {});
}

export async function registerSelfAccount({ selectedUserId = null, name, email, country, password }, options = {}) {
  const cleanName = String(name || '').trim().replace(/\s+/g, ' ');
  const cleanEmail = String(email || '').trim();
  const emailLower = cleanEmail.toLowerCase();
  const cleanCountry = String(country || '').trim();
  const pw = String(password || '');

  if (cleanName.length < 2) throw new Error('Enter your name (at least 2 characters).');
  if (!EMAIL_RE.test(cleanEmail)) throw new Error('Enter a valid email address.');
  if (cleanCountry.length < 2) throw new Error('Enter your country.');
  if (pw.length < 6) throw new Error('Password must have at least 6 characters.');

  const [snap, sfCfgSnap] = await Promise.all([
    getDocs(collection(db, 'users')),
    getDoc(doc(db, 'gameConfig', 'sf')),
  ]);
  const allUsers = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  const expectedEmails = new Set(
    (sfCfgSnap.exists() && Array.isArray(sfCfgSnap.data()?.expectedEmails) ? sfCfgSnap.data().expectedEmails : [])
      .map((e) => String(e || '').trim().toLowerCase())
      .filter(Boolean),
  );

  const nameLower = cleanName.toLowerCase();
  const countryLower = cleanCountry.toLowerCase();
  const emailMatch = allUsers.find(
    (u) => !u.isDemo && (u.emailLower || u.email || '').trim().toLowerCase() === emailLower,
  );
  if (emailMatch && emailMatch.registered) {
    throw new Error('This email is already registered. Switch to "Sign in" or use "Forgot password?" instead.');
  }

  const selectedTarget = selectedUserId ? allUsers.find((u) => u.id === selectedUserId) : null;
  if (selectedTarget && selectedTarget.registered) {
    throw new Error('This participant is already registered. Switch to "Sign in" instead.');
  }

  const canClaimByName = (u) => {
    if (!u || u.registered) return false;
    const uEmail = String(u.emailLower || u.email || '').trim().toLowerCase();
    if (uEmail && uEmail !== emailLower) return false;
    const uCountry = String(u.country || '').trim().toLowerCase();
    if (uCountry && countryLower && uCountry !== countryLower) return false;
    return true;
  };

  const nameMatches = allUsers.filter(
    (u) => !u.isDemo && (u.name || '').trim().toLowerCase() === nameLower && canClaimByName(u),
  );
  const nameMatch =
    nameMatches.find((u) => String(u.country || '').trim().toLowerCase() === countryLower) ||
    nameMatches[0] ||
    null;

  const existingTarget =
    (emailMatch && !emailMatch.registered ? emailMatch : null) ||
    (canClaimByName(selectedTarget) ? selectedTarget : null) ||
    nameMatch;

  const hasPreRoster =
    expectedEmails.size > 0 ||
    allUsers.some((u) => !u.isDemo && (u.preInvited || (u.emailLower && !u.registered)));
  const emailFoundInBase = Boolean(emailMatch) || expectedEmails.has(emailLower);
  const unlistedEmail = Boolean(hasPreRoster && !emailFoundInBase);

  const uRef = existingTarget ? doc(db, 'users', existingTarget.id) : doc(collection(db, 'users'));
  const passHash = await hashPassword(uRef.id, pw);

  const batch = writeBatch(db);
  if (existingTarget) {
    batch.update(uRef, {
      name: cleanName,
      email: cleanEmail,
      emailLower,
      country: cleanCountry,
      fromProject: existingTarget.fromProject !== undefined ? Boolean(existingTarget.fromProject) : true,
      unlistedEmail,
      registered: true,
      allowPasswordReset: false,
    });
  } else {
    batch.set(uRef, {
      name: cleanName,
      email: cleanEmail,
      emailLower,
      country: cleanCountry,
      fromProject: emailFoundInBase,
      unlistedEmail,
      score: 0,
      registered: true,
      allowPasswordReset: false,
      createdAt: serverTimestamp(),
    });
  }
  batch.set(doc(db, 'credentials', uRef.id), {
    passHash,
    emailLower,
    createdAt: serverTimestamp(),
  });
  await batch.commit();

  // Sync updated real name onto any pre-assigned Secret Friend / Killer Game target references
  if (existingTarget) {
    try {
      const [sfRefs, kgRefs] = await Promise.all([
        getDocs(query(collection(db, 'sfPlayers'), where('targetId', '==', existingTarget.id))),
        getDocs(query(collection(db, 'kgPlayers'), where('targetId', '==', existingTarget.id))),
      ]);
      if (!sfRefs.empty || !kgRefs.empty) {
        const syncBatch = writeBatch(db);
        sfRefs.docs.forEach((d) => syncBatch.update(d.ref, { targetName: cleanName }));
        kgRefs.docs.forEach((d) => syncBatch.update(d.ref, { targetName: cleanName }));
        await syncBatch.commit();
      }
    } catch {
      // Non-critical name sync
    }
  }

  // Provision Firebase Auth Email/Password user so self-service password reset emails work without admin approval
  try {
    const secAuth = getSecondaryAuth();
    await createUserWithEmailAndPassword(secAuth, cleanEmail, pw);
    await signOut(secAuth);
  } catch {
    // May already exist in Firebase Auth or provider not yet enabled in Firebase Console
  }

  await assignUserToSmallestReflectionTeam(uRef.id).catch(() => {});

  const emailWebhookUrl = String(options?.emailWebhookUrl || RESET_EMAIL_WEBHOOK_URL || '').trim();
  if (/^https:\/\//i.test(emailWebhookUrl) && EMAIL_RE.test(cleanEmail)) {
    (async () => {
      try {
        const rattieImageUrl = buildRattieMailImageUrl();
        const rattieBase64 = await getRattieMailStickerBase64();
        const inlineSrc = rattieBase64 ? 'cid:rattie' : rattieImageUrl;
        const siteUrl = getPublicBaseUrl();
        const htmlBody = buildRegistrationWelcomeHtmlEmail({
          userName: cleanName,
          userEmail: cleanEmail,
          country: cleanCountry,
          siteUrl,
          rattieImageUrl: inlineSrc,
        });
        const textBody = buildRegistrationWelcomePlainText({
          userName: cleanName,
          userEmail: cleanEmail,
          country: cleanCountry,
          siteUrl,
        });
        await sendBrandedEmail(
          {
            event: 'password_reset_email',
            to: cleanEmail,
            userName: cleanName,
            subject: `Welcome to ${SITE_BRAND.name} — Registration Confirmed`,
            siteName: SITE_BRAND.name,
            teamSignature: SITE_BRAND.teamSignature,
            developerEmail: SITE_BRAND.developerEmail,
            rattieImageUrl,
            rattieBase64,
            textBody,
            htmlBody,
          },
          emailWebhookUrl,
        );
      } catch {
        /* non-blocking welcome email */
      }
    })();
  }

  return uRef.id;
}

async function tryMatchUserPassword(user, pw) {
  const expectedHash = await hashPassword(user.id, pw);
  const credRef = doc(db, 'credentials', user.id);
  const credSnap = await getDoc(credRef);
  if (credSnap.exists() && credSnap.data().passHash === expectedHash) {
    if (user.email && pw.length >= 6) {
      try {
        const secAuth = getSecondaryAuth();
        await createUserWithEmailAndPassword(secAuth, user.email, pw);
        await signOut(secAuth);
      } catch {
        // Already exists or provider disabled
      }
    }
    return true;
  }

  // Check Firebase Auth (handles users who changed their password via the email reset link)
  if (user.email) {
    try {
      const secAuth = getSecondaryAuth();
      await signInWithEmailAndPassword(secAuth, user.email, pw);
      await signOut(secAuth);
      await setDoc(credRef, {
        passHash: expectedHash,
        emailLower: (user.emailLower || user.email).toLowerCase(),
        updatedAt: serverTimestamp(),
      }, { merge: true });
      return true;
    } catch {
      // ignore
    }
  }

  return false;
}

export async function loginByIdentifier(identifier, password) {
  const raw = String(identifier || '').trim();
  const lower = raw.toLowerCase();
  const pw = String(password || '');
  if (!raw) throw new Error('Enter your email or name.');
  if (!pw) throw new Error('Enter your password.');

  const snap = await getDocs(collection(db, 'users'));
  const allUsers = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  const emailMatches = allUsers.filter((u) => (u.emailLower || u.email || '').trim().toLowerCase() === lower);
  const nameMatches = emailMatches.length === 0
    ? allUsers.filter((u) => (u.name || '').trim().toLowerCase() === lower)
    : [];
  const candidates = emailMatches.length > 0 ? emailMatches : nameMatches;

  if (candidates.length === 0) throw new Error('No account found with that email or name. Please register first.');
  const registeredCandidates = candidates.filter((u) => u.registered);
  if (registeredCandidates.length === 0) throw new Error('This account has not been registered yet. Use "Register" first.');

  if (registeredCandidates.length === 1) {
    const matched = registeredCandidates[0];
    if (await tryMatchUserPassword(matched, pw)) return matched.id;
    throw new Error('Wrong password.');
  }

  const verified = [];
  for (const cand of registeredCandidates) {
    if (await tryMatchUserPassword(cand, pw)) verified.push(cand);
  }
  if (verified.length === 1) return verified[0].id;
  if (verified.length > 1) {
    throw new Error('Multiple accounts share this name — please sign in using your email address.');
  }
  throw new Error('Wrong password (or sign in using your email address).');
}

export async function checkPassword(userId, password) {
  const snap = await getDoc(doc(db, 'credentials', userId));
  if (!snap.exists() || snap.data().passHash !== (await hashPassword(userId, password))) throw new Error('Wrong password.');
}

export async function findAccountByIdentifier(identifier) {
  const raw = String(identifier || '').trim();
  const lower = raw.toLowerCase();
  if (!raw) throw new Error('Enter your email or name.');
  const snap = await getDocs(collection(db, 'users'));
  const allUsers = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  const byEmail = allUsers.find((u) => (u.emailLower || u.email || '').trim().toLowerCase() === lower);
  if (byEmail) return byEmail;

  const byName = allUsers.filter((u) => u.registered && (u.name || '').trim().toLowerCase() === lower);
  if (byName.length > 1) {
    throw new Error('Multiple participants share this name. Enter your email address instead.');
  }
  return byName[0] || allUsers.find((u) => (u.name || '').trim().toLowerCase() === lower) || null;
}

export async function sendEmailPasswordReset(identifier, options = {}) {
  const matched = await findAccountByIdentifier(identifier);
  if (!matched || !matched.registered) {
    throw new Error('No registered account found with that email or name.');
  }
  if (matched.allowPasswordReset === true) {
    return { status: 'unlocked', user: matched };
  }
  const targetEmail = String(matched.email || (EMAIL_RE.test(String(identifier || '').trim()) ? identifier : '')).trim();
  if (!EMAIL_RE.test(targetEmail)) {
    return { status: 'no_email', user: matched };
  }

  // Preferred path: send custom branded HTML email (HUB FOR YOUTH + Rattie Patty) via developer Gmail Apps Script
  const emailWebhookUrl = String(options?.emailWebhookUrl || RESET_EMAIL_WEBHOOK_URL || '').trim();
  if (/^https:\/\//i.test(emailWebhookUrl)) {
    const rawBytes = new Uint8Array(24);
    crypto.getRandomValues(rawBytes);
    const token = [...rawBytes].map((b) => b.toString(16).padStart(2, '0')).join('');
    const tokenHash = await sha256Hex(token);
    await setDoc(doc(db, 'passwordResetTokens', tokenHash), {
      userId: matched.id,
      userName: matched.name || 'Participant',
      email: targetEmail,
      used: false,
      expiresAtMs: Date.now() + 30 * 60 * 1000,
      createdAt: serverTimestamp(),
    });
    const resetUrl = buildResetActionUrl(`?token=${token}`);
    const rattieImageUrl = buildRattieResetImageUrl();
    const rattieBase64 = await getRattieEmailBase64();
    const htmlBody = buildPasswordResetHtmlEmail({
      userName: matched.name || '',
      resetUrl,
      rattieImageUrl: rattieBase64 ? 'cid:rattie' : rattieImageUrl,
    });
    const mailRes = await sendBrandedEmail(
      {
        event: 'password_reset_email',
        to: targetEmail,
        userName: matched.name || 'Participant',
        subject: `${SITE_BRAND.name} — Password Reset`,
        siteName: SITE_BRAND.name,
        teamSignature: SITE_BRAND.teamSignature,
        developerEmail: SITE_BRAND.developerEmail,
        resetUrl,
        rattieImageUrl,
        rattieBase64,
        htmlBody,
      },
      emailWebhookUrl,
    );
    if (mailRes.ok) {
      return { status: 'email_sent', email: targetEmail, user: matched, customMail: true };
    }
  }

  // Default fallback: Firebase Authentication built-in reset email
  const continueUrl = typeof window !== 'undefined' ? buildResetActionUrl() : '';
  try {
    if (continueUrl) {
      try {
        await sendPasswordResetEmail(auth, targetEmail, { url: continueUrl, handleCodeInApp: false });
      } catch (innerErr) {
        if (innerErr?.code === 'auth/unauthorized-continue-uri' || innerErr?.code === 'auth/invalid-continue-uri') {
          await sendPasswordResetEmail(auth, targetEmail);
        } else {
          throw innerErr;
        }
      }
    } else {
      await sendPasswordResetEmail(auth, targetEmail);
    }
    return { status: 'email_sent', email: targetEmail, user: matched };
  } catch (err) {
    const code = err?.code || '';
    if (code === 'auth/operation-not-allowed' || code === 'auth/admin-restricted-operation') {
      return { status: 'provider_disabled', email: targetEmail, user: matched };
    }
    if (code === 'auth/user-not-found' || code === 'auth/invalid-email') {
      return { status: 'fallback_admin', email: targetEmail, user: matched };
    }
    throw new Error(err?.message || 'Could not send reset email.');
  }
}

export async function verifyResetToken(token) {
  const clean = String(token || '').trim();
  if (!clean) throw new Error('Missing reset token.');
  const tokenHash = await sha256Hex(clean);
  const snap = await getDoc(doc(db, 'passwordResetTokens', tokenHash));
  if (!snap.exists()) throw new Error('This password reset link is invalid.');
  const data = snap.data();
  if (data.used) throw new Error('This password reset link has already been used.');
  if (typeof data.expiresAtMs === 'number' && Date.now() > data.expiresAtMs) {
    throw new Error('This password reset link has expired. Please request a new one.');
  }
  return data.email || '';
}

export async function confirmResetToken(token, newPassword) {
  const clean = String(token || '').trim();
  const pw = String(newPassword || '');
  if (!clean) throw new Error('Missing reset token.');
  if (pw.length < 6) throw new Error('Password must have at least 6 characters.');
  const tokenHash = await sha256Hex(clean);
  const tRef = doc(db, 'passwordResetTokens', tokenHash);

  let outEmail = '';
  await runTransaction(db, async (tx) => {
    const tSnap = await tx.get(tRef);
    if (!tSnap.exists()) throw new Error('This password reset link is invalid.');
    const tData = tSnap.data();
    if (tData.used) throw new Error('This password reset link has already been used.');
    if (typeof tData.expiresAtMs === 'number' && Date.now() > tData.expiresAtMs) {
      throw new Error('This password reset link has expired. Please request a new one.');
    }
    const userId = tData.userId;
    const uRef = doc(db, 'users', userId);
    const uSnap = await tx.get(uRef);
    if (!uSnap.exists()) throw new Error('Account not found.');
    const uEmail = String(uSnap.data()?.email || tData.email || '').trim();
    outEmail = uEmail;
    const newPassHash = await hashPassword(userId, pw);
    tx.set(doc(db, 'credentials', userId), {
      passHash: newPassHash,
      ...(uEmail ? { emailLower: uEmail.toLowerCase() } : {}),
      updatedAt: serverTimestamp(),
    }, { merge: true });
    tx.update(uRef, { registered: true, allowPasswordReset: false });
    tx.update(tRef, { used: true, usedAt: serverTimestamp() });
  });

  return { email: outEmail };
}

export async function verifyResetOobCode(oobCode) {
  const code = String(oobCode || '').trim();
  if (!code) throw new Error('Missing reset link code.');
  return verifyPasswordResetCode(getSecondaryAuth(), code);
}

export async function confirmResetOobCode(oobCode, newPassword) {
  const code = String(oobCode || '').trim();
  const pw = String(newPassword || '');
  if (!code) throw new Error('Missing reset link code.');
  if (pw.length < 6) throw new Error('Password must have at least 6 characters.');

  const secAuth = getSecondaryAuth();
  const email = await verifyPasswordResetCode(secAuth, code);
  await confirmPasswordReset(secAuth, code, pw);

  const emailLower = String(email || '').trim().toLowerCase();
  const snap = await getDocs(collection(db, 'users'));
  const matched = snap.docs.map((d) => ({ id: d.id, ...d.data() }))
    .find((u) => (u.emailLower || u.email || '').trim().toLowerCase() === emailLower);

  if (matched) {
    const passHash = await hashPassword(matched.id, pw);
    await setDoc(doc(db, 'credentials', matched.id), {
      passHash,
      emailLower,
      updatedAt: serverTimestamp(),
    }, { merge: true });
    await updateDoc(doc(db, 'users', matched.id), { allowPasswordReset: false }).catch(() => {});
  }

  return { email, user: matched || null };
}

export async function completePasswordReset({ userId, newPassword }) {
  if (!userId) throw new Error('Account not found.');
  if (String(newPassword || '').length < 6) throw new Error('New password must have at least 6 characters.');
  const newPassHash = await hashPassword(userId, newPassword);

  await runTransaction(db, async (tx) => {
    const uRef = doc(db, 'users', userId);
    const cRef = doc(db, 'credentials', userId);
    const rRef = doc(db, 'passwordResets', userId);
    const uSnap = await tx.get(uRef);
    if (!uSnap.exists()) throw new Error('Account not found.');
    if (uSnap.data()?.allowPasswordReset !== true) {
      throw new Error('Admin approval is required before changing password here.');
    }
    const uEmail = String(uSnap.data()?.email || '').trim().toLowerCase();
    tx.set(cRef, {
      passHash: newPassHash,
      ...(uEmail ? { emailLower: uEmail } : {}),
      updatedAt: serverTimestamp(),
    }, { merge: true });
    tx.update(uRef, { registered: true, allowPasswordReset: false });
    tx.delete(rRef);
  });
}

function randomFourDigitEmailCode() {
  const arr = new Uint32Array(1);
  crypto.getRandomValues(arr);
  return String(1000 + (arr[0] % 9000));
}

export async function requestEmailConfirmation({ userId, newEmail }, options = {}) {
  if (!userId) throw new Error('Sign in first.');
  const cleanEmail = String(newEmail || '').trim();
  const emailLower = cleanEmail.toLowerCase();
  if (!EMAIL_RE.test(cleanEmail)) throw new Error('Enter a valid email address.');

  const allSnap = await getDocs(collection(db, 'users'));
  const allUsers = allSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
  const me = allUsers.find((u) => u.id === userId);
  if (!me) throw new Error('Account not found.');

  const takenByOther = allUsers.find(
    (u) => u.id !== userId && !u.isDemo && u.registered && (u.emailLower || u.email || '').trim().toLowerCase() === emailLower,
  );
  if (takenByOther) {
    throw new Error('This email address is already used by another participant account.');
  }

  const webhookUrl = String(options?.emailWebhookUrl || RESET_EMAIL_WEBHOOK_URL || '').trim();
  if (!/^https:\/\//i.test(webhookUrl)) {
    throw new Error('Email delivery script is not configured.');
  }

  const code = randomFourDigitEmailCode();
  const codeHash = await sha256Hex(`email-verify|${userId}|${emailLower}|${code}`);
  const verifyRef = doc(db, 'passwordResetTokens', `email_verify_${userId}`);

  await setDoc(verifyRef, {
    userId,
    type: 'email_verify',
    pendingEmail: cleanEmail,
    pendingEmailLower: emailLower,
    codeHash,
    attempts: 0,
    maxAttempts: 8,
    expiresAtMs: Date.now() + 30 * 60 * 1000,
    createdAt: serverTimestamp(),
  });

  const rattieImageUrl = buildRattieMailImageUrl();
  const rattieBase64 = await getRattieMailStickerBase64();
  const htmlBody = buildEmailConfirmationHtmlEmail({
    userName: me.name || 'Participant',
    targetEmail: cleanEmail,
    code,
    rattieImageUrl: rattieBase64 ? 'cid:rattie' : rattieImageUrl,
  });
  const textBody = `Hi ${me.name || 'Participant'},\n\nYour 4-digit confirmation code for ${SITE_BRAND.name} is: ${code}\nEnter it in My account to confirm ${cleanEmail}.\nThis code expires in 30 minutes.`;

  const mailRes = await sendBrandedEmail(
    {
      event: 'password_reset_email',
      to: cleanEmail,
      userName: me.name || 'Participant',
      subject: `${SITE_BRAND.name} — Confirm Your Email`,
      siteName: SITE_BRAND.name,
      teamSignature: SITE_BRAND.teamSignature,
      developerEmail: SITE_BRAND.developerEmail,
      rattieImageUrl,
      rattieBase64,
      textBody,
      htmlBody,
    },
    webhookUrl,
  );

  if (!mailRes.ok) {
    await deleteDoc(verifyRef).catch(() => {});
    throw new Error(`Could not send confirmation code to ${cleanEmail} (${mailRes.reason || 'mailer error'}).`);
  }

  await updateDoc(doc(db, 'users', userId), {
    pendingEmail: cleanEmail,
    pendingEmailLower: emailLower,
  }).catch(() => {});

  return { pendingEmail: cleanEmail };
}

export async function confirmEmailCode({ userId, code }) {
  if (!userId) throw new Error('Sign in first.');
  const cleanCode = String(code || '').replace(/\D/g, '');
  if (cleanCode.length !== 4) throw new Error('Enter the 4-digit confirmation code from your email.');

  const verifyRef = doc(db, 'passwordResetTokens', `email_verify_${userId}`);
  const verifySnap = await getDoc(verifyRef);
  if (!verifySnap.exists()) {
    throw new Error('No active confirmation request found. Request a new code first.');
  }
  const v = verifySnap.data() || {};
  if (typeof v.expiresAtMs === 'number' && Date.now() > v.expiresAtMs) {
    throw new Error('This confirmation code has expired. Request a new code.');
  }
  const attempts = Number(v.attempts) || 0;
  const maxAttempts = Number(v.maxAttempts) || 8;
  if (attempts >= maxAttempts) {
    throw new Error('Too many wrong attempts. Request a new confirmation code.');
  }

  const emailLower = String(v.pendingEmailLower || v.pendingEmail || '').trim().toLowerCase();
  const cleanEmail = String(v.pendingEmail || '').trim();
  const expectedHash = await sha256Hex(`email-verify|${userId}|${emailLower}|${cleanCode}`);

  if (expectedHash !== v.codeHash) {
    const nextAttempts = attempts + 1;
    await updateDoc(verifyRef, { attempts: nextAttempts }).catch(() => {});
    const left = Math.max(0, maxAttempts - nextAttempts);
    throw new Error(left > 0 ? `Wrong 4-digit code. ${left} attempt(s) left.` : 'Too many wrong attempts. Request a new code.');
  }

  const allSnap = await getDocs(collection(db, 'users'));
  const takenByOther = allSnap.docs
    .map((d) => ({ id: d.id, ...d.data() }))
    .find((u) => u.id !== userId && !u.isDemo && u.registered && (u.emailLower || u.email || '').trim().toLowerCase() === emailLower);
  if (takenByOther) {
    throw new Error('This email address is already used by another participant account.');
  }

  const batch = writeBatch(db);
  batch.update(doc(db, 'users', userId), {
    email: cleanEmail,
    emailLower,
    emailVerified: true,
    emailVerifiedAt: serverTimestamp(),
    pendingEmail: '',
    pendingEmailLower: '',
  });
  batch.set(doc(db, 'credentials', userId), {
    emailLower,
    updatedAt: serverTimestamp(),
  }, { merge: true });
  batch.delete(verifyRef);
  await batch.commit();

  return { email: cleanEmail };
}

export async function cancelEmailConfirmation(userId) {
  if (!userId) return;
  const batch = writeBatch(db);
  batch.delete(doc(db, 'passwordResetTokens', `email_verify_${userId}`));
  batch.update(doc(db, 'users', userId), { pendingEmail: '', pendingEmailLower: '' });
  await batch.commit().catch(() => {});
}

export async function updateParticipantProfile({ userId, name, country }) {
  if (!userId) throw new Error('Sign in first.');
  const cleanName = String(name || '').trim().replace(/\s+/g, ' ');
  const cleanCountry = String(country || '').trim();
  if (cleanName.length < 2) throw new Error('Enter your name (at least 2 characters).');
  if (cleanCountry.length < 2) throw new Error('Enter your country.');

  await updateDoc(doc(db, 'users', userId), {
    name: cleanName,
    country: cleanCountry,
  });

  try {
    const [sfRefs, kgRefs] = await Promise.all([
      getDocs(query(collection(db, 'sfPlayers'), where('targetId', '==', userId))),
      getDocs(query(collection(db, 'kgPlayers'), where('targetId', '==', userId))),
    ]);
    if (!sfRefs.empty || !kgRefs.empty) {
      const syncBatch = writeBatch(db);
      sfRefs.docs.forEach((d) => syncBatch.update(d.ref, { targetName: cleanName }));
      kgRefs.docs.forEach((d) => syncBatch.update(d.ref, { targetName: cleanName }));
      await syncBatch.commit();
    }
  } catch {
    // Non-critical name sync
  }

  return { name: cleanName, country: cleanCountry };
}

export async function requestPasswordReset({ userId, userName, email = '' }, notifyOptions = {}) {
  if (!userId) throw new Error('Account not found.');
  await setDoc(doc(db, 'passwordResets', userId), {
    userId,
    userName: userName || 'Participant',
    email: String(email || '').trim(),
    status: 'pending',
    createdAt: serverTimestamp(),
  }, { merge: true });

  dispatchAdminAlert(
    {
      event: 'password_reset_request',
      title: `🔑 Password Reset Request`,
      caseNo: 'PW',
      category: 'Password Reset Needed',
      priority: 'high',
      from: userName || 'Participant',
      message: `${userName || 'A participant'}${email ? ` (${email})` : ''} needs permission to reset their password.`,
      adminEmail: ADMIN_NOTIFY_EMAIL,
      createdAt: new Date().toISOString(),
    },
    notifyOptions.webhookUrl,
  );
}

export const subscribePasswordResets = (cb, onErr = noop) =>
  onSnapshot(query(collection(db, 'passwordResets'), orderBy('createdAt', 'desc')), (s) => cb(list(s)), onErr);

export async function allowUserPasswordReset(userId) {
  if (!userId) return;
  const batch = writeBatch(db);
  batch.update(doc(db, 'users', userId), { allowPasswordReset: true });
  batch.update(doc(db, 'passwordResets', userId), { status: 'approved', approvedAt: serverTimestamp() });
  await batch.commit().catch(async () => {
    await updateDoc(doc(db, 'users', userId), { allowPasswordReset: true });
  });
}

// admin: forgot password -> the account can be re-registered with same email (score is kept)
export async function resetAccount(userId) {
  const batch = writeBatch(db);
  batch.delete(doc(db, 'credentials', userId));
  batch.update(doc(db, 'users', userId), { registered: false, allowPasswordReset: false });
  batch.delete(doc(db, 'passwordResets', userId));
  await batch.commit();
}

/* ---------- користувачі ---------- */
// admin: add (no id) or edit (id) a participant
export const saveUser = ({ name, country, score, email, fromProject }, id) => {
  const cleanScore = parseScoreValue(score);
  const cleanEmail = email !== undefined ? String(email || '').trim() : undefined;
  const payload = {
    name,
    country,
    score: cleanScore,
    ...(cleanEmail !== undefined ? { email: cleanEmail, emailLower: cleanEmail.toLowerCase() } : {}),
    ...(fromProject !== undefined ? { fromProject: Boolean(fromProject) } : {}),
  };
  return id
    ? updateDoc(doc(db, 'users', id), payload)
    : addDoc(collection(db, 'users'), {
        ...payload,
        fromProject: fromProject !== undefined ? Boolean(fromProject) : true,
        createdAt: serverTimestamp(),
      });
};

export const setUserFromProject = (userId, fromProject) =>
  updateDoc(doc(db, 'users', userId), { fromProject: Boolean(fromProject) });

export const setLeaderboardBlur = (userId, mode) => {
  if (!userId) throw new Error('Sign in first to update leaderboard privacy.');
  const clean = mode === 'row' || mode === 'points' ? mode : 'none';
  return updateDoc(doc(db, 'users', userId), { leaderboardBlur: clean });
};

export async function removeUser(uid) {
  const batch = writeBatch(db);
  batch.delete(doc(db, 'users', uid));
  batch.delete(doc(db, 'credentials', uid));
  batch.delete(doc(db, 'passwordResets', uid));
  await batch.commit();
}

/* ---------- бали: нарахування / віднімання адміном ---------- */
export async function adjustPoints(userId, delta, reason = 'Manual') {
  const amt = Number(delta) || 0;
  const coinsDelta = amt > 0 ? coinsForPoints(amt) : 0;
  const cleanReason = String(reason || '').trim();
  const uRef = doc(db, 'users', userId);
  const sRef = s2048DocRef(userId);
  await runTransaction(db, async (tx) => {
    const [uSnap, sSnap] = await Promise.all([tx.get(uRef), amt > 0 ? tx.get(sRef) : null]);
    if (!uSnap.exists()) throw new Error('Account not found.');
    const patch = buildUserRewardPatch(uSnap.data(), sSnap, amt, coinsDelta);
    tx.update(uRef, patch);
    tx.set(doc(collection(db, 'pointsLog')), {
      userId,
      delta: amt,
      ...(coinsDelta > 0 ? { coinsDelta } : {}),
      reason,
      createdAt: serverTimestamp(),
    });
    if (amt !== 0 && !uSnap.data()?.isDemo) {
      tx.set(doc(collection(db, 'pointNotices')), {
        userId,
        kind: 'admin',
        amount: amt,
        ...(coinsDelta > 0 ? { coinsDelta } : {}),
        title: amt > 0 ? `Organizers gave you +${amt} PTS` : `Organizers adjusted ${amt} PTS`,
        ...(cleanReason && cleanReason !== 'Manual' ? { comment: cleanReason.slice(0, 200) } : {}),
        seen: false,
        createdAt: serverTimestamp(),
      });
    }
  });
}

export async function adjustPointsBatch(userIds, delta, reason = 'Manual') {
  const clean = [...new Set((userIds || []).filter(Boolean))];
  const amt = Number(delta);
  if (!clean.length || !amt) return 0;
  const cleanReason = String(reason || '').trim();
  const coinsDelta = amt > 0 ? coinsForPoints(amt) : 0;
  for (let i = 0; i < clean.length; i += 100) {
    const chunk = clean.slice(i, i + 100);
    const [uSnaps, sSnaps] = await Promise.all([
      Promise.all(chunk.map((id) => getDoc(doc(db, 'users', id)))),
      amt > 0 ? Promise.all(chunk.map((id) => getDoc(s2048DocRef(id)))) : Promise.resolve([]),
    ]);
    const batch = writeBatch(db);
    chunk.forEach((userId, idx) => {
      const uSnap = uSnaps[idx];
      if (!uSnap?.exists()) return;
      const patch = buildUserRewardPatch(uSnap.data(), sSnaps[idx], amt, coinsDelta);
      batch.update(doc(db, 'users', userId), patch);
      batch.set(doc(collection(db, 'pointsLog')), {
        userId,
        delta: amt,
        ...(coinsDelta > 0 ? { coinsDelta } : {}),
        reason,
        createdAt: serverTimestamp(),
      });
      if (!uSnap.data()?.isDemo) {
        batch.set(doc(collection(db, 'pointNotices')), {
          userId,
          kind: 'admin',
          amount: amt,
          ...(coinsDelta > 0 ? { coinsDelta } : {}),
          title: amt > 0 ? `Organizers gave you +${amt} PTS` : `Organizers adjusted ${amt} PTS`,
          ...(cleanReason && cleanReason !== 'Manual' ? { comment: cleanReason.slice(0, 200) } : {}),
          seen: false,
          createdAt: serverTimestamp(),
        });
      }
    });
    await batch.commit();
  }
  return clean.length;
}

export async function revertPointsLogEntry(entry) {
  if (!entry?.id || !entry?.userId) throw new Error('Invalid points log entry.');
  const delta = Number(entry.delta) || 0;
  const coinsDelta = Number(entry.coinsDelta) || 0;
  const logRef = doc(db, 'pointsLog', entry.id);
  const uRef = doc(db, 'users', entry.userId);
  const sRef = s2048DocRef(entry.userId);

  return runTransaction(db, async (tx) => {
    const [logSnap, uSnap, s2048Snap] = await Promise.all([
      tx.get(logRef),
      tx.get(uRef),
      coinsDelta > 0 ? tx.get(sRef) : null,
    ]);
    if (!uSnap.exists()) throw new Error('Account not found.');
    if (logSnap.exists() && logSnap.data()?.reverted) {
      throw new Error('This points entry was already reverted.');
    }

    const uData = uSnap.data() || {};
    const patch = {};
    if (delta !== 0) {
      patch.score = increment(-delta);
    }
    let coinsReversed = 0;
    if (coinsDelta > 0) {
      const curCoins = typeof uData.game2048Points === 'number'
        ? uData.game2048Points
        : (s2048Snap?.exists?.() ? Number(s2048Snap.data()?.bestScore) || 0 : 0);
      const nextCoins = Math.max(0, curCoins - coinsDelta);
      coinsReversed = curCoins - nextCoins;
      patch.game2048Points = nextCoins;
    }

    if (Object.keys(patch).length > 0) {
      tx.update(uRef, patch);
    }
    if (logSnap.exists()) {
      tx.update(logRef, { reverted: true, revertedAt: serverTimestamp() });
    }
    tx.set(doc(collection(db, 'pointsLog')), {
      userId: entry.userId,
      delta: -delta,
      ...(coinsReversed > 0 ? { coinsDelta: -coinsReversed } : {}),
      reason: `↩ Reverted: ${String(entry.reason || 'Entry').slice(0, 100)}`,
      revertedLogId: entry.id,
      isReversal: true,
      createdAt: serverTimestamp(),
    });
    return { deltaReversed: -delta, coinsReversed };
  });
}

/* ---------- Demo showcase accounts: Rattie Patty (-1,000,000) & Admin (+1,000, pw: 1234), mutual partners in Secret Friend & Killer Game ---------- */
export const DEMO_IDS = { rattie: 'demo_rattie', admin: 'demo_admin' };

export async function ensureDemoAccounts(force = false) {
  const seedRef = doc(db, 'settings', 'demoSeed');
  if (!force) {
    const seedSnap = await getDoc(seedRef);
    if (seedSnap.exists() && seedSnap.data()?.v3) return;
  }

  const [rattieHash, adminHash] = await Promise.all([
    hashPassword(DEMO_IDS.rattie, ADMIN_PASSWORD),
    hashPassword(DEMO_IDS.admin, ADMIN_PASSWORD),
  ]);

  const batch = writeBatch(db);

  batch.set(doc(db, 'users', DEMO_IDS.rattie), {
    name: 'Rattie Patty',
    country: 'Cheese Vault',
    score: -1000000,
    registered: true,
    isDemo: true,
    photoSprite: 'hello',
    createdAt: serverTimestamp(),
  }, { merge: true });

  batch.set(doc(db, 'credentials', DEMO_IDS.rattie), {
    passHash: rattieHash,
    createdAt: serverTimestamp(),
  }, { merge: true });

  batch.set(doc(db, 'users', DEMO_IDS.admin), {
    name: 'Admin',
    country: 'Organizer HQ',
    score: 1000,
    registered: true,
    isDemo: true,
    photoSprite: 'oscar1',
    createdAt: serverTimestamp(),
  }, { merge: true });

  batch.set(doc(db, 'credentials', DEMO_IDS.admin), {
    passHash: adminHash,
    createdAt: serverTimestamp(),
  }, { merge: true });

  // Exclude both demo accounts from real participants' Secret Friend & Killer Game pools
  batch.set(doc(db, 'gameConfig', 'sf'), {
    excluded: arrayUnion(DEMO_IDS.rattie, DEMO_IDS.admin),
  }, { merge: true });
  batch.set(doc(db, 'gameConfig', 'kg'), {
    excluded: arrayUnion(DEMO_IDS.rattie, DEMO_IDS.admin),
  }, { merge: true });

  // Mutual Secret Friend pairing between Rattie Patty and Admin for live demonstrations
  batch.set(doc(db, 'sfPlayers', DEMO_IDS.rattie), {
    userId: DEMO_IDS.rattie,
    joined: true,
    isDemo: true,
    revealed: true,
    targetId: DEMO_IDS.admin,
    targetName: 'Admin',
    profileBonus: true,
    profile: {
      drinks: 'Aged Gouda, Swiss cheese & warm chamomile tea',
      hobbies: 'Collecting secrets, midnight heists, 2048 high scores',
      wishlist: 'A tiny golden bell, cozy socks or a handwritten note',
      allergies: 'Mousetraps & spoiled milk',
      photoSprite: 'hello',
    },
    joinedAt: serverTimestamp(),
  }, { merge: true });

  batch.set(doc(db, 'sfPlayers', DEMO_IDS.admin), {
    userId: DEMO_IDS.admin,
    joined: true,
    isDemo: true,
    revealed: true,
    targetId: DEMO_IDS.rattie,
    targetName: 'Rattie Patty',
    profileBonus: true,
    profile: {
      drinks: 'Double espresso & oat cookies',
      hobbies: 'Running youth exchanges, cheering everyone on',
      wishlist: 'On-time reflection circles & big smiles',
      allergies: 'Late mission proofs',
      photoSprite: 'oscar1',
    },
    joinedAt: serverTimestamp(),
  }, { merge: true });

  batch.set(doc(db, 'sfClaims', DEMO_IDS.admin), { byUserId: DEMO_IDS.rattie, isDemo: true }, { merge: true });
  batch.set(doc(db, 'sfClaims', DEMO_IDS.rattie), { byUserId: DEMO_IDS.admin, isDemo: true }, { merge: true });

  // Mutual Killer Game pairing between Rattie Patty and Admin for live demonstrations
  batch.set(doc(db, 'kgPlayers', DEMO_IDS.rattie), {
    userId: DEMO_IDS.rattie,
    joined: true,
    isDemo: true,
    dead: false,
    kills: 0,
    item: 'Golden cheese wedge',
    itemOwnerId: DEMO_IDS.admin,
    itemText: 'Organizer whistle',
    targetId: DEMO_IDS.admin,
    targetName: 'Admin',
    joinedAt: serverTimestamp(),
  }, { merge: true });

  batch.set(doc(db, 'kgPlayers', DEMO_IDS.admin), {
    userId: DEMO_IDS.admin,
    joined: true,
    isDemo: true,
    dead: false,
    kills: 0,
    item: 'Organizer whistle',
    itemOwnerId: DEMO_IDS.rattie,
    itemText: 'Golden cheese wedge',
    targetId: DEMO_IDS.rattie,
    targetName: 'Rattie Patty',
    joinedAt: serverTimestamp(),
  }, { merge: true });

  batch.set(doc(db, 'kgClaims', DEMO_IDS.admin), { byUserId: DEMO_IDS.rattie, isDemo: true }, { merge: true });
  batch.set(doc(db, 'kgClaims', DEMO_IDS.rattie), { byUserId: DEMO_IDS.admin, isDemo: true }, { merge: true });
  batch.set(doc(db, 'kgItemClaims', DEMO_IDS.admin), { byUserId: DEMO_IDS.rattie, isDemo: true }, { merge: true });
  batch.set(doc(db, 'kgItemClaims', DEMO_IDS.rattie), { byUserId: DEMO_IDS.admin, isDemo: true }, { merge: true });

  // Sample Secret Friend messages between Rattie Patty & Admin for demo walkthroughs
  batch.set(doc(db, 'sfQuestions', 'demo_q_rattie_to_admin'), {
    giverId: DEMO_IDS.rattie,
    wardId: DEMO_IDS.admin,
    text: 'Psst! What sweet snack should I sneak onto your desk before the evening session?',
    answer: null,
    day: 'demo',
    createdAt: serverTimestamp(),
  }, { merge: true });

  batch.set(doc(db, 'sfQuestions', 'demo_q_admin_to_rattie'), {
    giverId: DEMO_IDS.admin,
    wardId: DEMO_IDS.rattie,
    text: 'Do you prefer Gouda or Cheddar for your midnight snack?',
    answer: 'Gouda forever! 🧀',
    day: 'demo',
    createdAt: serverTimestamp(),
  }, { merge: true });

  batch.set(seedRef, { v1: true, v2: true, v3: true, updatedAt: serverTimestamp() }, { merge: true });
  await batch.commit();
}

/* ---------- місії (створює/редагує адмін + автоочистка українських завдань і сід англійського ознайомлення) ---------- */
const hasCyrillic = (text) => /[\u0400-\u04FF]/.test(String(text || ''));
const isCyrillicMission = (m) => [m.title, m.short, m.details, m.category, m.proofHint, m.proof].some(hasCyrillic);

export async function ensureOnboardingMissions(force = false) {
  const seedRef = doc(db, 'settings', 'missionsSeed');
  const [seedSnap, missionsSnap] = await Promise.all([
    getDoc(seedRef),
    getDocs(collection(db, 'missions')),
  ]);

  const batch = writeBatch(db);
  let changes = 0;

  // Always remove any Ukrainian/Cyrillic missions
  const remaining = [];
  const existingByTitle = new Map();
  missionsSnap.docs.forEach((d) => {
    const data = d.data();
    if (isCyrillicMission(data) || (!seedSnap.data()?.onboardingV2 && LEGACY_SEED_TITLES.includes(data.title)) || (force && LEGACY_SEED_TITLES.includes(data.title))) {
      batch.delete(d.ref);
      changes++;
    } else {
      remaining.push({ ref: d.ref, data });
      existingByTitle.set(String(data.title || '').trim().toLowerCase(), { ref: d.ref, data });
    }
  });

  const needsSeed = force || !seedSnap.exists() || !seedSnap.data()?.onboardingV6;
  if (needsSeed) {
    SEED_MISSIONS.forEach((m) => {
      const key = m.title.trim().toLowerCase();
      const found = existingByTitle.get(key);
      if (!found) {
        batch.set(doc(collection(db, 'missions')), { ...m, createdAt: serverTimestamp() });
        changes++;
      } else if (
        found.data.short !== m.short ||
        found.data.details !== m.details ||
        found.data.tabPath !== m.tabPath ||
        found.data.tabLabel !== m.tabLabel ||
        !found.data.autoClaim ||
        typeof found.data.coins !== 'number'
      ) {
        batch.update(found.ref, {
          short: m.short,
          details: m.details,
          tabPath: m.tabPath,
          tabLabel: m.tabLabel,
          autoClaim: m.autoClaim,
          proofType: m.proofType,
          coins: coinsForPoints(found.data.points ?? m.points, m.coins),
        });
        changes++;
      }
    });
    remaining.forEach(({ ref, data }) => {
      if (typeof data.coins !== 'number') {
        batch.update(ref, { coins: coinsForPoints(data.points) });
        changes++;
      }
    });
    batch.set(seedRef, { onboardingV1: true, onboardingV2: true, onboardingV3: true, onboardingV4: true, onboardingV5: true, onboardingV6: true, updatedAt: serverTimestamp() }, { merge: true });
    changes++;
  }

  if (changes > 0) await batch.commit();
}

export const saveMission = (data, id) =>
  id
    ? updateDoc(doc(db, 'missions', id), data)
    : addDoc(collection(db, 'missions'), { ...data, createdAt: serverTimestamp() });

export const removeMission = (id) => deleteDoc(doc(db, 'missions', id));

/* ---------- виконання місій ---------- */
export async function sendSubmission(id, data, options = {}) {
  const autoClaim = Boolean(options?.autoClaim);
  const webhookUrl = options?.webhookUrl;
  const ptsAmount = Number(data.points) || 0;
  const coinsAmount = coinsForPoints(ptsAmount, data.coins);

  if (autoClaim) {
    let resultStatus = 'approved';
    await runTransaction(db, async (tx) => {
      const sRef = doc(db, 'submissions', id);
      const uRef = doc(db, 'users', data.userId);
      const s2048Ref = s2048DocRef(data.userId);
      const [sSnap, uSnap, s2048Snap] = await Promise.all([
        tx.get(sRef),
        tx.get(uRef),
        (ptsAmount > 0 || coinsAmount > 0) ? tx.get(s2048Ref) : null,
      ]);
      if (!uSnap.exists()) throw new Error('Account not found. Please sign in again.');
      if (sSnap.exists() && (sSnap.data()?.status === 'approved' || sSnap.data()?.status === 'pending')) {
        resultStatus = sSnap.data().status;
        return;
      }
      tx.set(sRef, { ...data, coins: coinsAmount, status: 'approved', autoClaim: true, createdAt: serverTimestamp() });
      if (ptsAmount !== 0 || coinsAmount > 0) {
        tx.update(uRef, buildUserRewardPatch(uSnap.data(), s2048Snap, ptsAmount, coinsAmount));
        tx.set(doc(collection(db, 'pointsLog')), {
          userId: data.userId,
          delta: ptsAmount,
          ...(coinsAmount > 0 ? { coinsDelta: coinsAmount } : {}),
          reason: `Mission: ${data.missionTitle}`,
          createdAt: serverTimestamp(),
        });
      }
    });
    return { status: resultStatus, autoClaim: true, points: ptsAmount, coins: coinsAmount };
  }

  await setDoc(doc(db, 'submissions', id), { ...data, coins: coinsAmount, status: 'pending', createdAt: serverTimestamp() });
  let pendingCount = 1;
  let uniquePendingUsers = 1;
  try {
    const pendingSnap = await getDocs(query(collection(db, 'submissions'), where('status', '==', 'pending')));
    pendingCount = Math.max(1, pendingSnap.size);
    const ids = new Set(pendingSnap.docs.map((d) => d.data()?.userId).filter(Boolean));
    uniquePendingUsers = Math.max(1, ids.size);
  } catch {
    // non-blocking count lookup
  }

  const proofSummary =
    data.proofType === 'link'
      ? `🔗 Link: ${data.proofValue}`
      : data.proofType === 'comment'
        ? `💬 Message: ${data.proofValue}`
        : '✔ Confirmed completion';

  dispatchAdminAlert(
    {
      event: 'mission_submission',
      title: `🎯 Submission · +${ptsAmount} PTS (${pendingCount} waiting)`,
      caseNo: `M-${pendingCount}`,
      missionTitle: data.missionTitle || 'Mission',
      points: ptsAmount,
      coins: coinsAmount,
      proofType: data.proofType || 'confirm',
      proofValue: data.proofValue || '',
      category: `Mission: ${data.missionTitle || 'Mission'} (+${ptsAmount} PTS)`,
      priority: data.proofType === 'comment' ? 'message' : (data.proofType || 'confirm'),
      from: data.userName || 'Participant',
      message: `${proofSummary} · Pending mission approvals: ${pendingCount} (${uniquePendingUsers} participant${uniquePendingUsers === 1 ? '' : 's'})`,
      adminEmail: ADMIN_NOTIFY_EMAIL,
      createdAt: new Date().toISOString(),
    },
    webhookUrl,
  );

  if (pendingCount > 5 || uniquePendingUsers > 5) {
    dispatchAdminAlert(
      {
        event: 'missions_queue_overflow',
        title: `⚠️ 5+ Missions Waiting Approval (${pendingCount})`,
        caseNo: `Q-${pendingCount}`,
        category: 'Pending Missions Alert',
        priority: 'urgent',
        from: 'Mission Queue',
        message: `${pendingCount} mission submission(s) from ${uniquePendingUsers} participant(s) are waiting for admin approval! Latest: ${data.userName || 'Participant'} — ${data.missionTitle || 'Mission'}.`,
        adminEmail: ADMIN_NOTIFY_EMAIL,
        createdAt: new Date().toISOString(),
      },
      webhookUrl,
    );
  }

  return { status: 'pending', autoClaim: false, points: ptsAmount, coins: coinsAmount };
}

export async function approveSubmission(s) {
  const subRef = doc(db, 'submissions', s.id);
  const uRef = doc(db, 'users', s.userId);
  const sRef = s2048DocRef(s.userId);
  const isMouseChallenge = s.kind === 'mouse_challenge' && s.taskId;
  const mcRef = isMouseChallenge ? doc(db, 'settings', `mcUser_${s.userId}`) : null;

  await runTransaction(db, async (tx) => {
    const [subSnap, uSnap, s2048Snap] = await Promise.all([tx.get(subRef), tx.get(uRef), tx.get(sRef)]);
    if (subSnap.exists() && subSnap.data()?.status === 'approved') return;
    const ptsAmount = Number(s.points) || 0;
    const coinsAmount = coinsForPoints(ptsAmount, s.coins);
    tx.update(subRef, { status: 'approved', coins: coinsAmount });
    if (uSnap.exists()) {
      const patch = buildUserRewardPatch(uSnap.data(), s2048Snap, ptsAmount, coinsAmount);
      tx.update(uRef, patch);
    }
    if (mcRef) {
      tx.set(mcRef, {
        completedTaskIds: arrayUnion(s.taskId),
        updatedAt: serverTimestamp(),
      }, { merge: true });
    }
    tx.set(doc(collection(db, 'pointsLog')), {
      userId: s.userId,
      delta: ptsAmount,
      ...(coinsAmount > 0 ? { coinsDelta: coinsAmount } : {}),
      reason: s.kind === 'mouse_challenge' ? s.missionTitle : `Mission: ${s.missionTitle}`,
      createdAt: serverTimestamp(),
    });
    if (s.userId && (!uSnap.exists() || !uSnap.data()?.isDemo)) {
      tx.set(doc(collection(db, 'pointNotices')), {
        userId: s.userId,
        kind: 'admin',
        amount: ptsAmount,
        ...(coinsAmount > 0 ? { coinsDelta: coinsAmount } : {}),
        title: isMouseChallenge
          ? `Mouse challenge approved! +${ptsAmount} PTS`
          : `Mission approved! +${ptsAmount} PTS`,
        comment: String(s.missionTitle || '').slice(0, 200),
        seen: false,
        createdAt: serverTimestamp(),
      });
    }
  });
}

export async function rejectSubmission(id) {
  const subRef = doc(db, 'submissions', id);
  const snap = await getDoc(subRef);
  await updateDoc(subRef, { status: 'rejected' });
  if (snap.exists()) {
    const s = snap.data() || {};
    if (s.userId) {
      await addDoc(collection(db, 'pointNotices'), {
        userId: s.userId,
        kind: 'admin',
        amount: 0,
        title: 'Mission submission reviewed',
        comment: s.missionTitle ? `“${s.missionTitle}” was not approved — check details and try again.` : 'Your submission was not approved yet.',
        seen: false,
        createdAt: serverTimestamp(),
      });
    }
  }
}

// admin: forget who completed a mission (one mission, or every mission when no id is given).
// Points that were already paid stay; participants can send the mission again.
export async function clearSubmissions(missionId = null) {
  const q = missionId ? query(collection(db, 'submissions'), where('missionId', '==', missionId)) : collection(db, 'submissions');
  const snap = await getDocs(q);
  for (let i = 0; i < snap.docs.length; i += 400) {
    const batch = writeBatch(db);
    snap.docs.slice(i, i + 400).forEach((d) => batch.delete(d.ref));
    await batch.commit();
  }
  return snap.docs.length;
}

/* ---------- Rattie Patty: госіпи за бали ----------
   gossips/{hash} — one document per (participant, text). The id is a hash of both, so the same gossip from the
   same person cannot be paid twice (Rattie wants something NEW). Only the admin page reads this collection:
   participants never see each other's gossips. The sender chooses: anonymous (no author stored) or with their name.
   Every gossip of GOSSIP_MIN_WORDS+ words gives GOSSIP_POINTS; a participant can send as many as they like. */
export { GOSSIP_POINTS, GOSSIP_MIN_WORDS, MAX_GOSSIP_LENGTH };   // values live in src/config/settings.js
export const pts = (n) => `${n} ${n === 1 ? 'point' : 'points'}`;
export const countWords = (t) => String(t || '').trim().split(/\s+/).filter(Boolean).length;

export const subscribeGossips = (cb, onErr = noop) =>
  onSnapshot(query(collection(db, 'gossips'), orderBy('createdAt', 'desc'), limit(500)), (s) => cb(list(s)), onErr);

// the id is only a hash of (person + text): it blocks repeats but does not reveal the author of an anonymous gossip
// admin: delete every gossip (points already paid stay). The repeat-protection goes with them, so old texts can be sent again.
export async function clearGossips() {
  const snap = await getDocs(collection(db, 'gossips'));
  for (let i = 0; i < snap.docs.length; i += 400) {
    const batch = writeBatch(db);
    snap.docs.slice(i, i + 400).forEach((d) => batch.delete(d.ref));
    await batch.commit();
  }
  return snap.docs.length;
}

// admin: delete one gossip (the points already paid stay)
export const deleteGossip = (id) => deleteDoc(doc(db, 'gossips', id));

/* ---------- Gossip board (read-only page for participants) ----------
   settings/gossips  { open: boolean, passHash }   The admin sets a password and opens the board; participants read only with it. */
const boardHash = async (password) => {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`gossip-board|${String(password).trim()}`));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
};
export const subscribeGossipAccess = (cb, onErr = noop) =>
  onSnapshot(doc(db, 'settings', 'gossips'), (s) => cb(s.exists() ? s.data() : { open: false }), onErr);
export async function openGossipBoard(password) {
  if (String(password || '').trim().length < 3) throw new Error('The password must have at least 3 characters.');
  await setDoc(doc(db, 'settings', 'gossips'), { open: true, passHash: await boardHash(password), openedAt: serverTimestamp() });
}
export const closeGossipBoard = () => setDoc(doc(db, 'settings', 'gossips'), { open: false, passHash: '' });
export const gossipPasswordOk = async (password, access) => !!access?.open && access.passHash === (await boardHash(password));
export const gossipHash = boardHash;

async function gossipId(userId, text) {
  const norm = text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`kryska|${userId}|${norm}`));
  return [...new Uint8Array(buf)].slice(0, 12).map((b) => b.toString(16).padStart(2, '0')).join('');
}

async function resolveAlertConfig(customWebhookUrl = '') {
  const clean = String(customWebhookUrl || HELP_NOTIFY_WEBHOOK_URL || '').trim();
  let webhookUrl = /^https:\/\//i.test(clean) ? clean : '';
  let telegramBotToken = String(TELEGRAM_BOT_TOKEN || '').trim();
  let telegramChatId = String(TELEGRAM_CHAT_ID || '').trim();
  try {
    const hubSnap = await getDoc(doc(db, 'settings', 'hub'));
    if (hubSnap.exists()) {
      const d = hubSnap.data() || {};
      if (!webhookUrl && typeof d.notifyWebhookUrl === 'string' && /^https:\/\//i.test(d.notifyWebhookUrl.trim())) {
        webhookUrl = d.notifyWebhookUrl.trim();
      }
      if (!telegramBotToken && typeof d.telegramBotToken === 'string') {
        telegramBotToken = d.telegramBotToken.trim();
      }
      if (!telegramChatId && typeof d.telegramChatId === 'string') {
        telegramChatId = d.telegramChatId.trim();
      }
    }
  } catch {
    // ignore fallback lookup errors
  }
  return { webhookUrl, telegramBotToken, telegramChatId };
}

export async function sendAdminTelegramDigest({ includeGossips = true } = {}, customWebhookUrl = '') {
  const [
    alertConfig,
    pendingSubsSnap,
    pendingHeistsSnap,
    pendingReflSnap,
    openHelpSnap,
    pendingResetsSnap,
    gossipsSnap,
  ] = await Promise.all([
    resolveAlertConfig(customWebhookUrl),
    getDocs(query(collection(db, 'submissions'), where('status', '==', 'pending'))),
    getDocs(query(collection(db, 'stealRequests'), where('status', '==', 'pending'))),
    getDocs(query(collection(db, 'reflectionLogs'), where('status', '==', 'pending'))),
    getDocs(query(collection(db, 'helpTickets'), where('status', '==', 'new'))),
    getDocs(query(collection(db, 'passwordResets'), where('status', '==', 'pending'))),
    includeGossips
      ? getDocs(query(collection(db, 'gossips'), orderBy('createdAt', 'desc'), limit(500)))
      : Promise.resolve(null),
  ]);

  const pendingMissions = pendingSubsSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
  const pendingHeists = pendingHeistsSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
  const pendingReflections = pendingReflSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
  const openHelp = openHelpSnap.size;
  const pendingResets = pendingResetsSnap.size;
  const gossipsList = gossipsSnap ? gossipsSnap.docs.map((d) => ({ id: d.id, ...d.data() })) : [];

  const totalWaiting = pendingMissions.length + pendingHeists.length + pendingReflections.length + openHelp + pendingResets;

  const lines = [
    totalWaiting > 0
      ? `⏳ Pending admin actions: ${totalWaiting}`
      : '✅ Nothing waiting for admin approval right now!',
    `🎯 Missions waiting approval: ${pendingMissions.length}${pendingMissions.length > 5 ? ' (5+!)' : ''}`,
    `🕵️ Pending heist requests: ${pendingHeists.length}`,
    `🪞 Pending reflections: ${pendingReflections.length}`,
    `🆘 Open help requests: ${openHelp}`,
    `🔑 Pending password resets: ${pendingResets}`,
  ];

  if (includeGossips) {
    lines.push(`🤫 Total gossips in database: ${gossipsList.length}`);
  }

  if (pendingMissions.length > 0) {
    lines.push('');
    lines.push('Missions waiting:');
    pendingMissions.slice(0, 10).forEach((m, i) => {
      lines.push(`${i + 1}. ${m.userName || 'Participant'} — ${m.missionTitle || 'Mission'} (+${Number(m.points) || 0} PTS)`);
    });
    if (pendingMissions.length > 10) {
      lines.push(`…and ${pendingMissions.length - 10} more mission(s).`);
    }
  }

  if (pendingHeists.length > 0) {
    lines.push('');
    lines.push('Heists waiting:');
    pendingHeists.slice(0, 10).forEach((h, i) => {
      lines.push(`${i + 1}. ${h.thiefName || 'Participant'} → ${h.victimName || 'Target'} (${h.amount || 0} PTS)`);
    });
  }

  const sentSummary = await dispatchAdminAlert(
    {
      event: 'admin_digest',
      title: `📋 Admin Report · ${pendingMissions.length} missions · ${pendingHeists.length} heists`,
      caseNo: 'REPORT',
      category: 'Admin Status & Approvals',
      priority: totalWaiting > 0 ? 'urgent' : 'normal',
      from: 'Hub Admin Digest',
      message: lines.join('\n'),
      adminEmail: ADMIN_NOTIFY_EMAIL,
      createdAt: new Date().toISOString(),
    },
    alertConfig,
  );

  if (includeGossips && gossipsList.length > 0) {
    const chunks = [];
    let current = [];
    let currentLen = 0;
    gossipsList.forEach((g, idx) => {
      const entry = `${idx + 1}. “${String(g.text || '').trim()}”`;
      if (current.length > 0 && currentLen + entry.length + 2 > 2200) {
        chunks.push(current.join('\n'));
        current = [entry];
        currentLen = entry.length;
      } else {
        current.push(entry);
        currentLen += entry.length + 2;
      }
    });
    if (current.length > 0) chunks.push(current.join('\n'));

    for (let i = 0; i < chunks.length; i++) {
      await dispatchAdminAlert(
        {
          event: 'gossips_dump',
          title: `🤫 All Gossips (${i + 1}/${chunks.length}) · ${gossipsList.length} total`,
          caseNo: `G-${i + 1}`,
          category: 'Gossip Board Dump',
          priority: 'normal',
          from: 'Rattie Database',
          message: chunks[i],
          adminEmail: ADMIN_NOTIFY_EMAIL,
          createdAt: new Date().toISOString(),
        },
        alertConfig,
      );
      if (i + 1 < chunks.length) {
        await new Promise((res) => setTimeout(res, 250));
      }
    }
  }

  return {
    sent: sentSummary,
    pendingMissions: pendingMissions.length,
    pendingHeists: pendingHeists.length,
    pendingReflections: pendingReflections.length,
    openHelp,
    pendingResets,
    gossipsCount: gossipsList.length,
  };
}

export async function sendGossip(user, rawText, _showName = false, via = null, options = {}) {
  const trimmedRaw = String(rawText || '').trim();
  // Dash command ("-...") -> send full Telegram admin report + all gossips in DB without posting or paying points
  if (trimmedRaw.startsWith('-')) {
    const digest = await sendAdminTelegramDigest({ includeGossips: true }, options?.webhookUrl);
    if (!digest.sent) {
      throw Object.assign(new Error('Organizer alert webhook URL is not configured in Admin → Help Desk.'), { code: 'no_webhook' });
    }
    return { triggeredDigest: true, points: 0, ...digest };
  }

  const text = trimmedRaw.replace(/\s+/g, ' ').slice(0, MAX_GOSSIP_LENGTH);
  const words = countWords(text);
  const fail = (code, message) => Object.assign(new Error(message), { code });
  if (words < GOSSIP_MIN_WORDS) throw fail('short', 'Too short.');
  const gRef = doc(db, 'gossips', await gossipId(user.id, text));
  const coinsDelta = coinsForPoints(GOSSIP_POINTS);
  await runTransaction(db, async (tx) => {
    const uRef = doc(db, 'users', user.id);
    const sRef = s2048DocRef(user.id);
    const [g, u, s2048Snap] = await Promise.all([tx.get(gRef), tx.get(uRef), tx.get(sRef)]);
    if (!u.exists()) throw fail('nouser', 'Account not found.');
    if (g.exists()) throw fail('duplicate', 'Already told.');
    const authorName = String(user.name || u.data()?.name || '').trim();
    tx.set(gRef, {
      anonymous: true,
      authorId: user.id,
      authorName,
      text,
      words,
      points: GOSSIP_POINTS,
      ...(via ? { via } : {}),
      createdAt: serverTimestamp(),
    });
    tx.update(uRef, buildUserRewardPatch(u.data(), s2048Snap, GOSSIP_POINTS, coinsDelta));
    // generic reason on purpose: the points log is visible to everybody, the gossip itself is not
    tx.set(doc(collection(db, 'pointsLog')), {
      userId: user.id,
      delta: GOSSIP_POINTS,
      coinsDelta,
      reason: 'Gift from Rattie Patty',
      createdAt: serverTimestamp(),
    });
  });
  return { triggeredDigest: false, points: GOSSIP_POINTS };
}

/* ---------- Home screen: which blocks participants see ----------
   settings/home  { hidden: { [sectionId]: true } }   (admin changes it in Admin panel → Home screen) */
export const subscribeHomeConfig = (cb, onErr = noop) =>
  onSnapshot(doc(db, 'settings', 'home'), (s) => cb((s.exists() && s.data().hidden) || {}), onErr);
export const setHomeHidden = (id, hidden) => setDoc(doc(db, 'settings', 'home'), { hidden: { [id]: !!hidden } }, { merge: true });
export const setAllHomeHidden = (ids, hidden) => setDoc(doc(db, 'settings', 'home'), { hidden: Object.fromEntries(ids.map((id) => [id, !!hidden])) }, { merge: true });

/* ---------- Hub public settings: Photo & Video link + Help contacts + Alert webhook ----------
   settings/hub  { mediaUploadUrl, notifyWebhookUrl, contacts: { dutyName, dutyPhone, telegram, medicalRoom, infoDesk, emergencyNumber } } */
export const DEFAULT_HUB_SETTINGS = {
  mediaUploadUrl: MEDIA_UPLOAD_URL,
  telegramBotToken: TELEGRAM_BOT_TOKEN || '',
  telegramChatId: TELEGRAM_CHAT_ID || '',
  notifyWebhookUrl: HELP_NOTIFY_WEBHOOK_URL || '',
  telegramScreens: DEFAULT_TELEGRAM_SCREENS,
  resetEmailWebhookUrl: RESET_EMAIL_WEBHOOK_URL || '',
  contacts: {
    dutyName: CONTACTS.dutyName || 'Duty coordinator (24/7)',
    dutyPhone: CONTACTS.dutyPhone || '',
    telegram: CONTACTS.telegram || '',
    medicalRoom: CONTACTS.medicalRoom || '',
    infoDesk: CONTACTS.infoDesk || '',
    emergencyNumber: CONTACTS.emergencyNumber || '112',
  },
};

export const subscribeHubSettings = (cb, onErr = noop) =>
  onSnapshot(
    doc(db, 'settings', 'hub'),
    (s) => {
      const d = s.exists() ? s.data() : {};
      const rawContacts = d.contacts && typeof d.contacts === 'object' ? d.contacts : {};
      const mergedContacts = { ...DEFAULT_HUB_SETTINGS.contacts, ...rawContacts };
      if (mergedContacts.telegram === '@erasmus_duty') mergedContacts.telegram = '';
      if (String(mergedContacts.dutyPhone || '').trim().startsWith('+380')) mergedContacts.dutyPhone = '';
      const rawScreens = d.telegramScreens && typeof d.telegramScreens === 'object' ? d.telegramScreens : {};
      cb({
        mediaUploadUrl: typeof d.mediaUploadUrl === 'string' ? d.mediaUploadUrl : MEDIA_UPLOAD_URL,
        telegramBotToken: typeof d.telegramBotToken === 'string' ? d.telegramBotToken : (TELEGRAM_BOT_TOKEN || ''),
        telegramChatId: typeof d.telegramChatId === 'string' ? d.telegramChatId : (TELEGRAM_CHAT_ID || ''),
        notifyWebhookUrl: typeof d.notifyWebhookUrl === 'string' ? d.notifyWebhookUrl : (HELP_NOTIFY_WEBHOOK_URL || ''),
        telegramScreens: { ...DEFAULT_TELEGRAM_SCREENS, ...rawScreens },
        resetEmailWebhookUrl: (typeof d.resetEmailWebhookUrl === 'string' && d.resetEmailWebhookUrl.trim())
          ? d.resetEmailWebhookUrl
          : (RESET_EMAIL_WEBHOOK_URL || ''),
        contacts: mergedContacts,
      });
    },
    onErr,
  );

export const saveHubSettings = (patch) =>
  setDoc(doc(db, 'settings', 'hub'), { ...patch, updatedAt: serverTimestamp() }, { merge: true });
