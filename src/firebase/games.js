import { collection, doc, getDoc, getDocs, setDoc, updateDoc, deleteDoc, onSnapshot, runTransaction, writeBatch, serverTimestamp, increment, query, where } from 'firebase/firestore';
import { db } from './config.js';
import { KILL_STORY_MAX, SF_PROFILE_BONUS, SF_PROFILE_MIN, SF_PROFILE_MAX, SF_PROFILE_FIELDS, RESET_EMAIL_WEBHOOK_URL, SITE_BRAND } from '../config/settings.js';
import { buildUserRewardPatch, coinsForPoints, s2048DocRef } from './wallet.js';
import { sendBrandedEmail } from './notify.js';
import { buildRattieMailImageUrl, buildSfSwapCodeHtmlEmail, getRattieMailStickerBase64 } from '../utils/passwordResetEmail.js';

/*
  Firestore collections
  Secret friend:  sfPlayers/{userId}   sfClaims/{targetId}   sfQuestions/{id}   sfDaily/{giverId_day}   (chat: see chat.js)
  Killer game:    kgPlayers/{userId}   kgClaims/{targetId}   kgItemClaims/{ownerId}
  Settings:       gameConfig/{sf|kg}   -> { excluded: [userId, ...], expectedEmails?: [emailLower, ...] }

  userId = id of the document in `users` (a person from the leaderboard).
  *Claims are locks: a targetId document exists while somebody is hunting / is secret friend of that person.
  Transactions on these documents guarantee that one name is never given to two players.
*/
export const GAMES = {
  sf: { players: 'sfPlayers', claims: 'sfClaims', chat: 'sfQuestions', daily: 'sfDaily', wardChat: 'sfWardMessages', wardDaily: 'sfWardDaily' },   // chat + daily counters are cleared with the game
  kg: { players: 'kgPlayers', claims: 'kgClaims', itemClaims: 'kgItemClaims' },
};

export const isJoined = (p) => !!(p && (p.joined || p.pinHash));   // pinHash = old accounts
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const fail = (code, message) => Object.assign(new Error(message), { code });
const readPlayers = async (game) =>
  (await getDocs(collection(db, GAMES[game].players))).docs.map((d) => ({ id: d.id, ...d.data() }));

const normCountry = (c) => String(c || '').trim().toLowerCase();

function preferCrossCountry(candidates, giverId, countryOfId) {
  if (!candidates.length || typeof countryOfId !== 'function') return candidates;
  const gc = normCountry(countryOfId(giverId));
  if (!gc) return candidates;
  const diff = candidates.filter((id) => {
    const tc = normCountry(countryOfId(id));
    return tc && tc !== gc;
  });
  if (diff.length) return diff;
  const unknown = candidates.filter((id) => !normCountry(countryOfId(id)));
  if (unknown.length) return unknown;
  return candidates;
}

function isCrossCountry(a, b, countryOfId) {
  if (typeof countryOfId !== 'function') return false;
  const ca = normCountry(countryOfId(a));
  const cb = normCountry(countryOfId(b));
  return Boolean(ca && cb && ca !== cb);
}

/* ---------- live subscriptions ---------- */
export const subscribePlayers = (game, cb, onErr) =>
  onSnapshot(collection(db, GAMES[game].players), (s) => cb(s.docs.map((d) => ({ id: d.id, ...d.data() }))), onErr);

export const subscribePlayer = (game, userId, cb, onErr) =>
  onSnapshot(doc(db, GAMES[game].players, userId), (s) => cb(s.exists() ? { id: s.id, ...s.data() } : null), onErr);

export const subscribeExcluded = (game, cb, onErr) =>
  onSnapshot(collection(db, 'gameConfig'), (s) => {
    const d = s.docs.find((x) => x.id === game);
    cb((d && d.data().excluded) || []);
  }, onErr);

export const subscribeGameConfig = (game, cb, onErr) =>
  onSnapshot(doc(db, 'gameConfig', game), (s) => {
    const d = s.exists() ? (s.data() || {}) : {};
    cb({
      excluded: Array.isArray(d.excluded) ? d.excluded : [],
      expectedEmails: Array.isArray(d.expectedEmails) ? d.expectedEmails : [],
      revealOpen: Boolean(d.revealOpen),
      rosterLocked: Boolean(d.rosterLocked),
      lockedPlayerIds: Array.isArray(d.lockedPlayerIds) ? d.lockedPlayerIds : [],
    });
  }, onErr);

export const subscribeSfRosterConfig = (cb, onErr) =>
  onSnapshot(doc(db, 'gameConfig', 'sf'), (s) => {
    const d = s.exists() ? (s.data() || {}) : {};
    cb({
      excluded: Array.isArray(d.excluded) ? d.excluded : [],
      expectedEmails: Array.isArray(d.expectedEmails) ? d.expectedEmails : [],
      revealOpen: Boolean(d.revealOpen),
      rosterLocked: Boolean(d.rosterLocked),
      lockedPlayerIds: Array.isArray(d.lockedPlayerIds) ? d.lockedPlayerIds : [],
    });
  }, onErr);

export const subscribeSfPairingHistory = (cb, onErr) =>
  onSnapshot(doc(db, 'settings', 'sfPairingHistory'), (s) => {
    const d = s.exists() ? (s.data() || {}) : {};
    cb(Array.isArray(d.snapshots) ? d.snapshots : []);
  }, onErr);

/* ---------- join ----------
   The participant is already signed in to their account, so nothing is typed except
   the item in Killer game. */
export async function joinGame(game, userId, item) {
  const ref = doc(db, GAMES[game].players, userId);
  const [snap, cfgSnap, userSnap] = await Promise.all([
    getDoc(ref),
    getDoc(doc(db, 'gameConfig', game)),
    getDoc(doc(db, 'users', userId)),
  ]);
  const isDemoUser = Boolean(userSnap.exists() && userSnap.data()?.isDemo);
  const cfgData = cfgSnap.exists() ? (cfgSnap.data() || {}) : {};
  const excludedSet = new Set(Array.isArray(cfgData.excluded) ? cfgData.excluded : []);
  const rosterLocked = Boolean(cfgData.rosterLocked);
  const lockedSet = new Set(Array.isArray(cfgData.lockedPlayerIds) ? cfgData.lockedPlayerIds : []);

  if (!isDemoUser) {
    if (excludedSet.has(userId)) {
      throw fail('excluded', 'You are not enabled for this game. Ask the organizers to add you.');
    }
    if (rosterLocked && !lockedSet.has(userId)) {
      throw fail('roster_locked', 'The participant list has been locked for this game — new registrations cannot join anymore.');
    }
  }

  const existing = snap.exists() ? (snap.data() || {}) : null;
  if (existing && isJoined(existing)) throw fail('exists', 'You have already joined this game.');
  if (existing && existing.dead) throw fail('dead', 'You have been eliminated and cannot join.');
  const data = {
    userId,
    joined: true,
    targetId: existing?.targetId ?? null,
    targetName: existing?.targetName ?? null,
    ...(existing?.targetId ? { revealed: existing.revealed ?? false } : {}),
    joinedAt: existing?.joinedAt || serverTimestamp(),
  };
  if (game === 'kg') {
    Object.assign(data, {
      item: String(item || '').trim(),
      itemOwnerId: existing?.itemOwnerId ?? null,
      itemText: existing?.itemText ?? null,
      kills: existing?.kills ?? 0,
      dead: false,
    });
  }
  await setDoc(ref, data, { merge: true });
}

/* Secret friend profile: everything is optional (also the photo). The person who got my name (my secret friend) sees it.
   When all text fields are filled in properly (SF_PROFILE_MIN characters each) the person gets SF_PROFILE_BONUS points — once. */
export function sfProgress(profile) {
  const p = profile || {};
  const fields = SF_PROFILE_FIELDS.map((f) => ({ ...f, ok: String(p[f.id] || '').trim().length >= SF_PROFILE_MIN }));
  const done = fields.filter((f) => f.ok).length;
  return { fields, done, total: fields.length, complete: done === fields.length };
}

export async function saveSfProfile(userId, input) {
  const clean = {};
  SF_PROFILE_FIELDS.forEach((f) => { clean[f.id] = String(input[f.id] || '').trim().slice(0, SF_PROFILE_MAX); });
  clean.photo = typeof input.photo === 'string' && input.photo.startsWith('data:image/') && input.photo.length < 300000 ? input.photo : '';
  const hasContent = SF_PROFILE_FIELDS.some((f) => clean[f.id].length > 0) || !!clean.photo;
  if (!hasContent) throw fail('empty', 'Fill in at least one section of your profile before saving.');
  const pRef = doc(db, GAMES.sf.players, userId);
  const uRef = doc(db, 'users', userId);
  const sRef = s2048DocRef(userId);
  return runTransaction(db, async (tx) => {
    const [p, u, s2048Snap] = await Promise.all([tx.get(pRef), tx.get(uRef), tx.get(sRef)]);
    if (!p.exists() || !isJoined(p.data())) throw fail('missing', 'Join the Secret friend game first.');
    const patch = { profile: clean, profileUpdatedAt: serverTimestamp() };
    let bonus = false;
    if (!p.data().profileBonus && u.exists()) {
      bonus = true;
      patch.profileBonus = true;
      tx.update(uRef, buildUserRewardPatch(u.data(), s2048Snap, SF_PROFILE_BONUS));
      tx.set(doc(collection(db, 'pointsLog')), { userId, delta: SF_PROFILE_BONUS, coinsDelta: coinsForPoints(SF_PROFILE_BONUS), reason: 'Secret friend: filled in the profile', createdAt: serverTimestamp() });
    }
    tx.update(pRef, patch);
    return { bonus };
  });
}

