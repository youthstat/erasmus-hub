import {
  collection, doc, addDoc, updateDoc, deleteDoc, setDoc, onSnapshot,
  query, orderBy, limit, runTransaction, serverTimestamp, getDocs, where,
} from 'firebase/firestore';
import { db } from './config.js';
import { buildUserRewardPatch, s2048DocRef } from './wallet.js';
import {
  addDaysToDateKey,
  computeDailyWindowState,
  diffDaysInclusive,
  getKyivParts,
  listActiveDaysUpTo,
  parseTimeToMinutes,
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
    startDate: today,
    endDate: addDaysToDateKey(today, 6),
    daysCount: 7,
    inactiveWeekdays: [],
    inactiveDates: [],
    openTime: '09:00',
    closeTime: '20:00',
    resultsTime: '21:00',
    rewardPoints: 50,
    timezone: 'Europe/Kyiv',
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

export function validateVotingConfig(cfg, { isLaunching = false } = {}) {
  const title = String(cfg?.title || '').trim();
  if (!title) throw new Error('Voting title is required.');

  const today = getKyivParts().dateKey;
  const startDate = String(cfg?.startDate || '').trim();
  const endDate = String(cfg?.endDate || '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(startDate)) throw new Error('Start date is invalid.');
  if (isLaunching && startDate < today) throw new Error('Start date cannot be earlier than today (Europe/Kyiv).');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(endDate)) throw new Error('End date is invalid.');
  if (endDate < startDate) throw new Error('End date cannot be earlier than start date.');

  const openMin = parseTimeToMinutes(cfg?.openTime);
  const closeMin = parseTimeToMinutes(cfg?.closeTime);
  const resMin = parseTimeToMinutes(cfg?.resultsTime);
  if (openMin === null || closeMin === null || resMin === null) {
    throw new Error('Daily open, close, and results times must be valid HH:MM values.');
  }
  if (openMin >= closeMin) throw new Error('Voting open time must be strictly earlier than close time.');
  if (closeMin > resMin) throw new Error('Voting close time cannot be later than results reveal time.');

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
  const startDate = String(cfg.startDate);
  const endDate = String(cfg.endDate);
  return {
    campaignId: String(cfg.campaignId || `dv_${Date.now()}`),
    title: String(cfg.title || '').trim().slice(0, 80),
    status: ['draft', 'active', 'paused', 'ended'].includes(cfg.status) ? cfg.status : 'draft',
    visibleToParticipants: cfg.visibleToParticipants !== false,
    startDate,
    endDate,
    daysCount: diffDaysInclusive(startDate, endDate),
    inactiveWeekdays: [...new Set((cfg.inactiveWeekdays || []).map(Number).filter((d) => d >= 0 && d <= 6))],
    inactiveDates: [...new Set((cfg.inactiveDates || []).map((d) => String(d).trim()).filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)))],
    openTime: String(cfg.openTime || '09:00'),
    closeTime: String(cfg.closeTime || '20:00'),
    resultsTime: String(cfg.resultsTime || '21:00'),
    rewardPoints: Math.max(1, Math.min(500, Math.round(Number(cfg.rewardPoints) || 50))),
    timezone: 'Europe/Kyiv',
    categories: (cfg.categories || []).map((c) => ({
      id: String(c.id || `cat_${Date.now()}`).replace(/[^a-zA-Z0-9_-]/g, '_'),
      title: String(c.title || '').trim().slice(0, 40),
      role: String(c.role || '').trim().slice(0, 40),
      description: String(c.description || '').trim().slice(0, 320),
      stickerKey: String(c.stickerKey || 'catCustom'),
      active: c.active !== false,
    })),
    pendingNextDayPatch: cfg.pendingNextDayPatch || null,
    updatedAt: serverTimestamp(),
  };
}

export async function saveDailyVotingConfig(cfg, { applyNextDayIfRunning = false } = {}) {
  const isLaunching = cfg.status === 'active';
  validateVotingConfig(cfg, { isLaunching: false });

  const clean = sanitizeConfigPayload(cfg);
  const ref = doc(db, 'dailyVotingConfig', 'main');
  const existing = await getDocs(query(collection(db, 'dailyVotingConfig'), limit(1)));
  const current = existing.docs.find((d) => d.id === 'main')?.data() || null;

  if (
    applyNextDayIfRunning &&
    current &&
    (current.status === 'active' || current.status === 'paused') &&
    current.campaignId === clean.campaignId
  ) {
    const tomorrow = addDaysToDateKey(getKyivParts().dateKey, 1);
    const { status: _s, campaignId: _cid, pendingNextDayPatch: _p, updatedAt: _u, ...scheduleAndCatPatch } = clean;
    await updateDoc(ref, {
      pendingNextDayPatch: {
        effectiveFromDay: tomorrow,
        patch: scheduleAndCatPatch,
      },
      visibleToParticipants: clean.visibleToParticipants,
      updatedAt: serverTimestamp(),
    });
    return { scheduledForNextDay: tomorrow };
  }

  await setDoc(ref, {
    ...clean,
    ...(isLaunching && !current?.launchedAt ? { launchedAt: serverTimestamp() } : {}),
  }, { merge: true });
  return { scheduledForNextDay: null };
}

