import {
  collection, doc, onSnapshot, query, orderBy, limit,
  setDoc, runTransaction, serverTimestamp,
} from 'firebase/firestore';
import { db } from './config.js';
import { ADMIN_NOTIFY_EMAIL, PADLET_URL, REFLECTION_POINTS_PER_DAY } from '../config/settings.js';
import { todayKey } from './punishment.js';
import { buildUserRewardPatch, coinsForPoints, s2048DocRef } from './wallet.js';
import { dispatchAdminAlert } from './notify.js';
import { normalizeUrl } from '../utils/mission.js';

const list = (s) => s.docs.map((d) => ({ id: d.id, ...d.data() }));
const noop = () => {};
const fail = (code, message) => Object.assign(new Error(message), { code });

export const subscribeReflectionConfig = (cb, onErr = noop) =>
  onSnapshot(
    doc(db, 'settings', 'reflection'),
    (s) => {
      const d = s.exists() ? s.data() : {};
      cb({
        padletUrl: d.padletUrl ?? PADLET_URL,
        pointsPerDay: Number(d.pointsPerDay) || REFLECTION_POINTS_PER_DAY,
        teams: Array.isArray(d.teams) ? d.teams : [],
      });
    },
    onErr,
  );

export const subscribeReflectionLogs = (cb, onErr = noop) =>
  onSnapshot(query(collection(db, 'reflectionLogs'), orderBy('createdAt', 'desc'), limit(200)), (s) => cb(list(s)), onErr);

export const saveReflectionConfig = (patch) => {
  const next = { ...patch };
  if (next.padletUrl !== undefined) {
    const raw = String(next.padletUrl || '').trim();
    if (!raw) {
      next.padletUrl = '';
    } else {
      const clean = normalizeUrl(raw);
      if (!clean) throw fail('url', 'Enter a valid http:// or https:// URL for the Padlet / Reflection form.');
      next.padletUrl = clean;
    }
  }
  return setDoc(doc(db, 'settings', 'reflection'), { ...next, updatedAt: serverTimestamp() }, { merge: true });
};

// Normalize legacy logs (no status field) as 'approved'
export const reflectionLogStatus = (log) => log?.status || 'approved';

/**
 * Participant clicks "Reflection happened today" once for their team.
 * Creates a pending review request for Admin (Admin checks Padlet first, then awards points).
 * If isAdmin === true (manual immediate credit from Admin Panel), approves & awards points immediately.
 */
export async function confirmReflectionDone(
  { teamId, userId, userName, isAdmin = false, day = todayKey() },
  notifyOptions = {},
) {
  if (!teamId) throw fail('noteam', 'You are not in a reflection team yet.');
  const cfgRef = doc(db, 'settings', 'reflection');
  const logRef = doc(db, 'reflectionLogs', `${teamId}_${day}`);

  const res = await runTransaction(db, async (tx) => {
    const [cfgSnap, logSnap] = await Promise.all([tx.get(cfgRef), tx.get(logRef)]);
    if (logSnap.exists()) {
      const existingStatus = reflectionLogStatus(logSnap.data());
      throw fail(
        'already',
        existingStatus === 'pending'
          ? 'Your team has already sent today’s reflection for admin review!'
          : 'Your team has already completed and received points for today’s reflection!',
      );
    }

    const cfg = cfgSnap.exists() ? cfgSnap.data() : {};
    const teams = Array.isArray(cfg.teams) ? cfg.teams : [];
    const team = teams.find((t) => t.id === teamId);
    if (!team) throw fail('missing', 'Reflection team not found.');

    const members = Array.isArray(team.memberIds) ? [...new Set(team.memberIds.filter(Boolean))] : [];
    if (!members.length) throw fail('empty', 'This team has no members yet.');
    if (!isAdmin && (!userId || !members.includes(userId))) {
      throw fail('forbidden', 'Only a member of this team can submit today’s reflection.');
    }

    const pts = Math.max(1, Number(cfg.pointsPerDay) || REFLECTION_POINTS_PER_DAY);

    if (isAdmin) {
      const [userSnaps, s2048Snaps, dayLocks] = await Promise.all([
        Promise.all(members.map((id) => tx.get(doc(db, 'users', id)))),
        Promise.all(members.map((id) => tx.get(s2048DocRef(id)))),
        Promise.all(members.map((id) => tx.get(doc(db, 'reflectionUserDays', `${id}_${day}`)))),
      ]);
      const credited = [];
      members.forEach((id, i) => {
        const uSnap = userSnaps[i];
        const lockSnap = dayLocks[i];
        if (!uSnap.exists() || uSnap.data()?.isDemo || lockSnap.exists()) return;
        tx.update(doc(db, 'users', id), buildUserRewardPatch(uSnap.data(), s2048Snaps[i], pts));
        tx.set(doc(db, 'reflectionUserDays', `${id}_${day}`), {
          userId: id,
          teamId: team.id,
          day,
          createdAt: serverTimestamp(),
        });
        tx.set(doc(collection(db, 'pointsLog')), {
          userId: id,
          delta: pts,
          coinsDelta: coinsForPoints(pts),
          reason: `🪞 Daily reflection · ${team.name} (${day})`,
          createdAt: serverTimestamp(),
        });
        tx.set(doc(collection(db, 'pointNotices')), {
          userId: id,
          kind: 'admin',
          amount: pts,
          coinsDelta: coinsForPoints(pts),
          title: `Daily reflection approved! +${pts} PTS`,
          comment: `${team.name} (${day})`,
          seen: false,
          createdAt: serverTimestamp(),
        });
        credited.push(id);
      });
      tx.set(logRef, {
        teamId: team.id,
        teamName: team.name,
        day,
        status: 'approved',
        memberIds: credited,
        points: pts,
        confirmedBy: userId || 'admin',
        confirmedByName: userName || 'Admin',
        approvedAt: serverTimestamp(),
        createdAt: serverTimestamp(),
      });
      return { creditedCount: credited.length, points: pts, teamName: team.name, status: 'approved' };
    }

    // Participant submission -> pending Padlet review by Admin
    tx.set(logRef, {
      teamId: team.id,
      teamName: team.name,
      day,
      status: 'pending',
      memberIds: members,
      points: pts,
      confirmedBy: userId,
      confirmedByName: userName || 'Participant',
      createdAt: serverTimestamp(),
    });
    return { memberCount: members.length, points: pts, teamName: team.name, status: 'pending' };
  });

  if (res.status === 'pending') {
    dispatchAdminAlert(
      {
        event: 'reflection_submitted',
        title: `🪞 Group Reflection Done · ${res.teamName}`,
        caseNo: day,
        category: `Daily Reflection (${res.teamName})`,
        priority: 'normal',
        from: userName || 'Team Member',
        message: `${res.teamName} marked today’s reflection (${day}) as done! Review their Padlet board and approve +${res.points} PTS for all ${res.memberCount} members.`,
        adminEmail: ADMIN_NOTIFY_EMAIL,
        createdAt: new Date().toISOString(),
      },
      notifyOptions.webhookUrl,
    );
  }

  return res;
}

