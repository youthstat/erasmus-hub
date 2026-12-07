import {
  collection, doc, addDoc, setDoc, getDoc, getDocs, writeBatch, updateDoc, deleteDoc, onSnapshot, query, where, orderBy,
  runTransaction, serverTimestamp, increment, limit,
} from 'firebase/firestore';
import { db } from './config.js';
import { getKyivParts } from '../utils/kyivTime.js';
import { ADMIN_NOTIFY_EMAIL } from '../config/settings.js';
import { dispatchAdminAlert } from './notify.js';

const list = (s) => s.docs.map((d) => ({ id: d.id, ...d.data() }));
const noop = () => {};
const fail = (code, message) => Object.assign(new Error(message), { code });

export const HEIST_DAILY_CAP = 50;

export function getStealRequestDayKey(req) {
  if (req?.day) return String(req.day);
  const dt = req?.createdAt?.toDate?.();
  return dt ? getKyivParts(dt).dateKey : '';
}

export function computeDailyStealUsed(requests = [], dayKey = getKyivParts().dateKey) {
  return (requests || []).reduce((sum, r) => {
    if (!r) return sum;
    if (r.status !== 'pending' && r.status !== 'approved') return sum;
    if (getStealRequestDayKey(r) !== dayKey) return sum;
    const amt = r.status === 'approved' ? (r.grantedAmount ?? r.amount) : r.amount;
    return sum + Math.max(0, Math.floor(Number(amt) || 0));
  }, 0);
}

export const SEED_HEIST_TASKS = [
  {
    title: 'Group Activity & Photo',
    details: 'Lead an activity for the whole group, take a group photo together, and upload it here as proof!',
    active: true,
  },
  {
    title: 'Invisible Sunglasses Selfie',
    details: 'Take a selfie wearing someone else’s sunglasses or hat without them noticing (or right before they catch you).',
    active: true,
  },
  {
    title: 'International Synchronized Jump',
    details: 'Gather 3 participants from different countries and snap a photo where everyone is mid-air at the same time.',
    active: true,
  },
  {
    title: 'Dramatic Movie Poster Pose',
    details: 'Convince 2 other people to strike the most dramatic Oscar-worthy movie poster pose with you and snap a photo.',
    active: true,
  },
  {
    title: 'Secret High-Five Spy Shot',
    details: 'Take a photo giving a sneaky high-five or handshake to an organizer or facilitator while looking straight at the camera.',
    active: true,
  },
];

/* ---------- subscriptions ---------- */
export const subscribeHeistTasks = (cb, onErr = noop) =>
  onSnapshot(query(collection(db, 'heistTasks'), orderBy('createdAt', 'asc')), (s) => cb(list(s)), onErr);

export const subscribeHeistConfig = (cb, onErr = noop) =>
  onSnapshot(
    doc(db, 'settings', 'heistConfig'),
    () => {
      cb({
        dailyCap: HEIST_DAILY_CAP,
      });
    },
    onErr,
  );

export const setHeistConfig = (patch) =>
  setDoc(
    doc(db, 'settings', 'heistConfig'),
    { ...patch, dailyCap: HEIST_DAILY_CAP, updatedAt: serverTimestamp() },
    { merge: true },
  );

export const subscribeStealRequests = (cb, onErr = noop) =>
  onSnapshot(query(collection(db, 'stealRequests'), orderBy('createdAt', 'desc'), limit(300)), (s) => cb(list(s)), onErr);

export const subscribeMyStealRequests = (thiefId, cb, onErr = noop) =>
  onSnapshot(query(collection(db, 'stealRequests'), where('thiefId', '==', thiefId)), (s) => cb(list(s)), onErr);

export const subscribeMyNotices = (userId, cb, onErr = noop) =>
  onSnapshot(query(collection(db, 'pointNotices'), where('userId', '==', userId), where('seen', '==', false)), (s) => cb(list(s)), onErr);

/* ---------- heist tasks (admin) ---------- */
export const saveHeistTask = (data, id) =>
  id
    ? updateDoc(doc(db, 'heistTasks', id), data)
    : addDoc(collection(db, 'heistTasks'), { ...data, createdAt: serverTimestamp() });

export const removeHeistTask = (id) => deleteDoc(doc(db, 'heistTasks', id));

export const seedHeistTasks = () => Promise.all(SEED_HEIST_TASKS.map((t) => saveHeistTask(t)));