/* ---------- assignment ----------
  Everyone who plays is a node of a graph "who -> whom". Each new assignment is an edge giver -> target.
  The picking rules guarantee:
   - target is never the giver;  - every person is given to only one player;
   - all edges grow into ONE closed circle (A->B->C->...->A), so nobody is left in a dead end
     and in Killer game the chain "the victim's contract is inherited" is closed.
   - in Secret Friend, targets from a different country are prioritized whenever available.
*/
export function pickTarget(userIds, edges, giver, countryOfId = null) {
  if (userIds.length < 2) return null;
  const valid = new Set(userIds);
  const claimed = new Set();
  const prev = new Map();
  for (const [a, b] of edges) if (valid.has(a) && valid.has(b)) { claimed.add(b); prev.set(b, a); }

  // start of the chain that ends with `giver`
  let start = giver, steps = 0;
  while (prev.has(start) && steps <= userIds.length) { start = prev.get(start); steps++; }

  const free = userIds.filter((u) => !claimed.has(u));       // chain starts
  const otherChains = free.filter((u) => u !== start && u !== giver);
  if (otherChains.length) return pick(preferCrossCountry(otherChains, giver, countryOfId));
  // one chain left: close the circle only when everybody is in it
  if (free.length === 1 && free[0] === start && start !== giver && steps + 1 === userIds.length) return start;
  return null;
}

/* Killer game: objects are mixed between players and have nothing to do with names.
   - nobody ever gets the object they wrote themselves;
   - when possible the object is not the one written by the victim either (so object and name stay unrelated);
   - a pick is refused if it would leave some other player who still waits for an object with nothing but their own. */
function canAssign(drawers, freeItems) {
  const holder = new Map();                                   // object (owner id) -> drawer who would get it
  const place = (d, seen) => {
    for (const it of freeItems) {
      if (it === d || seen.has(it)) continue;
      seen.add(it);
      if (!holder.has(it) || place(holder.get(it), seen)) { holder.set(it, d); return true; }
    }
    return false;
  };
  return drawers.every((d) => place(d, new Set()));
}

export function pickItem(players, takenIds, userId, targetId) {
  const taken = new Set([...takenIds, ...players.map((p) => p.itemOwnerId).filter(Boolean)]);
  const free = players.filter((p) => p.item && !taken.has(p.id)).map((p) => p.id);
  const waiting = players.filter((p) => isJoined(p) && !p.dead && !p.targetId && !p.itemText && p.id !== userId).map((p) => p.id);
  const notMine = free.filter((id) => id !== userId);
  let options = notMine.filter((id) => canAssign(waiting, free.filter((x) => x !== id)));
  if (!options.length) options = notMine;
  if (!options.length) return null;
  const unrelated = options.filter((id) => id !== targetId);
  return pick(unrelated.length ? unrelated : options);
}

// userIds = people who play this game (admin-enabled, not eliminated)
export async function claimResult(game, userId, userIds, nameOf, countryOfId = null) {
  const cfg = GAMES[game];
  const [cfgDocSnap, userDocSnap] = await Promise.all([
    getDoc(doc(db, 'gameConfig', game)),
    getDoc(doc(db, 'users', userId)),
  ]);
  const isDemoUser = Boolean(userDocSnap.exists() && userDocSnap.data()?.isDemo);
  const cfgData = cfgDocSnap.exists() ? (cfgDocSnap.data() || {}) : {};
  const revealOpen = Boolean(cfgData.revealOpen);
  const excludedSet = new Set(Array.isArray(cfgData.excluded) ? cfgData.excluded : []);
  const rosterLocked = Boolean(cfgData.rosterLocked);
  const lockedSet = new Set(Array.isArray(cfgData.lockedPlayerIds) ? cfgData.lockedPlayerIds : []);

  if (!isDemoUser) {
    if (excludedSet.has(userId) || (rosterLocked && !lockedSet.has(userId))) {
      throw fail('excluded', 'You are not enabled for this game. Ask the organizers to add you.');
    }
    if (!revealOpen) {
      throw fail('locked', 'Organizers have not opened this game yet. Wait until they allow revealing names!');
    }
  }

  for (let attempt = 0; attempt < 6; attempt++) {
    const players = await readPlayers(game);
    const me = players.find((p) => p.id === userId);
    if (!isJoined(me)) throw fail('missing', 'Join the game first.');
    if (me.dead) throw fail('dead', 'You have been eliminated.');
    if (me.targetId) {
      if (me.revealed === false) {
        await updateDoc(doc(db, cfg.players, userId), { revealed: true });
      }
      return { ...me, revealed: true };
    }

    const deadIds = new Set(players.filter((p) => p.dead).map((p) => p.id));
    const demoIds = new Set(players.filter((p) => p.isDemo).map((p) => p.id));
    const pool = userIds.filter(
      (id) =>
        !deadIds.has(id)
        && (isDemoUser || !demoIds.has(id))
        && !excludedSet.has(id)
        && (!rosterLocked || isDemoUser || lockedSet.has(id)),
    );
    if (!pool.includes(userId)) {
      throw fail('excluded', 'You are not enabled for this game. Ask the organizers to add you.');
    }
    const poolSet = new Set(pool);
    const edges = players
      .filter((p) => p.targetId && !p.dead && poolSet.has(p.id) && poolSet.has(p.targetId))
      .map((p) => [p.id, p.targetId]);

    const targetId = game === 'sf'
      ? pickSecretFriendTargetForClaim(pool, edges, userId, countryOfId)
      : pickTarget(pool, edges, userId, null);

    // If all other enabled participants are already assigned and only `userId` itself is unclaimed,
    // splice `userId` into an unrevealed Secret Friend edge so they smoothly get a valid match.
    if (!targetId && game === 'sf') {
      const unrevealedHolder = players.find(
        (p) =>
          p.id !== userId
          && poolSet.has(p.id)
          && !p.dead
          && p.targetId
          && p.targetId !== userId
          && poolSet.has(p.targetId)
          && p.revealed === false,
      );
      if (unrevealedHolder) {
        try {
          return await runTransaction(db, async (tx) => {
            const meRef = doc(db, cfg.players, userId);
            const holderRef = doc(db, cfg.players, unrevealedHolder.id);
            const [meSnap, holderSnap] = await Promise.all([tx.get(meRef), tx.get(holderRef)]);
            const curMe = meSnap.exists() ? meSnap.data() : {};
            const curHolder = holderSnap.exists() ? holderSnap.data() : {};
            if (curMe.targetId) {
              if (curMe.revealed === false) tx.update(meRef, { revealed: true });
              return { id: userId, ...curMe, revealed: true };
            }
            if (!curHolder.targetId || curHolder.revealed !== false || curHolder.targetId === userId) {
              throw fail('retry', 'retry');
            }
            const inheritedTargetId = curHolder.targetId;
            const patch = { targetId: inheritedTargetId, targetName: nameOf(inheritedTargetId), revealed: true };
            tx.update(holderRef, { targetId: userId, targetName: nameOf(userId) });
            tx.update(meRef, patch);
            tx.set(doc(db, cfg.claims, userId), { byUserId: unrevealedHolder.id });
            tx.set(doc(db, cfg.claims, inheritedTargetId), { byUserId: userId });
            return { id: userId, ...curMe, ...patch };
          });
        } catch (e) {
          if (e.code === 'retry') continue;
          throw e;
        }
      }
    }

    if (!targetId) throw fail('none', 'No free name is available yet. Ask the organizers to adjust pairings or enable more players.');

    let itemOwner = null;
    if (game === 'kg' && !me.itemText) {      // the object is drawn once; a killer who lost the contract keeps the inherited object
      const locks = (await getDocs(collection(db, cfg.itemClaims))).docs.map((d) => d.id);
      const ownerId = pickItem(players, locks, userId, targetId);
      if (!ownerId) throw fail('none', 'No object from another player is available yet. Objects are mixed between players, so you never get your own. Try again when more people have joined.');
      itemOwner = players.find((p) => p.id === ownerId);
    }

    try {
      return await runTransaction(db, async (tx) => {
        const meRef = doc(db, cfg.players, userId);
        const claimRef = doc(db, cfg.claims, targetId);
        const itemRef = itemOwner ? doc(db, cfg.itemClaims, itemOwner.id) : null;
        const [meSnap, claimSnap, itemSnap] = await Promise.all([tx.get(meRef), tx.get(claimRef), itemRef ? tx.get(itemRef) : null]);
        if (meSnap.data().targetId) {
          if (meSnap.data().revealed === false) tx.update(meRef, { revealed: true });
          return { id: userId, ...meSnap.data(), revealed: true };
        }
        if (claimSnap.exists() || (itemSnap && itemSnap.exists())) throw fail('retry', 'retry');
        const patch = { targetId, targetName: nameOf(targetId), revealed: true };
        tx.set(claimRef, { byUserId: userId });
        if (itemOwner) {
          Object.assign(patch, { itemOwnerId: itemOwner.id, itemText: itemOwner.item });
          tx.set(itemRef, { byUserId: userId });
        }
        tx.update(meRef, patch);
        return { id: userId, ...meSnap.data(), ...patch };
      });
    } catch (e) {
      if (e.code !== 'retry') throw e;       // somebody took it at the same moment: try again
    }
  }
  throw fail('busy', 'Too many people at once. Press the button again.');
}