/**
 * Admin approves a pending team reflection log after reviewing Padlet -> awards points to team members.
 */
export async function approveReflectionLog(log) {
  if (!log?.id) return { creditedCount: 0, points: 0 };
  const cfgRef = doc(db, 'settings', 'reflection');
  const logRef = doc(db, 'reflectionLogs', log.id);

  return runTransaction(db, async (tx) => {
    const [cfgSnap, logSnap] = await Promise.all([tx.get(cfgRef), tx.get(logRef)]);
    if (!logSnap.exists()) throw fail('missing', 'Reflection request was not found.');
    const cur = logSnap.data();
    if (reflectionLogStatus(cur) === 'approved') {
      return { creditedCount: (cur.memberIds || []).length, points: Number(cur.points) || REFLECTION_POINTS_PER_DAY };
    }

    const cfg = cfgSnap.exists() ? cfgSnap.data() : {};
    const pts = Math.max(1, Number(cur.points) || Number(cfg.pointsPerDay) || REFLECTION_POINTS_PER_DAY);
    const day = cur.day || todayKey();
    const teams = Array.isArray(cfg.teams) ? cfg.teams : [];
    const team = teams.find((t) => t.id === cur.teamId);
    const members = [...new Set([...(Array.isArray(cur.memberIds) ? cur.memberIds : []), ...(Array.isArray(team?.memberIds) ? team.memberIds : [])].filter(Boolean))];

    const [userSnaps, s2048Snaps, dayLocks] = await Promise.all([
      Promise.all(members.map((id) => tx.get(doc(db, 'users', id)))),
      Promise.all(members.map((id) => tx.get(s2048DocRef(id)))),
      Promise.all(members.map((id) => tx.get(doc(db, 'reflectionUserDays', `${id}_${day}`)))),
    ]);

    const credited = [];
    members.forEach((id, i) => {
      const uSnap = userSnaps[i];
      const lockSnap = dayLocks[i];
      if (!uSnap.exists() || uSnap.data()?.isDemo || lockSnap.exists()) return;
      tx.update(doc(db, 'users', id), buildUserRewardPatch(uSnap.data(), s2048Snaps[i], pts));
      tx.set(doc(db, 'reflectionUserDays', `${id}_${day}`), {
        userId: id,
        teamId: cur.teamId,
        day,
        createdAt: serverTimestamp(),
      });
      tx.set(doc(collection(db, 'pointsLog')), {
        userId: id,
        delta: pts,
        coinsDelta: coinsForPoints(pts),
        reason: `🪞 Daily reflection · ${cur.teamName || 'Team'} (${day})`,
        createdAt: serverTimestamp(),
      });
      tx.set(doc(collection(db, 'pointNotices')), {
        userId: id,
        kind: 'admin',
        amount: pts,
        coinsDelta: coinsForPoints(pts),
        title: `Daily reflection approved! +${pts} PTS`,
        comment: `${cur.teamName || 'Team'} (${day})`,
        seen: false,
        createdAt: serverTimestamp(),
      });
      credited.push(id);
    });

    tx.update(logRef, {
      status: 'approved',
      points: pts,
      memberIds: credited.length ? credited : members,
      approvedAt: serverTimestamp(),
    });

    return { creditedCount: credited.length, points: pts, teamName: cur.teamName || 'Team' };
  });
}

export async function resetReflectionLog(log) {
  if (!log?.id) return;
  const members = Array.isArray(log.memberIds) ? log.memberIds : [];
  await runTransaction(db, async (tx) => {
    tx.delete(doc(db, 'reflectionLogs', log.id));
    if (log.day) {
      members.forEach((uid) => {
        tx.delete(doc(db, 'reflectionUserDays', `${uid}_${log.day}`));
      });
    }
  });
}
