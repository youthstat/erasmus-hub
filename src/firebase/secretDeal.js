import {
  addDoc, collection, deleteDoc, doc, getDoc, getDocs, increment, limit, onSnapshot,
  orderBy, query, runTransaction, serverTimestamp, setDoc, updateDoc, where,
} from 'firebase/firestore';
import { db } from './config.js';
import { buildUserRewardPatch, coinsForPoints, s2048DocRef } from './wallet.js';
import { normalizeUrl } from '../utils/mission.js';
import { dispatchAdminAlert } from './notify.js';
import { ADMIN_NOTIFY_EMAIL } from '../config/settings.js';
import { getTimeZoneParts } from '../utils/kyivTime.js';

const list = (s) => s.docs.map((d) => ({ id: d.id, ...d.data() }));
const noop = () => {};
const fail = (code, message) => Object.assign(new Error(message), { code });

export const SECRET_DEAL_SEND_FEE = 0;
export const SECRET_DEAL_MIN_PRICE = 20;
export const SECRET_DEAL_MAX_PRICE = 100;
export const SECRET_DEAL_COUNTER_MAX_PRICE = 300;
export const SECRET_DEAL_DAILY_LIMIT = 3;

export function todayDealKey() {
  try {
    return getTimeZoneParts().dateKey;
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

export const SECRET_DEAL_MODES = {
  custom: {
    id: 'custom',
    label: 'Simple Deal',
    shortLabel: 'Simple Deal',
    badgeCls: 'bg-[#B89CFF] text-ink',
    summary: 'Write your proposal message and set points (20–100 PTS).',
  },
  barter: {
    id: 'barter',
    label: 'Barter Terms',
    shortLabel: 'Barter',
    badgeCls: 'bg-sun text-ink',
    summary: 'Mutual exchange: describe what you offer and what you ask in return.',
  },
  earn: {
    id: 'earn',
    label: 'Offer a Service (+PTS)',
    shortLabel: 'Earn PTS',
    badgeCls: 'bg-neon text-ink',
    summary: 'Offer something you can do for Organizers to earn +PTS depending on your stake — not guaranteed, depends on your deal.',
  },
  challenge: {
    id: 'challenge',
    label: 'Organizer Dare',
    shortLabel: 'Organizer Dare',
    badgeCls: 'bg-[#FF4B72] text-white',
    summary: 'Dare an organizer (20–100 PTS stake). Deducted 1× only if they fulfill it; if declined, you receive 0 PTS.',
  },
  admin_offer: {
    id: 'admin_offer',
    label: 'Organizer Mission Deal',
    shortLabel: 'From Organizers',
    badgeCls: 'bg-cobalt text-white',
    summary: 'Special deal offered by Organizers — accept and complete it to earn points; declining costs 0 PTS.',
  },
  secret_message: {
    id: 'secret_message',
    label: 'Anonymous Secret Message',
    shortLabel: 'Secret Message',
    badgeCls: 'bg-[#FF94B8] text-ink',
    summary: 'Send a free anonymous personal message to any participant (0 PTS).',
  },
};

export const SECRET_DEAL_TIERS = {
  starter: {
    id: 'starter',
    label: 'Starter · 20–35 PTS',
    badgeCls: 'bg-neon text-ink',
    hint: 'Session help, energizers, candid photos',
  },
  creator: {
    id: 'creator',
    label: 'Creator · 40–70 PTS',
    badgeCls: 'bg-sun text-ink',
    hint: 'All-day Stories, mini-interviews, photo recap',
  },
  high: {
    id: 'high',
    label: 'High Stakes · 75–100 PTS',
    badgeCls: 'bg-[#FF4B72] text-white',
    hint: 'Reels, trend challenge videos, full social posts',
  },
};

export const SECRET_DEAL_STATUS = {
  wait: 'Waiting Reply',
  p2p_counter: 'Waiting for reply',
  raised: 'Counteroffer from Organizers',
  deal: 'Accepted · In Progress',
  proof_pending: 'Proof Notes Under Review',
  reported: 'Reported to Organizers',
  no: 'Declined',
  fold: 'Withdrawn',
  done: 'Completed',
  unread: 'Unread Message',
  read: 'Read',
};

export const SEED_SECRET_DEAL_TASKS = [
  {
    id: 'sd_session_help',
    tier: 'starter',
    title: 'Help Organize a Session',
    details: 'Assist facilitators with room setup, chairs, sound/slides, or materials during a session.',
    suggestedPts: 25,
    proofHint: 'Write which session you helped, when, and which organizer saw it',
    active: true,
  },
  {
    id: 'sd_energizer',
    tier: 'starter',
    title: 'Lead a Group Energizer',
    details: 'Run a 5–10 minute warm-up activity for the group before or between workshops.',
    suggestedPts: 30,
    proofHint: 'Describe the energizer you led and how many joined',
    active: true,
  },
  {
    id: 'sd_all_day_stories',
    tier: 'creator',
    title: 'All-Day Project Stories',
    details: 'Post 4+ engaging Instagram or TikTok Stories throughout the day highlighting sessions and moments.',
    suggestedPts: 50,
    proofHint: 'Write your social handle, what you posted, and link if public',
    active: true,
  },
  {
    id: 'sd_mini_interviews',
    tier: 'creator',
    title: 'Participant Mini-Interviews',
    details: 'Record 2–3 short clips asking participants from different countries about today’s highlights.',
    suggestedPts: 55,
    proofHint: 'Describe who you interviewed and where the clips were shared',
    active: true,
  },
  {
    id: 'sd_project_reel',
    tier: 'high',
    title: 'Film & Publish a Project Reel',
    details: 'Shoot, edit to music, and publish a dynamic Instagram Reel or TikTok capturing the project spirit.',
    suggestedPts: 85,
    proofHint: 'Paste your post link and describe the Reel details in Proof Notes',
    active: true,
  },
  {
    id: 'sd_trend_video',
    tier: 'high',
    title: 'Group Trend Challenge Video',
    details: 'Gather participants to film a trending TikTok/Reels challenge video about the project and publish it.',
    suggestedPts: 100,
    proofHint: 'Include link, participants tagged, and description in Proof Notes',
    active: true,
  },
];

/* ---------- subscriptions ---------- */
export const subscribeSecretDealTasks = (cb, onErr = noop) =>
  onSnapshot(query(collection(db, 'secretDealTasks'), orderBy('suggestedPts', 'asc')), (s) => cb(list(s)), onErr);

export const subscribeAllSecretDeals = (cb, onErr = noop) =>
  onSnapshot(query(collection(db, 'secretDeals'), orderBy('createdAt', 'desc'), limit(250)), (s) => cb(list(s)), onErr);

export const subscribeMySecretDeals = (userId, cb, onErr = noop) => {
  if (!userId) {
    cb([]);
    return () => {};
  }
  return onSnapshot(
    query(collection(db, 'secretDeals'), where('userId', '==', userId)),
    (s) => {
      const rows = list(s).sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
      cb(rows);
    },
    onErr,
  );
};

export const subscribeIncomingSecretDeals = (userId, cb, onErr = noop) => {
  if (!userId) {
    cb([]);
    return () => {};
  }
  return onSnapshot(
    query(collection(db, 'secretDeals'), where('targetUserId', '==', userId)),
    (s) => {
      const rows = list(s).sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
      cb(rows);
    },
    onErr,
  );
};

/* ---------- seed & admin task management ---------- */
export async function ensureSecretDealTasksSeeded() {
  const flagRef = doc(db, 'settings', 'secretDealDefaults');
  const flagSnap = await getDoc(flagRef);
  if (flagSnap.exists() && flagSnap.data()?.seeded) return;

  const existing = await getDocs(collection(db, 'secretDealTasks'));
  if (existing.empty) {
    await Promise.all(
      SEED_SECRET_DEAL_TASKS.map((t) =>
        setDoc(doc(db, 'secretDealTasks', t.id), {
          tier: t.tier,
          title: t.title,
          details: t.details,
          suggestedPts: t.suggestedPts,
          proofHint: t.proofHint,
          active: t.active !== false,
          createdAt: serverTimestamp(),
        }, { merge: true }),
      ),
    );
  }
  await setDoc(flagRef, { seeded: true, updatedAt: serverTimestamp() }, { merge: true });
}

export async function saveSecretDealTask(data, id = null) {
  const title = String(data?.title || '').trim().slice(0, 90);
  const details = String(data?.details || '').trim().slice(0, 360);
  const proofHint = String(data?.proofHint || '').trim().slice(0, 140);
  const tier = SECRET_DEAL_TIERS[data?.tier] ? data.tier : 'creator';
  const suggestedPts = Math.min(SECRET_DEAL_MAX_PRICE, Math.max(SECRET_DEAL_MIN_PRICE, Math.round(Number(data?.suggestedPts) || 40)));
  if (title.length < 3) throw fail('title', 'Enter a task title (at least 3 characters).');
  if (details.length < 5) throw fail('details', 'Describe the task idea.');

  const payload = {
    tier,
    title,
    details,
    suggestedPts,
    proofHint: proofHint || 'Write full proof details in your Completion Notes',
    active: data?.active !== false,
    updatedAt: serverTimestamp(),
  };

  if (id) {
    await updateDoc(doc(db, 'secretDealTasks', id), payload);
  } else {
    await addDoc(collection(db, 'secretDealTasks'), {
      ...payload,
      createdAt: serverTimestamp(),
    });
  }
}

export const deleteSecretDealTask = (id) => deleteDoc(doc(db, 'secretDealTasks', id));

export async function resetSecretDealTasksToSeed() {
  await Promise.all(
    SEED_SECRET_DEAL_TASKS.map((t) =>
      setDoc(doc(db, 'secretDealTasks', t.id), {
        tier: t.tier,
        title: t.title,
        details: t.details,
        suggestedPts: t.suggestedPts,
        proofHint: t.proofHint,
        active: true,
        updatedAt: serverTimestamp(),
      }, { merge: true }),
    ),
  );
}

/* ---------- participant sends proposal (FREE to send; points settle on final agreement) ---------- */
export async function createSecretDeal({
  userId,
  userName,
  targetType = 'participant', // 'participant' | 'admin'
  targetUserId = null,
  targetUserName = '',
  anonymous = false,
  mode = 'custom',
  taskId = null,
  taskTitle = '',
  targetOrganizer = '',
  give = '',
  want = '',
  notes = '',
  price = SECRET_DEAL_MIN_PRICE,
  pointsDirection = 'spend', // 'earn' | 'spend' | 'none'
}) {
  if (!userId) throw fail('auth', 'Sign in first to send a Secret Deal.');

  const cleanTargetType = targetType === 'admin' ? 'admin' : 'participant';
  const cleanMode = cleanTargetType === 'participant'
    ? (['barter', 'custom'].includes(mode) ? mode : 'custom')
    : (['earn', 'challenge', 'barter', 'custom'].includes(mode) ? mode : 'custom');

  const cleanTitle = String(taskTitle || '').trim().slice(0, 100);
  const cleanOrganizer = String(targetOrganizer || '').trim().slice(0, 60);
  const cleanGive = String(give || '').trim().slice(0, 500);
  const cleanWant = String(want || '').trim().slice(0, 500);
  const cleanNotes = String(notes || '').trim().slice(0, 800);
  const rawPrice = Math.round(Number(price) || 0);
  const cleanUserName = String(userName || 'Participant').trim().slice(0, 60);
  const cleanTargetUserName = String(targetUserName || '').trim().slice(0, 60);
  const isAnonymous = cleanTargetType === 'participant' ? Boolean(anonymous) : false;

  // With Organizers: regular proposals/services only ADD points (+PTS), NEVER deduct from participant.
  // Only Organizer Dare ('challenge') stakes participant's points (1x on fulfillment).
  const resolvedDirection = cleanTargetType === 'participant'
    ? 'spend'
    : cleanMode === 'challenge'
      ? 'spend'
      : cleanMode === 'barter' && pointsDirection === 'none'
        ? 'none'
        : 'earn';

  if (resolvedDirection !== 'none') {
    if (rawPrice < SECRET_DEAL_MIN_PRICE || rawPrice > SECRET_DEAL_MAX_PRICE) {
      throw fail(
        'price',
        `Proposed points must be between ${SECRET_DEAL_MIN_PRICE} and ${SECRET_DEAL_MAX_PRICE} PTS.`,
      );
    }
  }

  const cleanPrice = resolvedDirection === 'none'
    ? 0
    : Math.min(SECRET_DEAL_MAX_PRICE, Math.max(SECRET_DEAL_MIN_PRICE, rawPrice));

  if (cleanTargetType === 'participant') {
    if (!targetUserId) throw fail('target', 'Choose who you are sending this deal to.');
    if (targetUserId === userId) throw fail('target', 'Pick another participant or Facilitators / Organizers.');
    if (cleanMode === 'barter') {
      if (cleanGive.length < 3 || cleanWant.length < 3) {
        throw fail('terms', 'Fill in both what you offer and what you ask in return.');
      }
    } else if (cleanGive.length < 4 && cleanTitle.length < 4) {
      throw fail('terms', 'Write your proposal message.');
    }
  } else if (cleanMode === 'challenge') {
    if (cleanOrganizer.length < 2) throw fail('org', 'Enter the name of the facilitator/organizer for your dare.');
    if (cleanWant.length < 4 && cleanNotes.length < 4) {
      throw fail('task', 'Describe your dare/request for the organizer.');
    }
  } else if (cleanMode === 'barter') {
    if (cleanGive.length < 3 || cleanWant.length < 3) {
      throw fail('terms', 'Fill in both what you commit and what you ask in return.');
    }
  } else if (cleanGive.length < 4 && cleanTitle.length < 4) {
    throw fail('terms', 'Write your proposal message.');
  }

  // Daily limit check (max 3 deals or secret messages per participant per day combined)
  const dayKey = todayDealKey();
  const mineSnap = await getDocs(query(collection(db, 'secretDeals'), where('userId', '==', userId)));
  const sentToday = mineSnap.docs.filter((docSnap) => docSnap.data()?.dayKey === dayKey).length;
  if (sentToday >= SECRET_DEAL_DAILY_LIMIT) {
    throw fail('limit', `Daily limit reached: you can send up to ${SECRET_DEAL_DAILY_LIMIT} deals or secret messages per day.`);
  }

  const dealRef = doc(collection(db, 'secretDeals'));

  await runTransaction(db, async (tx) => {
    const uRef = doc(db, 'users', userId);
    const uSnap = await tx.get(uRef);
    if (!uSnap.exists()) throw fail('user', 'Participant account not found.');

    const currentScore = Number(uSnap.data()?.score) || 0;
    // Check sender has enough balance if sending a P2P offer or Organizer Dare,
    // without deducting anything upfront (settled only upon final agreement).
    if (resolvedDirection === 'spend' && currentScore < cleanPrice) {
      throw fail(
        'balance',
        `You need at least ${cleanPrice} PTS to propose this deal (you currently have ${currentScore} PTS).`,
      );
    }

    let verifiedTargetName = cleanTargetUserName;
    if (cleanTargetType === 'participant') {
      const tSnap = await tx.get(doc(db, 'users', targetUserId));
      if (!tSnap.exists()) throw fail('target', 'Selected participant account was not found.');
      verifiedTargetName = String(tSnap.data()?.name || cleanTargetUserName || 'Participant').slice(0, 60);
    }

    const headline = cleanTitle || (
      cleanTargetType === 'participant'
        ? (cleanGive ? cleanGive.slice(0, 60) : `Offer for ${verifiedTargetName}`)
        : SECRET_DEAL_MODES[cleanMode].label
    );

    tx.set(dealRef, {
      userId,
      userName: cleanUserName,
      targetType: cleanTargetType,
      targetUserId: cleanTargetType === 'participant' ? targetUserId : null,
      targetUserName: cleanTargetType === 'participant' ? verifiedTargetName : 'Facilitators / Organizers',
      anonymous: isAnonymous,
      issuedByAdmin: false,
      mode: cleanMode,
      cardKey: 'flip',
      cardName: cleanTargetType === 'participant' ? 'Player Deal' : SECRET_DEAL_MODES[cleanMode].shortLabel,
      cardPts: cleanPrice,
      taskId: taskId || null,
      taskTitle: headline,
      targetOrganizer: cleanOrganizer,
      give: cleanGive,
      want: cleanWant,
      notes: cleanNotes,
      price: cleanPrice,
      heldPoints: 0,
      pointsDirection: resolvedDirection,
      feePaid: 0,
      counterBy: '',
      counterPrice: null,
      counterTerms: '',
      dayKey,
      status: 'wait',
      reply: '',
      adminNote: '',
      reportReason: '',
      reportedById: '',
      reportedByName: '',
      proofPhoto: '',
      proofLink: '',
      proofNote: '',
      proofRejectReason: '',
      lost: false,
      finalDelta: 0,
      result: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    if (cleanTargetType === 'participant' && targetUserId) {
      const fromText = isAnonymous ? 'An anonymous participant' : cleanUserName;
      tx.set(doc(collection(db, 'pointNotices')), {
        userId: targetUserId,
        kind: 'secret_deal',
        dealId: dealRef.id,
        tab: 'incoming',
        amount: cleanPrice,
        title: `New Secret Deal Offer (+${cleanPrice} PTS)`,
        comment: `${fromText} offered you ${cleanPrice} PTS: "${headline}".`,
        seen: false,
        createdAt: serverTimestamp(),
      });
    }
  });

  if (cleanTargetType === 'admin') {
    dispatchAdminAlert({
      event: 'secret_deal',
      title: `🃏 Rattie's Secret (${SECRET_DEAL_MODES[cleanMode]?.shortLabel || cleanMode}) · ${cleanPrice} PTS`,
      caseNo: 'DEAL',
      category: "Rattie's Secret",
      priority: 'normal',
      from: cleanUserName,
      message: `${cleanUserName} sent a ${SECRET_DEAL_MODES[cleanMode]?.label || 'proposal'}: "${cleanTitle || cleanWant || cleanGive || 'Secret Deal'}" (${cleanPrice} PTS).`,
      adminEmail: ADMIN_NOTIFY_EMAIL,
      createdAt: new Date().toISOString(),
    });
  }

  return dealRef.id;
}

/* ---------- free anonymous personal secret message (0 PTS, no name revealed) ---------- */
export async function sendSecretMessage({
  userId,
  userName,
  targetUserId,
  targetUserName = '',
  subject = '',
  message = '',
}) {
  if (!userId) throw fail('auth', 'Sign in first to send a Secret Message.');
  if (!targetUserId) throw fail('target', 'Choose who you want to send this message to.');
  if (targetUserId === userId) throw fail('target', 'Choose another participant.');

  const cleanSubject = String(subject || '').trim().slice(0, 80);
  const cleanMessage = String(message || '').trim().slice(0, 800);
  if (cleanMessage.length < 2) {
    throw fail('message', 'Write your secret message (at least 2 characters).');
  }

  const cleanUserName = String(userName || 'Participant').trim().slice(0, 60);
  const cleanTargetName = String(targetUserName || '').trim().slice(0, 60);
  const dayKey = todayDealKey();

  // Shared daily limit check (max 3 deals or secret messages per participant per day combined)
  const mineSnap = await getDocs(query(collection(db, 'secretDeals'), where('userId', '==', userId)));
  const sentToday = mineSnap.docs.filter((docSnap) => docSnap.data()?.dayKey === dayKey).length;
  if (sentToday >= SECRET_DEAL_DAILY_LIMIT) {
    throw fail('limit', `Daily limit reached: you can send up to ${SECRET_DEAL_DAILY_LIMIT} deals or secret messages per day.`);
  }

  const msgRef = doc(collection(db, 'secretDeals'));

  await runTransaction(db, async (tx) => {
    const [uSnap, tSnap] = await Promise.all([
      tx.get(doc(db, 'users', userId)),
      tx.get(doc(db, 'users', targetUserId)),
    ]);
    if (!uSnap.exists()) throw fail('user', 'Participant account not found.');
    if (!tSnap.exists()) throw fail('target', 'Selected participant account was not found.');

    const verifiedTargetName = String(tSnap.data()?.name || cleanTargetName || 'Participant').slice(0, 60);
    const headline = cleanSubject || 'Anonymous Secret Message';

    tx.set(msgRef, {
      userId,
      userName: cleanUserName,
      targetType: 'participant',
      targetUserId,
      targetUserName: verifiedTargetName,
      anonymous: true,
      issuedByAdmin: false,
      kind: 'secret_message',
      mode: 'secret_message',
      cardKey: 'message',
      cardName: 'Secret Message',
      cardPts: 0,
      taskId: null,
      taskTitle: headline,
      targetOrganizer: '',
      give: cleanMessage,
      want: '',
      notes: '',
      price: 0,
      heldPoints: 0,
      pointsDirection: 'none',
      feePaid: 0,
      counterBy: '',
      counterPrice: null,
      counterTerms: '',
      dayKey,
      status: 'unread',
      reply: '',
      adminNote: '',
      reportReason: '',
      reportedById: '',
      reportedByName: '',
      proofPhoto: '',
      proofLink: '',
      proofNote: '',
      proofRejectReason: '',
      lost: false,
      finalDelta: 0,
      result: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    tx.set(doc(collection(db, 'pointNotices')), {
      userId: targetUserId,
      kind: 'secret_message',
      dealId: msgRef.id,
      tab: 'incoming',
      amount: 0,
      title: '💌 New Secret Message',
      comment: `Anonymous message: "${cleanMessage.slice(0, 140)}${cleanMessage.length > 140 ? '…' : ''}"`,
      seen: false,
      createdAt: serverTimestamp(),
    });
  });

  return msgRef.id;
}

export async function markSecretMessageRead(messageId, recipientId) {
  if (!messageId || !recipientId) return;
  const ref = doc(db, 'secretDeals', messageId);
  await runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists()) return;
    const cur = snap.data();
    if (cur.targetUserId !== recipientId || cur.mode !== 'secret_message') return;
    if (cur.status !== 'unread') return;
    tx.update(ref, {
      status: 'read',
      readAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  });

  try {
    const noticesSnap = await getDocs(
      query(collection(db, 'pointNotices'), where('userId', '==', recipientId)),
    );
    await Promise.all(
      noticesSnap.docs
        .filter((d) => d.data()?.dealId === messageId)
        .map((d) => deleteDoc(d.ref)),
    );
  } catch {
    // Non-critical notice cleanup
  }
}

/* ---------- admin sends a deal to all or selected participants ---------- */
export async function sendAdminSecretDeal({
  targetUserIds = [],
  sendToAll = false,
  allUsers = [],
  title = '',
  description = '',
  rewardPts = 30,
}) {
  const cleanTitle = String(title || '').trim().slice(0, 100);
  const cleanDesc = String(description || '').trim().slice(0, 600);
  const cleanReward = Math.min(300, Math.max(5, Math.round(Number(rewardPts) || 0)));

  if (cleanTitle.length < 3) throw fail('title', 'Enter a deal title (at least 3 characters).');
  if (cleanDesc.length < 4) throw fail('desc', 'Describe what participants need to do.');

  const targets = sendToAll
    ? (allUsers || []).filter((u) => u?.id)
    : (allUsers || []).filter((u) => u?.id && targetUserIds.includes(u.id));

  if (targets.length === 0) throw fail('targets', 'Select at least one participant to receive this deal.');

  const dayKey = todayDealKey();
  const createdIds = await Promise.all(
    targets.map(async (u) => {
      const dealRef = await addDoc(collection(db, 'secretDeals'), {
        userId: 'ADMIN',
        userName: 'Organizers',
        targetType: 'participant',
        targetUserId: u.id,
        targetUserName: String(u.name || 'Participant').slice(0, 60),
        anonymous: false,
        issuedByAdmin: true,
        mode: 'admin_offer',
        cardKey: 'admin',
        cardName: 'From Organizers',
        cardPts: cleanReward,
        taskId: null,
        taskTitle: cleanTitle,
        targetOrganizer: 'Organizers',
        give: cleanDesc,
        want: `Complete this deal & submit confirmation to earn +${cleanReward} PTS (declining costs 0 PTS).`,
        notes: '',
        price: cleanReward,
        heldPoints: 0,
        pointsDirection: 'earn',
        feePaid: 0,
        counterBy: '',
        counterPrice: null,
        counterTerms: '',
        dayKey,
        status: 'wait',
        reply: '',
        adminNote: '',
        reportReason: '',
        reportedById: '',
        reportedByName: '',
        proofPhoto: '',
        proofLink: '',
        proofNote: '',
        proofRejectReason: '',
        lost: false,
        finalDelta: 0,
        result: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      await addDoc(collection(db, 'pointNotices'), {
        userId: u.id,
        kind: 'secret_deal',
        dealId: dealRef.id,
        tab: 'incoming',
        amount: cleanReward,
        title: `Deal Offer from Organizers (+${cleanReward} PTS)`,
        comment: `"${cleanTitle}" — Accept & complete it to earn +${cleanReward} PTS! Declining costs 0 PTS.`,
        seen: false,
        createdAt: serverTimestamp(),
      });

      return dealRef.id;
    }),
  );

  return createdIds.length;
}

/* ---------- recipient participant actions (P2P deals, Counteroffer, Report & Admin-sent deals) ---------- */
export async function respondP2PSecretDeal(
  dealId,
  recipientId,
  { action, note = '', counterPrice = null, counterTerms = '' },
) {
  if (!dealId || !recipientId) throw fail('invalid', 'Missing deal details.');
  if (!['accept', 'decline', 'counter', 'report'].includes(action)) throw fail('action', 'Invalid response action.');

  const cleanNote = String(note || '').trim().slice(0, 600);
  const cleanCounterTerms = String(counterTerms || '').trim().slice(0, 500);
  if (action === 'report' && cleanNote.length < 5) {
    throw fail('reason', 'Please briefly explain why this proposal felt disrespectful or made you uncomfortable.');
  }

  await runTransaction(db, async (tx) => {
    const ref = doc(db, 'secretDeals', dealId);
    const snap = await tx.get(ref);
    if (!snap.exists()) throw fail('missing', 'Secret deal not found.');
    const cur = snap.data();

    if (cur.targetType !== 'participant' || cur.targetUserId !== recipientId) {
      throw fail('forbidden', 'This item is not addressed to you.');
    }
    const isMessageReport = cur.mode === 'secret_message' && action === 'report' && (cur.status === 'unread' || cur.status === 'read');
    if (cur.status !== 'wait' && !isMessageReport) {
      throw fail('state', 'This deal has already been answered.');
    }

    const recRef = doc(db, 'users', recipientId);
    const recS2048Ref = s2048DocRef(recipientId);
    const [recSnap, recS2048Snap] = await Promise.all([tx.get(recRef), tx.get(recS2048Ref)]);
    if (!recSnap.exists()) throw fail('recipient', 'Your account was not found.');

    const recipientName = String(recSnap.data()?.name || cur.targetUserName || 'Participant').slice(0, 60);
    const offer = Math.max(1, Math.round(Number(cur.price) || 1));

    // Branch A: Admin-issued deal offer to participant
    if (cur.issuedByAdmin) {
      if (action === 'accept') {
        tx.update(ref, {
          status: 'deal',
          lost: false,
          reply: cleanNote,
          result: `Accepted by ${recipientName}! Complete the task & submit your completion note to receive +${offer} PTS.`,
          updatedAt: serverTimestamp(),
        });
        return;
      }
      if (action === 'decline') {
        tx.update(ref, {
          status: 'no',
          lost: false,
          finalDelta: 0,
          reply: cleanNote,
          result: `Declined by ${recipientName} — 0 PTS deducted.`,
          updatedAt: serverTimestamp(),
        });
        return;
      }
      throw fail('action', 'Counteroffer and report apply only to participant deals.');
    }

    // Branch B: Participant-to-Participant deal
    const senderRef = doc(db, 'users', cur.userId);
    const senderSnap = await tx.get(senderRef);
    if (!senderSnap.exists()) throw fail('sender', 'Sender account no longer exists.');

    const senderName = String(cur.userName || senderSnap.data()?.name || 'Participant').slice(0, 60);
    const senderScore = Number(senderSnap.data()?.score) || 0;
    const heldPts = Math.max(0, Math.round(Number(cur.heldPoints) || 0));

    if (action === 'counter') {
      const rawNext = counterPrice === null || counterPrice === undefined || counterPrice === ''
        ? offer
        : Math.round(Number(counterPrice) || 0);
      if (rawNext < SECRET_DEAL_MIN_PRICE || rawNext > SECRET_DEAL_COUNTER_MAX_PRICE) {
        throw fail(
          'price',
          `Counteroffer points must be between ${SECRET_DEAL_MIN_PRICE} and ${SECRET_DEAL_COUNTER_MAX_PRICE} PTS.`,
        );
      }
      if (rawNext <= offer && cleanCounterTerms.length < 3) {
        throw fail('counter', 'Increase the points offer or write new/expanded conditions for the sender.');
      }

      // Nothing is deducted from either participant during counteroffer negotiation.
      tx.update(ref, {
        status: 'p2p_counter',
        counterBy: 'recipient',
        counterPrice: rawNext,
        counterTerms: cleanCounterTerms,
        reply: cleanCounterTerms || `Changed terms to ${rawNext} PTS`,
        updatedAt: serverTimestamp(),
      });
      tx.set(doc(collection(db, 'pointNotices')), {
        userId: cur.userId,
        kind: 'secret_deal',
        dealId,
        tab: 'sent',
        amount: rawNext,
        title: `${recipientName} suggested new terms (${rawNext} PTS)`,
        comment: cleanCounterTerms
          ? `New terms: "${cleanCounterTerms}" (${rawNext} PTS). Agree or decline in Sent Deals.`
          : `${recipientName} asked for ${rawNext} PTS instead of ${offer} PTS. Open Sent Deals to agree or decline.`,
        seen: false,
        createdAt: serverTimestamp(),
      });
      return;
    }

    if (action === 'accept') {
      const toDeductFromSender = Math.max(0, offer - heldPts);
      if (senderScore < toDeductFromSender) {
        throw fail('balance', `${senderName} no longer has enough points (${senderScore} PTS) for this ${offer} PTS deal.`);
      }
      const coins = coinsForPoints(offer);
      if (toDeductFromSender > 0) {
        tx.update(senderRef, { score: increment(-toDeductFromSender) });
        tx.set(doc(collection(db, 'pointsLog')), {
          userId: cur.userId,
          delta: -toDeductFromSender,
          reason: `Rattie's Secret Deal · Paid ${recipientName} on final agreement`,
          createdAt: serverTimestamp(),
        });
      }
      tx.update(recRef, buildUserRewardPatch(recSnap.data(), recS2048Snap, offer, coins));
      tx.set(doc(collection(db, 'pointsLog')), {
        userId: recipientId,
        delta: offer,
        coinsDelta: coins,
        reason: `Rattie's Secret Deal · Accepted deal${cur.anonymous ? '' : ` from ${senderName}`}`,
        createdAt: serverTimestamp(),
      });
      tx.set(doc(collection(db, 'pointNotices')), {
        userId: cur.userId,
        kind: 'admin',
        amount: -toDeductFromSender,
        title: `${recipientName} accepted your Secret Deal!`,
        comment: `${recipientName} accepted "${cur.taskTitle || 'your deal'}" — ${offer} PTS transferred from your balance.`,
        seen: false,
        createdAt: serverTimestamp(),
      });
      tx.update(ref, {
        status: 'done',
        lost: false,
        heldPoints: 0,
        finalDelta: offer,
        reply: cleanNote,
        result: `Agreed by both! ${offer} PTS & +${coins} Coins transferred from ${cur.anonymous ? 'sender' : senderName} to ${recipientName}.`,
        updatedAt: serverTimestamp(),
      });
      return;
    }

    if (action === 'decline') {
      if (heldPts > 0) {
        tx.update(senderRef, { score: increment(heldPts) });
        tx.set(doc(collection(db, 'pointsLog')), {
          userId: cur.userId,
          delta: heldPts,
          reason: `Rattie's Secret Deal · Offer returned (${recipientName} declined)`,
          createdAt: serverTimestamp(),
        });
      }
      tx.set(doc(collection(db, 'pointNotices')), {
        userId: cur.userId,
        kind: 'admin',
        amount: heldPts,
        title: 'Secret Deal Declined (0 PTS lost)',
        comment: `${recipientName} declined "${cur.taskTitle || 'your deal'}". No points were taken.`,
        seen: false,
        createdAt: serverTimestamp(),
      });
      tx.update(ref, {
        status: 'no',
        lost: false,
        heldPoints: 0,
        finalDelta: 0,
        reply: cleanNote,
        result: `Declined by ${recipientName} — 0 PTS deducted.`,
        updatedAt: serverTimestamp(),
      });
      return;
    }

    // action === 'report': forward full message, sender, recipient & points to Organizers.
    tx.set(doc(collection(db, 'pointNotices')), {
      userId: cur.userId,
      kind: 'admin',
      amount: 0,
      title: 'Secret Deal Flagged for Review',
      comment: 'Your proposal was reported to Organizers for respectful conduct review.',
      seen: false,
      createdAt: serverTimestamp(),
    });
    tx.update(ref, {
      status: 'reported',
      lost: true,
      reportReason: cleanNote,
      reportedById: recipientId,
      reportedByName: recipientName,
      reportedAt: serverTimestamp(),
      result: `Reported to Organizers by ${recipientName}. Pending Admin review.`,
      updatedAt: serverTimestamp(),
    });
  });

  if (action === 'report') {
    dispatchAdminAlert({
      event: 'secret_deal',
      title: '⚑ Reported in Rattie\'s Secret',
      caseNo: 'REPORT',
      category: "Rattie's Secret · Conduct Report",
      priority: 'urgent',
      from: 'Participant Report',
      message: `A message or deal was flagged for organizer review: "${cleanNote}". Open Admin → Rattie's Secret to review.`,
      adminEmail: ADMIN_NOTIFY_EMAIL,
      createdAt: new Date().toISOString(),
    });
  }
}

/* ---------- original sender accepts or declines a P2P counteroffer ("перебити угоду") ---------- */
export async function finalizeP2PCounteroffer(dealId, senderId, { accept, note = '' }) {
  if (!dealId || !senderId) throw fail('invalid', 'Missing deal details.');
  const cleanNote = String(note || '').trim().slice(0, 400);

  await runTransaction(db, async (tx) => {
    const ref = doc(db, 'secretDeals', dealId);
    const snap = await tx.get(ref);
    if (!snap.exists()) throw fail('missing', 'Deal not found.');
    const cur = snap.data();

    if (cur.userId !== senderId) throw fail('forbidden', 'Only the original sender can respond to this counteroffer.');
    if (cur.status !== 'p2p_counter') throw fail('state', 'No active counteroffer on this deal.');

    const senderRef = doc(db, 'users', senderId);
    const recRef = doc(db, 'users', cur.targetUserId);
    const recS2048Ref = s2048DocRef(cur.targetUserId);
    const [senderSnap, recSnap, recS2048Snap] = await Promise.all([
      tx.get(senderRef),
      tx.get(recRef),
      tx.get(recS2048Ref),
    ]);
    if (!senderSnap.exists()) throw fail('sender', 'Your account was not found.');

    const senderName = String(cur.userName || senderSnap.data()?.name || 'Participant').slice(0, 60);
    const recipientName = String(recSnap.exists() ? recSnap.data()?.name : cur.targetUserName || 'Participant').slice(0, 60);
    const heldPts = Math.max(0, Math.round(Number(cur.heldPoints) || 0));

    if (!accept) {
      if (heldPts > 0) {
        tx.update(senderRef, { score: increment(heldPts) });
        tx.set(doc(collection(db, 'pointsLog')), {
          userId: senderId,
          delta: heldPts,
          reason: 'Rattie\'s Secret Deal · Held points returned on counteroffer decline',
          createdAt: serverTimestamp(),
        });
      }
      if (cur.targetUserId) {
        tx.set(doc(collection(db, 'pointNotices')), {
          userId: cur.targetUserId,
          kind: 'admin',
          amount: 0,
          title: 'Counteroffer closed (0 PTS)',
          comment: `${cur.anonymous ? 'Sender' : senderName} declined the counteroffer for "${cur.taskTitle || 'Secret Deal'}".`,
          seen: false,
          createdAt: serverTimestamp(),
        });
      }
      tx.update(ref, {
        status: 'no',
        lost: false,
        heldPoints: 0,
        finalDelta: 0,
        result: `Counteroffer declined by ${cur.anonymous ? 'sender' : senderName} — 0 PTS deducted.`,
        updatedAt: serverTimestamp(),
      });
      return;
    }

    if (!recSnap.exists()) throw fail('recipient', 'Recipient account no longer exists.');
    const agreedPrice = Math.max(1, Math.round(Number(cur.counterPrice || cur.price) || 1));
    const senderScore = Number(senderSnap.data()?.score) || 0;
    const toDeduct = Math.max(0, agreedPrice - heldPts);
    const excessRefund = Math.max(0, heldPts - agreedPrice);

    if (senderScore < toDeduct) {
      throw fail('balance', `You need ${toDeduct} PTS to accept the ${agreedPrice} PTS counteroffer (balance: ${senderScore} PTS).`);
    }

    if (toDeduct > 0) {
      tx.update(senderRef, { score: increment(-toDeduct) });
      tx.set(doc(collection(db, 'pointsLog')), {
        userId: senderId,
        delta: -toDeduct,
        reason: `Rattie's Secret Deal · Final agreement paid to ${recipientName}`,
        createdAt: serverTimestamp(),
      });
    } else if (excessRefund > 0) {
      tx.update(senderRef, { score: increment(excessRefund) });
    }

    const coins = coinsForPoints(agreedPrice);
    tx.update(recRef, buildUserRewardPatch(recSnap.data(), recS2048Snap, agreedPrice, coins));
    tx.set(doc(collection(db, 'pointsLog')), {
      userId: cur.targetUserId,
      delta: agreedPrice,
      coinsDelta: coins,
      reason: `Rattie's Secret Deal · Final counteroffer agreed${cur.anonymous ? '' : ` with ${senderName}`}`,
      createdAt: serverTimestamp(),
    });
    tx.set(doc(collection(db, 'pointNotices')), {
      userId: cur.targetUserId,
      kind: 'admin',
      amount: agreedPrice,
      coinsDelta: coins,
      title: `Secret Deal finalized (+${agreedPrice} PTS)!`,
      comment: `${cur.anonymous ? 'The sender' : senderName} agreed to your counteroffer (${agreedPrice} PTS)${cur.counterTerms ? `: "${cur.counterTerms}"` : '.'}`,
      seen: false,
      createdAt: serverTimestamp(),
    });

    tx.update(ref, {
      status: 'done',
      price: agreedPrice,
      want: cur.counterTerms || cur.want,
      heldPoints: 0,
      lost: false,
      finalDelta: agreedPrice,
      reply: cleanNote || cur.reply,
      result: `Final deal agreed! −${agreedPrice} PTS from ${cur.anonymous ? 'sender' : senderName} → +${agreedPrice} PTS & +${coins} Coins to ${recipientName}.`,
      updatedAt: serverTimestamp(),
    });
  });
}

/* ---------- organizer settlement of reported proposals ---------- */
export async function resolveReportedSecretDeal(dealId, { extraPenalty = 0, returnStake = false, adminNote = '' }) {
  if (!dealId) throw fail('id', 'Missing deal ID.');
  const cleanNote = String(adminNote || '').trim().slice(0, 500);
  const extra = Math.min(500, Math.max(0, Math.round(Number(extraPenalty) || 0)));

  await runTransaction(db, async (tx) => {
    const ref = doc(db, 'secretDeals', dealId);
    const snap = await tx.get(ref);
    if (!snap.exists()) throw fail('missing', 'Deal not found.');
    const cur = snap.data();
    if (cur.status !== 'reported') throw fail('state', 'This report is already resolved.');

    const heldPts = Math.max(0, Math.round(Number(cur.heldPoints) || 0));

    if (cur.userId && cur.userId !== 'ADMIN') {
      const uRef = doc(db, 'users', cur.userId);
      const uSnap = await tx.get(uRef);
      if (uSnap.exists()) {
        if (returnStake && heldPts > 0) {
          tx.update(uRef, { score: increment(heldPts) });
          tx.set(doc(collection(db, 'pointsLog')), {
            userId: cur.userId,
            delta: heldPts,
            reason: 'Rattie\'s Secret Deal · Held points returned after Organizer review',
            createdAt: serverTimestamp(),
          });
        } else if (extra > 0) {
          tx.update(uRef, { score: increment(-extra) });
          tx.set(doc(collection(db, 'pointsLog')), {
            userId: cur.userId,
            delta: -extra,
            reason: 'Rattie\'s Secret Deal · Organizer penalty for reported proposal',
            createdAt: serverTimestamp(),
          });
          tx.set(doc(collection(db, 'pointNotices')), {
            userId: cur.userId,
            kind: 'admin',
            amount: -extra,
            title: `Organizer Penalty (−${extra} PTS)`,
            comment: cleanNote || 'Organizers reviewed the reported Secret Deal and deducted penalty points.',
            seen: false,
            createdAt: serverTimestamp(),
          });
        }
      }
    }

    const totalDeducted = returnStake ? 0 : heldPts + extra;
    tx.update(ref, {
      status: 'done',
      lost: !returnStake,
      heldPoints: 0,
      finalDelta: -totalDeducted,
      adminNote: cleanNote || cur.adminNote || 'Reviewed by Organizers.',
      result: returnStake
        ? `Report reviewed · ${heldPts > 0 ? `Held ${heldPts} PTS returned` : 'No penalty applied'}.`
        : `Report reviewed · Penalty ${totalDeducted} PTS applied.`,
      updatedAt: serverTimestamp(),
    });
  });
}

/* ---------- organizer decision on participant->admin proposals ---------- */
export async function respondSecretDeal(dealId, { decision, reply = '', price = null }) {
  if (!dealId) throw fail('id', 'Missing deal ID.');
  if (!['deal', 'raised', 'no'].includes(decision)) throw fail('status', 'Invalid organizer decision.');
  const cleanReply = String(reply || '').trim().slice(0, 500);
  const parsedPrice = price === null || price === undefined || price === ''
    ? null
    : Math.min(300, Math.max(0, Math.round(Number(price) || 0)));

  await runTransaction(db, async (tx) => {
    const ref = doc(db, 'secretDeals', dealId);
    const snap = await tx.get(ref);
    if (!snap.exists()) throw fail('missing', 'Deal not found.');
    const cur = snap.data();
    if (cur.status !== 'wait') throw fail('state', 'This deal was already answered.');
    if (decision === 'raised' && !cleanReply && (parsedPrice === null || parsedPrice === cur.price)) {
      throw fail('counter', 'Change the points price or write a counteroffer note.');
    }
    const nextPrice = decision === 'no' ? cur.price : (parsedPrice ?? cur.price);
    tx.update(ref, {
      status: decision,
      reply: cleanReply,
      adminNote: cleanReply,
      price: nextPrice,
      ...(decision === 'no' ? { finalDelta: 0, lost: false, result: 'Declined by Organizers — 0 PTS received, 0 PTS lost.' } : {}),
      updatedAt: serverTimestamp(),
    });

    if (cur.userId && cur.userId !== 'ADMIN') {
      const noticeTitle = decision === 'deal'
        ? (cur.mode === 'challenge'
          ? `Organizer accepted your dare (${nextPrice} PTS stake)`
          : `Secret Deal approved (+${nextPrice} PTS)!`)
        : decision === 'raised'
          ? `Organizers sent a counteroffer (${nextPrice} PTS)`
          : 'Secret Deal declined (0 PTS)';
      const defaultMsg = decision === 'deal'
        ? cur.mode === 'challenge'
          ? `Organizers accepted your dare for ${cur.targetOrganizer || 'the team'}!`
          : 'Complete your deal and submit confirmation notes to earn your points.'
        : decision === 'no'
          ? 'Organizers declined/cancelled this proposal — you receive 0 PTS.'
          : 'Open Rattie’s Secret to read the response.';
      tx.set(doc(collection(db, 'pointNotices')), {
        userId: cur.userId,
        kind: 'admin',
        amount: 0,
        title: noticeTitle,
        comment: cleanReply || defaultMsg,
        seen: false,
        createdAt: serverTimestamp(),
      });
    }
  });
}

export async function respondCounteroffer(dealId, userId, accept) {
  if (!dealId || !userId) throw fail('invalid', 'Missing deal details.');
  await runTransaction(db, async (tx) => {
    const ref = doc(db, 'secretDeals', dealId);
    const snap = await tx.get(ref);
    if (!snap.exists()) throw fail('missing', 'Deal not found.');
    const cur = snap.data();
    if (cur.userId !== userId) throw fail('forbidden', 'Not your deal.');
    if (cur.status !== 'raised') throw fail('state', 'No active counteroffer on this deal.');
    tx.update(ref, {
      status: accept ? 'deal' : 'fold',
      updatedAt: serverTimestamp(),
    });
  });
}

/* ---------- completion proof submission (for Admin->Participant OR Participant->Admin accepted deals) ---------- */
export async function submitSecretDealProof(
  dealId,
  userId,
  { proofNote = '', proofLink = '', proofPhoto = '' },
) {
  if (!dealId || !userId) throw fail('invalid', 'Missing deal details.');

  const cleanNote = String(proofNote || '').trim().slice(0, 1200);
  if (cleanNote.length < 4) {
    throw fail('note', 'Write a short completion note (at least 4 characters).');
  }

  const cleanPhoto = typeof proofPhoto === 'string' && proofPhoto.startsWith('data:image/') ? proofPhoto : '';
  if (cleanPhoto && cleanPhoto.length > 350000) {
    throw fail('size', 'Optional image is too large. Please pick a smaller image or omit it.');
  }

  const rawLink = String(proofLink || '').trim();
  const cleanLink = rawLink ? normalizeUrl(rawLink) : '';
  if (rawLink && !cleanLink) throw fail('link', 'Enter a valid link starting with https:// (or leave link empty).');

  await runTransaction(db, async (tx) => {
    const ref = doc(db, 'secretDeals', dealId);
    const snap = await tx.get(ref);
    if (!snap.exists()) throw fail('missing', 'Deal not found.');
    const cur = snap.data();
    const isOwner = cur.issuedByAdmin ? cur.targetUserId === userId : cur.userId === userId;
    if (!isOwner) throw fail('forbidden', 'Not your deal.');
    if (cur.status !== 'deal') throw fail('state', 'This deal is not waiting for completion notes right now.');
    tx.update(ref, {
      status: 'proof_pending',
      proofNote: cleanNote,
      proofLink: cleanLink,
      proofPhoto: cleanPhoto,
      proofRejectReason: '',
      proofSubmittedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  });

  dispatchAdminAlert({
    event: 'secret_deal',
    title: '🃏 Secret Deal Proof Submitted',
    caseNo: 'PROOF',
    category: "Rattie's Secret Deal · Completion Note",
    priority: 'normal',
    from: 'Participant',
    message: `Completion note submitted: "${cleanNote.slice(0, 180)}". Review in Admin → Secret Deal.`,
    adminEmail: ADMIN_NOTIFY_EMAIL,
    createdAt: new Date().toISOString(),
  });
}

/* ---------- organizer settlement ---------- */
export async function reviewSecretDealProof(dealId, { approved, adminNote = '', customDelta = null }) {
  if (!dealId) throw fail('id', 'Missing deal ID.');
  const cleanNote = String(adminNote || '').trim().slice(0, 500);

  await runTransaction(db, async (tx) => {
    const ref = doc(db, 'secretDeals', dealId);
    const snap = await tx.get(ref);
    if (!snap.exists()) throw fail('missing', 'Deal not found.');
    const cur = snap.data();
    if (!['proof_pending', 'deal'].includes(cur.status)) {
      throw fail('state', 'This deal cannot be settled in its current state.');
    }

    const participantId = cur.issuedByAdmin ? cur.targetUserId : cur.userId;

    if (!approved) {
      tx.update(ref, {
        status: 'deal',
        proofRejectReason: cleanNote || 'Organizers requested more details in your Completion Notes.',
        adminNote: cleanNote || '',
        updatedAt: serverTimestamp(),
      });
      if (participantId) {
        tx.set(doc(collection(db, 'pointNotices')), {
          userId: participantId,
          kind: 'admin',
          amount: 0,
          title: 'Secret Deal notes need update',
          comment: cleanNote || 'Please add more details in your Secret Deal Completion Notes.',
          seen: false,
          createdAt: serverTimestamp(),
        });
      }
      return;
    }

    const uRef = doc(db, 'users', participantId);
    const sRef = s2048DocRef(participantId);
    const [uSnap, s2048Snap] = await Promise.all([tx.get(uRef), tx.get(sRef)]);
    if (!uSnap.exists()) throw fail('user', 'Participant account not found.');

    const basePrice = Math.max(0, Math.round(Number(cur.price) || 0));
    let delta = 0;
    if (customDelta !== null && customDelta !== undefined && customDelta !== '') {
      delta = Math.round(Number(customDelta) || 0);
    } else if (cur.mode === 'challenge' || cur.pointsDirection === 'spend') {
      delta = -basePrice;
    } else if (cur.pointsDirection === 'earn') {
      delta = basePrice;
    }

    let coins = 0;
    if (delta > 0) {
      coins = coinsForPoints(delta);
      tx.update(uRef, buildUserRewardPatch(uSnap.data(), s2048Snap, delta, coins));
    } else if (delta < 0) {
      tx.update(uRef, { score: increment(delta) });
    }

    if (delta !== 0) {
      tx.set(doc(collection(db, 'pointsLog')), {
        userId: participantId,
        delta,
        ...(coins > 0 ? { coinsDelta: coins } : {}),
        reason: `Rattie's Secret Deal: ${cur.taskTitle || 'Deal Completed'}`,
        createdAt: serverTimestamp(),
      });
    }

    const resultSummary = delta > 0
      ? `Deal completed! Awarded +${delta} PTS & +${coins} Coins.`
      : delta < 0
        ? `Deal settled! Deducted ${delta} PTS.`
        : 'Barter / Custom Deal marked completed (0 PTS).';

    if (participantId) {
      tx.set(doc(collection(db, 'pointNotices')), {
        userId: participantId,
        kind: 'admin',
        amount: delta,
        ...(coins > 0 ? { coinsDelta: coins } : {}),
        title: delta > 0
          ? `Secret Deal paid +${delta} PTS!`
          : delta < 0
            ? `Secret Deal settled (${delta} PTS)`
            : 'Secret Deal completed!',
        comment: cleanNote || resultSummary,
        seen: false,
        createdAt: serverTimestamp(),
      });
    }

    tx.update(ref, {
      status: 'done',
      lost: delta < 0,
      finalDelta: delta,
      adminNote: cleanNote,
      result: resultSummary,
      proofApprovedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  });
}

// Resolves an "Organizer Dare" ('challenge'):
// - If organizer fulfilled the dare -> participant pays their 1x exact stake (-price PTS)
// - If organizer declined or cancelled -> participant receives nothing (0 PTS) and loses nothing (0 PTS)
export async function resolveChallengeDeal(dealId, { completedByOrganizer, adminNote = '' }) {
  if (!dealId) throw fail('id', 'Missing deal ID.');
  const cleanNote = String(adminNote || '').trim().slice(0, 500);

  await runTransaction(db, async (tx) => {
    const ref = doc(db, 'secretDeals', dealId);
    const snap = await tx.get(ref);
    if (!snap.exists()) throw fail('missing', 'Deal not found.');
    const cur = snap.data();
    if (cur.mode !== 'challenge') throw fail('mode', 'Only Organizer Dare deals use dare resolution.');
    if (!['wait', 'deal', 'proof_pending'].includes(cur.status)) {
      throw fail('state', 'This deal is already closed.');
    }

    const uRef = doc(db, 'users', cur.userId);
    const uSnap = await tx.get(uRef);
    if (!uSnap.exists()) throw fail('user', 'Participant account not found.');

    const offer = Math.max(SECRET_DEAL_MIN_PRICE, Math.round(Number(cur.price) || SECRET_DEAL_MIN_PRICE));

    if (completedByOrganizer) {
      tx.update(uRef, { score: increment(-offer) });
      tx.set(doc(collection(db, 'pointsLog')), {
        userId: cur.userId,
        delta: -offer,
        reason: `Rattie's Secret Deal · ${cur.targetOrganizer || 'Organizer'} fulfilled dare (−${offer} PTS)`,
        createdAt: serverTimestamp(),
      });
      const resultMsg = `${cur.targetOrganizer || 'Organizer'} fulfilled your dare! Exact stake deducted: −${offer} PTS.`;
      tx.set(doc(collection(db, 'pointNotices')), {
        userId: cur.userId,
        kind: 'admin',
        amount: -offer,
        title: `Dare fulfilled! −${offer} PTS`,
        comment: cleanNote || resultMsg,
        seen: false,
        createdAt: serverTimestamp(),
      });
      tx.update(ref, {
        status: 'done',
        lost: true,
        finalDelta: -offer,
        adminNote: cleanNote,
        result: resultMsg,
        updatedAt: serverTimestamp(),
      });
    } else {
      const resultMsg = `${cur.targetOrganizer || 'Organizer'} declined or cancelled your dare — you receive 0 PTS and lose 0 PTS.`;
      tx.set(doc(collection(db, 'pointNotices')), {
        userId: cur.userId,
        kind: 'admin',
        amount: 0,
        title: 'Organizer dare declined (0 PTS)',
        comment: cleanNote || resultMsg,
        seen: false,
        createdAt: serverTimestamp(),
      });
      tx.update(ref, {
        status: 'no',
        lost: false,
        finalDelta: 0,
        adminNote: cleanNote,
        result: resultMsg,
        updatedAt: serverTimestamp(),
      });
    }
  });
}