/* ---------- Killer game: elimination ----------
  killerId = the hunter who killed the victim (button in the game) or null (admin removed the player).
  The hunter inherits the victim's contract: the victim's target and the victim's item.
  If the victim had not received a target yet, the hunter simply draws a new one with the button.
*/
export async function killPlayer(victimId, killerId, nameOf, story = null) {   // story = { text, difficulty } or null (the hunter kept it secret)
  const cfg = GAMES.kg;
  return runTransaction(db, async (tx) => {
    const vRef = doc(db, cfg.players, victimId);
    const vSnap = await tx.get(vRef);
    const v = vSnap.exists() ? vSnap.data() : {};
    if (v.dead) throw fail('dead', 'This player is already eliminated.');
    const kRef = killerId ? doc(db, cfg.players, killerId) : null;
    const kSnap = kRef ? await tx.get(kRef) : null;
    if (kSnap) {
      const k = kSnap.data();
      if (k.dead) throw fail('dead', 'You have been eliminated.');
      if (k.targetId !== victimId) throw fail('target', 'This is no longer your victim.');
    }
    const next = v.targetId || null;
    const storyText = story ? String(story.text || '').trim().slice(0, KILL_STORY_MAX) : '';
    const storyDiff = story?.difficulty || '';
    const dead = { dead: true, killedBy: killerId || null, killedAt: serverTimestamp(), targetId: v.targetId || null, killUndo: null,
      killStory: storyText || storyDiff ? { text: storyText, difficulty: storyDiff } : null,
      killSecret: false };
    tx.delete(doc(db, cfg.claims, victimId));                              // nobody hunts the dead player any more
    if (kSnap) {
      const k = kSnap.data();
      const last = next === killerId;                                      // only the killer is left
      // what the hunter had before, so that "Revive" can give it back exactly
      dead.killUndo = { itemText: k.itemText ?? null, itemOwnerId: k.itemOwnerId ?? null, kills: k.kills || 0 };
      const patch = { targetId: last ? null : next, targetName: last || !next ? null : nameOf(next), kills: (k.kills || 0) + 1 };
      // the hunter inherits the victim's object, unless it is the hunter's own (nobody holds the object they wrote)
      if (v.itemText && (v.itemOwnerId !== killerId || !k.itemText)) Object.assign(patch, { itemText: v.itemText, itemOwnerId: v.itemOwnerId || null });
      if (next && !last) tx.set(doc(db, cfg.claims, next), { byUserId: killerId });
      else if (next) tx.delete(doc(db, cfg.claims, next));
      tx.update(kRef, patch);
    } else if (next) {
      tx.delete(doc(db, cfg.claims, next));                                // the dead player's victim is free again
    }
    if (vSnap.exists()) tx.update(vRef, dead); else tx.set(vRef, { userId: victimId, ...dead });
  });
}

/* ---------- admin: bring a killed player back (an accidental "I killed my victim", a wrong click) ----------
  Undoes killPlayer: the victim is alive again, the hunter gets the victim back as the target (and their own
  previous item and kill count), and the victim hunts their old target again.
  It only works while the hunter has not moved on; if the hunter already killed again, revive the later victim first
  (undo in reverse order), otherwise the chain would break. */
export async function revivePlayer(victimId, nameOf) {
  const cfg = GAMES.kg;
  // legacy kills (before killUndo existed): find the hunter's previous item among their item locks
  const itemLocks = (await getDocs(collection(db, cfg.itemClaims))).docs.map((d) => ({ id: d.id, ...d.data() }));
  const players = await readPlayers('kg');
  return runTransaction(db, async (tx) => {
    const vRef = doc(db, cfg.players, victimId);
    const vSnap = await tx.get(vRef);
    const v = vSnap.exists() ? vSnap.data() : null;
    if (!v || !v.dead) throw fail('alive', 'This player is not eliminated.');
    const killerId = v.killedBy || null;
    const next = v.targetId || null;                                       // the victim's own target at the moment of death
    const kRef = killerId ? doc(db, cfg.players, killerId) : null;
    const nRef = next ? doc(db, cfg.claims, next) : null;
    const [kSnap, nSnap, nPlayer] = await Promise.all([kRef ? tx.get(kRef) : null, nRef ? tx.get(nRef) : null, next ? tx.get(doc(db, cfg.players, next)) : null]);

    let nextOk = !!next && !(nPlayer?.exists() && nPlayer.data().dead);    // the old target must still be alive
    const revived = { dead: false, killedBy: null, killedAt: null, killUndo: null, killStory: null, killSecret: false };

    if (kSnap) {
      const k = kSnap.exists() ? kSnap.data() : null;
      if (!k || k.dead) throw fail('moved', 'The hunter who killed this player is no longer in the game. Revive the hunter first.');
      const expected = next === killerId ? null : next;                    // what the hunter holds after inheriting
      if ((k.targetId || null) !== expected) throw fail('moved', `${nameOf(killerId)} has already moved on (another kill or a new target). If that was a mistake too, revive the later victim first.`);
      const u = v.killUndo;
      let item = u ? { itemText: u.itemText, itemOwnerId: u.itemOwnerId } : null;
      if (!u && v.itemText && k.itemOwnerId === v.itemOwnerId) {           // legacy: look for the item the hunter held before
        const prev = itemLocks.find((l) => l.byUserId === killerId && l.id !== v.itemOwnerId);
        const owner = prev && players.find((p) => p.id === prev.id);
        if (owner?.item) item = { itemText: owner.item, itemOwnerId: owner.id };
      }
      const patch = { targetId: victimId, targetName: nameOf(victimId), kills: u ? u.kills : Math.max(0, (k.kills || 1) - 1), ...(item || {}) };
      tx.update(kRef, patch);
      tx.set(doc(db, cfg.claims, victimId), { byUserId: killerId });       // the hunter hunts the victim again
      if (nextOk) { revived.targetId = next; revived.targetName = nameOf(next); tx.set(nRef, { byUserId: victimId }); }
      else Object.assign(revived, { targetId: null, targetName: null });
    } else {
      // removed by the admin without a hunter: take the old target back only if nobody else hunts them now
      if (nextOk && !nSnap.exists()) { revived.targetId = next; revived.targetName = nameOf(next); tx.set(nRef, { byUserId: victimId }); }
      else Object.assign(revived, { targetId: null, targetName: null });
    }
    tx.update(vRef, revived);
  });
}

// admin: eliminate somebody manually (contract goes to their hunter)
export async function adminEliminate(victimId, nameOf) {
  const players = await readPlayers('kg');
  const hunter = players.find((p) => !p.dead && p.targetId === victimId);
  return killPlayer(victimId, hunter ? hunter.id : null, nameOf);
}

/* ---------- admin: who plays which game ---------- */
export async function setPlays(game, userId, plays, nameOf) {
  const ref = doc(db, 'gameConfig', game);
  const data = (await getDoc(ref)).data() || {};
  const cur = Array.isArray(data.excluded) ? data.excluded : [];
  const excluded = plays ? cur.filter((id) => id !== userId) : [...new Set([...cur, userId])];
  const patch = { excluded };
  if (data.rosterLocked) {
    const curLocked = Array.isArray(data.lockedPlayerIds) ? data.lockedPlayerIds : [];
    patch.lockedPlayerIds = plays
      ? [...new Set([...curLocked, userId])]
      : curLocked.filter((id) => id !== userId);
  }
  await setDoc(ref, patch, { merge: true });
  if (!plays) await detachUser(game, userId, nameOf);
}

export async function setRosterLocked(game, locked, userIds = []) {
  const ref = doc(db, 'gameConfig', game);
  if (locked) {
    const lockedPlayerIds = [...new Set((userIds || []).filter(Boolean))];
    await setDoc(ref, { rosterLocked: true, lockedPlayerIds }, { merge: true });
    return lockedPlayerIds.length;
  }
  await setDoc(ref, { rosterLocked: false }, { merge: true });
  return 0;
}

export async function setAllPlays(game, userIds, plays, keepExcludedIds = []) {
  const ref = doc(db, 'gameConfig', game);
  const excluded = plays
    ? [...new Set(keepExcludedIds)]
    : [...new Set([...userIds, ...keepExcludedIds])];
  const curData = (await getDoc(ref)).data() || {};
  const patch = { excluded };
  if (curData.rosterLocked) {
    patch.lockedPlayerIds = plays ? [...new Set(userIds)] : [];
  }
  await setDoc(ref, patch, { merge: true });
  if (!plays) {
    // Detach non-demo active players cleanly when excluding everyone
    const players = await readPlayers(game);
    const idSet = new Set(userIds);
    const batch = writeBatch(db);
    if (game === 'sf') {
      players.filter((p) => idSet.has(p.id) && !p.isDemo).forEach((p) => {
        batch.delete(doc(db, GAMES.sf.players, p.id));
        batch.delete(doc(db, GAMES.sf.claims, p.id));
        if (p.targetId) batch.delete(doc(db, GAMES.sf.claims, p.targetId));
      });
    } else if (game === 'kg') {
      players.filter((p) => idSet.has(p.id) && !p.isDemo && !p.dead).forEach((p) => {
        batch.update(doc(db, GAMES.kg.players, p.id), { dead: true, targetId: null, targetName: null });
        batch.delete(doc(db, GAMES.kg.claims, p.id));
      });
    }
    await batch.commit();
  }
}

/* ---------- Secret Friend assignment solver:
   - Never overwrites already-revealed givers
   - Strictly forbids self-matching (giver !== target)
   - Prefers cross-country pairings (only falls back to same country when unavoidable)
   - Avoids premature 2-cycles when closing chains
*/
function bipartiteDerangement(givers, targets, countryOfId) {
  const matchTargetToGiver = new Map();
  const shuffledTargets = [...targets].sort(() => Math.random() - 0.5);

  const augment = (giver, seen) => {
    const allowed = shuffledTargets.filter((t) => t !== giver && !seen.has(t));
    // Prioritize different country first, then unknown country, then same country
    const ordered = [
      ...allowed.filter((t) => isCrossCountry(giver, t, countryOfId)),
      ...allowed.filter((t) => !isCrossCountry(giver, t, countryOfId) && (!normCountry(countryOfId?.(giver)) || !normCountry(countryOfId?.(t)))),
      ...allowed.filter((t) => normCountry(countryOfId?.(giver)) && normCountry(countryOfId?.(giver)) === normCountry(countryOfId?.(t))),
    ];
    for (const t of ordered) {
      if (seen.has(t)) continue;
      seen.add(t);
      if (!matchTargetToGiver.has(t) || augment(matchTargetToGiver.get(t), seen)) {
        matchTargetToGiver.set(t, giver);
        return true;
      }
    }
    return false;
  };

  // Most constrained givers first (fewest cross-country options)
  const orderedGivers = [...givers].sort((a, b) => {
    const aDiff = targets.filter((t) => t !== a && isCrossCountry(a, t, countryOfId)).length;
    const bDiff = targets.filter((t) => t !== b && isCrossCountry(b, t, countryOfId)).length;
    return aDiff - bDiff;
  });

  for (const g of orderedGivers) {
    if (!augment(g, new Set())) return null;
  }

  const result = new Map();
  for (const [t, g] of matchTargetToGiver.entries()) result.set(g, t);
  return result;
}

