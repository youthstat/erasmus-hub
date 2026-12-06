import {
  doc, onSnapshot, runTransaction, setDoc, getDoc, serverTimestamp, arrayUnion,
} from 'firebase/firestore';
import { db } from './config.js';
import { sendSubmission } from './services.js';
import { coinsForPoints } from './wallet.js';
import { getKyivParts } from '../utils/kyivTime.js';
import { normalizeUrl } from '../utils/mission.js';

export const MOUSE_CHALLENGE_PTS = 25;
export const MOUSE_CHALLENGE_COINS = coinsForPoints(MOUSE_CHALLENGE_PTS);
export const MOUSE_CHALLENGE_MAX_DAILY_DRAWS = 3;

const CONFIG_REF = () => doc(db, 'settings', 'mouseChallenges');
const userStateRef = (userId) => doc(db, 'settings', `mcUser_${userId}`);
const noop = () => {};

export const SEED_MOUSE_CHALLENGES = [
  {
    id: 'mc_drive_photos',
    title: 'Activity Snapshots -> Google Drive',
    details: 'Capture 3–5 bright, candid photos of today’s session, energizer, or teamwork and upload them to the shared Google Drive folder. Paste the Drive link and add a quick note as proof.',
    proofHint: 'Google Drive link showing your uploaded photos',
    needsDrive: true,
    active: true,
  },
  {
    id: 'mc_project_reel',
    title: 'Project Story or Short Reel',
    details: 'Create a short video, Instagram/TikTok Story, or Reel showing what is happening today in "AI and Young People" and tag Erasmus+ / the project. Share the link or tell organizers where it is posted.',
    proofHint: 'Link to your Story, Reel, or post + short note',
    needsDrive: true,
    active: true,
  },
  {
    id: 'mc_mini_interview',
    title: '15–30s Cross-Country Mini Interview',
    details: 'Film a quick 15–30 second clip asking 2 participants from different countries one fun or surprising question about AI or this youth exchange. Upload it to Google Drive or post a Story.',
    proofHint: 'Google Drive clip link or social link',
    needsDrive: true,
    active: true,
  },
  {
    id: 'mc_behind_scenes',
    title: 'Behind-the-Scenes Promo Clip',
    details: 'Record a fun behind-the-scenes moment (workshop prep, Cultural Evening rehearsal, or coffee-break energy) to promote the project. Upload to Drive or post & share the link.',
    proofHint: 'Drive or post link of the clip/upload',
    needsDrive: true,
    active: true,
  },
  {
    id: 'mc_quote_spotlight',
    title: 'Participant Quote Spotlight',
    details: 'Take a portrait or candid shot of someone from another country with their favorite exchange quote or takeaway so far, then post it or upload it to Google Drive.',
    proofHint: 'Quote + Google Drive or post link',
    needsDrive: true,
    active: true,
  },
  {
    id: 'mc_three_photo_recap',
    title: '3-Frame Day Recap',
    details: 'Put together a 3-photo mini story of today (Morning Energizer · Workshop Moment · Group Vibe), share it on social media or Google Drive, and send organizers the link.',
    proofHint: 'Post or Google Drive link + short note',
    needsDrive: true,
    active: true,
  },
  {
    id: 'mc_erasmus_fact',
    title: 'AI & Erasmus+ Takeaway Card',
    details: 'Make a quick phone/Canva slide or Story sharing 1 smart insight or myth-buster you learned today, upload or post it to spread project results, and submit your link.',
    proofHint: 'Link to your graphic or Story + short note',
    needsDrive: true,
    active: true,
  },
  {
    id: 'mc_group_boomerang',
    title: 'International Crew Wave / Boomerang',
    details: 'Gather at least 4 people from different countries for a high-energy wave, boomerang, or short shoutout about the exchange and upload it to Google Drive or social Stories.',
    proofHint: 'Google Drive link or Story link',
    needsDrive: true,
    active: true,
  },
];

