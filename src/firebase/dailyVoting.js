import {
  collection, doc, addDoc, updateDoc, deleteDoc, setDoc, onSnapshot,
  query, orderBy, limit, runTransaction, writeBatch, serverTimestamp, getDocs, where,
} from 'firebase/firestore';
import { db } from './config.js';
import { buildUserRewardPatch, coinsForPoints, s2048DocRef } from './wallet.js';
import {
  addDaysToDateKey,
  computeDailyWindowState,
  diffDaysInclusive,
  getActiveProjectTimezone,
  getKyivParts,
  listActiveDaysUpTo,
} from '../utils/kyivTime.js';

const list = (s) => s.docs.map((d) => ({ id: d.id, ...d.data() }));
const noop = () => {};

export const DEFAULT_VOTING_CATEGORIES = [
  {
    id: 'on_fire',
    title: 'On Fire',
    role: 'Most Active',
    description: 'Who was everywhere today: participated, jumped in to help, and never stayed on the sidelines.',
    stickerKey: 'catOnFire',
    active: true,
  },
  {
    id: 'got_your_back',
    title: 'Got Your Back',
    role: 'Support & Care',
    description: 'Who backed someone up, helped out, or said the right encouraging words right when they were needed.',
    stickerKey: 'catGotYourBack',
    active: true,
  },
  {
    id: 'space_hero',
    title: 'Space Hero',
    role: 'Cozy Space Creator',
    description: 'Who arranged our space, kept things tidy, and helped organizers and participants make everything aesthetic.',
    stickerKey: 'catSpaceHero',
    active: true,
  },
  {
    id: 'lol_legend',
    title: 'LOL Legend',
    role: 'Funniest',
    description: 'Who made everyone laugh the most and lifted the mood throughout the day.',
    stickerKey: 'catLolLegend',
    active: true,
  },
  {
    id: 'plot_twist',
    title: 'Plot Twist',
    role: 'Breakthrough of the Day',
    description: 'Who unexpectedly opened up or showed a new side that became a real discovery for you today.',
    stickerKey: 'catPlotTwist',
    active: true,
  },
  {
    id: 'main_character',
    title: 'Main Character',
    role: 'Loudest Hero of the Day',
    description: 'Who everyone was talking about today: a standout act, big win, hilarious moment, or a splash of drama-queen energy.',
    stickerKey: 'catMainCharacter',
    active: true,
  },
];

export function createDefaultVotingDraft() {
  const today = getKyivParts().dateKey;
  return {
    campaignId: `dv_${Date.now()}`,
    title: 'Daily Community Voting',
    status: 'draft',
    visibleToParticipants: true,
    activeDay: today,
    startDate: today,
    endDate: addDaysToDateKey(today, 30),
    daysCount: 31,
    inactiveWeekdays: [],
    inactiveDates: [],
    openTime: '00:00',
    closeTime: '23:59',
    resultsTime: '23:59',
    rewardPoints: 50,
    timezone: getActiveProjectTimezone(),
    categories: DEFAULT_VOTING_CATEGORIES.map((c) => ({ ...c })),
    pendingNextDayPatch: null,
  };
}

export const subscribeDailyVotingConfig = (cb, onErr = noop) =>
  onSnapshot(doc(db, 'dailyVotingConfig', 'main'), (s) => cb(s.exists() ? { id: s.id, ...s.data() } : null), onErr);

export const subscribeDailyVotes = (cb, onErr = noop) =>
  onSnapshot(query(collection(db, 'dailyVotes'), orderBy('updatedAt', 'desc'), limit(2000)), (s) => cb(list(s)), onErr);

export const subscribeMyDailyVotes = (voterId, cb, onErr = noop) =>
  onSnapshot(query(collection(db, 'dailyVotes'), where('voterId', '==', voterId)), (s) => cb(list(s)), onErr);

export const subscribeDailyResults = (cb, onErr = noop) =>
  onSnapshot(query(collection(db, 'dailyVotingResults'), orderBy('day', 'desc'), limit(60)), (s) => cb(list(s)), onErr);

export const subscribeCategorySuggestions = (cb, onErr = noop) =>
  onSnapshot(query(collection(db, 'dailyCategorySuggestions'), orderBy('createdAt', 'desc'), limit(150)), (s) => cb(list(s)), onErr);

