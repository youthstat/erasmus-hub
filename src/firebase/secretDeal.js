import {
  addDoc, collection, deleteDoc, doc, getDoc, getDocs, increment, limit, onSnapshot,
  orderBy, query, runTransaction, serverTimestamp, setDoc, updateDoc, where,
} from 'firebase/firestore';
import { db } from './config.js';
import { buildUserRewardPatch, coinsForPoints, s2048DocRef } from './wallet.js';
import { normalizeUrl } from '../utils/mission.js';

const list = (s) => s.docs.map((d) => ({ id: d.id, ...d.data() }));
const noop = () => {};
const fail = (code, message) => Object.assign(new Error(message), { code });

export const SECRET_DEAL_MODES = {
  earn: {
    id: 'earn',
    label: 'Earn Points Deal',
    shortLabel: 'Earn PTS',
    badgeCls: 'bg-neon text-ink',
    summary: 'Propose what you will deliver for the organizers and set the point price you want to earn.',
  },
  challenge: {
    id: 'challenge',
    label: 'Challenge an Organizer (3× Risk)',
    shortLabel: 'Organizer Dare',
    badgeCls: 'bg-[#FF4B72] text-white',
    summary: 'Name an organizer and stake points from your balance for them to perform your task. If they succeed, 3× your offer is deducted; if they fail or refuse, you win your drawn card bonus!',
  },
  barter: {
    id: 'barter',
    label: 'Barter Terms',
    shortLabel: 'Barter',
    badgeCls: 'bg-sun text-ink',
    summary: 'Mutual exchange: define what you contribute and what the organizers provide in return (plus optional points).',
  },
  custom: {
    id: 'custom',
    label: 'Other Custom Deal',
    shortLabel: 'Custom Deal',
    badgeCls: 'bg-[#B89CFF] text-ink',
    summary: 'Pitch an original proposal at your own price with full terms written in notes directly to the Admin inbox.',
  },
};

export const SECRET_DEAL_TIERS = {
  starter: {
    id: 'starter',
    label: 'Starter · 15–35 PTS',
    badgeCls: 'bg-neon text-ink',
    hint: 'Session help, energizers, candid photos',
  },
  creator: {
    id: 'creator',
    label: 'Creator · 40–75 PTS',
    badgeCls: 'bg-sun text-ink',
    hint: 'All-day Stories, mini-interviews, photo recap',
  },
  high: {
    id: 'high',
    label: 'High Stakes · 80–150 PTS',
    badgeCls: 'bg-[#FF4B72] text-white',
    hint: 'Reels, trend challenge videos, full social posts',
  },
};

// 6 face-down mystery cards — participant flips 1 card to reveal its Card Points Value
export const TRUMP_CARDS = [
  {
    k: 'c15',
    icon: '♣',
    cardPts: 15,
    title: 'Clover Spark',
    say: 'You flipped +15 PTS! Great for a quick favor, barter deal, or light organizer dare.',
  },
  {
    k: 'c25',
    icon: '♦',
    cardPts: 25,
    title: 'Diamond Chip',
    say: 'You flipped +25 PTS! Name your conditions clearly and lock in your terms.',
  },
  {
    k: 'c35',
    icon: '♠',
    cardPts: 35,
    title: 'Spade Pact',
    say: 'You flipped +35 PTS! Strong value on the table — pitch smart.',
  },
  {
    k: 'c50',
    icon: '★',
    cardPts: 50,
    title: 'Star Contract',
    say: 'You flipped +50 PTS! A serious card for creative tasks or bold dares.',
  },
  {
    k: 'c75',
    icon: '♛',
    cardPts: 75,
    title: 'Royal Crown',
    say: 'You flipped +75 PTS! High-value mystery card — make organizers work for it!',
  },
  {
    k: 'c100',
    icon: '✦',
    cardPts: 100,
    title: 'Golden Jackpot',
    say: 'You flipped +100 PTS! Top mystery card in Rattie’s deck!',
  },
];