/* Secret Friend lazy-draw picker used when a participant reveals on their own (e.g. if admin assigned some names manually and forgot to shuffle the rest).
   - Never overwrites existing manual/revealed edges
   - Supports pre-existing manual cycles
   - Guarantees remaining unassigned players can still match without self-draw
   - Prioritizes different-country matches and avoids premature short cycles */
function pickSecretFriendTargetForClaim(pool, edges, giver, countryOfId = null) {
  if (pool.length < 2) return null;
  const valid = new Set(pool);
  const assignedGivers = new Set();
  const claimed = new Set();
  const prev = new Map();
  for (const [a, b] of edges) {
    if (valid.has(a) && valid.has(b) && a !== b) {
      assignedGivers.add(a);
      claimed.add(b);
      prev.set(b, a);
    }
  }

  let start = giver;
  let steps = 0;
  while (prev.has(start) && steps <= pool.length) {
    start = prev.get(start);
    steps++;
  }

  const freeTargets = pool.filter((u) => !claimed.has(u) && u !== giver);
  if (!freeTargets.length) return null;

  const shuffle = (arr) => [...arr].sort(() => Math.random() - 0.5);
  const gc = normCountry(countryOfId?.(giver));
  const diffCountry = [];
  const unknownCountry = [];
  const sameCountry = [];
  freeTargets.forEach((id) => {
    const tc = normCountry(countryOfId?.(id));
    if (gc && tc && tc !== gc) diffCountry.push(id);
    else if (!gc || !tc) unknownCountry.push(id);
    else sameCountry.push(id);
  });

  const prioritizeCycle = (arr) => [
    ...shuffle(arr.filter((id) => id !== start)),
    ...shuffle(arr.filter((id) => id === start)),
  ];

  const ordered = [
    ...prioritizeCycle(diffCountry),
    ...prioritizeCycle(unknownCountry),
    ...prioritizeCycle(sameCountry),
  ];

  const otherUnassigned = pool.filter((u) => !assignedGivers.has(u) && u !== giver);
  for (const cand of ordered) {
    const restTargets = pool.filter((u) => !claimed.has(u) && u !== cand);
    if (otherUnassigned.length !== restTargets.length) continue;
    if (otherUnassigned.length === 0 || bipartiteDerangement(otherUnassigned, restTargets, countryOfId)) {
      return cand;
    }
  }

  return ordered[0] || null;
}

function solveSecretFriendAssignments(pool, fixedEdges, remainingGivers, remainingTargets, countryOfId) {
  if (!remainingGivers.length) return new Map();

  let bestMap = null;
  let bestScore = -Infinity;

  const scoreAssignment = (assignMap) => {
    const combined = new Map([...fixedEdges, ...assignMap]);
    let crossCount = 0;
    let twoCycleCount = 0;
    for (const [g, t] of assignMap.entries()) {
      if (g === t) return -Infinity;
      if (isCrossCountry(g, t, countryOfId)) crossCount += 1;
      if (combined.get(t) === g) twoCycleCount += 1;
    }
    return crossCount * 1000 - twoCycleCount * 10;
  };

  // Run 40 randomized chain-preserving trials
  for (let trial = 0; trial < 40; trial++) {
    const edges = [...fixedEdges];
    const usedTargets = new Set(fixedEdges.map(([, t]) => t));
    const trialMap = new Map();
    const giversShuffled = [...remainingGivers].sort(() => Math.random() - 0.5);
    giversShuffled.sort((a, b) => {
      const aDiff = remainingTargets.filter((t) => t !== a && isCrossCountry(a, t, countryOfId)).length;
      const bDiff = remainingTargets.filter((t) => t !== b && isCrossCountry(b, t, countryOfId)).length;
      return aDiff - bDiff;
    });

    let ok = true;
    for (const giver of giversShuffled) {
      const prev = new Map();
      for (const [a, b] of edges) prev.set(b, a);
      let start = giver;
      let steps = 0;
      while (prev.has(start) && steps <= pool.length) { start = prev.get(start); steps++; }

      const avail = remainingTargets.filter((t) => !usedTargets.has(t) && t !== giver);
      if (!avail.length) { ok = false; break; }
      const nonCycle = avail.filter((t) => t !== start);
      const candidates = nonCycle.length ? nonCycle : avail;
      const chosen = pick(preferCrossCountry(candidates, giver, countryOfId));
      trialMap.set(giver, chosen);
      usedTargets.add(chosen);
      edges.push([giver, chosen]);
    }

    if (ok && trialMap.size === remainingGivers.length) {
      const s = scoreAssignment(trialMap);
      if (s > bestScore) {
        bestScore = s;
        bestMap = trialMap;
      }
    }
  }

  if (bestMap) return bestMap;

  // Mathematical fallback via augmenting-path bipartite derangement
  const fallback = bipartiteDerangement(remainingGivers, remainingTargets, countryOfId);
  if (fallback && fallback.size === remainingGivers.length) return fallback;
  return null;
}

/* Admin: randomly assign Secret Friend pairings.
   - `keepManual = true` (default): keeps BOTH already-revealed AND admin-chosen pairings untouched,
     and randomly assigns only the remaining unassigned participants!
   - `keepManual = false`: keeps only already-revealed pairings locked and re-shuffles all unrevealed ones. */
export async function assignAllSecretFriends(userIds, nameOf, countryOfId = null, { keepManual = true } = {}) {
  const pool = [...new Set((userIds || []).filter(Boolean))];
  if (pool.length < 2) throw fail('few', 'At least 2 enabled participants are needed to assign Secret Friends.');
  const poolSet = new Set(pool);

  const existing = await readPlayers('sf');
  const existingMap = new Map(existing.map((p) => [p.id, p]));

  const fixedEdges = [];
  const lockedGivers = new Set();
  const lockedTargets = new Set();

  pool.forEach((id) => {
    const p = existingMap.get(id);
    const shouldLock = p?.targetId
      && p.targetId !== id
      && poolSet.has(p.targetId)
      && (keepManual || p.revealed !== false)
      && !lockedTargets.has(p.targetId);
    if (shouldLock) {
      lockedGivers.add(id);
      lockedTargets.add(p.targetId);
      fixedEdges.push([id, p.targetId]);
    }
  });

  const remainingGivers = pool.filter((id) => !lockedGivers.has(id));
  const remainingTargets = pool.filter((id) => !lockedTargets.has(id));

  if (remainingGivers.length === 0) {
    throw fail(
      keepManual ? 'all_assigned' : 'all_revealed',
      keepManual
        ? 'Every enabled participant already has a Secret Friend assigned. Use “Re-shuffle unrevealed” if you want to randomize unrevealed pairings again.'
        : 'All enabled participants have already revealed their Secret Friend — nothing left to shuffle.',
    );
  }
  if (remainingGivers.length === 1 && remainingTargets.length === 1 && remainingGivers[0] === remainingTargets[0]) {
    // Try unlocking one unrevealed manual edge so we can swap without a self-match
    const swappableEdgeIdx = keepManual
      ? fixedEdges.findIndex(([g, t]) => {
          const p = existingMap.get(g);
          return p?.revealed === false && g !== remainingTargets[0] && t !== remainingGivers[0];
        })
      : -1;
    if (swappableEdgeIdx >= 0) {
      const [swapG, swapT] = fixedEdges[swappableEdgeIdx];
      fixedEdges.splice(swappableEdgeIdx, 1);
      lockedGivers.delete(swapG);
      lockedTargets.delete(swapT);
      remainingGivers.push(swapG);
      remainingTargets.push(swapT);
    } else {
      throw fail(
        'locked_self',
        `Only ${nameOf(remainingGivers[0])} is left unassigned and the only free name left is themselves! Adjust one unrevealed pairing or use “Re-shuffle unrevealed”.`,
      );
    }
  }

  const assignment = solveSecretFriendAssignments(pool, fixedEdges, remainingGivers, remainingTargets, countryOfId);
  if (!assignment) {
    throw fail('impossible', 'Could not find a valid Secret Friend assignment without self-matches alongside the locked pairings.');
  }

  const oldClaimsSnap = await getDocs(collection(db, GAMES.sf.claims));
  const batch = writeBatch(db);

  oldClaimsSnap.docs.forEach((d) => {
    if (!existingMap.get(d.id)?.isDemo && !lockedTargets.has(d.id)) {
      batch.delete(d.ref);
    }
  });

  // Ensure locked claims remain accurate
  fixedEdges.forEach(([giverId, targetId]) => {
    batch.set(doc(db, GAMES.sf.claims, targetId), { byUserId: giverId });
  });

  for (const [giverId, targetId] of assignment.entries()) {
    const prev = existingMap.get(giverId);
    const ref = doc(db, GAMES.sf.players, giverId);
    batch.set(ref, {
      userId: giverId,
      joined: true,
      targetId,
      targetName: nameOf(targetId),
      revealed: false,
      joinedAt: prev?.joinedAt || serverTimestamp(),
    }, { merge: true });
    batch.set(doc(db, GAMES.sf.claims, targetId), { byUserId: giverId });
  }

  await batch.commit();
  return assignment.size;
}

/* Admin: manually reassign who `giverId` gives a gift to in Secret Friend.
   - Blocks editing if `giverId` has already revealed.
   - Blocks stealing a target whose current giver has already revealed.
   - Automatically swaps or rotates other unrevealed givers so every link stays 1-to-1 with no self-matches. */