export function validateVotingConfig(cfg) {
  const title = String(cfg?.title || '').trim();
  if (!title) throw new Error('Voting title is required.');

  const activeDay = String(cfg?.activeDay || getKyivParts().dateKey).trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(activeDay)) throw new Error('Round date must be YYYY-MM-DD.');

  const categories = Array.isArray(cfg?.categories) ? cfg.categories : [];
  if (categories.filter((c) => c.active !== false && String(c.title || '').trim()).length < 1) {
    throw new Error('Enable at least one voting category.');
  }

  const rewardPoints = Number(cfg?.rewardPoints);
  if (!Number.isFinite(rewardPoints) || rewardPoints < 1 || rewardPoints > 500) {
    throw new Error('Winner points must be between 1 and 500.');
  }
}

function sanitizeConfigPayload(cfg) {
  const today = getKyivParts().dateKey;
  const activeDay = /^\d{4}-\d{2}-\d{2}$/.test(String(cfg?.activeDay || '').trim())
    ? String(cfg.activeDay).trim()
    : today;
  const startDate = /^\d{4}-\d{2}-\d{2}$/.test(String(cfg?.startDate || '')) ? String(cfg.startDate) : activeDay;
  const endDate = /^\d{4}-\d{2}-\d{2}$/.test(String(cfg?.endDate || '')) && String(cfg.endDate) >= startDate
    ? String(cfg.endDate)
    : addDaysToDateKey(startDate, 30);

  return {
    campaignId: String(cfg.campaignId || `dv_${Date.now()}`),
    title: String(cfg.title || '').trim().slice(0, 80),
    status: ['draft', 'active', 'paused', 'ended'].includes(cfg.status) ? cfg.status : 'draft',
    visibleToParticipants: cfg.visibleToParticipants !== false,
    activeDay,
    startDate,
    endDate,
    daysCount: diffDaysInclusive(startDate, endDate),
    inactiveWeekdays: [],
    inactiveDates: [],
    openTime: '00:00',
    closeTime: '23:59',
    resultsTime: '23:59',
    rewardPoints: Math.max(1, Math.min(500, Math.round(Number(cfg.rewardPoints) || 50))),
    timezone: getActiveProjectTimezone(),
    categories: (cfg.categories || []).map((c) => ({
      id: String(c.id || `cat_${Date.now()}`).replace(/[^a-zA-Z0-9_-]/g, '_'),
      title: String(c.title || '').trim().slice(0, 40),
      role: String(c.role || '').trim().slice(0, 40),
      description: String(c.description || '').trim().slice(0, 320),
      stickerKey: String(c.stickerKey || 'catCustom'),
      active: c.active !== false,
    })),
    pendingNextDayPatch: null,
    updatedAt: serverTimestamp(),
  };
}

export async function saveDailyVotingConfig(cfg) {
  validateVotingConfig(cfg);
  const clean = sanitizeConfigPayload(cfg);
  const ref = doc(db, 'dailyVotingConfig', 'main');
  await setDoc(ref, clean, { merge: true });
  return { scheduledForNextDay: null };
}

export async function launchDailyVoting(cfg) {
  validateVotingConfig(cfg);
  const clean = sanitizeConfigPayload({ ...cfg, status: 'active' });
  await setDoc(doc(db, 'dailyVotingConfig', 'main'), {
    ...clean,
    pendingNextDayPatch: null,
    launchedAt: serverTimestamp(),
  });
}

export const stopDailyVoting = () =>
  updateDoc(doc(db, 'dailyVotingConfig', 'main'), { status: 'paused', pausedAt: serverTimestamp(), updatedAt: serverTimestamp() });

export const reopenDailyVoting = () =>
  updateDoc(doc(db, 'dailyVotingConfig', 'main'), { status: 'active', updatedAt: serverTimestamp() });

export const pauseDailyVoting = stopDailyVoting;
export const resumeDailyVoting = reopenDailyVoting;

export const endDailyVotingEarly = () =>
  updateDoc(doc(db, 'dailyVotingConfig', 'main'), { status: 'ended', endedAt: serverTimestamp(), updatedAt: serverTimestamp() });

export const setDailyVotingVisibility = (visible) =>
  updateDoc(doc(db, 'dailyVotingConfig', 'main'), { visibleToParticipants: Boolean(visible), updatedAt: serverTimestamp() });

