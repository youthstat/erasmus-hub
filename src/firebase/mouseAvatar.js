import { collection, doc, runTransaction, serverTimestamp } from 'firebase/firestore';
import { db } from './config.js';
import { bgStorageValue, COSTUME_BY_ID, findBgEntry, nextCostumePrice } from '../config/costumes.js';

const fail = (code, message) => Object.assign(new Error(message), { code });

export function isCostumeUnlocked(costumeId, ownedCostumes = []) {
  const c = COSTUME_BY_ID.get(costumeId);
  if (!c) return false;
  if (c.free) return true;
  return Array.isArray(ownedCostumes) && ownedCostumes.includes(costumeId);
}

export function isBgUnlocked(bgValue, ownedBgs = [], currentSavedBg = null) {
  const bg = findBgEntry(bgValue);
  if (!bg) return false;
  if (bg.free) return true;
  if (Array.isArray(ownedBgs)) {
    const ownedLower = ownedBgs.map((x) => String(x).toLowerCase());
    if (ownedLower.includes(bg.id.toLowerCase())) return true;
    if (bg.hex && ownedLower.includes(bg.hex.toLowerCase())) return true;
  }
  if (currentSavedBg && bgStorageValue(bg).toLowerCase() === String(currentSavedBg).toLowerCase()) {
    return true;
  }
  return false;
}

export async function saveMouseLook(userId, { costumeId = 'plain', bgColor = '#FFE600' }) {
  if (!userId) throw fail('noauth', 'Sign in first.');
  const costume = COSTUME_BY_ID.get(costumeId);
  if (!costume) throw fail('invalid', 'Unknown mouse costume.');

  const uRef = doc(db, 'users', userId);
  return runTransaction(db, async (tx) => {
    const snap = await tx.get(uRef);
    if (!snap.exists()) throw fail('nouser', 'Account not found.');
    const u = snap.data();
    if (!isCostumeUnlocked(costumeId, u.ownedCostumes)) {
      throw fail('locked', 'Buy this costume first before equipping it!');
    }
    if (!isBgUnlocked(bgColor, u.ownedBgs, u.avatarBg)) {
      throw fail('locked_bg', 'Buy this background first before equipping it!');
    }
    tx.update(uRef, {
      avatarCostume: costumeId,
      avatarBg: bgStorageValue(bgColor),
      avatarUpdatedAt: serverTimestamp(),
    });
  });
}

export async function buyMouseCostume({ userId, costumeId, currency, bgColor = '#FFE600' }) {
  if (!userId) throw fail('noauth', 'Sign in first.');
  const costume = COSTUME_BY_ID.get(costumeId);
  if (!costume) throw fail('invalid', 'Unknown mouse costume.');

  const uRef = doc(db, 'users', userId);
  const s2048Ref = doc(db, 'game2048Scores', userId);

  return runTransaction(db, async (tx) => {
    const [uSnap, s2048Snap] = await Promise.all([tx.get(uRef), tx.get(s2048Ref)]);
    if (!uSnap.exists()) throw fail('nouser', 'Account not found.');
    const u = uSnap.data();
    const bgPatch = isBgUnlocked(bgColor, u.ownedBgs, u.avatarBg) ? { avatarBg: bgStorageValue(bgColor) } : {};

    if (costume.free) {
      tx.update(uRef, { avatarCostume: costumeId, ...bgPatch });
      return { costume, price: 0, currency };
    }

    const owned = Array.isArray(u.ownedCostumes) ? u.ownedCostumes : [];
    if (owned.includes(costumeId)) {
      tx.update(uRef, { avatarCostume: costumeId, ...bgPatch });
      return { costume, price: 0, currency, alreadyOwned: true };
    }

    const paidOwnedCount = owned.filter((id) => {
      const c = COSTUME_BY_ID.get(id);
      return c && !c.free;
    }).length;
    const price = nextCostumePrice(paidOwnedCount);
    const nextOwned = [...owned, costumeId];

    if (currency === 'game2048') {
      const currentWallet =
        typeof u.game2048Points === 'number'
          ? u.game2048Points
          : s2048Snap.exists()
            ? Number(s2048Snap.data().bestScore) || 0
            : 0;
      if (currentWallet < price.game2048) {
        throw fail('funds', `You need ${price.game2048.toLocaleString('en-US')} Outfit Coins (you have ${currentWallet.toLocaleString('en-US')}).`);
      }
      tx.update(uRef, {
        game2048Points: currentWallet - price.game2048,
        ownedCostumes: nextOwned,
        avatarCostume: costumeId,
        ...bgPatch,
        avatarUpdatedAt: serverTimestamp(),
      });
      return { costume, price: price.game2048, currency: 'game2048' };
    }

    // Default: Hub Points (PTS)
    const currentScore = Number(u.score);
    if (!Number.isFinite(currentScore) || currentScore < price.pts) {
      throw fail('funds', `You need ${price.pts} PTS to unlock this outfit.`);
    }
    tx.update(uRef, {
      score: currentScore - price.pts,
      ownedCostumes: nextOwned,
      avatarCostume: costumeId,
      ...bgPatch,
      avatarUpdatedAt: serverTimestamp(),
    });
    tx.set(doc(collection(db, 'pointsLog')), {
      userId,
      delta: -price.pts,
      reason: `🐭 Mouse wardrobe: ${costume.name}`,
      createdAt: serverTimestamp(),
    });
    return { costume, price: price.pts, currency: 'pts' };
  });
}

