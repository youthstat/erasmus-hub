import { GOSSIP_POINTS, GOSSIP_MIN_WORDS, MAX_GOSSIP_LENGTH, ADMIN_PASSWORD, CONTACTS, MEDIA_UPLOAD_URL, ADMIN_NOTIFY_EMAIL, HELP_NOTIFY_WEBHOOK_URL } from '../config/settings.js';
import {
  collection, doc, setDoc, addDoc, updateDoc, deleteDoc, onSnapshot, query, where, orderBy,
  serverTimestamp, increment, writeBatch, limit, getDoc, getDocs, runTransaction, arrayUnion,
} from 'firebase/firestore';
import { db } from './config.js';
import { parseScoreValue } from '../utils/format.js';
import { buildUserRewardPatch, s2048DocRef } from './wallet.js';
import { dispatchAdminAlert } from './notify.js';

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
   Participant = a document in `users` (added by the admin). Registration "claims" that name:
   password hash is stored in `credentials/{userId}`, the user document gets registered: true. */
async function hashPassword(userId, password) {
  const bytes = new TextEncoder().encode(`erasmus-hub|${userId}|${password}`);
  const buf = await crypto.subtle.digest('SHA-256', bytes);
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

async function hashSecretWord(userId, secretWord) {
  const norm = String(secretWord || '').trim().toLowerCase();
  const bytes = new TextEncoder().encode(`erasmus-secret|${userId}|${norm}`);
  const buf = await crypto.subtle.digest('SHA-256', bytes);
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export async function registerAccount(userId, country, password, secretWord = '') {
  const cleanSecret = String(secretWord || '').trim();
  if (cleanSecret.length < 2) throw new Error('Enter a secret word (at least 2 characters) in case you forget your password.');
  const [passHash, secretHash] = await Promise.all([
    hashPassword(userId, password),
    hashSecretWord(userId, cleanSecret),
  ]);
  await runTransaction(db, async (tx) => {
    const uRef = doc(db, 'users', userId);
    const cRef = doc(db, 'credentials', userId);
    const [u, c] = await Promise.all([tx.get(uRef), tx.get(cRef)]);
    if (!u.exists()) throw new Error('This name no longer exists. Choose another one.');
    if (c.exists()) throw new Error('This name is already registered. Use "Sign in" instead.');
    tx.set(cRef, { passHash, secretHash, createdAt: serverTimestamp() });
    tx.update(uRef, { country, registered: true, allowPasswordReset: false });
  });
}

export async function checkPassword(userId, password) {
  const snap = await getDoc(doc(db, 'credentials', userId));
  if (!snap.exists() || snap.data().passHash !== (await hashPassword(userId, password))) throw new Error('Wrong password.');
}

export async function verifySecretWord(userId, secretWord) {
  const [uSnap, cSnap] = await Promise.all([
    getDoc(doc(db, 'users', userId)),
    getDoc(doc(db, 'credentials', userId)),
  ]);
  if (!uSnap.exists()) throw new Error('Account not found.');
  if (uSnap.data()?.allowPasswordReset === true) return { allowedByAdmin: true, matchedSecret: false };
  if (!cSnap.exists() || !cSnap.data()?.secretHash) return { allowedByAdmin: false, matchedSecret: false, noSecretSet: true };
  const candidate = await hashSecretWord(userId, secretWord);
  return {
    allowedByAdmin: false,
    matchedSecret: cSnap.data().secretHash === candidate,
  };
}

export async function completePasswordReset({ userId, newPassword, secretWord = '', newSecretWord = '' }) {
  if (!userId) throw new Error('Select your name first.');
  if (String(newPassword || '').length < 4) throw new Error('Password must have at least 4 characters.');
  const newPassHash = await hashPassword(userId, newPassword);
  const candidateSecretHash = String(secretWord || '').trim() ? await hashSecretWord(userId, secretWord) : null;
  const replacementSecretHash = String(newSecretWord || '').trim().length >= 2
    ? await hashSecretWord(userId, newSecretWord)
    : null;

  await runTransaction(db, async (tx) => {
    const uRef = doc(db, 'users', userId);
    const cRef = doc(db, 'credentials', userId);
    const rRef = doc(db, 'passwordResets', userId);
    const [uSnap, cSnap] = await Promise.all([tx.get(uRef), tx.get(cRef)]);
    if (!uSnap.exists()) throw new Error('Account not found.');
    const adminAllowed = uSnap.data()?.allowPasswordReset === true;
    const secretOk = !!cSnap.exists() && !!cSnap.data()?.secretHash && !!candidateSecretHash && cSnap.data().secretHash === candidateSecretHash;
    if (!adminAllowed && !secretOk) {
      throw new Error('Your secret word did not match and admin approval has not been granted yet.');
    }
    const nextCred = {
      passHash: newPassHash,
      secretHash: replacementSecretHash || cSnap.data()?.secretHash || candidateSecretHash || '',
      updatedAt: serverTimestamp(),
    };
    tx.set(cRef, nextCred, { merge: true });
    tx.update(uRef, { registered: true, allowPasswordReset: false });
    tx.delete(rRef);
  });
}

export async function requestPasswordReset({ userId, userName }, notifyOptions = {}) {
  if (!userId) throw new Error('Select your name first.');
  await setDoc(doc(db, 'passwordResets', userId), {
    userId,
    userName: userName || 'Participant',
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
      message: `${userName || 'A participant'} forgot their password / secret word and needs permission to change their password.`,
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
    // Fallback if passwordResets/{userId} doc doesn't exist (admin granted directly from Leaderboard)
    await updateDoc(doc(db, 'users', userId), { allowPasswordReset: true });
  });
}

// admin: forgot password -> the name becomes free to register again (score is kept)
export async function resetAccount(userId) {
  const batch = writeBatch(db);
  batch.delete(doc(db, 'credentials', userId));
  batch.update(doc(db, 'users', userId), { registered: false, allowPasswordReset: false });
  batch.delete(doc(db, 'passwordResets', userId));
  await batch.commit();
}

/* ---------- користувачі ---------- */
// admin: add (no id) or edit (id) a participant
export const saveUser = ({ name, country, score }, id) => {
  const cleanScore = parseScoreValue(score);
  return id
    ? updateDoc(doc(db, 'users', id), { name, country, score: cleanScore })
    : addDoc(collection(db, 'users'), { name, country, score: cleanScore, createdAt: serverTimestamp() });
};

export async function removeUser(uid) {
  const batch = writeBatch(db);
  batch.delete(doc(db, 'users', uid));
  batch.delete(doc(db, 'credentials', uid));
  await batch.commit();
}

/* ---------- бали: нарахування / віднімання адміном ---------- */
export async function adjustPoints(userId, delta, reason = 'Manual') {
  const amt = Number(delta) || 0;
  const uRef = doc(db, 'users', userId);
  const sRef = s2048DocRef(userId);
  await runTransaction(db, async (tx) => {
    const [uSnap, sSnap] = await Promise.all([tx.get(uRef), amt > 0 ? tx.get(sRef) : null]);
    if (!uSnap.exists()) throw new Error('Account not found.');
    const patch = buildUserRewardPatch(uSnap.data(), sSnap, amt);
    tx.update(uRef, patch);
    tx.set(doc(collection(db, 'pointsLog')), { userId, delta: amt, reason, createdAt: serverTimestamp() });
  });
}

export async function adjustPointsBatch(userIds, delta, reason = 'Manual') {
  const clean = [...new Set((userIds || []).filter(Boolean))];
  const amt = Number(delta);
  if (!clean.length || !amt) return 0;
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
      const patch = buildUserRewardPatch(uSnap.data(), sSnaps[idx], amt);
      batch.update(doc(db, 'users', userId), patch);
      batch.set(doc(collection(db, 'pointsLog')), { userId, delta: amt, reason, createdAt: serverTimestamp() });
    });
    await batch.commit();
  }
  return clean.length;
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