export async function sendDailyVotingReminder({ isOpen = false, title = 'Daily Voting' } = {}) {
  const cleanTitle = String(title || 'Daily Voting').trim().slice(0, 60);
  const ref = await addDoc(collection(db, 'announcements'), {
    kind: 'daily_voting_reminder',
    templateType: 'voting_reminder',
    stickerKey: 'dailyVoting',
    type: 'urgent',
    urgent: true,
    title: '⏰ Time to Vote! Don’t Forget!',
    message: isOpen
      ? `${cleanTitle} is OPEN right now! Jump in and cast your anonymous votes across today’s categories.`
      : `Heads up — ${cleanTitle} is today! Get ready to cast your votes as soon as organizers open it.`,
    targetType: 'all',
    ...(isOpen ? { targetRoute: '/daily-voting', targetRouteLabel: 'Open Daily Voting' } : {}),
    status: 'sent',
    authorName: 'Organizers',
    createdAt: serverTimestamp(),
  });
  return ref.id;
}

export async function applyPendingNextDayPatchIfDue() {
  return false;
}

/**
 * Cast or update a single category vote for today.
 * Deterministic doc ID guarantees 1 vote per (campaign + day + category + voter).
 */
export async function submitDailyBallot({
  config,
  voter,
  selections, // { [categoryId]: candidateUserObject }
}) {
  if (!voter?.id) throw new Error('Sign in to vote.');
  if (!config || config.status !== 'active') throw new Error('Daily voting is not active right now.');
  const win = computeDailyWindowState(config);
  if (win.phase !== 'open') {
    throw new Error('Voting is currently closed.');
  }

  const day = win.activeDay || win.kyiv.dateKey;
  const existingSnap = await getDocs(
    query(
      collection(db, 'dailyVotes'),
      where('campaignId', '==', config.campaignId),
      where('day', '==', day),
      where('voterId', '==', voter.id),
    ),
  );
  if (!existingSnap.empty) {
    throw new Error('You have already voted in this round. Please wait for the next voting.');
  }

  const activeCats = (config.categories || []).filter((c) => c.active !== false);
  const activeCatMap = new Map(activeCats.map((c) => [c.id, c]));

  const entries = Object.entries(selections || {}).filter(([catId, cand]) => activeCatMap.has(catId) && cand?.id);
  if (entries.length === 0) throw new Error('Pick at least one participant before voting.');

  for (const [, cand] of entries) {
    if (cand.id === voter.id) {
      throw new Error('You cannot vote for yourself.');
    }
  }

  const batch = writeBatch(db);
  for (const [catId, cand] of entries) {
    const voteId = `${config.campaignId}__${day}__${catId}__${voter.id}`;
    batch.set(
      doc(db, 'dailyVotes', voteId),
      {
        campaignId: config.campaignId,
        day,
        categoryId: catId,
        categoryTitle: activeCatMap.get(catId)?.title || catId,
        voterId: voter.id,
        candidateId: cand.id,
        candidateName: cand.name || 'Participant',
        updatedAt: serverTimestamp(),
      },
    );
  }
  await batch.commit();
  return { count: entries.length, day };
}

export async function clearMyVoteForCategory() {
  throw new Error('Submitted votes cannot be viewed or edited.');
}

export async function submitCategorySuggestion({ user, text }) {
  const clean = String(text || '').trim().slice(0, 120);
  if (clean.length < 2) throw new Error('Enter a category idea (at least 2 characters).');
  await addDoc(collection(db, 'dailyCategorySuggestions'), {
    userId: user?.id || 'guest',
    userName: user?.name || 'Participant',
    text: clean,
    day: getKyivParts().dateKey,
    status: 'pending',
    createdAt: serverTimestamp(),
  });
}

export const updateSuggestionStatus = (id, status) =>
  updateDoc(doc(db, 'dailyCategorySuggestions', id), { status });

const activeTallyKeys = new Set();

/**
 * Idempotently tallies results for any completed active day (<= today if past resultsTime),
 * awards points once per (campaign + day + category + winner) using Firestore transaction locks,
 * and publishes a Daily Voting results announcement.
 */