export async function setSecretFriendTarget(giverId, newTargetId, nameOf) {
  if (!giverId) return { swappedWith: null };
  const cleanTarget = newTargetId || null;
  if (cleanTarget && cleanTarget === giverId) {
    throw fail('self', 'A participant cannot be their own secret friend.');
  }

  const players = await readPlayers('sf');
  const nonDemoPlayers = players.filter((p) => !p.isDemo);
  const giverPrev = nonDemoPlayers.find((p) => p.id === giverId) || null;

  if (giverPrev?.targetId && giverPrev.revealed !== false) {
    throw fail('revealed', `${nameOf(giverId)} has already revealed their Secret Friend, so their pairing cannot be changed.`);
  }

  const oldTarget = giverPrev?.targetId || null;
  if (oldTarget === cleanTarget) {
    return { swappedWith: null };
  }

  // Find if someone else currently holds cleanTarget
  const holder = cleanTarget
    ? nonDemoPlayers.find((p) => p.id !== giverId && p.targetId === cleanTarget) || null
    : null;

  if (holder && holder.revealed !== false) {
    throw fail('target_revealed', `Cannot assign ${nameOf(cleanTarget)}: ${nameOf(holder.id)} has already revealed them!`);
  }

  // Determine how to update `holder` (if any) without self-match or duplicate targets
  let holderNewTarget = null;
  let thirdGiver = null;
  let thirdNewTarget = null;

  if (holder) {
    if (oldTarget && oldTarget !== holder.id) {
      // Standard clean 2-swap: giver -> newTarget, holder -> oldTarget
      holderNewTarget = oldTarget;
    } else if (oldTarget === holder.id) {
      // Edge case: giver -> holder -> newTarget. Try a 3-way rotation with another unrevealed giver `k`
      const candidateK = nonDemoPlayers.find(
        (p) => p.id !== giverId && p.id !== holder.id && p.targetId && p.revealed === false && p.targetId !== holder.id,
      );
      if (candidateK) {
        thirdGiver = candidateK;
        thirdNewTarget = holder.id;
        holderNewTarget = candidateK.targetId;
      } else {
        holderNewTarget = null;
      }
    } else {
      holderNewTarget = null;
    }
  }

  await runTransaction(db, async (tx) => {
    const giverRef = doc(db, GAMES.sf.players, giverId);
    const holderRef = holder ? doc(db, GAMES.sf.players, holder.id) : null;
    const thirdRef = thirdGiver ? doc(db, GAMES.sf.players, thirdGiver.id) : null;

    const [giverSnap, holderSnap, thirdSnap] = await Promise.all([
      tx.get(giverRef),
      holderRef ? tx.get(holderRef) : null,
      thirdRef ? tx.get(thirdRef) : null,
    ]);

    const curGiver = giverSnap.exists() ? giverSnap.data() : null;
    if (curGiver?.targetId && curGiver.revealed !== false) {
      throw fail('revealed', `${nameOf(giverId)} just revealed their Secret Friend, so their pairing is now locked.`);
    }
    if (holderSnap?.exists()) {
      const hd = holderSnap.data();
      if (hd?.targetId && hd.revealed !== false) {
        throw fail('target_revealed', `${nameOf(holder.id)} just revealed their Secret Friend, so they cannot be swapped.`);
      }
    }
    if (thirdSnap?.exists()) {
      const td = thirdSnap.data();
      if (td?.targetId && td.revealed !== false) {
        throw fail('target_revealed', `${nameOf(thirdGiver.id)} just revealed their Secret Friend, please try again.`);
      }
    }

    // Release giver's old target claim if nobody is taking it
    const claimedTargetsAfter = new Set([cleanTarget, holderNewTarget, thirdNewTarget].filter(Boolean));
    if (oldTarget && !claimedTargetsAfter.has(oldTarget)) {
      tx.delete(doc(db, GAMES.sf.claims, oldTarget));
    }

    if (cleanTarget) {
      tx.set(giverRef, {
        userId: giverId,
        joined: true,
        targetId: cleanTarget,
        targetName: nameOf(cleanTarget),
        revealed: false,
        joinedAt: curGiver?.joinedAt || serverTimestamp(),
      }, { merge: true });
      tx.set(doc(db, GAMES.sf.claims, cleanTarget), { byUserId: giverId });
    } else {
      tx.set(giverRef, {
        userId: giverId,
        joined: true,
        targetId: null,
        targetName: null,
        revealed: false,
        joinedAt: curGiver?.joinedAt || serverTimestamp(),
      }, { merge: true });
    }

    if (holderRef) {
      const hd = holderSnap?.exists() ? holderSnap.data() : {};
      if (holderNewTarget) {
        tx.set(holderRef, {
          userId: holder.id,
          joined: true,
          targetId: holderNewTarget,
          targetName: nameOf(holderNewTarget),
          revealed: false,
          joinedAt: hd?.joinedAt || serverTimestamp(),
        }, { merge: true });
        tx.set(doc(db, GAMES.sf.claims, holderNewTarget), { byUserId: holder.id });
      } else {
        tx.set(holderRef, {
          userId: holder.id,
          joined: true,
          targetId: null,
          targetName: null,
          revealed: false,
          joinedAt: hd?.joinedAt || serverTimestamp(),
        }, { merge: true });
      }
    }

    if (thirdRef && thirdNewTarget) {
      const td = thirdSnap?.exists() ? thirdSnap.data() : {};
      tx.set(thirdRef, {
        userId: thirdGiver.id,
        joined: true,
        targetId: thirdNewTarget,
        targetName: nameOf(thirdNewTarget),
        revealed: false,
        joinedAt: td?.joinedAt || serverTimestamp(),
      }, { merge: true });
      tx.set(doc(db, GAMES.sf.claims, thirdNewTarget), { byUserId: thirdGiver.id });
    }
  });

  return {
    swappedWith: holder ? holder.id : null,
    holderNewTarget,
    clearedHolder: Boolean(holder && !holderNewTarget),
  };
}

/* ---------- Pre-project email roster & participant substitution ---------- */
export async function addExpectedSfParticipants(entries) {
  const cleanEntries = [];
  const seenEmails = new Set();
  for (const raw of entries || []) {
    const email = String(raw?.email || '').trim();
    const emailLower = email.toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) || seenEmails.has(emailLower)) continue;
    seenEmails.add(emailLower);
    cleanEntries.push({
      email,
      emailLower,
      name: String(raw?.name || '').trim().replace(/\s+/g, ' '),
      country: String(raw?.country || '').trim(),
    });
  }
  if (!cleanEntries.length) throw fail('empty', 'Enter at least one valid email address.');

  const [usersSnap, cfgSnap] = await Promise.all([
    getDocs(collection(db, 'users')),
    getDoc(doc(db, 'gameConfig', 'sf')),
  ]);

  const allUsers = usersSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
  const byEmail = new Map();
  allUsers.forEach((u) => {
    const el = String(u.emailLower || u.email || '').trim().toLowerCase();
    if (el && !u.isDemo) byEmail.set(el, u);
  });

  const cfgData = cfgSnap.exists() ? (cfgSnap.data() || {}) : {};
  const expectedSet = new Set(Array.isArray(cfgData.expectedEmails) ? cfgData.expectedEmails : []);

  const batch = writeBatch(db);
  let addedCount = 0;
  let existingCount = 0;

  for (const entry of cleanEntries) {
    expectedSet.add(entry.emailLower);
    const match = byEmail.get(entry.emailLower);
    if (match) {
      existingCount++;
      const patch = {
        email: match.email || entry.email,
        emailLower: entry.emailLower,
        fromProject: true,
        unlistedEmail: false,
      };
      if (!match.registered) {
        if (entry.name && (!match.name || match.name.includes('@'))) patch.name = entry.name;
        if (entry.country && !match.country) patch.country = entry.country;
      }
      batch.update(doc(db, 'users', match.id), patch);
    } else {
      addedCount++;
      const uRef = doc(collection(db, 'users'));
      const displayName = entry.name || entry.email.split('@')[0];
      batch.set(uRef, {
        name: displayName,
        email: entry.email,
        emailLower: entry.emailLower,
        country: entry.country,
        score: 0,
        fromProject: true,
        preInvited: true,
        registered: false,
        allowPasswordReset: false,
        createdAt: serverTimestamp(),
      });
    }
  }

  batch.set(doc(db, 'gameConfig', 'sf'), { expectedEmails: [...expectedSet] }, { merge: true });
  await batch.commit();
  return { addedCount, existingCount, totalExpected: expectedSet.size };
}

export async function removeExpectedSfEmail(emailLower) {
  const clean = String(emailLower || '').trim().toLowerCase();
  if (!clean) return;
  const cfgRef = doc(db, 'gameConfig', 'sf');
  const snap = await getDoc(cfgRef);
  const cur = snap.exists() && Array.isArray(snap.data()?.expectedEmails) ? snap.data().expectedEmails : [];
  await setDoc(cfgRef, { expectedEmails: cur.filter((e) => e !== clean) }, { merge: true });
}

/* Admin: substitute an absent/unregistered pre-invited participant (`oldUserId`) with a newly registered
   participant (`newUserId`), transferring their Secret Friend giver & receiver links atomically. */