export async function ensureDefaultHeistTasks() {
  const flagRef = doc(db, 'settings', 'heistDefaults');
  const flagSnap = await getDoc(flagRef);
  if (flagSnap.exists() && flagSnap.data()?.groupActivitySeeded) return;
  await setDoc(doc(db, 'heistTasks', 'group_activity_photo'), {
    title: 'Group Activity & Photo',
    details: 'Lead an activity for the whole group, take a group photo together, and upload it here as proof!',
    active: true,
    createdAt: serverTimestamp(),
  }, { merge: true });
  await setDoc(flagRef, { groupActivitySeeded: true }, { merge: true });
}

/* ---------- gift points (instant, anonymous to recipient) ---------- */
export async function giftPoints(senderId, recipientId, rawAmount, rawComment = '') {
  const amount = Math.floor(Number(rawAmount));
  const comment = String(rawComment || '').trim().slice(0, 200);
  if (!senderId || !recipientId) throw fail('invalid', 'Choose a participant first.');
  if (senderId === recipientId) throw fail('self', 'You cannot gift points to yourself!');
  if (!Number.isFinite(amount) || amount <= 0) throw fail('amount', 'Enter a positive number of points.');

  await runTransaction(db, async (tx) => {
    const sRef = doc(db, 'users', senderId);
    const rRef = doc(db, 'users', recipientId);
    const [sSnap, rSnap] = await Promise.all([tx.get(sRef), tx.get(rRef)]);
    if (!sSnap.exists()) throw fail('nouser', 'Your account was not found.');
    if (!rSnap.exists()) throw fail('notarget', 'Recipient account was not found.');
    const senderScore = Number(sSnap.data().score) || 0;
    if (!Number.isFinite(senderScore) || senderScore < amount) {
      throw fail('funds', `You only have ${senderScore === -Infinity ? '-∞' : senderScore} PTS to give.`);
    }

    // Update sender balance silently (no -amount pointsLog so sender never leaks or sees -delta)
    tx.update(sRef, { score: increment(-amount) });
    tx.update(rRef, {
      score: increment(amount),
      lastRattieEvent: { kind: 'gift', amount, at: serverTimestamp() },
    });
    // Generic reason & notice on recipient ONLY: NEVER reveals who sent the gift
    tx.set(doc(collection(db, 'pointsLog')), {
      userId: recipientId,
      delta: amount,
      reason: comment ? `🎁 Secret gift received: “${comment}”` : '🎁 Secret gift received!',
      createdAt: serverTimestamp(),
    });
    tx.set(doc(collection(db, 'pointNotices')), {
      userId: recipientId,
      kind: 'gift',
      amount,
      ...(comment ? { comment } : {}),
      seen: false,
      createdAt: serverTimestamp(),
    });
  });
  return amount;
}