export async function ensureDailyVotingTallied(config, existingResults = [], usersList = [], allVotes = null) {
  if (!config?.campaignId || config.status === 'draft') return;
  const win = computeDailyWindowState(config);
  const today = win.kyiv.dateKey;
  const yesterday = addDaysToDateKey(today, -1);

  const daysDue = [
    ...listActiveDaysUpTo(config, yesterday),
    ...(win.phase === 'results_ready' && !listActiveDaysUpTo(config, yesterday).includes(today) ? [today] : []),
  ];
  if (config.status === 'ended' && config.endDate >= today && !daysDue.includes(today) && win.phase !== 'before_open') {
    if (listActiveDaysUpTo(config, today).includes(today)) daysDue.push(today);
  }

  const existingSet = new Set(
    existingResults
      .filter((r) => r.campaignId === config.campaignId)
      .map((r) => `${r.campaignId}__${r.day}`),
  );

  for (const day of daysDue) {
    const resultId = `${config.campaignId}__${day}`;
    if (existingSet.has(resultId) || activeTallyKeys.has(resultId)) continue;
    activeTallyKeys.add(resultId);
    try {
      await tallySingleVotingDay(config, day, usersList, allVotes);
    } finally {
      activeTallyKeys.delete(resultId);
    }
  }
}

