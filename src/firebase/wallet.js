import { doc, increment } from 'firebase/firestore';
import { db } from './config.js';

export const OUTFIT_COINS_PER_HUB_PT = 10;

export function coinsForPoints(pts, explicitCoins = null) {
  if (explicitCoins !== null && explicitCoins !== undefined && Number.isFinite(Number(explicitCoins)) && Number(explicitCoins) >= 0) {
    return Math.round(Number(explicitCoins));
  }
  const amt = Number(pts) || 0;
  return amt > 0 ? Math.round(amt * OUTFIT_COINS_PER_HUB_PT) : 0;
}

/**
 * Computes the safe Firestore user update patch when crediting `deltaPts` Hub points.
 * Whenever `deltaPts > 0` (or `explicitCoins > 0`), ALSO awards Outfit Coins (`game2048Points`)
 * at `10 PTS = 100 Coins` (`OUTFIT_COINS_PER_HUB_PT = 10`) unless an explicit `explicitCoins`
 * amount is supplied. Uses atomic `increment()` when `game2048Points` already exists on the user
 * doc, and preserves any `game2048Scores/{userId}.bestScore` fallback for first-time initialization.
 */
export function buildUserRewardPatch(userData, s2048Snap, deltaPts, explicitCoins = null) {
  const amt = Number(deltaPts) || 0;
  const patch = {};
  if (amt !== 0) {
    patch.score = increment(amt);
  }
  const coinsToAdd = explicitCoins !== null && explicitCoins !== undefined
    ? Math.max(0, Math.round(Number(explicitCoins) || 0))
    : (amt > 0 ? Math.round(amt * OUTFIT_COINS_PER_HUB_PT) : 0);

  if (coinsToAdd > 0) {
    if (typeof userData?.game2048Points === 'number') {
      patch.game2048Points = increment(coinsToAdd);
    } else {
      const fallback = s2048Snap?.exists?.() ? Number(s2048Snap.data()?.bestScore) || 0 : 0;
      patch.game2048Points = fallback + coinsToAdd;
    }
  }
  return patch;
}

export const s2048DocRef = (userId) => doc(db, 'game2048Scores', userId);