export const SECRET_DEAL_STATUS = {
  wait: 'Sent to Admin Inbox',
  raised: 'Counteroffer from Admin',
  deal: 'Approved · In Progress',
  proof_pending: 'Proof Notes Under Review',
  no: 'Declined',
  fold: 'Withdrawn',
  done: 'Completed',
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
    suggestedPts: 100,
    proofHint: 'Paste your post link and describe the Reel details in Proof Notes',
    active: true,
  },
  {
    id: 'sd_trend_video',
    tier: 'high',
    title: 'Group Trend Challenge Video',
    details: 'Gather participants to film a trending TikTok/Reels challenge video about the project and publish it.',
    suggestedPts: 120,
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
  const suggestedPts = Math.min(300, Math.max(5, Math.round(Number(data?.suggestedPts) || 40)));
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

/* ---------- participant actions ---------- */
export async function createSecretDeal({
  userId,
  userName,
  mode = 'earn',
  cardKey = 'custom',
  cardName = 'Custom Proposal',
  cardPts = 0,
  taskId = null,
  taskTitle = '',
  targetOrganizer = '',
  give = '',
  want = '',
  notes = '',
  price = 0,
  pointsDirection = 'earn', // 'earn' | 'spend' | 'none'
}) {
  if (!userId) throw fail('auth', 'Sign in first to send a Secret Deal.');

  const cleanMode = SECRET_DEAL_MODES[mode] ? mode : 'custom';
  const cleanTitle = String(taskTitle || '').trim().slice(0, 100);
  const cleanOrganizer = String(targetOrganizer || '').trim().slice(0, 60);
  const cleanGive = String(give || '').trim().slice(0, 500);
  const cleanWant = String(want || '').trim().slice(0, 500);
  const cleanNotes = String(notes || '').trim().slice(0, 800);
  const rawPrice = Math.round(Number(price) || 0);
  const resolvedDirection = cleanMode === 'challenge'
    ? 'spend'
    : cleanMode === 'earn'
      ? 'earn'
      : ['earn', 'spend', 'none'].includes(pointsDirection) ? pointsDirection : 'none';

  const cleanPrice = resolvedDirection === 'none'
    ? 0
    : Math.min(500, Math.max(1, rawPrice));

  const resolvedCardPts = Math.max(0, Math.min(300, Math.round(Number(cardPts) || 0)));

  if (cleanMode === 'challenge') {
    if (cleanOrganizer.length < 2) throw fail('org', 'Enter the name of the organizer you are challenging.');
    if (cleanWant.length < 5 && cleanNotes.length < 5) {
      throw fail('task', 'Describe the task you want that organizer to perform.');
    }
    if (cleanPrice < 1) throw fail('price', 'Offer at least 1 PTS from your balance.');
    const uSnap = await getDoc(doc(db, 'users', userId));
    const currentScore = Number(uSnap.data()?.score) || 0;
    if (cleanPrice > currentScore) {
      throw fail('balance', `You currently have ${currentScore} PTS — you cannot offer more than your balance.`);
    }
  } else {
    if (cleanGive.length < 4 && cleanNotes.length < 5) {
      throw fail('terms', 'Describe your deal terms and details in the notes.');
    }
    if (resolvedDirection !== 'none' && cleanPrice < 1) {
      throw fail('price', 'Enter your proposed point price (at least 1 PTS).');
    }
  }

  const docRef = await addDoc(collection(db, 'secretDeals'), {
    userId,
    userName: String(userName || 'Participant').trim().slice(0, 60),
    mode: cleanMode,
    cardKey: String(cardKey || 'custom').slice(0, 24),
    cardName: String(cardName || 'Custom Proposal').slice(0, 50),
    cardPts: resolvedCardPts,
    taskId: taskId || null,
    taskTitle: cleanTitle || SECRET_DEAL_MODES[cleanMode].label,
    targetOrganizer: cleanOrganizer,
    give: cleanGive,
    want: cleanWant,
    notes: cleanNotes,
    price: cleanPrice,
    pointsDirection: resolvedDirection,
    status: 'wait',
    reply: '',
    adminNote: '',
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

  return docRef.id;
}

export async function respondSecretDeal(dealId, { decision, reply = '', price = null }) {
  if (!dealId) throw fail('id', 'Missing deal ID.');
  if (!['deal', 'raised', 'no'].includes(decision)) throw fail('status', 'Invalid organizer decision.');
  const cleanReply = String(reply || '').trim().slice(0, 500);
  const parsedPrice = price === null || price === undefined || price === ''
    ? null
    : Math.min(500, Math.max(0, Math.round(Number(price) || 0)));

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
      updatedAt: serverTimestamp(),
    });

    if (cur.userId) {
      const noticeTitle = decision === 'deal'
        ? `Secret Deal approved (${nextPrice} PTS)!`
        : decision === 'raised'
          ? `Organizers sent a counteroffer (${nextPrice} PTS)`
          : 'Secret Deal declined';
      const defaultMsg = decision === 'deal'
        ? cur.mode === 'challenge'
          ? `Organizers accepted your dare for ${cur.targetOrganizer || 'the team'}!`
          : 'Complete your deal and write all proof details in Completion Notes.'
        : 'Open Rattie’s Secret Deal to read the response.';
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

export async function submitSecretDealProof(
  dealId,
  userId,
  { proofNote = '', proofLink = '', proofPhoto = '' },
) {
  if (!dealId || !userId) throw fail('invalid', 'Missing deal details.');

  const cleanNote = String(proofNote || '').trim().slice(0, 1200);
  if (cleanNote.length < 8) {
    throw fail('note', 'Write a detailed proof & completion note (at least 8 characters).');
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
    if (cur.userId !== userId) throw fail('forbidden', 'Not your deal.');
    if (cur.status !== 'deal') throw fail('state', 'This deal is not waiting for proof notes right now.');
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

    if (!approved) {
      tx.update(ref, {
        status: 'deal',
        proofRejectReason: cleanNote || 'Organizers requested more details in your Proof Notes.',
        adminNote: cleanNote || '',
        updatedAt: serverTimestamp(),
      });
      if (cur.userId) {
        tx.set(doc(collection(db, 'pointNotices')), {
          userId: cur.userId,
          kind: 'admin',
          amount: 0,
          title: 'Secret Deal proof notes need update',
          comment: cleanNote || 'Please add more details in your Secret Deal Completion Notes.',
          seen: false,
          createdAt: serverTimestamp(),
        });
      }
      return;
    }

    const uRef = doc(db, 'users', cur.userId);
    const sRef = s2048DocRef(cur.userId);
    const [uSnap, s2048Snap] = await Promise.all([tx.get(uRef), tx.get(sRef)]);
    if (!uSnap.exists()) throw fail('user', 'Participant account not found.');

    const basePrice = Math.max(0, Math.round(Number(cur.price) || 0));
    let delta = 0;
    if (customDelta !== null && customDelta !== undefined && customDelta !== '') {
      delta = Math.round(Number(customDelta) || 0);
    } else if (cur.pointsDirection === 'spend') {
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
        userId: cur.userId,
        delta,
        ...(coins > 0 ? { coinsDelta: coins } : {}),
        reason: `Rattie's Secret Deal: ${cur.taskTitle || cur.cardName || 'Deal Completed'}`,
        createdAt: serverTimestamp(),
      });
    }

    const resultSummary = delta > 0
      ? `Deal completed! Awarded +${delta} PTS & +${coins} Coins.`
      : delta < 0
        ? `Deal settled! Deducted ${delta} PTS.`
        : 'Barter / Custom Deal marked completed (0 PTS).';

    if (cur.userId) {
      tx.set(doc(collection(db, 'pointNotices')), {
        userId: cur.userId,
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

// Specifically resolves an "Organizer Dare" ("Challenge an Organizer"):
// - If organizer completed the dare -> participant pays 3x their offered price (-3 * price PTS)
// - If organizer failed or declined the dare -> participant wins +cardPts PTS (from the 1-of-6 card drawn!)
export async function resolveChallengeDeal(dealId, { completedByOrganizer, adminNote = '' }) {
  if (!dealId) throw fail('id', 'Missing deal ID.');
  const cleanNote = String(adminNote || '').trim().slice(0, 500);

  await runTransaction(db, async (tx) => {
    const ref = doc(db, 'secretDeals', dealId);
    const snap = await tx.get(ref);
    if (!snap.exists()) throw fail('missing', 'Deal not found.');
    const cur = snap.data();
    if (cur.mode !== 'challenge') throw fail('mode', 'Only Organizer Dare deals use 3× / Card Bonus resolution.');
    if (!['wait', 'deal', 'proof_pending'].includes(cur.status)) {
      throw fail('state', 'This deal is already closed.');
    }

    const uRef = doc(db, 'users', cur.userId);
    const sRef = s2048DocRef(cur.userId);
    const [uSnap, s2048Snap] = await Promise.all([tx.get(uRef), tx.get(sRef)]);
    if (!uSnap.exists()) throw fail('user', 'Participant account not found.');

    const offer = Math.max(1, Math.round(Number(cur.price) || 10));
    const cardBonus = Math.max(5, Math.round(Number(cur.cardPts) || 25));

    if (completedByOrganizer) {
      const penalty = offer * 3;
      tx.update(uRef, { score: increment(-penalty) });
      tx.set(doc(collection(db, 'pointsLog')), {
        userId: cur.userId,
        delta: -penalty,
        reason: `Rattie's Secret Deal · ${cur.targetOrganizer || 'Organizer'} completed dare (3× of ${offer} PTS)`,
        createdAt: serverTimestamp(),
      });
      const resultMsg = `${cur.targetOrganizer || 'Organizer'} completed your dare! 3× stake deducted: −${penalty} PTS.`;
      tx.set(doc(collection(db, 'pointNotices')), {
        userId: cur.userId,
        kind: 'admin',
        amount: -penalty,
        title: `Organizer completed your dare! −${penalty} PTS`,
        comment: cleanNote || resultMsg,
        seen: false,
        createdAt: serverTimestamp(),
      });
      tx.update(ref, {
        status: 'done',
        lost: true,
        finalDelta: -penalty,
        adminNote: cleanNote,
        result: resultMsg,
        updatedAt: serverTimestamp(),
      });
    } else {
      const coins = coinsForPoints(cardBonus);
      tx.update(uRef, buildUserRewardPatch(uSnap.data(), s2048Snap, cardBonus, coins));
      tx.set(doc(collection(db, 'pointsLog')), {
        userId: cur.userId,
        delta: cardBonus,
        coinsDelta: coins,
        reason: `Rattie's Secret Deal · ${cur.targetOrganizer || 'Organizer'} did not complete dare (${cur.cardName} +${cardBonus} PTS)`,
        createdAt: serverTimestamp(),
      });
      const resultMsg = `${cur.targetOrganizer || 'Organizer'} could not complete your dare! Won ${cur.cardName}: +${cardBonus} PTS & +${coins} Coins.`;
      tx.set(doc(collection(db, 'pointNotices')), {
        userId: cur.userId,
        kind: 'admin',
        amount: cardBonus,
        coinsDelta: coins,
        title: `Dare won! +${cardBonus} PTS (${cur.cardName})`,
        comment: cleanNote || resultMsg,
        seen: false,
        createdAt: serverTimestamp(),
      });
      tx.update(ref, {
        status: 'done',
        lost: false,
        finalDelta: cardBonus,
        adminNote: cleanNote,
        result: resultMsg,
        updatedAt: serverTimestamp(),
      });
    }
  });
}