export async function tallySingleVotingDay(config, day, usersList = [], preloadedVotes = null) {
  if (!config?.campaignId || !day) return null;
  const resultId = `${config.campaignId}__${day}`;

  let dayVotes = Array.isArray(preloadedVotes)
    ? preloadedVotes.filter((v) => v.campaignId === config.campaignId && v.day === day)
    : null;

  if (!dayVotes) {
    const snap = await getDocs(
      query(collection(db, 'dailyVotes'), where('campaignId', '==', config.campaignId), where('day', '==', day)),
    );
    dayVotes = list(snap);
  }

  const rewardPoints = Number(config.rewardPoints) || 50;
  const activeCats = (config.categories || []).filter((c) => c.active !== false);
  const nameOf = (uid, fallback) => usersList.find((u) => u.id === uid)?.name || fallback || 'Participant';

  const categorySummaries = activeCats.map((cat) => {
    const catVotes = dayVotes.filter((v) => v.categoryId === cat.id && v.candidateId && v.candidateId !== v.voterId);
    const counts = new Map();
    const names = new Map();
    catVotes.forEach((v) => {
      counts.set(v.candidateId, (counts.get(v.candidateId) || 0) + 1);
      names.set(v.candidateId, nameOf(v.candidateId, v.candidateName));
    });

    if (counts.size === 0) {
      return {
        categoryId: cat.id,
        categoryTitle: cat.title,
        stickerKey: cat.stickerKey || 'catCustom',
        totalVotes: 0,
        topVotes: 0,
        winners: [],
      };
    }

    const topVotes = Math.max(...counts.values());
    const winners = [...counts.entries()]
      .filter(([, cnt]) => cnt === topVotes)
      .map(([uid]) => ({
        userId: uid,
        name: names.get(uid) || 'Participant',
        votes: topVotes,
        pointsAwarded: rewardPoints,
      }));

    return {
      categoryId: cat.id,
      categoryTitle: cat.title,
      stickerKey: cat.stickerKey || 'catCustom',
      totalVotes: catVotes.length,
      topVotes,
      winners,
    };
  });

  const uniqueWinnerIds = [...new Set(categorySummaries.flatMap((c) => c.winners.map((w) => w.userId)))];
  const uniqueVoters = new Set(dayVotes.map((v) => v.voterId)).size;

  const resultRef = doc(db, 'dailyVotingResults', resultId);
  let freshlyTallied = false;

  await runTransaction(db, async (tx) => {
    const existingRes = await tx.get(resultRef);
    if (existingRes.exists()) return;

    // Collect every payout + unique winner user refs first (Firestore tx rule: reads before writes!)
    const payoutJobs = [];
    for (const cat of categorySummaries) {
      for (const w of cat.winners) {
        const payoutId = `${config.campaignId}__${day}__${cat.categoryId}__${w.userId}`;
        payoutJobs.push({ cat, winner: w, payoutId, payoutRef: doc(db, 'dailyVotingPayouts', payoutId) });
      }
    }

    const payoutSnaps = await Promise.all(payoutJobs.map((j) => tx.get(j.payoutRef)));
    const userNeedMap = new Map();
    payoutJobs.forEach((j, idx) => {
      if (!payoutSnaps[idx].exists()) {
        userNeedMap.set(j.winner.userId, (userNeedMap.get(j.winner.userId) || 0) + j.winner.pointsAwarded);
      }
    });

    const userIdsToUpdate = [...userNeedMap.keys()];
    const [userSnaps, s2048Snaps] = await Promise.all([
      Promise.all(userIdsToUpdate.map((uid) => tx.get(doc(db, 'users', uid)))),
      Promise.all(userIdsToUpdate.map((uid) => tx.get(s2048DocRef(uid)))),
    ]);

    // Perform atomic payouts & points updates
    payoutJobs.forEach((j, idx) => {
      if (payoutSnaps[idx].exists()) return;
      tx.set(j.payoutRef, {
        campaignId: config.campaignId,
        day,
        categoryId: j.cat.categoryId,
        categoryTitle: j.cat.categoryTitle,
        winnerId: j.winner.userId,
        winnerName: j.winner.name,
        points: j.winner.pointsAwarded,
        source: 'daily_voting',
        createdAt: serverTimestamp(),
      });
      tx.set(doc(collection(db, 'pointsLog')), {
        userId: j.winner.userId,
        delta: j.winner.pointsAwarded,
        coinsDelta: coinsForPoints(j.winner.pointsAwarded),
        reason: `Daily Voting Winner: ${j.cat.categoryTitle} (${day})`,
        createdAt: serverTimestamp(),
      });
    });

    userIdsToUpdate.forEach((uid, idx) => {
      const uSnap = userSnaps[idx];
      if (!uSnap.exists()) return;
      const totalAmt = userNeedMap.get(uid) || 0;
      if (totalAmt > 0) {
        tx.update(doc(db, 'users', uid), buildUserRewardPatch(uSnap.data(), s2048Snaps[idx], totalAmt));
      }
    });

    tx.set(resultRef, {
      campaignId: config.campaignId,
      campaignTitle: config.title || 'Daily Voting',
      day,
      status: 'tallied',
      totalVotes: dayVotes.length,
      totalBallots: uniqueVoters,
      rewardPoints,
      categories: categorySummaries,
      winnerUserIds: uniqueWinnerIds,
      talliedAt: serverTimestamp(),
    });
    freshlyTallied = true;
  });

  if (freshlyTallied) {
    const winnerLines = categorySummaries
      .filter((c) => c.winners.length > 0)
      .map((c) => `${c.categoryTitle}: ${c.winners.map((w) => w.name).join(', ')}`);

    // Deterministic quiet announcement doc per campaign+day (non-urgent, no vote counts)
    await setDoc(doc(db, 'announcements', `dv_res_${resultId}`), {
      kind: 'daily_voting_results',
      templateType: 'voting_results',
      stickerKey: 'dailyWinner',
      title: `Our Winners — ${day}`,
      message: winnerLines.length
        ? `${winnerLines.join('\n')}`
        : 'Today’s voting round has finished.',
      type: 'celebration',
      urgent: false,
      targetType: 'all',
      status: 'sent',
      winnerUserIds: uniqueWinnerIds,
      votingDay: day,
      authorName: 'Daily Voting',
      createdAt: serverTimestamp(),
    });
  }

  return resultId;
}

/**
 * Admin-confirmed publishing of winners and custom per-winner points.
 * Awards points transactionally once per winner/category, locks voting if still open,
 * and posts a quiet (non-urgent) "Our Winners" notice without vote counts.
 */