export async function buyMouseBg({ userId, bgId, currency, costumeId = null }) {
  if (!userId) throw fail('noauth', 'Sign in first.');
  const bg = findBgEntry(bgId);
  if (!bg) throw fail('invalid', 'Unknown background.');

  const uRef = doc(db, 'users', userId);
  const s2048Ref = doc(db, 'game2048Scores', userId);

  return runTransaction(db, async (tx) => {
    const [uSnap, s2048Snap] = await Promise.all([tx.get(uRef), tx.get(s2048Ref)]);
    if (!uSnap.exists()) throw fail('nouser', 'Account not found.');
    const u = uSnap.data();

    const storedBg = bgStorageValue(bg);
    const costumePatch =
      costumeId && isCostumeUnlocked(costumeId, u.ownedCostumes)
        ? { avatarCostume: costumeId }
        : {};

    const ownedBgs = Array.isArray(u.ownedBgs) ? u.ownedBgs : [];
    if (isBgUnlocked(bg.id, ownedBgs)) {
      tx.update(uRef, { avatarBg: storedBg, ...costumePatch });
      return { bg, price: 0, currency, alreadyOwned: true };
    }

    const nextOwnedBgs = [...ownedBgs, bg.id];

    if (currency === 'game2048') {
      const currentWallet =
        typeof u.game2048Points === 'number'
          ? u.game2048Points
          : s2048Snap.exists()
            ? Number(s2048Snap.data().bestScore) || 0
            : 0;
      if (currentWallet < bg.priceCoins) {
        throw fail('funds', `You need ${bg.priceCoins.toLocaleString('en-US')} Outfit Coins (you have ${currentWallet.toLocaleString('en-US')}).`);
      }
      tx.update(uRef, {
        game2048Points: currentWallet - bg.priceCoins,
        ownedBgs: nextOwnedBgs,
        avatarBg: storedBg,
        ...costumePatch,
        avatarUpdatedAt: serverTimestamp(),
      });
      return { bg, price: bg.priceCoins, currency: 'game2048' };
    }

    const currentScore = Number(u.score);
    if (!Number.isFinite(currentScore) || currentScore < bg.pricePts) {
      throw fail('funds', `You need ${bg.pricePts} PTS to unlock this background.`);
    }
    tx.update(uRef, {
      score: currentScore - bg.pricePts,
      ownedBgs: nextOwnedBgs,
      avatarBg: storedBg,
      ...costumePatch,
      avatarUpdatedAt: serverTimestamp(),
    });
    tx.set(doc(collection(db, 'pointsLog')), {
      userId,
      delta: -bg.pricePts,
      reason: `🎨 Mouse background: ${bg.label}`,
      createdAt: serverTimestamp(),
    });
    return { bg, price: bg.pricePts, currency: 'pts' };
  });
}