export async function substituteSecretFriendParticipant({ oldUserId, newUserId, nameOf }) {
  if (!oldUserId || !newUserId) throw fail('args', 'Select both the missing slot and the registered participant.');
  if (oldUserId === newUserId) throw fail('same', 'Cannot substitute a participant with themselves.');

  const [oldUserSnap, newUserSnap, allPlayers, cfgSnap, qByGiver, qByWard, wardMsgsSnap] = await Promise.all([
    getDoc(doc(db, 'users', oldUserId)),
    getDoc(doc(db, 'users', newUserId)),
    readPlayers('sf'),
    getDoc(doc(db, 'gameConfig', 'sf')),
    getDocs(query(collection(db, 'sfQuestions'), where('giverId', '==', oldUserId))),
    getDocs(query(collection(db, 'sfQuestions'), where('wardId', '==', oldUserId))),
    getDocs(query(collection(db, 'sfWardMessages'), where('wardId', '==', oldUserId))),
  ]);

  if (!oldUserSnap.exists()) throw fail('missing', 'Original participant slot no longer exists.');
  if (!newUserSnap.exists()) throw fail('missing', 'Replacement participant account no longer exists.');

  const oldUser = { id: oldUserSnap.id, ...oldUserSnap.data() };
  const newUser = { id: newUserSnap.id, ...newUserSnap.data() };
  const newName = newUser.name || nameOf(newUserId);

  const nonDemoPlayers = allPlayers.filter((p) => !p.isDemo);
  const oldP = nonDemoPlayers.find((p) => p.id === oldUserId) || null;
  const newP = nonDemoPlayers.find((p) => p.id === newUserId) || null;

  if (oldP?.targetId && oldP.revealed !== false) {
    throw fail('revealed', `${oldUser.name} already revealed their Secret Friend and cannot be substituted.`);
  }
  if (newP?.targetId && newP.revealed !== false) {
    throw fail('revealed', `${newName} already revealed a Secret Friend and cannot take over another slot.`);
  }

  const batch = writeBatch(db);

  // 1. Transfer outgoing Secret Friend target from oldP -> newUserId (avoid self-match)
  const inheritedTargetId = (oldP?.targetId && oldP.targetId !== newUserId) ? oldP.targetId : null;
  if (newP?.targetId && newP.targetId !== inheritedTargetId) {
    batch.delete(doc(db, GAMES.sf.claims, newP.targetId));
  }
  // If oldP used to point to newUserId itself, oldP's claim on newUserId must be released unless another giver takes newUserId below
  if (oldP?.targetId === newUserId) {
    batch.delete(doc(db, GAMES.sf.claims, newUserId));
  }

  if (inheritedTargetId) {
    batch.set(doc(db, GAMES.sf.players, newUserId), {
      userId: newUserId,
      joined: true,
      targetId: inheritedTargetId,
      targetName: nameOf(inheritedTargetId),
      revealed: false,
      joinedAt: oldP?.joinedAt || newP?.joinedAt || serverTimestamp(),
    }, { merge: true });
    batch.set(doc(db, GAMES.sf.claims, inheritedTargetId), { byUserId: newUserId });
  } else if (newP || oldP) {
    batch.set(doc(db, GAMES.sf.players, newUserId), {
      userId: newUserId,
      joined: true,
      targetId: null,
      targetName: null,
      revealed: false,
      joinedAt: oldP?.joinedAt || newP?.joinedAt || serverTimestamp(),
    }, { merge: true });
  }

  // 2. Transfer incoming Secret Friend giver(s) who pointed to oldUserId -> newUserId
  const incomingOldGivers = nonDemoPlayers.filter((p) => p.targetId === oldUserId && p.id !== newUserId);
  const existingNewGiver = nonDemoPlayers.find((p) => p.targetId === newUserId && p.id !== oldUserId) || null;

  if (incomingOldGivers.length > 0) {
    const primaryGiver = incomingOldGivers[0];
    if (existingNewGiver && existingNewGiver.revealed !== false) {
      // newUserId is already claimed by a revealed giver; clear incomingOldGivers safely so there are no duplicate claims
      incomingOldGivers.forEach((g) => {
        if (g.revealed === false) {
          batch.update(doc(db, GAMES.sf.players, g.id), { targetId: null, targetName: null });
        }
      });
    } else {
      if (existingNewGiver && existingNewGiver.revealed === false) {
        batch.update(doc(db, GAMES.sf.players, existingNewGiver.id), { targetId: null, targetName: null });
      }
      batch.update(doc(db, GAMES.sf.players, primaryGiver.id), {
        targetId: newUserId,
        targetName: newName,
      });
      batch.set(doc(db, GAMES.sf.claims, newUserId), { byUserId: primaryGiver.id });
    }
    batch.delete(doc(db, GAMES.sf.claims, oldUserId));
  }

  // 3. Remove oldUser's SF player & claim docs
  if (oldP) batch.delete(doc(db, GAMES.sf.players, oldUserId));
  batch.delete(doc(db, GAMES.sf.claims, oldUserId));

  // 4. Re-point any SF chat docs if present
  qByGiver.docs.forEach((d) => batch.update(d.ref, { giverId: newUserId }));
  qByWard.docs.forEach((d) => batch.update(d.ref, { wardId: newUserId }));
  wardMsgsSnap.docs.forEach((d) => batch.update(d.ref, { wardId: newUserId }));

  // 5. Update newUser & gameConfig/sf roster
  const cfgData = cfgSnap.exists() ? (cfgSnap.data() || {}) : {};
  const excludedSet = new Set(Array.isArray(cfgData.excluded) ? cfgData.excluded : []);
  excludedSet.delete(newUserId);

  const expectedSet = new Set(Array.isArray(cfgData.expectedEmails) ? cfgData.expectedEmails : []);
  const oldEmailLower = String(oldUser.emailLower || oldUser.email || '').trim().toLowerCase();
  const newEmailLower = String(newUser.emailLower || newUser.email || '').trim().toLowerCase();
  if (oldEmailLower) expectedSet.delete(oldEmailLower);
  if (newEmailLower) expectedSet.add(newEmailLower);

  batch.update(doc(db, 'users', newUserId), {
    fromProject: true,
    unlistedEmail: false,
    substitutedFrom: oldUser.email || oldUser.name || '',
  });

  if (!oldUser.registered && oldUser.preInvited) {
    batch.delete(doc(db, 'users', oldUserId));
    batch.delete(doc(db, 'credentials', oldUserId));
    batch.delete(doc(db, 'passwordResets', oldUserId));
  } else {
    excludedSet.add(oldUserId);
  }

  batch.set(doc(db, 'gameConfig', 'sf'), {
    excluded: [...excludedSet],
    expectedEmails: [...expectedSet],
  }, { merge: true });

  await batch.commit();
  return { oldName: oldUser.name, newName };
}

/* A person leaves a game (switched off by the admin or removed from the leaderboard):
   keep every other contract valid. */
export async function detachUser(game, userId, nameOf) {
  const cfg = GAMES[game];
  if (game === 'kg') {
    const me = (await getDoc(doc(db, cfg.players, userId))).data();
    if (me && !me.dead) await adminEliminate(userId, nameOf);
    return;
  }
  const players = await readPlayers('sf');
  const batch = writeBatch(db);
  players.filter((p) => p.targetId === userId).forEach((p) => batch.update(doc(db, cfg.players, p.id), { targetId: null, targetName: null }));
  const mine = players.find((p) => p.id === userId);
  if (mine?.targetId) batch.delete(doc(db, cfg.claims, mine.targetId));
  batch.delete(doc(db, cfg.claims, userId));
  if (mine) batch.delete(doc(db, cfg.players, userId));
  await batch.commit();
}

/* ---------- admin: archive & clear all Secret Friend pairings (including revealed) ---------- */
export async function clearAllSecretFriendPairings({ nameOf, countryOfId = null } = {}) {
  const [players, claimsSnap, histSnap] = await Promise.all([
    readPlayers('sf'),
    getDocs(collection(db, GAMES.sf.claims)),
    getDoc(doc(db, 'settings', 'sfPairingHistory')),
  ]);

  const nonDemoPlayers = players.filter((p) => !p.isDemo);
  const assignedPlayers = nonDemoPlayers.filter((p) => p.targetId);

  let snapshot = null;
  if (assignedPlayers.length > 0) {
    snapshot = {
      id: `sf_hist_${Date.now()}`,
      clearedAtMs: Date.now(),
      count: assignedPlayers.length,
      revealedCount: assignedPlayers.filter((p) => p.revealed !== false).length,
      pairs: assignedPlayers
        .map((p) => ({
          giverId: p.id,
          giverName: typeof nameOf === 'function' ? nameOf(p.id) : p.id,
          giverCountry: typeof countryOfId === 'function' ? countryOfId(p.id) : '',
          targetId: p.targetId,
          targetName: (typeof nameOf === 'function' ? nameOf(p.targetId) : '') || p.targetName || p.targetId,
          targetCountry: typeof countryOfId === 'function' ? countryOfId(p.targetId) : '',
          revealed: p.revealed !== false,
        }))
        .sort((a, b) => String(a.giverName || '').localeCompare(String(b.giverName || ''))),
    };

    const existingSnapshots = histSnap.exists() && Array.isArray(histSnap.data()?.snapshots)
      ? histSnap.data().snapshots
      : [];
    await setDoc(doc(db, 'settings', 'sfPairingHistory'), {
      snapshots: [snapshot, ...existingSnapshots].slice(0, 20),
      updatedAt: serverTimestamp(),
    });
  }

  const demoIds = new Set(players.filter((p) => p.isDemo).map((p) => p.id));
  const ops = [];

  nonDemoPlayers.forEach((p) => {
    ops.push({
      type: 'update',
      ref: doc(db, GAMES.sf.players, p.id),
      data: { targetId: null, targetName: null, revealed: false },
    });
  });

  claimsSnap.docs.forEach((d) => {
    const byUserId = d.data()?.byUserId;
    if (!demoIds.has(d.id) && !demoIds.has(byUserId)) {
      ops.push({ type: 'delete', ref: d.ref });
    }
  });

  for (let i = 0; i < ops.length; i += 400) {
    const batch = writeBatch(db);
    ops.slice(i, i + 400).forEach((op) => {
      if (op.type === 'update') batch.update(op.ref, op.data);
      else batch.delete(op.ref);
    });
    await batch.commit();
  }

  return { clearedCount: assignedPlayers.length, snapshotId: snapshot?.id || null };
}

export async function deleteSfPairingSnapshot(snapshotId) {
  if (!snapshotId) return;
  const ref = doc(db, 'settings', 'sfPairingHistory');
  const snap = await getDoc(ref);
  if (!snap.exists()) return;
  const existing = Array.isArray(snap.data()?.snapshots) ? snap.data().snapshots : [];
  await setDoc(ref, {
    snapshots: existing.filter((s) => s.id !== snapshotId),
    updatedAt: serverTimestamp(),
  });
}

