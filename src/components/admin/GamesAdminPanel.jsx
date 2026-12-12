import { useEffect, useMemo, useState } from 'react';
import { KILL_MOODS, SF_ADMIN_PASSWORD, SF_SINGLE_VIEW_PASSWORD } from '../../config/settings.js';
import { useApp } from '../../context/AppContext.jsx';
import * as games from '../../firebase/games.js';
import { isJoined } from '../../firebase/games.js';
import { clearAllSecretFriendChats } from '../../firebase/chat.js';
import { DEMO_IDS } from '../../firebase/services.js';
import { useGame, countryOf } from '../../hooks/useGame.js';
import { V2_STICKERS } from '../../assets/v2_stickers/index.js';

const DEMO_ID_LIST = Object.values(DEMO_IDS);

// Admin: choose who plays which game (with Include All / Exclude All)
function WhoPlays({ mode = 'all' }) {
  const { users, setError } = useApp();
  const sf = useGame('sf');
  const kg = useGame('kg');
  const [busy, setBusy] = useState(false);
  const [confirmExcludeAll, setConfirmExcludeAll] = useState(null); // 'sf' | 'kg' | null
  const [statusMsg, setStatusMsg] = useState('');

  const realUsers = users.filter((u) => !u.isDemo);
  const nonDemoIds = realUsers.map((u) => u.id);

  const flashMsg = (msg) => {
    setStatusMsg(msg);
    setTimeout(() => setStatusMsg((cur) => (cur === msg ? '' : cur)), 4000);
  };

  const toggle = async (game, g, id) => {
    const isEnabled = !g.excluded.has(id) && (!g.rosterLocked || g.lockedSet.has(id));
    const plays = !isEnabled;
    try {
      await games.setPlays(game, id, plays, g.nameOf);
      flashMsg(`${g.nameOf(id)} ${plays ? 'included in' : 'excluded from'} ${game === 'sf' ? 'Secret Friend' : 'Killer Game'}.`);
    } catch (e) {
      setError(e.message);
    }
  };

  const setAll = async (game, plays) => {
    const label = game === 'sf' ? 'Secret friend' : 'Killer game';
    setBusy(true);
    try {
      await games.setAllPlays(game, nonDemoIds, plays, DEMO_ID_LIST);
      setConfirmExcludeAll(null);
      flashMsg(`${plays ? 'Included' : 'Excluded'} all participants ${plays ? 'in' : 'from'} ${label}.`);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const toggleRosterLock = async (game, g) => {
    const label = game === 'sf' ? 'Secret Friend' : 'Killer Game';
    const nextLocked = !g.rosterLocked;
    setBusy(true);
    try {
      const enabledIds = g.playing.filter((u) => !u.isDemo).map((u) => u.id);
      await games.setRosterLocked(game, nextLocked, enabledIds);
      flashMsg(
        nextLocked
          ? `🔒 Locked ${label} participant list (${enabledIds.length} player(s)). Newcomers cannot join anymore.`
          : `🔓 Unlocked ${label} participant list — new participants can join again.`,
      );
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const Box = ({ game, g, id }) => {
    const checked = !g.excluded.has(id) && (!g.rosterLocked || g.lockedSet.has(id));
    const postLock = g.rosterLocked && !g.lockedSet.has(id);
    return (
      <div className="inline-flex items-center justify-center gap-1">
        <input type="checkbox" className="w-4 h-4 sm:w-5 sm:h-5 accent-ink cursor-pointer" checked={checked} onChange={() => toggle(game, g, id)} />
        {postLock && <span className="tag !text-[8px] bg-[#FFE4EC] text-hot" title="Registered after list was locked">POST-LOCK</span>}
      </div>
    );
  };

  const showSf = mode === 'all' || mode === 'sf';
  const showKg = mode === 'all' || mode === 'kg';

  return (
    <section className="box overflow-hidden">
      <div className="bg-sun text-ink border-b-[3px] border-ink px-2.5 py-2 sm:px-4 sm:py-3 font-mono text-[11px] sm:text-sm font-bold uppercase flex flex-wrap items-center justify-between gap-1.5 sm:gap-2">
        <span>Who plays {mode === 'sf' ? 'Secret Friend' : mode === 'kg' ? 'Killer Game' : 'which game'}</span>
        <div className="flex flex-wrap gap-1 sm:gap-1.5">
          {showSf && (
            <>
              <button
                type="button"
                disabled={busy || (!sf.rosterLocked && !sf.playing.filter((u) => !u.isDemo).length)}
                className={`tag !text-[10px] sm:!text-xs cursor-pointer disabled:opacity-50 ${sf.rosterLocked ? 'bg-hot text-white' : 'bg-ink text-sun'}`}
                onClick={() => toggleRosterLock('sf', sf)}
                title={sf.rosterLocked ? 'Unlock participant list so newly registered players can join' : 'Lock current Secret Friend participant list so newcomers cannot join'}
              >
                {sf.rosterLocked ? '🔓 Unlock SF list' : '🔒 Lock SF list'}
              </button>
              <button type="button" disabled={busy || !nonDemoIds.length || sf.rosterLocked} className="tag !text-[10px] sm:!text-xs bg-neon text-ink disabled:opacity-50 cursor-pointer" onClick={() => setAll('sf', true)}>✓ Include all SF</button>
              {confirmExcludeAll === 'sf' ? (
                <div className="inline-flex items-center gap-1">
                  <button type="button" disabled={busy} className="tag !text-[10px] sm:!text-xs bg-hot text-white cursor-pointer disabled:opacity-50" onClick={() => setAll('sf', false)}>Confirm exclude SF</button>
                  <button type="button" disabled={busy} className="tag !text-[10px] sm:!text-xs bg-white text-ink cursor-pointer" onClick={() => setConfirmExcludeAll(null)}>Cancel</button>
                </div>
              ) : (
                <button type="button" disabled={busy || !nonDemoIds.length} className="tag !text-[10px] sm:!text-xs bg-hot text-white disabled:opacity-50 cursor-pointer" onClick={() => setConfirmExcludeAll('sf')}>✕ Exclude all SF</button>
              )}
            </>
          )}
          {showKg && (
            <>
              <button
                type="button"
                disabled={busy || (!kg.rosterLocked && !kg.playing.filter((u) => !u.isDemo).length)}
                className={`tag !text-[10px] sm:!text-xs cursor-pointer disabled:opacity-50 ${kg.rosterLocked ? 'bg-hot text-white' : 'bg-ink text-sun'}`}
                onClick={() => toggleRosterLock('kg', kg)}
                title={kg.rosterLocked ? 'Unlock Killer Game participant list' : 'Lock current Killer Game participant list so newcomers cannot join'}
              >
                {kg.rosterLocked ? '🔓 Unlock KG list' : '🔒 Lock KG list'}
              </button>
              <button type="button" disabled={busy || !nonDemoIds.length || kg.rosterLocked} className="tag !text-[10px] sm:!text-xs bg-neon text-ink disabled:opacity-50 cursor-pointer" onClick={() => setAll('kg', true)}>✓ Include all KG</button>
              {confirmExcludeAll === 'kg' ? (
                <div className="inline-flex items-center gap-1">
                  <button type="button" disabled={busy} className="tag !text-[10px] sm:!text-xs bg-hot text-white cursor-pointer disabled:opacity-50" onClick={() => setAll('kg', false)}>Confirm exclude KG</button>
                  <button type="button" disabled={busy} className="tag !text-[10px] sm:!text-xs bg-white text-ink cursor-pointer" onClick={() => setConfirmExcludeAll(null)}>Cancel</button>
                </div>
              ) : (
                <button type="button" disabled={busy || !nonDemoIds.length} className="tag !text-[10px] sm:!text-xs bg-hot text-white disabled:opacity-50 cursor-pointer" onClick={() => setConfirmExcludeAll('kg')}>✕ Exclude all KG</button>
              )}
            </>
          )}
        </div>
      </div>
      {((showSf && sf.rosterLocked) || (showKg && kg.rosterLocked)) && (
        <div className="bg-[#FFF4B8] border-b-2 border-ink px-3 py-2 font-mono text-[10px] sm:text-xs font-extrabold text-ink">
          🔒 Roster locked: {showSf && sf.rosterLocked ? `Secret Friend (${sf.playing.filter((u) => !u.isDemo).length} locked in)` : ''}{showSf && sf.rosterLocked && showKg && kg.rosterLocked ? ' · ' : ''}{showKg && kg.rosterLocked ? `Killer Game (${kg.playing.filter((u) => !u.isDemo).length} locked in)` : ''} — newly registering participants cannot join unless you unlock or manually check them.
        </div>
      )}
      {statusMsg && (
        <div className="bg-neon/40 border-b-2 border-ink px-3 py-1.5 font-mono text-[10px] sm:text-xs font-bold text-ink">
          ✓ {statusMsg}
        </div>
      )}
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs sm:text-sm">
          <thead>
            <tr className="bg-[#ebe7e7] dark:bg-[#232732] border-b-[2.5px] sm:border-b-[3px] border-ink font-mono text-[10px] sm:text-xs uppercase">
              <th className="p-2 sm:p-3">Participant</th>
              <th className="p-2 sm:p-3">Country</th>
              {showSf && <th className="p-2 sm:p-3 text-center">Secret friend</th>}
              {showKg && <th className="p-2 sm:p-3 text-center">Killer game</th>}
            </tr>
          </thead>
          <tbody className="divide-y-2 divide-ink dark:divide-line/30">
            {realUsers.map((u) => (
              <tr key={u.id}>
                <td className="p-2 sm:p-3 font-bold">{u.name}</td>
                <td className="p-2 sm:p-3 text-mute">{countryOf(u)}</td>
                {showSf && <td className="p-2 sm:p-3 text-center"><Box game="sf" g={sf} id={u.id} /></td>}
                {showKg && <td className="p-2 sm:p-3 text-center"><Box game="kg" g={kg} id={u.id} /></td>}
              </tr>
            ))}
            {realUsers.length === 0 && <tr><td colSpan="4" className="p-3 sm:p-4 font-mono">No participants yet. Add them in the leaderboard.</td></tr>}
          </tbody>
        </table>
      </div>
      <p className="p-2 sm:p-3 font-mono text-[10px] sm:text-xs text-mute border-t-[2.5px] sm:border-t-[3px] border-ink">
        Checked = enabled for the game. Lock the list before starting so latecomers cannot join; unselected/newcomers stay excluded.
      </p>
    </section>
  );
}

function SecretFriendLinks() {
  const { users, isSuperAdmin, setError, homeHidden, setHomeHidden } = useApp();
  const g = useGame('sf');
  const { players, playing, byId, nameOf, countryOfId, revealOpen } = g;

  const [sfUnlocked, setSfUnlocked] = useState(false);
  const effectiveSfUnlocked = Boolean(isSuperAdmin) || sfUnlocked;
  const [singleUnlockedIds, setSingleUnlockedIds] = useState(() => new Set());
  const [pendingSingleTarget, setPendingSingleTarget] = useState(null); // { id, name } | null
  const [unlockPromptOpen, setUnlockPromptOpen] = useState(false);
  const [pwInput, setPwInput] = useState('');
  const [pwError, setPwError] = useState('');

  const [busy, setBusy] = useState(false);
  const [confirmClearChats, setConfirmClearChats] = useState(false);
  const [confirmClearNamesOpen, setConfirmClearNamesOpen] = useState(false);
  const [clearNamesAck, setClearNamesAck] = useState(false);
  const [confirmClearHistory, setConfirmClearHistory] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [expandedSnapIds, setExpandedSnapIds] = useState(() => new Set());
  const [pairingHistory, setPairingHistory] = useState([]);
  const [swapLogs, setSwapLogs] = useState([]);
  const [statusBanner, setStatusBanner] = useState('');
  const [errBanner, setErrBanner] = useState('');

  useEffect(() => {
    if (!effectiveSfUnlocked) {
      setPairingHistory([]);
      return undefined;
    }
    return games.subscribeSfPairingHistory(
      setPairingHistory,
      (e) => setError(e.message, 'Secret Friend History'),
    );
  }, [effectiveSfUnlocked, setError]);

  useEffect(() => {
    if (!isSuperAdmin) {
      setSwapLogs([]);
      return undefined;
    }
    return games.subscribeSfSwapHistory(
      setSwapLogs,
      (e) => setError(e.message, 'Secret Friend Swaps'),
    );
  }, [isSuperAdmin, setError]);

  const realPlaying = playing.filter((u) => !u.isDemo);
  const realIds = realPlaying.map((u) => u.id);
  const realPlayers = players.filter((p) => !p.isDemo);
  const demoPairs = players.filter((p) => p.isDemo);

  // Map targetId -> current giver player object (so dropdown can show swap hints & enforce revealed locks)
  const claimedByTarget = useMemo(() => {
    const map = new Map();
    realPlayers.forEach((p) => {
      if (p.targetId) map.set(p.targetId, p);
    });
    return map;
  }, [realPlayers]);

  const flashBanner = (msg) => {
    setErrBanner('');
    setStatusBanner(msg);
    setTimeout(() => setStatusBanner((cur) => (cur === msg ? '' : cur)), 5000);
  };

  const flashError = (msg) => {
    setStatusBanner('');
    setErrBanner(msg);
    setTimeout(() => setErrBanner((cur) => (cur === msg ? '' : cur)), 6500);
  };

  const openUnlockGate = (targetUser = null) => {
    setPendingSingleTarget(targetUser ? { id: targetUser.id, name: targetUser.name } : null);
    setPwInput('');
    setPwError('');
    setUnlockPromptOpen(true);
  };

  const hideSingleRow = (userId) => {
    setSingleUnlockedIds((prev) => {
      const next = new Set(prev);
      next.delete(userId);
      return next;
    });
  };

  const submitUnlock = (e) => {
    e.preventDefault();
    const pw = pwInput.trim();
    if (pw === SF_ADMIN_PASSWORD) {
      setSfUnlocked(true);
      setSingleUnlockedIds(new Set());
      setPendingSingleTarget(null);
      setUnlockPromptOpen(false);
      setPwInput('');
      setPwError('');
      flashBanner('All Secret Friend pairings & management tools unlocked.');
    } else if (pendingSingleTarget && pw === SF_SINGLE_VIEW_PASSWORD) {
      const target = pendingSingleTarget;
      setSingleUnlockedIds((prev) => {
        const next = new Set(prev);
        next.add(target.id);
        return next;
      });
      setPendingSingleTarget(null);
      setUnlockPromptOpen(false);
      setPwInput('');
      setPwError('');
      flashBanner(`Unlocked single Secret Friend view for ${target.name} only.`);
    } else if (!pendingSingleTarget && pw === SF_SINGLE_VIEW_PASSWORD) {
      setPwError('Single-name password cannot unlock the full list. Click “Hidden name” on one participant row, or enter Diana’s full database password.');
    } else {
      setPwError(
        pendingSingleTarget
          ? 'Incorrect password. Enter the single-name password for this row, or Diana’s full database password.'
          : 'Incorrect password. Ask Diana for the database password to view all hidden Secret Friend names.',
      );
    }
  };

  const toggleRevealOpen = async () => {
    const nextOpen = !revealOpen;
    setBusy(true);
    setErrBanner('');
    try {
      await games.setGameRevealOpen('sf', nextOpen, { userIds: realIds, nameOf, countryOfId });
      if (nextOpen && homeHidden?.['secret-friend'] && typeof setHomeHidden === 'function') {
        await setHomeHidden('secret-friend', false);
      }
      flashBanner(nextOpen
        ? 'Secret Friend reveal OPENED! Participants can now press to reveal their pre-calculated match.'
        : 'Secret Friend reveal LOCKED! Participants cannot reveal hidden names until you open it again.');
    } catch (e) {
      flashError(e.message);
      setError(e.message, 'Secret Friend Admin');
    } finally {
      setBusy(false);
    }
  };

  const assignRemaining = async () => {
    if (!effectiveSfUnlocked) return openUnlockGate();
    setBusy(true);
    setErrBanner('');
    try {
      const count = await games.assignAllSecretFriends(realIds, nameOf, countryOfId, { keepManual: true });
      flashBanner(`Randomly assigned ${count} remaining Secret Friend pairing(s) (manual & revealed pairings kept).`);
    } catch (e) {
      flashError(e.message);
      setError(e.message, 'Secret Friend Admin');
    } finally {
      setBusy(false);
    }
  };

  const reshuffleUnrevealed = async () => {
    if (!effectiveSfUnlocked) return openUnlockGate();
    setBusy(true);
    setErrBanner('');
    try {
      const count = await games.assignAllSecretFriends(realIds, nameOf, countryOfId, { keepManual: false });
      flashBanner(`Re-shuffled ${count} unrevealed Secret Friend pairing(s) (different countries preferred; revealed links kept).`);
    } catch (e) {
      flashError(e.message);
      setError(e.message, 'Secret Friend Admin');
    } finally {
      setBusy(false);
    }
  };

  const changeTarget = async (giverId, newTargetId) => {
    if (!effectiveSfUnlocked) return openUnlockGate();
    setBusy(true);
    setErrBanner('');
    try {
      const res = await games.setSecretFriendTarget(giverId, newTargetId || null, nameOf);
      if (res?.swappedWith) {
        flashBanner(
          res.clearedHolder
            ? `Updated ${nameOf(giverId)} and freed ${nameOf(res.swappedWith)} (avoiding self-match).`
            : `Updated ${nameOf(giverId)} and swapped with ${nameOf(res.swappedWith)} → ${nameOf(res.holderNewTarget)}.`,
        );
      } else {
        flashBanner(`Updated Secret Friend pairing for ${nameOf(giverId)}.`);
      }
    } catch (e) {
      flashError(e.message);
      setError(e.message, 'Secret Friend Admin');
    } finally {
      setBusy(false);
    }
  };

  const reset = async () => {
    if (!effectiveSfUnlocked) return openUnlockGate();
    setBusy(true);
    setErrBanner('');
    try {
      await games.resetGame('sf');
      setConfirmReset(false);
      flashBanner('Secret Friend game reset.');
    } catch (e) {
      flashError(e.message);
      setError(e.message, 'Secret Friend Admin');
    } finally {
      setBusy(false);
    }
  };

  const clearChats = async () => {
    if (!effectiveSfUnlocked) return openUnlockGate();
    setBusy(true);
    try {
      const removed = await clearAllSecretFriendChats();
      setConfirmClearChats(false);
      flashBanner(`Cleared ${removed} Secret Friend chat message(s).`);
    } catch (e) {
      setError(e.message, 'Secret Friend Admin');
    } finally {
      setBusy(false);
    }
  };

  const handleClearAllNames = async (e) => {
    e.preventDefault();
    if (!effectiveSfUnlocked) return openUnlockGate();
    if (!clearNamesAck) return;
    setBusy(true);
    try {
      const res = await games.clearAllSecretFriendPairings({ nameOf, countryOfId });
      setConfirmClearNamesOpen(false);
      setClearNamesAck(false);
      flashBanner(
        res.clearedCount > 0
          ? `Cleared ${res.clearedCount} Secret Friend pairing(s) (including revealed) and saved them to History below.`
          : 'All Secret Friend names are already cleared.',
      );
    } catch (err) {
      setError(err.message, 'Secret Friend Clear');
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteSnapshot = async (snapshotId) => {
    if (!effectiveSfUnlocked) return openUnlockGate();
    setBusy(true);
    try {
      await games.deleteSfPairingSnapshot(snapshotId);
      flashBanner('Removed archived round from history.');
    } catch (err) {
      setError(err.message, 'Secret Friend History');
    } finally {
      setBusy(false);
    }
  };

  const handleClearAllHistory = async () => {
    if (!effectiveSfUnlocked) return openUnlockGate();
    setBusy(true);
    try {
      await games.clearSfPairingHistory();
      setConfirmClearHistory(false);
      setExpandedSnapIds(new Set());
      flashBanner('Cleared all saved Secret Friend pairing history.');
    } catch (err) {
      setError(err.message, 'Secret Friend History');
    } finally {
      setBusy(false);
    }
  };

  const toggleSnapExpand = (id) => {
    setExpandedSnapIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const rows = realPlaying.map((u) => ({
    user: u,
    player: byId.get(u.id) || null,
  }));

  const realIdSet = new Set(realIds);
  const assignedCount = realPlayers.filter((p) => realIdSet.has(p.id) && p.targetId).length;
  const revealedCount = realPlayers.filter((p) => realIdSet.has(p.id) && p.targetId && p.revealed !== false).length;
  const unrevealedAssignedCount = Math.max(0, assignedCount - revealedCount);
  const unassignedCount = Math.max(0, realIds.length - assignedCount);
  const unregisteredCount = realPlaying.filter((u) => !u.registered).length;

  return (
    <div className="flex flex-col gap-3 sm:gap-4">
      {statusBanner && (
        <div className="border-[2.5px] sm:border-[3px] border-ink rounded-xl bg-neon px-3 py-2 font-mono text-[11px] sm:text-xs font-bold text-ink shadow-b2">
          ✓ {statusBanner}
        </div>
      )}
      {errBanner && (
        <div className="border-[2.5px] sm:border-[3px] border-ink rounded-xl bg-[#FFE4EC] px-3 py-2 font-mono text-[11px] sm:text-xs font-bold text-hot shadow-b2">
          ✕ {errBanner}
        </div>
      )}

      {/* Password gate dialog when trying to reveal one name or manage Secret Friend */}
      {!effectiveSfUnlocked && unlockPromptOpen && (
        <form onSubmit={submitUnlock} className="border-[3px] border-ink rounded-xl bg-[#FFF4B8] text-ink p-3 sm:p-4 shadow-b4 flex flex-col gap-2.5 sm:gap-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="font-mono text-[11px] sm:text-xs font-extrabold uppercase text-ink">
                {pendingSingleTarget
                  ? `🔒 View Secret Friend for ${pendingSingleTarget.name}`
                  : '🔒 Hidden Secret Friend Access'}
              </div>
              <p className="text-xs sm:text-sm font-bold text-ink mt-1">
                {pendingSingleTarget
                  ? `Enter the single-name password to view only ${pendingSingleTarget.name}’s Secret Friend, or enter Diana’s full database password to unlock all names & tools.`
                  : 'To view all hidden Secret Friend names and use Secret Friend management tools, you need to get the database password from Diana (or click a single row to unlock just one name).'}
              </p>
            </div>
            <button type="button" onClick={() => { setUnlockPromptOpen(false); setPendingSingleTarget(null); }} className="tag bg-white text-ink cursor-pointer shrink-0">✕</button>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="password"
              autoFocus
              className="input max-w-xs"
              placeholder={pendingSingleTarget ? 'Single-name or Diana’s password…' : 'Enter Diana’s database password…'}
              value={pwInput}
              onChange={(e) => { setPwInput(e.target.value); setPwError(''); }}
            />
            <button type="submit" className="btn bg-ink text-sun !px-3.5 !py-1.5 text-xs">Unlock →</button>
            <button type="button" onClick={() => { setUnlockPromptOpen(false); setPendingSingleTarget(null); }} className="btn bg-white text-ink !px-3 !py-1.5 text-xs">Cancel</button>
          </div>
          {pwError && <p className="font-mono text-xs font-bold text-hot">{pwError}</p>}
        </form>
      )}

      <section className="box overflow-hidden">
        <div className="bg-neon text-ink border-b-[3px] border-ink px-2.5 py-2 sm:px-4 sm:py-3 font-mono text-[11px] sm:text-sm font-bold uppercase flex flex-wrap items-center justify-between gap-1.5 sm:gap-2">
          <span>
            Secret friend pairings · {realPlayers.filter(isJoined).length} joined · {assignedCount} assigned · {revealedCount} revealed
            {unregisteredCount > 0 && ` · ${unregisteredCount} not registered`}
          </span>
          <div className="flex flex-wrap items-center gap-1 sm:gap-1.5">
            {effectiveSfUnlocked ? (
              <>
                <button
                  type="button"
                  disabled={busy || realIds.length < 2 || unassignedCount === 0}
                  className="tag !text-[10px] sm:!text-xs bg-ink text-sun disabled:opacity-50 cursor-pointer"
                  onClick={assignRemaining}
                  title="Keep manual & revealed pairings and randomly fill only unassigned participants"
                >
                  {busy ? '… Working' : `🎲 Assign remaining randomly${unassignedCount > 0 ? ` (${unassignedCount})` : ''}`}
                </button>
                {unrevealedAssignedCount > 0 && (
                  <button
                    type="button"
                    disabled={busy || realIds.length < 2}
                    className="tag !text-[10px] sm:!text-xs bg-white text-ink hover:bg-sun disabled:opacity-50 cursor-pointer"
                    onClick={reshuffleUnrevealed}
                    title="Re-shuffle all unrevealed pairings (keeping only revealed ones)"
                  >
                    ↻ Re-shuffle unrevealed
                  </button>
                )}
                <button
                  type="button"
                  disabled={busy || assignedCount === 0}
                  className="tag !text-[10px] sm:!text-xs bg-hot text-white disabled:opacity-50 cursor-pointer"
                  onClick={() => { setConfirmClearNamesOpen((v) => !v); setClearNamesAck(false); }}
                >
                  🧹 Clear all SF names
                </button>
                {confirmClearChats ? (
                  <div className="inline-flex items-center gap-1">
                    <button type="button" disabled={busy} className="tag !text-[10px] sm:!text-xs bg-hot text-white cursor-pointer disabled:opacity-50" onClick={clearChats}>
                      Confirm clear chats
                    </button>
                    <button type="button" disabled={busy} className="tag !text-[10px] sm:!text-xs bg-white text-ink cursor-pointer" onClick={() => setConfirmClearChats(false)}>
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button type="button" disabled={busy} className="tag !text-[10px] sm:!text-xs bg-white text-ink hover:bg-hot hover:text-white cursor-pointer inline-flex items-center gap-1" onClick={() => setConfirmClearChats(true)}>
                    <img src={V2_STICKERS.uiTrashOpen} alt="" className="w-3 h-3 sm:w-3.5 sm:h-3.5 object-contain shrink-0" draggable={false} />
                    <span>Clear all chats</span>
                  </button>
                )}
                {confirmReset ? (
                  <div className="inline-flex items-center gap-1">
                    <button type="button" disabled={busy} className="tag !text-[10px] sm:!text-xs bg-hot text-white cursor-pointer disabled:opacity-50" onClick={reset}>
                      Confirm RESET
                    </button>
                    <button type="button" disabled={busy} className="tag !text-[10px] sm:!text-xs bg-white text-ink cursor-pointer" onClick={() => setConfirmReset(false)}>
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button type="button" disabled={busy} className="tag !text-[10px] sm:!text-xs bg-white text-ink cursor-pointer" onClick={() => setConfirmReset(true)}>RESET GAME</button>
                )}
                {!isSuperAdmin && (
                  <button
                    type="button"
                    onClick={() => {
                      setSfUnlocked(false);
                      setSingleUnlockedIds(new Set());
                      setPendingSingleTarget(null);
                      setConfirmClearChats(false);
                      setConfirmClearNamesOpen(false);
                      setConfirmReset(false);
                      setClearNamesAck(false);
                    }}
                    className="tag !text-[10px] sm:!text-xs bg-ink text-white cursor-pointer"
                    title="Hide names and lock Secret Friend tools again"
                  >
                    🔒 Lock
                  </button>
                )}
              </>
            ) : (
              <button
                type="button"
                onClick={() => openUnlockGate(null)}
                className="tag !text-[10px] sm:!text-xs bg-ink text-sun cursor-pointer"
              >
                🔒 Unlock all names &amp; tools
              </button>
            )}
          </div>
        </div>

        {/* Participant reveal gate bar (openable by any organizer without revealing pairing names) */}
        <div className={`border-b-[2.5px] sm:border-b-[3px] border-ink px-2.5 py-2 sm:px-4 sm:py-2.5 flex flex-wrap items-center justify-between gap-2 ${revealOpen ? 'bg-[#E9FFE9]' : 'bg-[#FFF4B8]'}`}>
          <div className="font-mono text-[10px] sm:text-xs font-extrabold uppercase text-ink leading-snug">
            {revealOpen
              ? '🔓 Participant reveal OPEN — players can view their pre-calculated Secret Friend'
              : '🔒 Participant reveal LOCKED — players cannot view names until you allow opening'}
            {homeHidden?.['secret-friend'] && ' · ⚠ Hidden on Home'}
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={toggleRevealOpen}
            className={`tag !text-[10px] sm:!text-xs cursor-pointer disabled:opacity-50 ${revealOpen ? 'bg-hot text-white' : 'bg-ink text-sun'}`}
          >
            {busy ? '… Updating' : revealOpen ? '🔒 Lock reveal from players' : '🔓 Open game for players'}
          </button>
        </div>

        {effectiveSfUnlocked && confirmClearNamesOpen && (
          <form onSubmit={handleClearAllNames} className="bg-[#FFE4EC] border-b-[3px] border-ink p-4 flex flex-col gap-3">
            <div className="font-mono text-xs font-extrabold uppercase text-hot">
              ⚠ Confirm Clearing ALL Secret Friend Names (Including Revealed)
            </div>
            <p className="text-xs sm:text-sm font-bold text-ink leading-snug">
              You are about to erase all <b>{assignedCount}</b> Secret Friend assignment(s), including <b>{revealedCount}</b> where participants have <b>already revealed</b> their match. All current pairings will be archived in <b>Saved History</b> below before clearing so you can view or clean them up later and start a fresh round or new project.
            </p>
            <label className="flex items-start gap-2 text-xs font-bold text-ink cursor-pointer select-none">
              <input
                type="checkbox"
                className="w-4 h-4 mt-0.5 accent-ink cursor-pointer shrink-0"
                checked={clearNamesAck}
                onChange={(e) => setClearNamesAck(e.target.checked)}
              />
              <span>Yes, I understand what I’m doing — save a backup to History and clear everyone’s Secret Friend name (even revealed ones).</span>
            </label>
            <div className="flex flex-wrap gap-2">
              <button
                type="submit"
                disabled={busy || !clearNamesAck}
                className="btn bg-hot text-white !px-3.5 !py-1.5 text-xs disabled:opacity-45"
              >
                {busy ? 'Clearing…' : '✓ Confirm & Clear All Names'}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => { setConfirmClearNamesOpen(false); setClearNamesAck(false); }}
                className="btn bg-white text-ink !px-3 !py-1.5 text-xs"
              >
                Cancel
              </button>
            </div>
          </form>
        )}

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead>
              <tr className="bg-[#ebe7e7] dark:bg-[#232732] border-b-[2.5px] sm:border-b-[3px] border-ink font-mono text-[10px] sm:text-xs uppercase">
                <th className="p-2 sm:p-3">Giver (Participant)</th>
                <th className="p-2 sm:p-3">→ Secret friend of</th>
                <th className="p-2 sm:p-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y-2 divide-ink dark:divide-line/30">
              {rows.map(({ user, player }) => {
                const targetId = player?.targetId || '';
                const revealed = !!(targetId && player?.revealed !== false);
                const giverCountry = countryOf(user);
                const rowSingleUnlocked = !effectiveSfUnlocked && singleUnlockedIds.has(user.id);
                return (
                  <tr key={user.id}>
                    <td className="p-1.5 sm:p-3 align-top">
                      <div className="font-bold flex flex-wrap items-center gap-1 leading-tight">
                        <span>{user.name}</span>
                        {giverCountry && <span className="font-mono text-[10px] sm:text-[11px] font-normal text-mute">({giverCountry})</span>}
                        {!user.registered && (
                          <span className="tag !text-[9px] bg-[#FFE200] text-ink">NOT REGISTERED</span>
                        )}
                      </div>
                      {user.email && <div className="font-mono text-[9px] sm:text-[11px] text-mute break-all leading-tight mt-0.5">{user.email}</div>}
                      {(effectiveSfUnlocked || rowSingleUnlocked) && (
                        <div className="mt-1 font-mono text-[10px] sm:text-xs font-extrabold">
                          {targetId ? (
                            <span className="inline-flex flex-wrap items-center gap-1 px-1.5 py-0.5 rounded border-[1.5px] border-ink bg-[#FFF4B8] text-ink leading-tight">
                              <span>→ {nameOf(targetId)}</span>
                              {countryOfId(targetId) && <span className="font-normal text-ink/65">({countryOfId(targetId)})</span>}
                            </span>
                          ) : (
                            <span className="text-mute font-normal">→ Not assigned yet</span>
                          )}
                        </div>
                      )}
                    </td>
                    <td className="p-1.5 sm:p-3 align-top">
                      {!effectiveSfUnlocked && !rowSingleUnlocked ? (
                        <button
                          type="button"
                          onClick={() => openUnlockGate(user)}
                          className="tag !text-[9px] sm:!text-[11px] bg-paper hover:bg-sun text-ink dark:text-fg hover:text-ink cursor-pointer border-2 border-ink"
                        >
                          🔒 Hidden — tap
                        </button>
                      ) : rowSingleUnlocked ? (
                        <div className="inline-flex flex-wrap items-center gap-1 font-mono text-[10px] sm:text-xs font-bold px-1.5 sm:px-2 py-0.5 sm:py-1 rounded-lg border-2 border-ink bg-[#FFF4B8] text-ink">
                          <span>{targetId ? nameOf(targetId) : '— Not assigned yet'}</span>
                          {targetId && countryOfId(targetId) && <span className="text-ink/65 font-normal">({countryOfId(targetId)})</span>}
                          <button
                            type="button"
                            onClick={() => hideSingleRow(user.id)}
                            className="tag !text-[9px] bg-white hover:bg-ink hover:text-white text-ink cursor-pointer"
                          >
                            🔒 Hide
                          </button>
                        </div>
                      ) : revealed ? (
                        <div className="inline-flex flex-wrap items-center gap-1 font-mono text-[10px] sm:text-xs font-bold px-1.5 sm:px-2 py-0.5 sm:py-1 rounded-lg border-2 border-ink bg-[#ebe7e7] text-ink">
                          <span>🔒</span>
                          <span>{nameOf(targetId)}</span>
                          {countryOfId(targetId) && <span className="text-ink/65 font-normal">({countryOfId(targetId)})</span>}
                          <span className="text-[9px] sm:text-[10px] uppercase text-ink/65">(locked)</span>
                        </div>
                      ) : (
                        <select
                          disabled={busy}
                          value={targetId}
                          onChange={(e) => changeTarget(user.id, e.target.value)}
                          className="border-2 border-ink rounded-lg px-1.5 sm:px-2 py-1 font-mono text-[10px] sm:text-xs font-bold bg-white dark:bg-[#14171F] text-ink dark:text-fg min-w-[110px] max-w-[140px] sm:min-w-[210px] sm:max-w-none"
                        >
                          <option value="">— Not assigned —</option>
                          {realPlaying
                            .filter((cand) => cand.id !== user.id)
                            .map((cand) => {
                              const holder = claimedByTarget.get(cand.id);
                              const heldByOther = holder && holder.id !== user.id;
                              const heldByRevealed = heldByOther && holder.revealed !== false;
                              const candCountry = countryOf(cand);
                              const sameCountry = giverCountry && candCountry && giverCountry.trim().toLowerCase() === candCountry.trim().toLowerCase();
                              let note = candCountry ? ` (${candCountry}${sameCountry ? ' · same' : ''})` : '';
                              if (heldByRevealed) note += ` · 🔒 ${nameOf(holder.id)} revealed`;
                              else if (heldByOther) note += ` · ⇄ swap w/ ${nameOf(holder.id)}`;
                              return (
                                <option key={cand.id} value={cand.id} disabled={heldByRevealed}>
                                  {cand.name}{note}
                                </option>
                              );
                            })}
                        </select>
                      )}
                    </td>
                    <td className="p-1.5 sm:p-3 align-top">
                      <div className="flex flex-wrap items-center gap-1">
                        {revealed ? (
                          <span className="tag !text-[9px] sm:!text-[11px] bg-neon text-ink">REVEALED</span>
                        ) : targetId ? (
                          <span className="tag !text-[9px] sm:!text-[11px] bg-sun text-ink">PRE-ASSIGNED</span>
                        ) : isJoined(player) ? (
                          <span className="tag !text-[9px] sm:!text-[11px] bg-white dark:bg-[#232732] text-ink dark:text-fg">JOINED</span>
                        ) : (
                          <span className="font-mono text-[10px] sm:text-xs text-mute">Waiting</span>
                        )}
                        {isSuperAdmin && player?.swappedAt && (
                          <span className="tag !text-[9px] sm:!text-[10px] bg-[#DCE8FF] text-ink">
                            ⇄ SWAPPED{player.lastSwappedWithName ? ` W/ ${player.lastSwappedWithName}` : ''}
                          </span>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
              {rows.length === 0 && <tr><td colSpan="3" className="p-3 sm:p-4 font-mono">No enabled participants yet.</td></tr>}
            </tbody>
          </table>
        </div>
        <p className="p-2 sm:p-3 font-mono text-[10px] sm:text-xs text-mute border-t-[2.5px] sm:border-t-[3px] border-ink">
          {effectiveSfUnlocked
            ? 'Revealed pairings are permanently locked. Pre-assigned names stay hidden from participants until you click “Open game for players”.'
            : 'Participant statuses are visible to all organizers. Hidden Secret Friend names and pairing tools require Diana’s database password.'}
        </p>
      </section>

      {isSuperAdmin && (
        <section className="box overflow-hidden bg-white dark:bg-[#1B1E26]">
          <div className="bg-[#DCE8FF] text-ink border-b-[3px] border-ink px-4 py-3 font-mono font-bold uppercase flex flex-wrap items-center justify-between gap-2">
            <span>⇄ Secret Friend Swaps · {swapLogs.length}</span>
          </div>
          <div className="p-4 flex flex-col gap-2.5">
            {swapLogs.length === 0 ? (
              <p className="font-mono text-xs text-mute">No participants have swapped Secret Friends yet.</p>
            ) : (
              swapLogs.map((sw) => {
                const when = sw.completedAtMs
                  ? new Date(sw.completedAtMs).toLocaleString()
                  : 'Recently';
                return (
                  <div key={sw.id} className="border-2 border-ink rounded-xl p-3 bg-paper flex flex-col gap-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono text-xs sm:text-sm font-extrabold uppercase text-ink dark:text-fg">
                        ⇄ {sw.requesterName} swapped with {sw.partnerName}
                      </span>
                      <span className="font-mono text-[10px] sm:text-xs text-mute">{when}</span>
                    </div>
                    <div className="font-mono text-[11px] sm:text-xs text-ink/90 dark:text-fg/90 flex flex-col sm:flex-row sm:flex-wrap gap-x-4 gap-y-1">
                      <span>
                        <b>{sw.requesterName}:</b> {sw.requesterOldTargetName || '—'} → <b>{sw.requesterNewTargetName || '—'}</b>
                      </span>
                      <span>
                        <b>{sw.partnerName}:</b> {sw.partnerOldTargetName || '—'} → <b>{sw.partnerNewTargetName || '—'}</b>
                      </span>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>
      )}

      {/* Saved pairing history archive (visible only when unlocked, for future projects) */}
      {effectiveSfUnlocked && (
        <section className="box overflow-hidden bg-white dark:bg-[#1B1E26]">
          <div className="bg-[#ECEBE4] dark:bg-[#232732] text-ink dark:text-fg border-b-[3px] border-ink px-4 py-3 font-mono font-bold uppercase flex flex-wrap items-center justify-between gap-2">
            <span>🕘 Saved Secret Friend History · {pairingHistory.length} saved</span>
            {pairingHistory.length > 0 && (
              confirmClearHistory ? (
                <div className="inline-flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleClearAllHistory}
                    className="tag bg-hot text-white cursor-pointer disabled:opacity-50"
                  >
                    Confirm delete all history
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => setConfirmClearHistory(false)}
                    className="tag bg-white dark:bg-[#232732] text-ink dark:text-fg cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setConfirmClearHistory(true)}
                  className="tag bg-white dark:bg-[#232732] hover:bg-hot hover:text-white text-ink dark:text-fg cursor-pointer"
                >
                  Clear all history
                </button>
              )
            )}
          </div>
          <div className="p-4 flex flex-col gap-3">
            {pairingHistory.length === 0 ? (
              <p className="font-mono text-xs text-mute">
                No archived pairings yet. Whenever you use “Clear all SF names”, the previous round is saved here automatically so you can still check it or clear it before a new project.
              </p>
            ) : (
              pairingHistory.map((snap, idx) => {
                const expanded = expandedSnapIds.has(snap.id);
                const when = snap.clearedAtMs
                  ? new Date(snap.clearedAtMs).toLocaleString()
                  : `Saved round #${pairingHistory.length - idx}`;
                return (
                  <div key={snap.id} className="border-2 border-ink rounded-xl overflow-hidden bg-paper">
                    <div className="px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 bg-white dark:bg-[#1B1E26]">
                      <div className="min-w-0">
                        <div className="font-mono text-xs font-extrabold uppercase text-ink dark:text-fg">
                          {when}
                        </div>
                        <div className="font-mono text-[11px] text-mute">
                          {snap.count} pairing(s) · {snap.revealedCount || 0} were revealed
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => toggleSnapExpand(snap.id)}
                          className="tag bg-sun text-ink cursor-pointer"
                        >
                          {expanded ? 'Hide list ▲' : 'View list ▼'}
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleDeleteSnapshot(snap.id)}
                          className="tag bg-white dark:bg-[#232732] hover:bg-hot hover:text-white text-ink dark:text-fg cursor-pointer"
                          title="Delete this archived round from memory"
                        >
                          ✕ Delete
                        </button>
                      </div>
                    </div>
                    {expanded && (
                      <div className="border-t-2 border-ink/20 dark:border-line/20 divide-y divide-ink/15 dark:divide-line/20 max-h-72 overflow-y-auto bg-paper">
                        {(snap.pairs || []).map((pair, pIdx) => (
                          <div key={`${snap.id}-${pair.giverId || pIdx}`} className="px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
                            <span className="min-w-0">
                              <b>{pair.giverName}</b>
                              {pair.giverCountry ? <span className="text-mute"> ({pair.giverCountry})</span> : null}
                              {' → '}
                              <b>{pair.targetName}</b>
                              {pair.targetCountry ? <span className="text-mute"> ({pair.targetCountry})</span> : null}
                            </span>
                            <span className={`tag !text-[9px] ${pair.revealed ? 'bg-neon text-ink' : 'bg-white dark:bg-[#232732] text-mute'}`}>
                              {pair.revealed ? 'REVEALED' : 'HIDDEN'}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </section>
      )}

      {effectiveSfUnlocked && demoPairs.length > 0 && (
        <div className="border-[3px] border-ink rounded-xl bg-[#B89CFF]/30 dark:bg-[#B89CFF]/20 p-4 flex flex-col gap-2">
          <div className="font-mono text-xs font-extrabold uppercase">🐭 Demo showcase pairing (isolated from participants)</div>
          <div className="flex flex-wrap gap-2 text-xs font-mono">
            {demoPairs.map((p) => {
              const uName = users.find((u) => u.id === p.id)?.name || p.id;
              const tName = users.find((u) => u.id === p.targetId)?.name || p.targetName || '—';
              return (
                <span key={p.id} className="tag bg-white dark:bg-[#232732] text-ink dark:text-fg">
                  <b>{uName}</b> → <b>{tName}</b> (pw: 1234)
                </span>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

function KillerLinks() {
  const { setError, homeHidden, setHomeHidden } = useApp();
  const g = useGame('kg');
  const { players, playing, dead, nameOf, revealOpen } = g;
  const [busy, setBusy] = useState(false);
  const [statusBanner, setStatusBanner] = useState('');
  const [errBanner, setErrBanner] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);
  const [confirmEliminateId, setConfirmEliminateId] = useState(null);

  const flashBanner = (msg) => {
    setErrBanner('');
    setStatusBanner(msg);
    setTimeout(() => setStatusBanner((cur) => (cur === msg ? '' : cur)), 5000);
  };

  const flashError = (msg) => {
    setStatusBanner('');
    setErrBanner(msg);
    setTimeout(() => setErrBanner((cur) => (cur === msg ? '' : cur)), 6500);
  };

  const realPlayingIds = playing.filter((u) => !u.isDemo).map((u) => u.id);

  const preAssignContracts = async () => {
    setBusy(true);
    setErrBanner('');
    try {
      const count = await games.assignAllKillerContracts(realPlayingIds, nameOf);
      flashBanner(`Pre-assigned Killer Game contracts for ${count} player(s) (hidden until revealed).`);
    } catch (e) {
      flashError(e.message);
      setError(e.message, 'Killer Game Admin');
    } finally {
      setBusy(false);
    }
  };

  const toggleRevealOpen = async () => {
    const nextOpen = !revealOpen;
    setBusy(true);
    setErrBanner('');
    try {
      await games.setGameRevealOpen('kg', nextOpen, { userIds: realPlayingIds, nameOf });
      if (nextOpen && homeHidden?.['killer-game'] && typeof setHomeHidden === 'function') {
        await setHomeHidden('killer-game', false);
      }
      flashBanner(nextOpen
        ? 'Killer Game reveal OPENED! Players can now press to see their victim & object.'
        : 'Killer Game reveal LOCKED! Players cannot reveal contracts until you open it again.');
    } catch (e) {
      flashError(e.message);
      setError(e.message, 'Killer Game Admin');
    } finally {
      setBusy(false);
    }
  };

  const reset = async () => {
    setBusy(true);
    setErrBanner('');
    try {
      await games.resetGame('kg');
      setConfirmReset(false);
      flashBanner('Killer Game reset and reveal locked.');
    } catch (e) {
      flashError(e.message);
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };
  const kill = async (id) => {
    setBusy(true);
    setErrBanner('');
    try {
      await games.adminEliminate(id, nameOf);
      setConfirmEliminateId(null);
      flashBanner(`${nameOf(id)} eliminated. Their hunter inherits the contract.`);
    } catch (e) {
      flashError(e.message);
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };
  const revive = async (id) => {
    setBusy(true);
    setErrBanner('');
    try {
      await games.revivePlayer(id, nameOf);
      if (g.excluded.has(id)) await games.setPlays('kg', id, true, nameOf);
      flashBanner(`${nameOf(id)} brought back to the game.`);
    } catch (e) {
      flashError(e.message);
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };
  const rows = players.filter((p) => !p.isDemo && (isJoined(p) || p.dead));
  const demoPairs = players.filter((p) => p.isDemo);
  return (
    <div className="flex flex-col gap-3 sm:gap-4">
      {statusBanner && (
        <div className="border-[2.5px] sm:border-[3px] border-ink rounded-xl bg-neon px-3 py-2 font-mono text-[11px] sm:text-xs font-bold text-ink shadow-b2">
          ✓ {statusBanner}
        </div>
      )}
      {errBanner && (
        <div className="border-[2.5px] sm:border-[3px] border-ink rounded-xl bg-[#FFE4EC] px-3 py-2 font-mono text-[11px] sm:text-xs font-bold text-hot shadow-b2">
          ✕ {errBanner}
        </div>
      )}

      <section className="box overflow-hidden">
        <div className="bg-hot text-white border-b-[3px] border-ink px-2.5 py-2 sm:px-4 sm:py-3 font-mono text-[11px] sm:text-sm font-bold uppercase flex flex-wrap justify-between items-center gap-1.5 sm:gap-2">
          <span>Killer game contracts · {rows.filter(isJoined).length} joined · {rows.filter((p) => p.targetId).length} assigned · {playing.filter((u) => !u.isDemo && !dead.has(u.id)).length} alive</span>
          <div className="flex flex-wrap items-center gap-1 sm:gap-1.5">
            <button type="button" disabled={busy} className="tag !text-[10px] sm:!text-xs bg-sun text-ink cursor-pointer disabled:opacity-50" onClick={preAssignContracts}>
              {busy ? '… Working' : '🎲 Pre-assign contracts'}
            </button>
            {confirmReset ? (
              <div className="inline-flex items-center gap-1">
                <button type="button" disabled={busy} className="tag !text-[10px] sm:!text-xs bg-ink text-white cursor-pointer disabled:opacity-50" onClick={reset}>Confirm RESET</button>
                <button type="button" disabled={busy} className="tag !text-[10px] sm:!text-xs bg-white text-ink cursor-pointer" onClick={() => setConfirmReset(false)}>Cancel</button>
              </div>
            ) : (
              <button type="button" disabled={busy} className="tag !text-[10px] sm:!text-xs bg-white text-ink cursor-pointer disabled:opacity-50" onClick={() => setConfirmReset(true)}>RESET GAME</button>
            )}
          </div>
        </div>

        {/* Participant reveal gate bar */}
        <div className={`border-b-[2.5px] sm:border-b-[3px] border-ink px-2.5 py-2 sm:px-4 sm:py-2.5 flex flex-wrap items-center justify-between gap-2 ${revealOpen ? 'bg-[#E9FFE9]' : 'bg-[#FFF4B8]'}`}>
          <div className="font-mono text-[10px] sm:text-xs font-extrabold uppercase text-ink leading-snug">
            {revealOpen
              ? '🔓 Participant reveal OPEN — players can reveal their pre-calculated victim & object'
              : '🔒 Participant reveal LOCKED — contracts stay hidden until you allow opening'}
            {homeHidden?.['killer-game'] && ' · ⚠ Hidden on Home'}
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={toggleRevealOpen}
            className={`tag !text-[10px] sm:!text-xs cursor-pointer disabled:opacity-50 ${revealOpen ? 'bg-hot text-white' : 'bg-ink text-sun'}`}
          >
            {busy ? '… Updating' : revealOpen ? '🔒 Lock reveal from players' : '🔓 Open game for players'}
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead>
              <tr className="bg-[#ebe7e7] dark:bg-[#232732] border-b-[2.5px] sm:border-b-[3px] border-ink font-mono text-[10px] sm:text-xs uppercase">
                <th className="p-1.5 sm:p-3">Player</th>
                <th className="p-1.5 sm:p-3">→ Hunts</th>
                <th className="p-1.5 sm:p-3">Weapon</th>
                <th className="p-1.5 sm:p-3">Own item</th>
                <th className="p-1.5 sm:p-3">Status</th>
                <th className="p-1.5 sm:p-3" />
              </tr>
            </thead>
            <tbody className="divide-y-2 divide-ink dark:divide-line/30">
              {rows.map((p) => {
                const isPreAssignedHidden = !p.dead && p.targetId && p.revealed === false;
                return (
                  <tr key={p.id} className={p.dead ? 'text-mute' : ''}>
                    <td className={`p-1.5 sm:p-3 font-bold ${p.dead ? 'line-through' : ''}`}>{nameOf(p.id)}</td>
                    <td className="p-1.5 sm:p-3">{p.targetId && !p.dead ? nameOf(p.targetId) : <span className="text-mute">—</span>}</td>
                    <td className="p-1.5 sm:p-3">{p.itemText || <span className="text-mute">—</span>}</td>
                    <td className="p-1.5 sm:p-3">{p.item}</td>
                    <td className="p-1.5 sm:p-3">
                      <div className="flex flex-wrap gap-1">
                        <span className={`tag !text-[9px] sm:!text-[11px] ${p.dead ? 'bg-hot text-white' : 'bg-neon text-ink'}`}>{p.dead ? 'KILLED' : 'ALIVE'}</span>
                        {isPreAssignedHidden && <span className="tag !text-[9px] sm:!text-[11px] bg-sun text-ink">PRE-ASSIGNED</span>}
                      </div>
                      {p.dead && p.killStory && <div className="mt-1 text-[11px] sm:text-xs text-ink dark:text-fg max-w-xs whitespace-normal">{KILL_MOODS.find((m) => m.id === p.killStory.difficulty)?.label}{p.killStory.text ? ` “${p.killStory.text}”` : ''}</div>}
                      {p.dead && p.killSecret && <div className="mt-1 text-[11px] sm:text-xs text-mute">story kept secret</div>}
                    </td>
                    <td className="p-1.5 sm:p-3">
                      {p.dead ? (
                        <button type="button" disabled={busy} className="tag !text-[9px] sm:!text-[11px] bg-neon text-ink cursor-pointer" onClick={() => revive(p.id)} title="Undo the kill">↩ REVIVE</button>
                      ) : confirmEliminateId === p.id ? (
                        <div className="inline-flex items-center gap-1">
                          <button type="button" disabled={busy} className="tag !text-[9px] sm:!text-[11px] bg-hot text-white cursor-pointer" onClick={() => kill(p.id)}>Confirm kill</button>
                          <button type="button" disabled={busy} className="tag !text-[9px] sm:!text-[11px] bg-white text-ink cursor-pointer" onClick={() => setConfirmEliminateId(null)}>Cancel</button>
                        </div>
                      ) : (
                        <button type="button" disabled={busy} className="tag !text-[9px] sm:!text-[11px] bg-white dark:bg-[#232732] text-ink dark:text-fg cursor-pointer" onClick={() => setConfirmEliminateId(p.id)}>ELIMINATE</button>
                      )}
                    </td>
                  </tr>
                );
              })}
              {rows.length === 0 && <tr><td colSpan="6" className="p-3 sm:p-4 font-mono">Nobody joined yet.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>

      {demoPairs.length > 0 && (
        <div className="border-[3px] border-ink rounded-xl bg-[#B89CFF]/30 dark:bg-[#B89CFF]/20 p-3 sm:p-4 flex flex-col gap-2">
          <div className="font-mono text-xs font-extrabold uppercase">🐭 Demo Killer Game pairing (isolated from participants)</div>
          <div className="flex flex-wrap gap-2 text-xs font-mono">
            {demoPairs.map((p) => (
              <span key={p.id} className="tag bg-white dark:bg-[#232732] text-ink dark:text-fg">
                <b>{nameOf(p.id)}</b> → hunts <b>{p.targetId ? nameOf(p.targetId) : '—'}</b> · item: <b>{p.itemText || '—'}</b>
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export default function GamesAdminPanel({ mode = 'all' }) {
  return (
    <div className="flex flex-col gap-6">
      <WhoPlays mode={mode} />
      {(mode === 'all' || mode === 'sf') && <SecretFriendLinks />}
      {(mode === 'all' || mode === 'kg') && <KillerLinks />}
    </div>
  );
}