/* ---------- steal points (task proof + admin approval, supports multi-target split) ---------- */
export async function submitStealRequest(
  { thiefId, thiefName, targets, victimId, victimName, amount, taskId, taskTitle, description, photo, comment = '' },
  notifyOptions = {},
) {
  const cleanDesc = String(description || '').trim();
  const cleanComment = String(comment || '').trim().slice(0, 200);
  if (!thiefId) throw fail('invalid', 'Sign in before submitting a heist.');
  if (!photo || !String(photo).startsWith('data:image/')) throw fail('photo', 'Attach a photo proving you completed the task.');
  if (cleanDesc.length < 5) throw fail('desc', 'Describe what you did (at least 5 characters).');
  if (!taskTitle) throw fail('task', 'Select a heist task.');

  const rawTargets = Array.isArray(targets) && targets.length > 0
    ? targets
    : (victimId ? [{ victimId, victimName, amount }] : []);

  const mergedByVictim = new Map();
  for (const t of rawTargets) {
    const vId = String(t?.victimId || '').trim();
    const vName = String(t?.victimName || 'Participant').trim() || 'Participant';
    const amt = Math.floor(Number(t?.amount));
    if (!vId) continue;
    if (vId === thiefId) throw fail('self', 'You cannot rob yourself!');
    if (!Number.isFinite(amt) || amt <= 0) {
      throw fail('amount', `Enter at least 1 PTS for ${vName}.`);
    }
    const prev = mergedByVictim.get(vId);
    mergedByVictim.set(vId, {
      victimId: vId,
      victimName: prev?.victimName || vName,
      amount: (prev?.amount || 0) + amt,
    });
  }

  const cleanTargets = [...mergedByVictim.values()];
  if (cleanTargets.length === 0) throw fail('invalid', 'Choose at least one participant to rob.');

  const totalAmount = cleanTargets.reduce((sum, t) => sum + t.amount, 0);
  if (totalAmount <= 0) throw fail('amount', 'Choose how many points to steal.');

  const todayKey = getKyivParts().dateKey;
  const [myReqSnap, ...victimSnaps] = await Promise.all([
    getDocs(query(collection(db, 'stealRequests'), where('thiefId', '==', thiefId))),
    ...cleanTargets.map((t) => getDoc(doc(db, 'users', t.victimId))),
  ]);

  cleanTargets.forEach((t, idx) => {
    const vSnap = victimSnaps[idx];
    const vData = vSnap?.exists() ? vSnap.data() : null;
    const vScore = vData ? (Number(vData.score) || 0) : 0;
    const resolvedName = vData?.name || t.victimName;
    t.victimName = resolvedName;
    if (!vSnap?.exists() || !Number.isFinite(vScore) || vScore <= 0) {
      throw fail('empty', `${resolvedName} currently has no PTS left to steal.`);
    }
    if (t.amount > vScore) {
      throw fail('exceeds_target', `${resolvedName} only has ${vScore} PTS.`);
    }
  });

  const dailyCap = HEIST_DAILY_CAP;
  const myReqs = list(myReqSnap);
  const usedToday = computeDailyStealUsed(myReqs, todayKey);
  const remaining = Math.max(0, dailyCap - usedToday);
  if (totalAmount > remaining) {
    throw fail(
      'daily_cap',
      remaining <= 0
        ? `You reached today’s ${dailyCap} PTS steal limit. Try again tomorrow!`
        : `You can steal at most ${dailyCap} PTS per day total. Remaining today: ${remaining} PTS.`,
    );
  }

  const primary = cleanTargets[0];
  const summaryVictimName = cleanTargets.length === 1
    ? primary.victimName
    : `${primary.victimName} +${cleanTargets.length - 1} more`;

  await addDoc(collection(db, 'stealRequests'), {
    thiefId,
    thiefName: thiefName || 'Participant',
    victimId: primary.victimId,
    victimName: summaryVictimName,
    targets: cleanTargets,
    amount: totalAmount,
    taskId: taskId || null,
    taskTitle,
    day: todayKey,
    description: cleanDesc.slice(0, 600),
    ...(cleanComment ? { comment: cleanComment } : {}),
    photo,
    status: 'pending',
    createdAt: serverTimestamp(),
  });

  try {
    const pendingSnap = await getDocs(query(collection(db, 'stealRequests'), where('status', '==', 'pending')));
    const pendingCount = Math.max(1, pendingSnap.size);
    const targetBreakdown = cleanTargets.map((t) => `${t.victimName} (-${t.amount})`).join(', ');
    dispatchAdminAlert(
      {
        event: 'heist_pending',
        title: `🕵️ Pending Heist Requests (${pendingCount})`,
        caseNo: `H-${pendingCount}`,
        category: `Rattie Heist · ${taskTitle} (${totalAmount} PTS)`,
        priority: 'urgent',
        from: thiefName || 'Participant',
        message: `${thiefName || 'Participant'} wants to steal ${totalAmount} PTS from ${targetBreakdown}. Task: "${taskTitle}". Proof: "${cleanDesc.slice(0, 200)}". Waiting approval: ${pendingCount}.`,
        adminEmail: ADMIN_NOTIFY_EMAIL,
        createdAt: new Date().toISOString(),
      },
      notifyOptions?.webhookUrl,
    );
  } catch {
    // non-blocking alert
  }
}