function normalizeConfig(data) {
  const raw = data && typeof data === 'object' ? data : {};
  const tasks = Array.isArray(raw.tasks) && raw.tasks.length > 0 ? raw.tasks : SEED_MOUSE_CHALLENGES;
  return {
    rewardPts: Math.max(1, Number(raw.rewardPts) || MOUSE_CHALLENGE_PTS),
    dailyMaxDraws: Math.max(1, Number(raw.dailyMaxDraws) || MOUSE_CHALLENGE_MAX_DAILY_DRAWS),
    tasks: tasks.map((t, i) => ({
      id: t.id || `mc_${i + 1}`,
      title: String(t.title || 'Mouse Challenge').trim(),
      details: String(t.details || '').trim(),
      proofHint: String(t.proofHint || 'Google Drive or social link').trim(),
      needsDrive: t.needsDrive !== false,
      active: t.active !== false,
    })),
  };
}

export function subscribeMouseChallenges(cb, onErr = noop) {
  return onSnapshot(
    CONFIG_REF(),
    (snap) => cb(normalizeConfig(snap.exists() ? snap.data() : null)),
    onErr,
  );
}

export async function ensureMouseChallengesSeeded() {
  const ref = CONFIG_REF();
  const snap = await getDoc(ref);
  if (!snap.exists() || !Array.isArray(snap.data()?.tasks) || snap.data().tasks.length === 0) {
    await setDoc(ref, {
      rewardPts: MOUSE_CHALLENGE_PTS,
      dailyMaxDraws: MOUSE_CHALLENGE_MAX_DAILY_DRAWS,
      tasks: SEED_MOUSE_CHALLENGES,
      economyV2: true,
      updatedAt: serverTimestamp(),
    }, { merge: true });
    return;
  }
  const existing = snap.data();
  if (!existing?.economyV2) {
    const seedById = new Map(SEED_MOUSE_CHALLENGES.map((s) => [s.id, s]));
    const updatedTasks = existing.tasks.map((t) => {
      const seedMatch = seedById.get(t.id);
      if (!seedMatch) return t;
      return {
        ...t,
        details: String(t.details || '').includes('screenshot') ? seedMatch.details : t.details,
        proofHint: String(t.proofHint || '').includes('screenshot') ? seedMatch.proofHint : t.proofHint,
      };
    });
    await setDoc(ref, {
      rewardPts: existing.rewardPts === 20 ? MOUSE_CHALLENGE_PTS : (Number(existing.rewardPts) || MOUSE_CHALLENGE_PTS),
      tasks: updatedTasks,
      economyV2: true,
      updatedAt: serverTimestamp(),
    }, { merge: true });
  }
}

