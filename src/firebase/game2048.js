import {
  collection, doc, getDocs, onSnapshot, orderBy, query,
  runTransaction, serverTimestamp, writeBatch, increment, setDoc,
} from 'firebase/firestore';
import { db } from './config.js';
import { buildUserRewardPatch, coinsForPoints, s2048DocRef } from './wallet.js';

const list = (s) => s.docs.map((d) => ({ id: d.id, ...d.data() }));
const noop = () => {};

export const PRIZES_2048 = [200, 100, 50];

export const subscribe2048Scores = (cb, onErr = noop) =>
  onSnapshot(query(collection(db, 'game2048Scores'), orderBy('bestScore', 'desc')), (s) => cb(list(s)), onErr);

export const subscribe2048Config = (cb, onErr = noop) =>
  onSnapshot(doc(db, 'game2048Config', 'main'), (s) => cb(s.exists() ? s.data() : { awarded: false, winners: [] }), onErr);

export async function save2048Score(user, score, country = '', walletDelta = 0) {
  const clean = Math.max(0, Math.floor(Number(score) || 0));
  const addWallet = Math.max(0, Math.floor(Number(walletDelta) || 0));
  if (!user?.id || (clean <= 0 && addWallet <= 0)) return { saved: false, bestScore: 0, walletAdded: 0 };

  const ref = doc(db, 'game2048Scores', user.id);
  const uRef = doc(db, 'users', user.id);
  return runTransaction(db, async (tx) => {
    const [snap, uSnap] = await Promise.all([tx.get(ref), tx.get(uRef)]);
    const prev = snap.exists() ? Number(snap.data().bestScore) || 0 : 0;
    const isRecord = clean > prev;

    if (isRecord) {
      tx.set(ref, {
        userId: user.id,
        userName: user.name,
        country: country || user.country || '',
        bestScore: clean,
        updatedAt: serverTimestamp(),
      });
    }

    let newWallet = 0;
    if (addWallet > 0 && uSnap.exists()) {
      const u = uSnap.data();
      const curWallet = typeof u.game2048Points === 'number' ? u.game2048Points : prev;
      newWallet = curWallet + addWallet;
      tx.update(uRef, { game2048Points: newWallet });
    }

    return { saved: isRecord, bestScore: Math.max(prev, clean), walletAdded: addWallet, newWallet };
  });
}

export async function awardTop3Prizes() {
  const scoresSnap = await getDocs(query(collection(db, 'game2048Scores'), orderBy('bestScore', 'desc')));
  const top3 = list(scoresSnap).filter((s) => (s.bestScore || 0) > 0).slice(0, 3);
  if (!top3.length) throw new Error('No 2048 scores recorded yet.');

  return runTransaction(db, async (tx) => {
    const cfgRef = doc(db, 'game2048Config', 'main');
    const cfgSnap = await tx.get(cfgRef);
    if (cfgSnap.exists() && cfgSnap.data().awarded) {
      throw new Error('Top 3 prizes have already been awarded.');
    }
    const [userSnaps, s2048Snaps] = await Promise.all([
      Promise.all(top3.map((s) => tx.get(doc(db, 'users', s.userId)))),
      Promise.all(top3.map((s) => tx.get(s2048DocRef(s.userId)))),
    ]);
    const winners = [];
    top3.forEach((entry, idx) => {
      const prize = PRIZES_2048[idx];
      const uSnap = userSnaps[idx];
      if (!uSnap.exists()) return;
      const uRef = doc(db, 'users', entry.userId);
      tx.update(uRef, buildUserRewardPatch(uSnap.data(), s2048Snaps[idx], prize));
      tx.set(doc(collection(db, 'pointsLog')), {
        userId: entry.userId,
        delta: prize,
        coinsDelta: coinsForPoints(prize),
        reason: `🏆 Rattie 2048: #${idx + 1} place`,
        createdAt: serverTimestamp(),
      });
      winners.push({
        place: idx + 1,
        userId: entry.userId,
        userName: uSnap.data().name || entry.userName,
        bestScore: entry.bestScore,
        prize,
      });
    });
    tx.set(cfgRef, { awarded: true, awardedAt: serverTimestamp(), winners });
    return winners;
  });
}

export async function reset2048Game() {
  const snap = await getDocs(collection(db, 'game2048Scores'));
  for (let i = 0; i < snap.docs.length; i += 400) {
    const batch = writeBatch(db);
    snap.docs.slice(i, i + 400).forEach((d) => batch.delete(d.ref));
    await batch.commit();
  }
  await setDoc(doc(db, 'game2048Config', 'main'), { awarded: false, winners: [] });
}
