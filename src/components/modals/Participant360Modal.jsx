import { useEffect, useMemo, useState } from 'react';
import { collection, doc, getDoc, getDocs, query, where } from 'firebase/firestore';
import { db } from '../../firebase/config.js';
import { useApp } from '../../context/AppContext.jsx';
import { countryOf } from '../../hooks/useGame.js';
import { formatScore } from '../../utils/format.js';
import { isHttp } from '../../utils/mission.js';
import { scheduleSlotKey } from '../../firebase/schedule.js';
import { JOURNEY_STOPS } from '../../data/erasmusGames.js';
import ModalShell from './ModalShell.jsx';
import MouseAvatar from '../ui/MouseAvatar.jsx';

const fmtTime = (ts) => {
  const d = ts?.toDate?.();
  return d ? d.toLocaleString([], { month: 'short', day: '2-digit', hour: '2-digit', minute: '2-digit' }) : 'just now';
};

export default function Participant360Modal({ userId }) {
  const {
    users,
    accountId,
    isAdmin,
    isSuperAdmin,
    pointsLog,
    submissions,
    schedule,
    scheduleAttendance,
    closeModal,
    openUserEditor,
    adjustPoints,
    revertPointsLogEntry,
    approve,
    reject,
  } = useApp();

  const participant = useMemo(() => users.find((u) => u.id === userId) || null, [users, userId]);
  const rank = participant ? users.findIndex((u) => u.id === participant.id) + 1 : 0;
  const isSelf = accountId === userId;
  const canViewPrivate = isAdmin || isSelf;

  const [tab, setTab] = useState('overview');
  const [deltaInput, setDeltaInput] = useState('10');
  const [reasonInput, setReasonInput] = useState('Manual adjustment');
  const [busyKey, setBusyKey] = useState('');
  const [banner, setBanner] = useState(null); // { ok: boolean, text: string }

  const [extraLoading, setExtraLoading] = useState(false);
  const [score2048, setScore2048] = useState(0);
  const [erasmusDoc, setErasmusDoc] = useState(null);
  const [sfWardDoc, setSfWardDoc] = useState(null);
  const [sfGivers, setSfGivers] = useState([]);

  useEffect(() => {
    if (!userId || !canViewPrivate) return undefined;
    let cancelled = false;
    setExtraLoading(true);
    const loads = [
      getDoc(doc(db, 'game2048Scores', userId)).catch(() => null),
      getDoc(doc(db, 'erasmusProgress', userId)).catch(() => null),
    ];
    if (isSuperAdmin) {
      loads.push(getDoc(doc(db, 'sfPlayers', userId)).catch(() => null));
      loads.push(getDocs(query(collection(db, 'sfPlayers'), where('targetId', '==', userId))).catch(() => null));
    }
    Promise.all(loads).then(([sSnap, erSnap, sfSnap, giverSnap]) => {
      if (cancelled) return;
      setScore2048(sSnap?.exists?.() ? Number(sSnap.data()?.bestScore) || 0 : 0);
      setErasmusDoc(erSnap?.exists?.() ? erSnap.data() : null);
      if (isSuperAdmin) {
        setSfWardDoc(sfSnap?.exists?.() ? { id: sfSnap.id, ...sfSnap.data() } : null);
        setSfGivers(giverSnap?.docs ? giverSnap.docs.map((d) => ({ id: d.id, ...d.data() })) : []);
      } else {
        setSfWardDoc(null);
        setSfGivers([]);
      }
      setExtraLoading(false);
    });
    return () => { cancelled = true; };
  }, [userId, canViewPrivate, isSuperAdmin]);

  const userLogs = useMemo(
    () => (pointsLog || []).filter((l) => l.userId === userId),
    [pointsLog, userId],
  );

  const userSubmissions = useMemo(
    () => (submissions || []).filter((s) => s.userId === userId),
    [submissions, userId],
  );

  const approvedSubs = useMemo(
    () => userSubmissions.filter((s) => s.status === 'approved'),
    [userSubmissions],
  );

  const attendanceRows = useMemo(() => {
    const out = [];
    const days = Array.isArray(schedule?.days) ? schedule.days : [];
    days.forEach((d) => {
      (d.slots || []).forEach((s) => {
        const key = scheduleSlotKey(d.id, s.id);
        const rec = scheduleAttendance?.[key]?.[userId] || null;
        if (s.attendanceEnabled || rec) {
          out.push({
            key,
            dayLabel: d.dayLabel || '',
            dateLabel: d.dateLabel || '',
            time: s.time || '',
            title: s.title || '',
            rec,
          });
        }
      });
    });
    return out;
  }, [schedule, scheduleAttendance, userId]);

  const presentCount = attendanceRows.filter((r) => r.rec?.status === 'present').length;
  const erasmusTotal = useMemo(() => {
    const g = erasmusDoc?.games || {};
    return Math.min(
      100,
      JOURNEY_STOPS.reduce((sum, s) => sum + (Number(g[s.id]?.best) || 0), 0) || Number(erasmusDoc?.totalEarned) || 0,
    );
  }, [erasmusDoc]);

  const coins = participant && typeof participant.game2048Points === 'number'
    ? participant.game2048Points
    : score2048;

  if (!participant) {
    return (
      <ModalShell title="Participant 360°" onClose={closeModal} maxW="max-w-lg">
        <p className="font-mono text-xs text-mute">Participant not found or was removed.</p>
      </ModalShell>
    );
  }

  if (!canViewPrivate) {
    return (
      <ModalShell title="Participant Profile" onClose={closeModal} maxW="max-w-md">
        <div className="flex items-center gap-3">
          <MouseAvatar user={participant} size="w-14 h-14" rounded="rounded-xl" border="border-[3px] border-ink" />
          <div>
            <h3 className="font-extrabold uppercase text-lg">{participant.name}</h3>
            <p className="font-mono text-xs text-mute">
              #{String(rank).padStart(2, '0')} · {countryOf(participant) || '—'} · {formatScore(participant.score)} PTS
            </p>
          </div>
        </div>
      </ModalShell>
    );
  }

  const handleQuickAdjust = async (delta, reason = 'Manual 360° adjustment') => {
    const amt = Math.round(Number(delta) || 0);
    if (!amt) return;
    setBusyKey(`adj_${amt}`);
    setBanner(null);
    try {
      await adjustPoints(userId, amt, reason);
      setBanner({
        ok: true,
        text: `${amt > 0 ? `+${amt}` : amt} PTS applied (${reason}).`,
      });
    } catch (e) {
      setBanner({ ok: false, text: e?.message || 'Failed to adjust points.' });
    } finally {
      setBusyKey('');
    }
  };

  const handleCustomSubmit = async (e) => {
    e.preventDefault();
    const amt = parseInt(deltaInput, 10);
    if (!amt || Number.isNaN(amt)) {
      setBanner({ ok: false, text: 'Enter a non-zero integer amount.' });
      return;
    }
    const cleanReason = String(reasonInput || '').trim() || 'Manual 360° adjustment';
    await handleQuickAdjust(amt, cleanReason);
  };

  const handleRevertEntry = async (entry) => {
    setBusyKey(`rev_${entry.id}`);
    setBanner(null);
    try {
      const res = await revertPointsLogEntry(entry);
      const ptsPart = res.deltaReversed > 0 ? `+${res.deltaReversed}` : `${res.deltaReversed}`;
      const coinPart = res.coinsReversed > 0 ? ` · −${res.coinsReversed} coins` : '';
      setBanner({
        ok: true,
        text: `Reverted "${entry.reason || 'entry'}" (${ptsPart} PTS${coinPart}).`,
      });
    } catch (e) {
      setBanner({ ok: false, text: e?.message || 'Could not revert entry.' });
    } finally {
      setBusyKey('');
    }
  };

  const targetUser = sfWardDoc?.targetId ? users.find((u) => u.id === sfWardDoc.targetId) : null;
  const userById = (id) => users.find((u) => u.id === id);

  const TABS = [
    ['overview', 'Overview'],
    ['points', `Points (${userLogs.length})`],
    ['missions', `Missions (${userSubmissions.length})`],
    ['attendance', `Attendance (${presentCount}/${attendanceRows.length})`],
    ...(isSuperAdmin ? [['sf', 'Secret Friend']] : []),
  ];

  return (
    <ModalShell title={`360° Card · ${participant.name}`} onClose={closeModal} maxW="max-w-3xl">
      {/* Header Summary */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-[2.5px] border-ink dark:border-line rounded-2xl bg-paper p-3 sm:p-4">
        <div className="flex items-center gap-3 min-w-0">
          <MouseAvatar user={participant} size="w-12 h-12 sm:w-14 sm:h-14" rounded="rounded-xl" border="border-[2.5px] border-ink" />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <h2 className="font-extrabold uppercase text-base sm:text-xl leading-tight truncate">{participant.name}</h2>
              {participant.isDemo && <span className="tag bg-[#B89CFF] text-ink !text-[9px]">DEMO</span>}
              {!participant.isDemo && isAdmin && (
                <span className={`tag !text-[9px] ${participant.fromProject === false ? 'bg-white text-mute' : 'bg-neon text-ink'}`}>
                  {participant.fromProject === false ? 'OUTSIDE' : 'PROJECT'}
                </span>
              )}
            </div>
            <div className="font-mono text-[11px] sm:text-xs text-mute mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <span className="font-bold text-ink dark:text-fg tabular-nums">Rank #{String(rank).padStart(2, '0')}</span>
              <span>· {countryOf(participant) || '—'}</span>
              <span>· {participant.registered ? 'Registered ✓' : 'No account'}</span>
              {participant.email && <span className="truncate max-w-[220px]">· {participant.email}</span>}
            </div>
          </div>
        </div>
        {isAdmin && (
          <button
            type="button"
            onClick={() => openUserEditor(participant)}
            className="btn bg-white dark:bg-[#232732] text-ink dark:text-fg !px-3 !py-1.5 text-xs shrink-0 whitespace-nowrap"
          >
            Edit profile
          </button>
        )}
      </div>

      {/* KPI Metrics Row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        <div className="border-[2.5px] border-ink rounded-xl bg-[#FFE200] text-ink p-2.5 sm:p-3">
          <div className="font-mono text-[10px] font-bold uppercase opacity-75">Hub Points</div>
          <div className="text-xl sm:text-2xl font-extrabold tabular-nums">{formatScore(participant.score)}</div>
        </div>
        <div className="border-[2.5px] border-ink rounded-xl bg-neon text-ink p-2.5 sm:p-3">
          <div className="font-mono text-[10px] font-bold uppercase opacity-75">Outfit Coins</div>
          <div className="text-xl sm:text-2xl font-extrabold tabular-nums">{coins} 🪙</div>
        </div>
        <button
          type="button"
          onClick={() => setTab('missions')}
          className="border-[2.5px] border-ink dark:border-line rounded-xl bg-white dark:bg-[#232732] text-ink dark:text-fg p-2.5 sm:p-3 text-left hover:bg-paper transition cursor-pointer"
        >
          <div className="font-mono text-[10px] font-bold uppercase text-mute">Missions Done</div>
          <div className="text-xl sm:text-2xl font-extrabold tabular-nums">{approvedSubs.length}</div>
        </button>
        <button
          type="button"
          onClick={() => setTab('attendance')}
          className="border-[2.5px] border-ink dark:border-line rounded-xl bg-white dark:bg-[#232732] text-ink dark:text-fg p-2.5 sm:p-3 text-left hover:bg-paper transition cursor-pointer"
        >
          <div className="font-mono text-[10px] font-bold uppercase text-mute">Attendance</div>
          <div className="text-xl sm:text-2xl font-extrabold tabular-nums">
            {presentCount}/{attendanceRows.length}
          </div>
        </button>
      </div>

      {/* Sub-navigation Tabs */}
      <div className="flex flex-wrap gap-1.5 border-b-2 border-ink/15 dark:border-line/35 pb-2.5">
        {TABS.map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`btn !px-3 !py-1.5 text-[11px] sm:text-xs whitespace-nowrap ${
              tab === id ? 'bg-sun text-ink' : 'bg-paper text-ink dark:text-fg'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {banner && (
        <div
          className={`border-2 border-ink rounded-xl px-3 py-2 font-mono text-xs font-bold flex items-center justify-between gap-2 ${
            banner.ok ? 'bg-neon text-ink' : 'bg-hot text-white'
          }`}
        >
          <span>{banner.ok ? '✓ ' : '⚠ '}{banner.text}</span>
          <button type="button" onClick={() => setBanner(null)} className="text-xs font-black cursor-pointer">✕</button>
        </div>
      )}

      {/* TAB 1: OVERVIEW & QUICK ADJUST */}
      {tab === 'overview' && (
        <div className="flex flex-col gap-3.5">
          {isAdmin && (
            <section className="border-[2.5px] border-ink dark:border-line rounded-xl bg-paper p-3 flex flex-col gap-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono text-xs font-extrabold uppercase">Quick points adjust</span>
                <div className="flex flex-wrap gap-1.5">
                  {[-50, -10, 10, 25, 50].map((d) => (
                    <button
                      key={d}
                      type="button"
                      disabled={Boolean(busyKey)}
                      onClick={() => handleQuickAdjust(d, reasonInput.trim() || 'Manual 360° adjustment')}
                      className={`tag cursor-pointer font-mono tabular-nums disabled:opacity-50 ${
                        d < 0 ? 'bg-hot text-white' : 'bg-neon text-ink'
                      }`}
                    >
                      {d > 0 ? `+${d}` : d}
                    </button>
                  ))}
                </div>
              </div>
              <form onSubmit={handleCustomSubmit} className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                <input
                  type="number"
                  className="input !py-1.5 !px-2.5 !text-xs !shadow-none sm:col-span-3 tabular-nums"
                  value={deltaInput}
                  onChange={(e) => setDeltaInput(e.target.value)}
                  placeholder="±PTS"
                  required
                />
                <input
                  type="text"
                  maxLength={100}
                  className="input !py-1.5 !px-2.5 !text-xs !shadow-none sm:col-span-6"
                  value={reasonInput}
                  onChange={(e) => setReasonInput(e.target.value)}
                  placeholder="Reason (e.g. Bonus / Fix error)"
                />
                <button
                  type="submit"
                  disabled={Boolean(busyKey)}
                  className="btn bg-sun text-ink !py-1.5 !px-3 text-xs sm:col-span-3 whitespace-nowrap disabled:opacity-50"
                >
                  Apply points
                </button>
              </form>
            </section>
          )}

          {/* Erasmus+ & Recent Points */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="border-[2.5px] border-ink dark:border-line rounded-xl bg-white dark:bg-[#232732] p-3 flex flex-col gap-1.5">
              <span className="font-mono text-[10px] font-extrabold uppercase text-mute">Erasmus+ &amp; Youthpass</span>
              <div className="text-lg font-extrabold tabular-nums">
                {extraLoading ? 'Loading…' : `${erasmusTotal} / 100 PTS`}
              </div>
              <p className="font-mono text-[11px] text-mute">
                {JOURNEY_STOPS.filter((s) => (Number(erasmusDoc?.games?.[s.id]?.attempts) || 0) > 0).length} / 9 stops started · Best 2048 score: {score2048}
              </p>
            </div>
            <div className="border-[2.5px] border-ink dark:border-line rounded-xl bg-white dark:bg-[#232732] p-3 flex flex-col gap-1.5">
              <span className="font-mono text-[10px] font-extrabold uppercase text-mute">Recent Points Activity</span>
              {userLogs.slice(0, 3).map((l) => (
                <div key={l.id} className="flex items-center justify-between gap-2 text-xs">
                  <span className={`truncate ${l.reverted ? 'line-through text-mute' : ''}`}>{l.reason || 'Points'}</span>
                  <span className={`font-mono font-bold tabular-nums shrink-0 ${l.delta >= 0 ? 'text-[#007a33] dark:text-[#00E676]' : 'text-hot'}`}>
                    {l.delta >= 0 ? `+${l.delta}` : l.delta}
                  </span>
                </div>
              ))}
              {userLogs.length === 0 && <span className="font-mono text-xs text-mute">No points history yet.</span>}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: FULL POINTS HISTORY + 1-CLICK UNDO */}
      {tab === 'points' && (
        <div className="border-[2.5px] border-ink dark:border-line rounded-xl overflow-hidden divide-y-2 divide-ink/15 dark:divide-line/25">
          {userLogs.map((l) => {
            const delta = Number(l.delta) || 0;
            const coinsD = Number(l.coinsDelta) || 0;
            const canUndo = isAdmin && !l.isReversal && !l.reverted && delta !== 0;
            const busy = busyKey === `rev_${l.id}`;
            return (
              <div key={l.id} className={`p-3 flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm ${l.reverted ? 'opacity-55 bg-paper' : ''}`}>
                <div className="min-w-0 flex-1">
                  <div className={`font-bold ${l.reverted ? 'line-through' : ''}`}>
                    {l.reason || 'Points adjustment'}
                  </div>
                  <div className="font-mono text-[10px] text-mute flex flex-wrap items-center gap-1.5 mt-0.5">
                    <span>{fmtTime(l.createdAt)}</span>
                    {coinsD !== 0 && <span>· {coinsD > 0 ? `+${coinsD}` : coinsD} coins</span>}
                    {l.reverted && <span className="text-hot font-bold uppercase">· Reverted</span>}
                    {l.isReversal && <span className="text-cobalt dark:text-[#7AA2FF] font-bold uppercase">· Reversal</span>}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className={`tag tabular-nums ${delta >= 0 ? 'bg-neon text-ink' : 'bg-hot text-white'}`}>
                    {delta >= 0 ? `+${delta}` : delta} PTS
                  </span>
                  {canUndo && (
                    <button
                      type="button"
                      disabled={Boolean(busyKey)}
                      onClick={() => handleRevertEntry(l)}
                      title="Undo this points entry in one click"
                      className="tag bg-white dark:bg-[#232732] text-ink dark:text-fg hover:bg-hot hover:text-white cursor-pointer transition disabled:opacity-50"
                    >
                      {busy ? '…' : '↩ Undo'}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
          {userLogs.length === 0 && <p className="p-4 font-mono text-xs text-mute">No points entries recorded yet.</p>}
        </div>
      )}

      {/* TAB 3: MISSIONS */}
      {tab === 'missions' && (
        <div className="border-[2.5px] border-ink dark:border-line rounded-xl overflow-hidden divide-y-2 divide-ink/15 dark:divide-line/25">
          {userSubmissions.map((s) => {
            const hasPhoto = typeof s.proofPhoto === 'string' && s.proofPhoto.startsWith('data:image/');
            const linkVal = (s.proofType === 'link' && isHttp(s.proofValue)) ? s.proofValue : (isHttp(s.proofLink) ? s.proofLink : '');
            const noteVal = s.proofNote || (s.proofType === 'comment' ? s.proofValue : '');
            return (
              <div key={s.id} className="p-3 flex flex-wrap items-start justify-between gap-3 text-xs sm:text-sm">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-bold">{s.missionTitle}</span>
                    <span className={`tag !text-[9px] ${
                      s.status === 'approved' ? 'bg-neon text-ink' : s.status === 'rejected' ? 'bg-hot text-white' : 'bg-sun text-ink'
                    }`}>
                      {s.status?.toUpperCase() || 'PENDING'}
                    </span>
                    <span className="font-mono text-[11px] font-bold tabular-nums text-mute">+{s.points} PTS</span>
                  </div>
                  {linkVal && (
                    <a href={linkVal} target="_blank" rel="noopener noreferrer" className="block font-mono text-[11px] text-cobalt dark:text-[#7AA2FF] underline break-all mt-1">
                      {linkVal}
                    </a>
                  )}
                  {noteVal && <p className="font-mono text-[11px] text-mute mt-1 break-words">{noteVal}</p>}
                  {hasPhoto && <img src={s.proofPhoto} alt="Proof" className="mt-1.5 max-h-20 rounded border border-ink object-contain" />}
                </div>
                {isAdmin && s.status === 'pending' && (
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button type="button" onClick={() => reject(s.id)} className="tag bg-hot text-white cursor-pointer">✕ Reject</button>
                    <button type="button" onClick={() => approve(s)} className="tag bg-neon text-ink cursor-pointer">✓ Approve</button>
                  </div>
                )}
              </div>
            );
          })}
          {userSubmissions.length === 0 && <p className="p-4 font-mono text-xs text-mute">No mission submissions yet.</p>}
        </div>
      )}

      {/* TAB 4: SCHEDULE ATTENDANCE */}
      {tab === 'attendance' && (
        <div className="border-[2.5px] border-ink dark:border-line rounded-xl overflow-hidden divide-y-2 divide-ink/15 dark:divide-line/25">
          {attendanceRows.map((row) => {
            const st = row.rec?.status;
            const badgeCls = st === 'present'
              ? 'bg-neon text-ink'
              : st === 'late'
                ? 'bg-sun text-ink'
                : st === 'absent'
                  ? 'bg-hot text-white'
                  : 'bg-paper text-mute';
            return (
              <div key={row.key} className="p-3 flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm">
                <div className="min-w-0">
                  <div className="font-bold truncate">{row.title}</div>
                  <div className="font-mono text-[10px] text-mute">
                    {row.dayLabel} ({row.dateLabel}) · {row.time}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {row.rec?.pts > 0 && st === 'present' && (
                    <span className="font-mono text-[11px] font-bold text-[#007a33] dark:text-[#00E676] tabular-nums">+{row.rec.pts} PTS</span>
                  )}
                  <span className={`tag !text-[10px] ${badgeCls}`}>{st ? st.toUpperCase() : 'UNMARKED'}</span>
                </div>
              </div>
            );
          })}
          {attendanceRows.length === 0 && <p className="p-4 font-mono text-xs text-mute">No attendance-tracked sessions configured yet.</p>}
        </div>
      )}

      {/* TAB 5: SECRET FRIEND */}
      {isSuperAdmin && tab === 'sf' && (
        <div className="flex flex-col gap-3">
          {extraLoading ? (
            <p className="font-mono text-xs text-mute">Loading Secret Friend links…</p>
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="border-[2.5px] border-ink dark:border-line rounded-xl bg-white dark:bg-[#232732] p-3">
                  <div className="font-mono text-[10px] font-extrabold uppercase text-mute">Gifts To (Their Ward)</div>
                  <div className="font-extrabold text-base mt-1">
                    {targetUser ? `${targetUser.name} (${countryOf(targetUser) || '—'})` : 'No ward assigned yet'}
                  </div>
                </div>
                <div className="border-[2.5px] border-ink dark:border-line rounded-xl bg-white dark:bg-[#232732] p-3">
                  <div className="font-mono text-[10px] font-extrabold uppercase text-mute">Their Secret Friend (Giver)</div>
                  <div className="font-extrabold text-base mt-1">
                    {sfGivers.length > 0
                      ? sfGivers.map((g) => userById(g.id)?.name || g.id).join(', ')
                      : 'Not drawn yet'}
                  </div>
                </div>
              </div>
              {sfWardDoc && (
                <div className="border-[2.5px] border-ink dark:border-line rounded-xl bg-paper p-3 flex flex-col gap-1.5 text-xs">
                  <div className="font-mono text-[10px] font-extrabold uppercase text-mute">Wishlist &amp; Preferences</div>
                  <div><b>Likes:</b> {sfWardDoc.likes || '—'}</div>
                  <div><b>Dislikes / Allergies:</b> {sfWardDoc.dislikes || '—'}</div>
                  <div><b>Hint:</b> {sfWardDoc.hint || sfWardDoc.bio || '—'}</div>
                </div>
              )}
            </>
          )}
        </div>
      )}
    </ModalShell>
  );
}