export async function approveStealRequest(req) {
  return runTransaction(db, async (tx) => {
    const reqRef = doc(db, 'stealRequests', req.id);
    const tRef = doc(db, 'users', req.thiefId);
    const reqSnap = await tx.get(reqRef);
    if (!reqSnap.exists() || reqSnap.data().status !== 'pending') throw fail('done', 'This heist request was already reviewed.');
    const reqData = reqSnap.data();

    const rawTargets = Array.isArray(reqData.targets) && reqData.targets.length > 0
      ? reqData.targets
      : (reqData.victimId ? [{ victimId: reqData.victimId, victimName: reqData.victimName, amount: reqData.amount }] : []);

    const byVictim = new Map();
    for (const item of rawTargets) {
      const vId = String(item?.victimId || '').trim();
      const amt = Math.max(0, Math.floor(Number(item?.amount) || 0));
      if (!vId || amt <= 0) continue;
      const prev = byVictim.get(vId);
      byVictim.set(vId, {
        victimId: vId,
        victimName: prev?.victimName || item?.victimName || 'Participant',
        amount: (prev?.amount || 0) + amt,
      });
    }
    const targetList = [...byVictim.values()];
    if (targetList.length === 0) throw fail('missing', 'No valid targets found on this heist request.');

    const victimRefs = targetList.map((t) => doc(db, 'users', t.victimId));
    const [tSnap, ...vSnaps] = await Promise.all([tx.get(tRef), ...victimRefs.map((ref) => tx.get(ref))]);
    if (!tSnap.exists()) throw fail('missing', 'Thief account no longer exists.');

    const applied = [];
    let totalStolen = 0;
    targetList.forEach((t, idx) => {
      const vSnap = vSnaps[idx];
      if (!vSnap?.exists()) return;
      const victimScore = Number(vSnap.data().score) || 0;
      const taken = Number.isFinite(victimScore) && victimScore > 0 ? Math.min(t.amount, victimScore) : 0;
      if (taken > 0) {
        applied.push({
          ref: victimRefs[idx],
          victimId: t.victimId,
          victimName: vSnap.data().name || t.victimName || 'Participant',
          amount: taken,
        });
        totalStolen += taken;
      }
    });

    if (totalStolen <= 0) throw fail('empty', 'Selected participant(s) currently have no PTS left to steal.');

    const comment = String(req.comment || reqData.comment || '').trim().slice(0, 200);

    // Update each victim (NO thief name stored anywhere on victim record/notice/log)
    applied.forEach((a) => {
      tx.update(a.ref, {
        score: increment(-a.amount),
        lastRattieEvent: { kind: 'robbed', amount: a.amount, at: serverTimestamp() },
      });
      tx.set(doc(collection(db, 'pointsLog')), {
        userId: a.victimId,
        delta: -a.amount,
        reason: comment ? `🕵️ You were robbed: “${comment}”` : '🕵️ You were robbed!',
        createdAt: serverTimestamp(),
      });
      tx.set(doc(collection(db, 'pointNotices')), {
        userId: a.victimId,
        kind: 'robbed',
        amount: a.amount,
        ...(comment ? { comment } : {}),
        seen: false,
        createdAt: serverTimestamp(),
      });
    });

    // Credit thief silently (no +stolen pointsLog entry so thief stays 100% anonymous and doesn't display +delta)
    tx.update(tRef, { score: increment(totalStolen) });
    if (reqData.thiefId) {
      tx.set(doc(collection(db, 'pointNotices')), {
        userId: reqData.thiefId,
        kind: 'admin',
        amount: totalStolen,
        title: `Rattie heist approved! +${totalStolen} PTS`,
        comment: 'Your heist succeeded — stolen points were added to your balance.',
        seen: false,
        createdAt: serverTimestamp(),
      });
    }

    tx.update(reqRef, {
      status: 'approved',
      grantedAmount: totalStolen,
      grantedTargets: applied.map(({ victimId, victimName, amount }) => ({ victimId, victimName, amount })),
      resolvedAt: serverTimestamp(),
    });
    return totalStolen;
  });
}

export const rejectStealRequest = (id) =>
  updateDoc(doc(db, 'stealRequests', id), { status: 'rejected', resolvedAt: serverTimestamp() });

export const dismissNotice = (id) =>
  updateDoc(doc(db, 'pointNotices', id), { seen: true });

export async function dismissAllMyNotices(userId) {
  if (!userId) return 0;
  const snap = await getDocs(query(collection(db, 'pointNotices'), where('userId', '==', userId), where('seen', '==', false)));
  for (let i = 0; i < snap.docs.length; i += 400) {
    const batch = writeBatch(db);
    snap.docs.slice(i, i + 400).forEach((d) => batch.update(d.ref, { seen: true }));
    await batch.commit();
  }
  return snap.docs.length;
}