/* ---------- місії (створює/редагує адмін) ---------- */
export const saveMission = (data, id) =>
  id
    ? updateDoc(doc(db, 'missions', id), data)
    : addDoc(collection(db, 'missions'), { ...data, createdAt: serverTimestamp() });

export const removeMission = (id) => deleteDoc(doc(db, 'missions', id));

/* ---------- виконання місій ---------- */
export async function sendSubmission(id, data, notifyOptions = {}) {
  await setDoc(doc(db, 'submissions', id), { ...data, status: 'pending', createdAt: serverTimestamp() });
  const proofSummary =
    data.proofType === 'link'
      ? `🔗 Link: ${data.proofValue}`
      : data.proofType === 'comment'
        ? `💬 Message: ${data.proofValue}`
        : '✔ Confirmed completion';
  dispatchAdminAlert(
    {
      event: 'mission_submission',
      title: `🎯 Mission Submission · +${data.points || 0} PTS`,
      caseNo: `M-${data.points || 0}`,
      missionTitle: data.missionTitle || 'Mission',
      points: data.points || 0,
      proofType: data.proofType || 'confirm',
      proofValue: data.proofValue || '',
      category: `Mission: ${data.missionTitle || 'Mission'} (+${data.points || 0} PTS)`,
      priority: data.proofType === 'comment' ? 'message' : (data.proofType || 'confirm'),
      from: data.userName || 'Participant',
      message: proofSummary,
      adminEmail: ADMIN_NOTIFY_EMAIL,
      createdAt: new Date().toISOString(),
    },
    notifyOptions.webhookUrl,
  );
}