export async function saveMouseChallengeTask(taskData, id = null) {
  const title = String(taskData?.title || '').trim().slice(0, 90);
  const details = String(taskData?.details || '').trim().slice(0, 400);
  const proofHint = String(taskData?.proofHint || 'Google Drive or social link').trim().slice(0, 140);
  if (title.length < 3) throw new Error('Enter a challenge title (at least 3 characters).');
  if (details.length < 6) throw new Error('Describe what the participant should do.');

  await runTransaction(db, async (tx) => {
    const ref = CONFIG_REF();
    const snap = await tx.get(ref);
    const cur = normalizeConfig(snap.exists() ? snap.data() : null);
    const taskId = id || `mc_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
    const nextItem = {
      id: taskId,
      title,
      details,
      proofHint,
      needsDrive: taskData?.needsDrive !== false,
      active: taskData?.active !== false,
    };
    const exists = cur.tasks.some((t) => t.id === taskId);
    const nextTasks = exists
      ? cur.tasks.map((t) => (t.id === taskId ? nextItem : t))
      : [...cur.tasks, nextItem];

    tx.set(ref, {
      rewardPts: cur.rewardPts,
      dailyMaxDraws: cur.dailyMaxDraws,
      tasks: nextTasks,
      updatedAt: serverTimestamp(),
    }, { merge: true });
  });
}

export async function deleteMouseChallengeTask(id) {
  if (!id) return;
  await runTransaction(db, async (tx) => {
    const ref = CONFIG_REF();
    const snap = await tx.get(ref);
    const cur = normalizeConfig(snap.exists() ? snap.data() : null);
    const nextTasks = cur.tasks.filter((t) => t.id !== id);
    tx.set(ref, {
      rewardPts: cur.rewardPts,
      dailyMaxDraws: cur.dailyMaxDraws,
      tasks: nextTasks,
      updatedAt: serverTimestamp(),
    }, { merge: true });
  });
}

export async function resetMouseChallengesToSeed() {
  await setDoc(CONFIG_REF(), {
    rewardPts: MOUSE_CHALLENGE_PTS,
    dailyMaxDraws: MOUSE_CHALLENGE_MAX_DAILY_DRAWS,
    tasks: SEED_MOUSE_CHALLENGES,
    economyV2: true,
    updatedAt: serverTimestamp(),
  }, { merge: true });
}

export function subscribeMyMouseChallengeState(userId, cb, onErr = noop) {
  if (!userId) {
    cb(null);
    return () => {};
  }
  return onSnapshot(
    userStateRef(userId),
    (snap) => {
      if (!snap.exists()) {
        cb(null);
        return;
      }
      cb({ id: snap.id, ...snap.data() });
    },
    onErr,
  );
}

export async function drawMouseChallenge({ userId, isSkip = false }) {
  if (!userId) throw new Error('Sign in first to draw a Mouse Challenge.');
  const today = getKyivParts().dateKey;

  return runTransaction(db, async (tx) => {
    const cfgRef = CONFIG_REF();
    const stRef = userStateRef(userId);
    const [cfgSnap, stSnap] = await Promise.all([tx.get(cfgRef), tx.get(stRef)]);

    const cfg = normalizeConfig(cfgSnap.exists() ? cfgSnap.data() : null);
    const activeTasks = cfg.tasks.filter((t) => t.active !== false);
    if (!activeTasks.length) {
      throw new Error('No active Mouse Challenges are in the box yet. Ask the organizers!');
    }

    const prev = stSnap.exists() ? stSnap.data() : {};
    const sameDay = prev.day === today;
    const drawsToday = sameDay ? Number(prev.drawsToday) || 0 : 0;
    const skipsToday = sameDay ? Number(prev.skipsToday) || 0 : 0;
    const drawnTodayIds = sameDay && Array.isArray(prev.drawnTodayIds) ? prev.drawnTodayIds : [];
    const currentTaskId = sameDay ? prev.currentTaskId || null : null;
    const completedSet = new Set(Array.isArray(prev.completedTaskIds) ? prev.completedTaskIds : []);
    const submittedDay = sameDay ? prev.submittedDay || null : null;

    if (submittedDay === today) {
      throw new Error('You already submitted today’s Mouse Challenge! Come back tomorrow for a new one.');
    }

    if (!isSkip && currentTaskId) {
      const existing = activeTasks.find((t) => t.id === currentTaskId);
      if (existing) {
        return {
          task: existing,
          drawsToday,
          maxDraws: cfg.dailyMaxDraws,
          remainingChances: Math.max(0, cfg.dailyMaxDraws - drawsToday),
        };
      }
    }

    if (drawsToday >= cfg.dailyMaxDraws) {
      throw new Error(`You have used all ${cfg.dailyMaxDraws} chances for today. Complete your current challenge or come back tomorrow!`);
    }

    // Never give a challenge the participant already completed
    const notCompleted = activeTasks.filter((t) => !completedSet.has(t.id));
    if (!notCompleted.length) {
      throw new Error('You have already completed every Mouse Challenge in the box! Ask organizers to add new ones.');
    }

    const notDrawnToday = notCompleted.filter((t) => t.id !== currentTaskId && !drawnTodayIds.includes(t.id));
    const otherUncompleted = notCompleted.filter((t) => t.id !== currentTaskId);
    const pool = notDrawnToday.length ? notDrawnToday : (otherUncompleted.length ? otherUncompleted : notCompleted);

    if (isSkip && currentTaskId && pool.length === 1 && pool[0].id === currentTaskId) {
      throw new Error('No other uncompleted challenges remain in the box right now.');
    }

    const chosen = pool[Math.floor(Math.random() * pool.length)];
    const nextDrawsToday = drawsToday + 1;
    const nextSkipsToday = isSkip ? skipsToday + 1 : skipsToday;
    const nextDrawnIds = [...new Set([...drawnTodayIds, chosen.id])];

    tx.set(stRef, {
      userId,
      day: today,
      drawsToday: nextDrawsToday,
      skipsToday: nextSkipsToday,
      drawnTodayIds: nextDrawnIds,
      currentTaskId: chosen.id,
      currentTaskTitle: chosen.title,
      completedTaskIds: [...completedSet],
      submittedDay: prev.submittedDay || null,
      submittedTaskId: prev.submittedTaskId || null,
      lastSubmissionId: prev.lastSubmissionId || null,
      updatedAt: serverTimestamp(),
    }, { merge: true });

    return {
      task: chosen,
      drawsToday: nextDrawsToday,
      maxDraws: cfg.dailyMaxDraws,
      remainingChances: Math.max(0, cfg.dailyMaxDraws - nextDrawsToday),
    };
  });
}

export async function submitMouseChallengeProof({
  user,
  task,
  proofLink = '',
  proofNote = '',
  proofPhoto = '',
  webhookUrl = '',
}) {
  if (!user?.id) throw new Error('Sign in first.');
  if (!task?.id) throw new Error('Draw a Mouse Challenge first.');

  const rawLink = String(proofLink || '').trim();
  const normalizedLink = rawLink ? normalizeUrl(rawLink) : '';
  if (rawLink && !normalizedLink) {
    throw new Error('Paste a valid link starting with https:// (or leave the link blank and write a proof note).');
  }

  const cleanNote = String(proofNote || '').trim().slice(0, 320);
  const cleanPhoto = typeof proofPhoto === 'string' && proofPhoto.startsWith('data:image/') && proofPhoto.length < 280000
    ? proofPhoto
    : '';

  if (!normalizedLink && !cleanPhoto && cleanNote.length < 4) {
    throw new Error('Attach a Google Drive / social post link or write a short proof note.');
  }

  const cfgSnap = await getDoc(CONFIG_REF()).catch(() => null);
  const cfg = normalizeConfig(cfgSnap?.exists?.() ? cfgSnap.data() : null);
  const rewardPts = cfg.rewardPts;
  const rewardCoins = coinsForPoints(rewardPts);
  const today = getKyivParts().dateKey;
  const subId = `${user.id}__mc_${today}__${task.id}`;

  const summaryParts = [];
  if (normalizedLink) summaryParts.push(normalizedLink);
  if (cleanNote) summaryParts.push(cleanNote);
  if (!summaryParts.length && cleanPhoto) summaryParts.push('Screenshot proof attached');
  const summaryText = summaryParts.join(' — ');

  await sendSubmission(
    subId,
    {
      kind: 'mouse_challenge',
      taskId: task.id,
      missionId: `mc_${task.id}`,
      missionTitle: `🐭 Mouse Challenge: ${task.title}`,
      points: rewardPts,
      coins: rewardCoins,
      userId: user.id,
      userName: user.name || 'Participant',
      proofType: normalizedLink ? 'link' : 'comment',
      proofValue: summaryText,
      proofLink: normalizedLink,
      proofNote: cleanNote,
      proofPhoto: cleanPhoto,
    },
    { autoClaim: false, webhookUrl },
  );

  await setDoc(userStateRef(user.id), {
    userId: user.id,
    day: today,
    currentTaskId: task.id,
    currentTaskTitle: task.title,
    submittedDay: today,
    submittedTaskId: task.id,
    lastSubmissionId: subId,
    updatedAt: serverTimestamp(),
  }, { merge: true });

  return {
    subId,
    points: rewardPts,
    coins: rewardCoins,
    day: today,
  };
}

export async function markMouseChallengeCompleted(userId, taskId) {
  if (!userId || !taskId) return;
  await setDoc(userStateRef(userId), {
    completedTaskIds: arrayUnion(taskId),
    updatedAt: serverTimestamp(),
  }, { merge: true });
}