export async function clearSfPairingHistory() {
  await setDoc(doc(db, 'settings', 'sfPairingHistory'), {
    snapshots: [],
    updatedAt: serverTimestamp(),
  });
}

/* Admin: pre-assign Killer Game targets and objects cleanly for all alive joined players
   without revealing them to participants (`revealed: false`), keeping existing active contracts locked. */
export async function assignAllKillerContracts(userIds, nameOf) {
  const allowedSet = new Set((userIds || []).filter(Boolean));
  const [players, itemLocksSnap] = await Promise.all([
    readPlayers('kg'),
    getDocs(collection(db, GAMES.kg.itemClaims)),
  ]);

  const nonDemoAliveJoined = players.filter(
    (p) => !p.isDemo && allowedSet.has(p.id) && isJoined(p) && !p.dead && String(p.item || '').trim(),
  );
  if (nonDemoAliveJoined.length < 2) {
    throw fail('few', 'At least 2 joined alive players with items are needed to pre-assign Killer Game contracts.');
  }

  const pool = nonDemoAliveJoined.map((p) => p.id);
  const poolSet = new Set(pool);
  const playerMap = new Map(nonDemoAliveJoined.map((p) => [p.id, p]));

  const fixedEdges = [];
  const lockedGivers = new Set();
  const lockedTargets = new Set();

  nonDemoAliveJoined.forEach((p) => {
    if (p.targetId && p.targetId !== p.id && poolSet.has(p.targetId) && !lockedTargets.has(p.targetId)) {
      lockedGivers.add(p.id);
      lockedTargets.add(p.targetId);
      fixedEdges.push([p.id, p.targetId]);
    }
  });

  const remainingGivers = pool.filter((id) => !lockedGivers.has(id));
  const remainingTargets = pool.filter((id) => !lockedTargets.has(id));
  const needItemGivers = nonDemoAliveJoined.filter((p) => !p.itemText).map((p) => p.id);

  if (remainingGivers.length === 0 && needItemGivers.length === 0) {
    throw fail('all_assigned', 'All joined alive Killer Game players already have contracts assigned.');
  }

  let targetMap = new Map();
  if (remainingGivers.length > 0) {
    targetMap = solveSecretFriendAssignments(pool, fixedEdges, remainingGivers, remainingTargets, null);
    if (!targetMap) {
      throw fail('impossible', 'Could not pre-assign Killer Game targets without self-matching alongside existing contracts.');
    }
  }

  // Assign hidden weapons for players who don't have one yet
  const usedItemOwners = new Set([
    ...itemLocksSnap.docs.map((d) => d.id),
    ...players.map((p) => p.itemOwnerId).filter(Boolean),
  ]);
  const itemAssign = new Map();
  if (needItemGivers.length > 0) {
    const freeItemOwners = nonDemoAliveJoined.filter((p) => !usedItemOwners.has(p.id)).map((p) => p.id);
    const derived = bipartiteDerangement(needItemGivers, freeItemOwners, null);
    if (!derived || derived.size !== needItemGivers.length) {
      throw fail('impossible', 'Could not mix Killer Game objects without giving someone their own item.');
    }
    for (const [giverId, ownerId] of derived.entries()) {
      itemAssign.set(giverId, ownerId);
    }
  }

  const batch = writeBatch(db);
  const affected = new Set([...targetMap.keys(), ...itemAssign.keys()]);

  for (const giverId of affected) {
    const cur = playerMap.get(giverId);
    const nextTargetId = targetMap.get(giverId) || cur?.targetId || null;
    const nextItemOwnerId = itemAssign.get(giverId) || cur?.itemOwnerId || null;
    const ownerPlayer = nextItemOwnerId ? playerMap.get(nextItemOwnerId) : null;
    const nextItemText = cur?.itemText || ownerPlayer?.item || null;

    const patch = {};
    if (targetMap.has(giverId) && nextTargetId) {
      patch.targetId = nextTargetId;
      patch.targetName = nameOf(nextTargetId);
      patch.revealed = false;
      batch.set(doc(db, GAMES.kg.claims, nextTargetId), { byUserId: giverId });
    }
    if (itemAssign.has(giverId) && nextItemOwnerId && nextItemText) {
      patch.itemOwnerId = nextItemOwnerId;
      patch.itemText = nextItemText;
      batch.set(doc(db, GAMES.kg.itemClaims, nextItemOwnerId), { byUserId: giverId });
    }
    if (Object.keys(patch).length > 0) {
      batch.update(doc(db, GAMES.kg.players, giverId), patch);
    }
  }

  await batch.commit();
  return affected.size;
}

/* Admin: open or lock the reveal gate for Secret Friend or Killer Game.
   When opening (`open === true`), automatically pre-assigns any unassigned participants first
   so their pre-calculated match is ready as soon as they click reveal. */
export async function setGameRevealOpen(game, open, preAssignArgs = null) {
  if (open && preAssignArgs?.userIds?.length >= 2) {
    try {
      if (game === 'sf') {
        await assignAllSecretFriends(
          preAssignArgs.userIds,
          preAssignArgs.nameOf,
          preAssignArgs.countryOfId || null,
          { keepManual: true },
        );
      } else if (game === 'kg') {
        await assignAllKillerContracts(preAssignArgs.userIds, preAssignArgs.nameOf);
      }
    } catch (err) {
      if (!['all_assigned', 'all_revealed', 'few', 'locked_self', 'impossible'].includes(err?.code)) {
        throw err;
      }
    }
  }
  await setDoc(doc(db, 'gameConfig', game), { revealOpen: Boolean(open) }, { merge: true });
}

/* ---------- admin: reset a game ---------- */
export async function resetGame(game) {
  const cfg = GAMES[game];
  for (const name of Object.values(cfg)) {
    const snap = await getDocs(collection(db, name));
    for (let i = 0; i < snap.docs.length; i += 400) {
      const batch = writeBatch(db);
      snap.docs.slice(i, i + 400).forEach((d) => batch.delete(d.ref));
      await batch.commit();
    }
  }
  if (game === 'sf') {
    const swapSnap = await getDocs(collection(db, 'sfSwapRequests'));
    for (let i = 0; i < swapSnap.docs.length; i += 400) {
      const batch = writeBatch(db);
      swapSnap.docs.slice(i, i + 400).forEach((d) => batch.delete(d.ref));
      await batch.commit();
    }
  }
  await setDoc(
    doc(db, 'gameConfig', game),
    { revealOpen: false, rosterLocked: false, lockedPlayerIds: [] },
    { merge: true },
  );
}

/* ---------- Secret Friend: mutual swap with 4-digit email verification ---------- */
const EMAIL_CHECK_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