export async function launchDailyVoting(cfg) {
  validateVotingConfig(cfg, { isLaunching: true });
  const clean = sanitizeConfigPayload({ ...cfg, status: 'active' });
  await setDoc(doc(db, 'dailyVotingConfig', 'main'), {
    ...clean,
    pendingNextDayPatch: null,
    launchedAt: serverTimestamp(),
  });
}

export const pauseDailyVoting = () =>
  updateDoc(doc(db, 'dailyVotingConfig', 'main'), { status: 'paused', pausedAt: serverTimestamp(), updatedAt: serverTimestamp() });

export const resumeDailyVoting = () =>
  updateDoc(doc(db, 'dailyVotingConfig', 'main'), { status: 'active', updatedAt: serverTimestamp() });

export const endDailyVotingEarly = () =>
  updateDoc(doc(db, 'dailyVotingConfig', 'main'), { status: 'ended', endedAt: serverTimestamp(), updatedAt: serverTimestamp() });

export const setDailyVotingVisibility = (visible) =>
  updateDoc(doc(db, 'dailyVotingConfig', 'main'), { visibleToParticipants: Boolean(visible), updatedAt: serverTimestamp() });

export async function applyPendingNextDayPatchIfDue(config) {
  const pending = config?.pendingNextDayPatch;
  if (!pending?.effectiveFromDay || !pending?.patch) return false;
  const today = getKyivParts().dateKey;
  if (today < pending.effectiveFromDay) return false;
  await updateDoc(doc(db, 'dailyVotingConfig', 'main'), {
    ...pending.patch,
    pendingNextDayPatch: null,
    updatedAt: serverTimestamp(),
  });
  return true;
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

  const day = win.kyiv.dateKey;
  const activeCats = (config.categories || []).filter((c) => c.active !== false);
  const activeCatMap = new Map(activeCats.map((c) => [c.id, c]));

  const entries = Object.entries(selections || {}).filter(([catId, cand]) => activeCatMap.has(catId) && cand?.id);
  if (entries.length === 0) throw new Error('Pick at least one participant before voting.');

  for (const [, cand] of entries) {
    if (cand.id === voter.id) {
      throw new Error('You cannot vote for yourself.');
    }
  }

  for (const [catId, cand] of entries) {
    const voteId = `${config.campaignId}__${day}__${catId}__${voter.id}`;
    await setDoc(
      doc(db, 'dailyVotes', voteId),
      {
        campaignId: config.campaignId,
        day,
        categoryId: catId,
        categoryTitle: activeCatMap.get(catId)?.title || catId,
        voterId: voter.id,
        voterName: voter.name || 'Participant',
        candidateId: cand.id,
        candidateName: cand.name || 'Participant',
        updatedAt: serverTimestamp(),
      },
      { merge: true },
    );
  }
  return { count: entries.length, day };
}

export async function clearMyVoteForCategory({ config, voterId, categoryId }) {
  if (!voterId || !config?.campaignId) return;
  const win = computeDailyWindowState(config);
  if (win.phase !== 'open') throw new Error('Voting is already closed.');
  const voteId = `${config.campaignId}__${win.kyiv.dateKey}__${categoryId}__${voterId}`;
  await deleteDoc(doc(db, 'dailyVotes', voteId));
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
      .map((c) => `${c.categoryTitle}: ${c.winners.map((w) => w.name).join(', ')} (+${rewardPoints} PTS)`);

    // Deterministic announcement doc per campaign+day so results alert fires only once
    await setDoc(doc(db, 'announcements', `dv_res_${resultId}`), {
      kind: 'daily_voting_results',
      templateType: 'voting_results',
      stickerKey: 'dailyWinner',
      title: `Daily Voting Results — ${day}`,
      message: winnerLines.length
        ? `${winnerLines.join('\n')}`
        : 'Today’s voting has closed — no votes were cast in any category.',
      type: 'celebration',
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