export async function approveSubmission(s) {
  const subRef = doc(db, 'submissions', s.id);
  const uRef = doc(db, 'users', s.userId);
  const sRef = s2048DocRef(s.userId);
  await runTransaction(db, async (tx) => {
    const [subSnap, uSnap, s2048Snap] = await Promise.all([tx.get(subRef), tx.get(uRef), tx.get(sRef)]);
    if (subSnap.exists() && subSnap.data()?.status === 'approved') return;
    tx.update(subRef, { status: 'approved' });
    if (uSnap.exists()) {
      const patch = buildUserRewardPatch(uSnap.data(), s2048Snap, s.points);
      tx.update(uRef, patch);
    }
    tx.set(doc(collection(db, 'pointsLog')), {
      userId: s.userId, delta: s.points, reason: `Mission: ${s.missionTitle}`, createdAt: serverTimestamp(),
    });
  });
}

export const rejectSubmission = (id) => updateDoc(doc(db, 'submissions', id), { status: 'rejected' });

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
   Every gossip longer than three words gives GOSSIP_POINTS; a participant can send as many as they like. */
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

export async function sendGossip(user, rawText, _showName = false, via = null) {
  const text = String(rawText || '').trim().replace(/\s+/g, ' ').slice(0, MAX_GOSSIP_LENGTH);
  const words = countWords(text);
  const fail = (code, message) => Object.assign(new Error(message), { code });
  if (words < GOSSIP_MIN_WORDS) throw fail('short', 'Too short.');
  const gRef = doc(db, 'gossips', await gossipId(user.id, text));
  await runTransaction(db, async (tx) => {
    const uRef = doc(db, 'users', user.id);
    const sRef = s2048DocRef(user.id);
    const [g, u, s2048Snap] = await Promise.all([tx.get(gRef), tx.get(uRef), tx.get(sRef)]);
    if (!u.exists()) throw fail('nouser', 'Account not found.');
    if (g.exists()) throw fail('duplicate', 'Already told.');
    // all gossips are strictly anonymous: no author identity is stored
    tx.set(gRef, { anonymous: true, text, words, points: GOSSIP_POINTS, ...(via ? { via } : {}), createdAt: serverTimestamp() });
    tx.update(uRef, buildUserRewardPatch(u.data(), s2048Snap, GOSSIP_POINTS));
    // generic reason on purpose: the points log is visible to everybody, the gossip itself is not
    tx.set(doc(collection(db, 'pointsLog')), { userId: user.id, delta: GOSSIP_POINTS, reason: 'Gift from Rattie Patty', createdAt: serverTimestamp() });
  });
  return GOSSIP_POINTS;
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
  notifyWebhookUrl: HELP_NOTIFY_WEBHOOK_URL || '',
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
      cb({
        mediaUploadUrl: typeof d.mediaUploadUrl === 'string' ? d.mediaUploadUrl : MEDIA_UPLOAD_URL,
        notifyWebhookUrl: typeof d.notifyWebhookUrl === 'string' ? d.notifyWebhookUrl : (HELP_NOTIFY_WEBHOOK_URL || ''),
        contacts: mergedContacts,
      });
    },
    onErr,
  );

export const saveHubSettings = (patch) =>
  setDoc(doc(db, 'settings', 'hub'), { ...patch, updatedAt: serverTimestamp() }, { merge: true });