async function sha256Hex(str) {
  const bytes = new TextEncoder().encode(String(str));
  const buf = await crypto.subtle.digest('SHA-256', bytes);
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

function randomFourDigitCode() {
  const buf = new Uint32Array(1);
  const limit = 4294960000; // largest multiple of 10000 below 2^32
  let val = 0;
  do {
    crypto.getRandomValues(buf);
    val = buf[0];
  } while (val >= limit);
  return String(val % 10000).padStart(4, '0');
}

function maskEmailAddress(email) {
  const clean = String(email || '').trim();
  const at = clean.indexOf('@');
  if (at <= 1) return clean;
  const local = clean.slice(0, at);
  const domain = clean.slice(at + 1);
  const visible = local.slice(0, Math.min(2, local.length));
  return `${visible}***@${domain}`;
}

export function subscribeMySfSwapRequest(requesterId, cb, onErr = () => {}) {
  if (!requesterId) {
    cb(null);
    return () => {};
  }
  return onSnapshot(
    query(collection(db, 'sfSwapRequests'), where('requesterId', '==', requesterId)),
    (snap) => {
      const now = Date.now();
      const pending = snap.docs
        .map((d) => ({ id: d.id, ...d.data() }))
        .filter((d) => d.status === 'pending' && (!d.expiresAtMs || d.expiresAtMs > now))
        .sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
      cb(pending[0] || null);
    },
    onErr,
  );
}

export function subscribeSfSwapHistory(cb, onErr = () => {}) {
  return onSnapshot(
    query(collection(db, 'sfSwapRequests'), where('status', '==', 'completed')),
    (snap) => {
      const list = snap.docs
        .map((d) => ({ id: d.id, ...d.data() }))
        .sort((a, b) => (b.completedAtMs || b.createdAtMs || 0) - (a.completedAtMs || a.createdAtMs || 0));
      cb(list);
    },
    onErr,
  );
}

export async function requestSecretFriendSwap({
  requesterId,
  partnerId,
  nameOf,
  emailWebhookUrl = '',
}) {
  if (!requesterId || !partnerId) throw fail('args', 'Select who you want to swap Secret Friends with.');
  if (requesterId === partnerId) throw fail('self', 'Choose another participant to swap with.');

  const [reqUserSnap, partUserSnap, reqPlayerSnap, partPlayerSnap, existingReqSnap] = await Promise.all([
    getDoc(doc(db, 'users', requesterId)),
    getDoc(doc(db, 'users', partnerId)),
    getDoc(doc(db, GAMES.sf.players, requesterId)),
    getDoc(doc(db, GAMES.sf.players, partnerId)),
    getDocs(query(collection(db, 'sfSwapRequests'), where('requesterId', '==', requesterId))),
  ]);

  if (!reqUserSnap.exists() || !partUserSnap.exists()) {
    throw fail('missing', 'One of the participant accounts was not found.');
  }
  const reqUser = reqUserSnap.data() || {};
  const partUser = partUserSnap.data() || {};
  if (reqUser.isDemo || partUser.isDemo) {
    throw fail('demo', 'Demo accounts cannot swap Secret Friends.');
  }

  const reqP = reqPlayerSnap.exists() ? reqPlayerSnap.data() : null;
  const partP = partPlayerSnap.exists() ? partPlayerSnap.data() : null;
  if (!isJoined(reqP) || !reqP.targetId || reqP.revealed === false) {
    throw fail('not_ready', 'Reveal your Secret Friend first before requesting a swap.');
  }

  const targetA = reqP.targetId;
  const targetB = partP?.targetId || null;
  if (
    !targetB
    || targetB === requesterId
    || targetA === partnerId
    || targetA === requesterId
    || targetB === partnerId
    || targetA === targetB
  ) {
    throw fail('blocked', 'Sorry, the swap cannot be completed.');
  }

  const partnerEmail = String(partUser.email || '').trim();
  if (!EMAIL_CHECK_RE.test(partnerEmail)) {
    throw fail('no_email', `${partUser.name || nameOf(partnerId)} does not have a valid email address saved, so the 4-digit code cannot be sent.`);
  }

  const webhookUrl = String(emailWebhookUrl || RESET_EMAIL_WEBHOOK_URL || '').trim();
  if (!/^https:\/\//i.test(webhookUrl)) {
    throw fail('mailer', 'Email delivery script is not configured yet.');
  }

  const reqName = String(reqUser.name || nameOf(requesterId) || 'Participant').trim();
  const partName = String(partUser.name || nameOf(partnerId) || 'Participant').trim();
  const maskedEmail = maskEmailAddress(partnerEmail);

  // Cancel any prior pending swap requests from this participant
  const cancelOps = existingReqSnap.docs.filter((d) => d.data()?.status === 'pending');
  if (cancelOps.length > 0) {
    const batch = writeBatch(db);
    cancelOps.forEach((d) => batch.update(d.ref, { status: 'cancelled', cancelledAt: serverTimestamp() }));
    await batch.commit();
  }

  const reqRef = doc(collection(db, 'sfSwapRequests'));
  const code = randomFourDigitCode();
  const codeHash = await sha256Hex(`sf-swap|${reqRef.id}|${code}`);
  const nowMs = Date.now();

  await setDoc(reqRef, {
    requesterId,
    requesterName: reqName,
    partnerId,
    partnerName: partName,
    maskedEmail,
    requesterTargetId: targetA,
    partnerTargetId: targetB,
    codeHash,
    attempts: 0,
    maxAttempts: 5,
    status: 'pending',
    createdAtMs: nowMs,
    expiresAtMs: nowMs + 30 * 60 * 1000,
    createdAt: serverTimestamp(),
  });

  const rattieImageUrl = buildRattieMailImageUrl();
  const rattieBase64 = await getRattieMailStickerBase64();
  const htmlBody = buildSfSwapCodeHtmlEmail({
    partnerName: partName,
    requesterName: reqName,
    code,
    rattieImageUrl: rattieBase64 ? 'cid:rattie' : rattieImageUrl,
  });
  const textBody = `Hi ${partName},\n\n${reqName} wants to swap Secret Friend assignments with you.\nIf you agreed, give them this 4-digit code: ${code}\nThe code expires in 30 minutes.\n\nHUB FOR YOUTH`;

  const mailRes = await sendBrandedEmail(
    {
      event: 'password_reset_email',
      to: partnerEmail,
      userName: partName,
      subject: `${SITE_BRAND.name} — Secret Friend Swap Code`,
      siteName: SITE_BRAND.name,
      teamSignature: SITE_BRAND.teamSignature,
      developerEmail: SITE_BRAND.developerEmail,
      rattieImageUrl,
      rattieBase64,
      textBody,
      htmlBody,
    },
    webhookUrl,
  );

  if (!mailRes.ok) {
    await deleteDoc(reqRef).catch(() => {});
    throw fail(
      'email_failed',
      `Could not send the 4-digit confirmation email to ${partName} (${mailRes.reason || 'mailer error'}).`,
    );
  }

  return {
    requestId: reqRef.id,
    partnerId,
    partnerName: partName,
    maskedEmail,
  };
}

export async function confirmSecretFriendSwap({ requestId, requesterId, code, nameOf }) {
  if (!requestId || !requesterId) throw fail('args', 'Missing swap request details.');
  const cleanCode = String(code || '').trim();
  if (!/^\d{4}$/.test(cleanCode)) {
    throw fail('code_format', 'Enter the 4-digit confirmation code.');
  }

  const inputHash = await sha256Hex(`sf-swap|${requestId}|${cleanCode}`);
  const reqRef = doc(db, 'sfSwapRequests', requestId);

  const txResult = await runTransaction(db, async (tx) => {
    const reqSnap = await tx.get(reqRef);
    if (!reqSnap.exists()) {
      return { ok: false, reason: 'missing', message: 'Swap request was not found.' };
    }
    const req = reqSnap.data() || {};
    if (req.requesterId !== requesterId) {
      return { ok: false, reason: 'forbidden', message: 'This swap request belongs to another participant.' };
    }
    if (req.status !== 'pending') {
      return { ok: false, reason: 'state', message: 'This swap request is no longer pending.' };
    }
    if (typeof req.expiresAtMs === 'number' && Date.now() > req.expiresAtMs) {
      tx.update(reqRef, { status: 'expired' });
      return { ok: false, reason: 'expired', message: 'This 4-digit code has expired. Start a new swap request.' };
    }

    const maxAttempts = Number(req.maxAttempts) || 5;
    const curAttempts = Number(req.attempts) || 0;
    if (curAttempts >= maxAttempts) {
      tx.update(reqRef, { status: 'locked' });
      return { ok: false, reason: 'locked', message: 'Too many wrong attempts. Please request a new swap.' };
    }

    if (inputHash !== req.codeHash) {
      const nextAttempts = curAttempts + 1;
      const locked = nextAttempts >= maxAttempts;
      tx.update(reqRef, {
        attempts: nextAttempts,
        ...(locked ? { status: 'locked' } : {}),
      });
      const left = Math.max(0, maxAttempts - nextAttempts);
      return {
        ok: false,
        reason: locked ? 'locked' : 'mismatch',
        message: locked
          ? 'Too many incorrect codes. This swap request was cancelled — start a new swap.'
          : `Incorrect 4-digit code. ${left} attempt${left === 1 ? '' : 's'} left.`,
      };
    }

    const partnerId = req.partnerId;
    const reqPlayerRef = doc(db, GAMES.sf.players, requesterId);
    const partPlayerRef = doc(db, GAMES.sf.players, partnerId);
    const [reqPSnap, partPSnap] = await Promise.all([tx.get(reqPlayerRef), tx.get(partPlayerRef)]);

    const reqP = reqPSnap.exists() ? reqPSnap.data() : null;
    const partP = partPSnap.exists() ? partPSnap.data() : null;
    const targetA = reqP?.targetId || null;
    const targetB = partP?.targetId || null;

    const validState = Boolean(
      isJoined(reqP)
      && !reqP?.isDemo && !partP?.isDemo
      && targetA && targetB
      && reqP.revealed !== false
      && targetA === req.requesterTargetId
      && targetB === req.partnerTargetId
      && targetA !== partnerId
      && targetB !== requesterId
      && targetA !== requesterId
      && targetB !== partnerId
      && targetA !== targetB,
    );

    if (!validState) {
      tx.update(reqRef, { status: 'invalidated' });
      return {
        ok: false,
        reason: 'blocked',
        message: 'Sorry, the swap cannot be completed.',
      };
    }

    const newReqTargetName = nameOf(targetB);
    const newPartTargetName = nameOf(targetA);
    const cleanReqName = nameOf(requesterId);
    const cleanPartName = nameOf(partnerId);
    const partnerAlreadyRevealed = partP?.revealed !== false;

    tx.update(reqPlayerRef, {
      targetId: targetB,
      targetName: newReqTargetName,
      swappedAt: serverTimestamp(),
      lastSwappedWithId: partnerId,
      lastSwappedWithName: cleanPartName,
    });
    tx.update(partPlayerRef, {
      targetId: targetA,
      targetName: newPartTargetName,
      swappedAt: serverTimestamp(),
      lastSwappedWithId: requesterId,
      lastSwappedWithName: cleanReqName,
    });
    tx.set(doc(db, GAMES.sf.claims, targetB), { byUserId: requesterId });
    tx.set(doc(db, GAMES.sf.claims, targetA), { byUserId: partnerId });
    tx.update(reqRef, {
      status: 'completed',
      requesterOldTargetId: targetA,
      requesterOldTargetName: newPartTargetName,
      partnerOldTargetId: targetB,
      partnerOldTargetName: newReqTargetName,
      requesterNewTargetId: targetB,
      requesterNewTargetName: newReqTargetName,
      partnerNewTargetId: targetA,
      partnerNewTargetName: newPartTargetName,
      completedAtMs: Date.now(),
      completedAt: serverTimestamp(),
    });
    tx.set(doc(collection(db, 'pointNotices')), {
      userId: partnerId,
      kind: 'admin',
      amount: 0,
      title: 'Secret Friend swapped!',
      comment: partnerAlreadyRevealed
        ? `${cleanReqName} confirmed your 4-digit code. Your new Secret Friend is ${newPartTargetName}.`
        : `${cleanReqName} confirmed your 4-digit code. Your Secret Friend assignment was swapped — open Secret Friend whenever you are ready to reveal.`,
      seen: false,
      createdAt: serverTimestamp(),
    });

    return {
      ok: true,
      newTargetId: targetB,
      newTargetName: newReqTargetName,
      partnerId,
      partnerName: cleanPartName,
    };
  });

  if (!txResult.ok) {
    throw fail(txResult.reason || 'swap_failed', txResult.message);
  }
  return txResult;
}

export async function cancelSecretFriendSwap({ requestId, requesterId }) {
  if (!requestId || !requesterId) return;
  const ref = doc(db, 'sfSwapRequests', requestId);
  const snap = await getDoc(ref);
  if (!snap.exists()) return;
  const cur = snap.data() || {};
  if (cur.requesterId === requesterId && cur.status === 'pending') {
    await updateDoc(ref, { status: 'cancelled', cancelledAt: serverTimestamp() });
  }
}