export async function publishManualDailyResults({
  config,
  day,
  entries = [], // [{ categoryId, categoryTitle, stickerKey, winners: [{ userId, name, points }] }]
}) {
  if (!config?.campaignId) throw new Error('Save or start a voting campaign first.');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(day || ''))) {
    throw new Error('Choose a valid YYYY-MM-DD day.');
  }

  const cleanCategories = (entries || []).map((c) => ({
    categoryId: String(c.categoryId),
    categoryTitle: String(c.categoryTitle || c.categoryId),
    stickerKey: String(c.stickerKey || 'catCustom'),
    winners: (c.winners || [])
      .filter((w) => w && w.userId)
      .map((w) => ({
        userId: String(w.userId),
        name: String(w.name || 'Participant'),
        pointsAwarded: Math.max(0, Math.min(500, Math.round(Number(w.points ?? config.rewardPoints ?? 50)))),
      })),
  }));

  const uniqueWinnerIds = [...new Set(cleanCategories.flatMap((c) => c.winners.map((w) => w.userId)))];
  if (uniqueWinnerIds.length === 0) {
    throw new Error('Select at least one winner before sending.');
  }

  const resultId = `${config.campaignId}__${day}`;
  const resultRef = doc(db, 'dailyVotingResults', resultId);

  await runTransaction(db, async (tx) => {
    const existingRes = await tx.get(resultRef);
    if (existingRes.exists()) {
      throw new Error(`Winners for ${day} have already been sent and published.`);
    }

    const payoutJobs = [];
    for (const cat of cleanCategories) {
      for (const w of cat.winners) {
        if (w.pointsAwarded <= 0) continue;
        const payoutId = `${config.campaignId}__${day}__${cat.categoryId}__${w.userId}`;
        payoutJobs.push({ cat, winner: w, payoutId, payoutRef: doc(db, 'dailyVotingPayouts', payoutId) });
      }
    }

    const payoutSnaps = await Promise.all(payoutJobs.map((j) => tx.get(j.payoutRef)));
    const userNeedMap = new Map();
    payoutJobs.forEach((j, idx) => {
      if (!payoutSnaps[idx].exists()) {
        userNeedMap.set(j.winner.userId, (userNeedMap.get(j.winner.userId) || 0) + j.winner.pointsAwarded);
      }
    });

    const userIdsToUpdate = [...userNeedMap.keys()];
    const [userSnaps, s2048Snaps] = await Promise.all([
      Promise.all(userIdsToUpdate.map((uid) => tx.get(doc(db, 'users', uid)))),
      Promise.all(userIdsToUpdate.map((uid) => tx.get(s2048DocRef(uid)))),
    ]);

    payoutJobs.forEach((j, idx) => {
      if (payoutSnaps[idx].exists()) return;
      tx.set(j.payoutRef, {
        campaignId: config.campaignId,
        day,
        categoryId: j.cat.categoryId,
        categoryTitle: j.cat.categoryTitle,
        winnerId: j.winner.userId,
        winnerName: j.winner.name,
        points: j.winner.pointsAwarded,
        source: 'daily_voting',
        createdAt: serverTimestamp(),
      });
      tx.set(doc(collection(db, 'pointsLog')), {
        userId: j.winner.userId,
        delta: j.winner.pointsAwarded,
        coinsDelta: coinsForPoints(j.winner.pointsAwarded),
        reason: `Our Winners: ${j.cat.categoryTitle} (${day})`,
        createdAt: serverTimestamp(),
      });
    });

    userIdsToUpdate.forEach((uid, idx) => {
      const uSnap = userSnaps[idx];
      if (!uSnap.exists()) return;
      const totalAmt = userNeedMap.get(uid) || 0;
      if (totalAmt > 0) {
        tx.update(doc(db, 'users', uid), buildUserRewardPatch(uSnap.data(), s2048Snaps[idx], totalAmt));
      }
    });

    tx.set(resultRef, {
      campaignId: config.campaignId,
      campaignTitle: config.title || 'Daily Voting',
      day,
      status: 'tallied',
      rewardPoints: Number(config.rewardPoints) || 50,
      categories: cleanCategories,
      winnerUserIds: uniqueWinnerIds,
      talliedAt: serverTimestamp(),
    });
  });

  if (config.status === 'active') {
    await stopDailyVoting().catch(() => {});
  }

  const winnerLines = cleanCategories
    .filter((c) => c.winners.length > 0)
    .map((c) => `${c.categoryTitle}: ${c.winners.map((w) => w.name).join(', ')}`);

  await setDoc(doc(db, 'announcements', `dv_res_${resultId}`), {
    kind: 'daily_voting_results',
    templateType: 'voting_results',
    stickerKey: 'dailyWinner',
    title: `Our Winners — ${day}`,
    message: winnerLines.join('\n'),
    type: 'celebration',
    urgent: false,
    targetType: 'all',
    status: 'sent',
    winnerUserIds: uniqueWinnerIds,
    votingDay: day,
    authorName: 'Organizers',
    createdAt: serverTimestamp(),
  });

  return resultId;
}
