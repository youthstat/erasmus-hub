import { useEffect, useMemo, useState } from 'react';
import { collection, doc, getDoc, getDocs } from 'firebase/firestore';
import { db } from '../../firebase/config.js';
import { useApp } from '../../context/AppContext.jsx';
import { getNowAndNextForSchedule } from '../../utils/scheduleNow.js';
import { scheduleSlotKey } from '../../firebase/schedule.js';
import { isHttp } from '../../utils/mission.js';
import { OSCAR_QUESTIONS } from '../../config/settings.js';
import {
  exportLeaderboardCsv,
  exportScheduleAttendanceCsv,
  exportOscarCsv,
  exportYouthpassCsv,
} from '../../utils/csvExport.js';

function isSafeMissionSubmission(s) {
  if (!s || s.status !== 'pending') return false;
  if (s.proofPhoto) return false;
  if (s.proofType === 'confirm') return true;
  if (s.proofType === 'link' && isHttp(s.proofValue)) return true;
  return false;
}

export default function AdminOverviewPanel({ onOpenWindow }) {
  const {
    users,
    submissions,
    stealRequests,
    openHelpCount,
    pendingPasswordResetCount,
    pendingReflectionCount,
    pendingSecretDealsCount,
    schedule,
    scheduleAttendance,
    approveSubmissionDirect,
  } = useApp();

  const [now, setNow] = useState(() => new Date());
  const [batchBusy, setBatchBusy] = useState(false);
  const [batchProgress, setBatchProgress] = useState('');
  const [flash, setFlash] = useState(null); // { ok: boolean, text: string }
  const [exportingKey, setExportingKey] = useState('');

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 30000);
    return () => clearInterval(id);
  }, []);

  const projectUsers = useMemo(
    () => (users || []).filter((u) => !u.isDemo && u.fromProject !== false),
    [users],
  );

  const pendingMissions = useMemo(
    () => (submissions || []).filter((s) => s.status === 'pending'),
    [submissions],
  );
  const safeMissions = useMemo(
    () => pendingMissions.filter(isSafeMissionSubmission),
    [pendingMissions],
  );
  const manualMissionsCount = pendingMissions.length - safeMissions.length;
  const pendingHeists = useMemo(
    () => (stealRequests || []).filter((r) => r.status === 'pending'),
    [stealRequests],
  );

  const totalWaiting =
    pendingMissions.length +
    pendingHeists.length +
    (pendingReflectionCount || 0) +
    (openHelpCount || 0) +
    (pendingPasswordResetCount || 0) +
    (pendingSecretDealsCount || 0);

  const {
    activeDay,
    currentSlot,
    nextSlot,
    attendanceSlots,
    localTime,
    timezoneLabel,
    todayDot,
    projectDateRange,
    isLiveTimed,
  } = useMemo(() => getNowAndNextForSchedule(schedule, now), [schedule, now]);

  const primaryAttendanceSlot = useMemo(() => {
    if (!activeDay) return null;
    if (currentSlot?.attendanceEnabled) return currentSlot;
    return attendanceSlots[0] || null;
  }, [activeDay, currentSlot, attendanceSlots]);

  const primaryCheckedInCount = useMemo(() => {
    if (!activeDay || !primaryAttendanceSlot) return 0;
    const key = scheduleSlotKey(activeDay.id, primaryAttendanceSlot.id);
    const map = scheduleAttendance?.[key] || {};
    return Object.values(map).filter((rec) => rec?.status === 'present').length;
  }, [activeDay, primaryAttendanceSlot, scheduleAttendance]);

  const totalCheckInsToday = useMemo(() => {
    if (!activeDay) return 0;
    const uniquePresent = new Set();
    attendanceSlots.forEach((slot) => {
      const key = scheduleSlotKey(activeDay.id, slot.id);
      const map = scheduleAttendance?.[key] || {};
      Object.entries(map).forEach(([uid, rec]) => {
        if (rec?.status === 'present') uniquePresent.add(uid);
      });
    });
    return uniquePresent.size;
  }, [activeDay, attendanceSlots, scheduleAttendance]);

  const handleApproveSafeBatch = async () => {
    if (!safeMissions.length || batchBusy) return;
    setBatchBusy(true);
    setFlash(null);
    let okCount = 0;
    let failCount = 0;
    for (let i = 0; i < safeMissions.length; i += 1) {
      setBatchProgress(`Approving ${i + 1}/${safeMissions.length}…`);
      try {
        await approveSubmissionDirect(safeMissions[i]);
        okCount += 1;
      } catch {
        failCount += 1;
      }
    }
    setBatchProgress('');
    setBatchBusy(false);
    setFlash({
      ok: failCount === 0,
      text:
        failCount === 0
          ? `Approved ${okCount} safe mission submission${okCount === 1 ? '' : 's'}.`
          : `Approved ${okCount}, ${failCount} failed (check Activity Center).`,
    });
  };

  const handleExportOscar = async () => {
    if (exportingKey) return;
    setExportingKey('oscar');
    try {
      const [teamsSnap, cfgSnap, votesSnap] = await Promise.all([
        getDocs(collection(db, 'teams')),
        getDoc(doc(db, 'oscarConfig', 'main')),
        getDocs(collection(db, 'oscarVotes')),
      ]);
      const teams = teamsSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
      const cfgData = cfgSnap.exists() ? cfgSnap.data() : {};
      const questions = Array.isArray(cfgData.questions) && cfgData.questions.length ? cfgData.questions : OSCAR_QUESTIONS;
      const votes = votesSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
      exportOscarCsv({ questions, teams, votes, users });
      setFlash({ ok: true, text: `Exported Oscar Night CSV (${votes.length} ballots).` });
    } catch (e) {
      setFlash({ ok: false, text: e?.message || 'Could not export Oscar CSV.' });
    } finally {
      setExportingKey('');
    }
  };

  const handleExportYouthpass = async () => {
    if (exportingKey) return;
    setExportingKey('youthpass');
    try {
      const snap = await getDocs(collection(db, 'erasmusProgress'));
      const map = new Map();
      snap.docs.forEach((d) => map.set(d.id, d.data()));
      exportYouthpassCsv(users, map);
      setFlash({ ok: true, text: 'Exported Youthpass / Erasmus+ CSV.' });
    } catch (e) {
      setFlash({ ok: false, text: e?.message || 'Could not export Youthpass CSV.' });
    } finally {
      setExportingKey('');
    }
  };

  return (
    <section className="box shadow-b6 overflow-hidden bg-white dark:bg-[#1B1E26]">
      {/* Header */}
      <div className="bg-[#FFE200] text-ink border-b-[2.5px] border-ink px-3 py-1.5 flex flex-wrap items-center justify-between gap-1.5">
        <div className="flex flex-wrap items-center gap-1.5 min-w-0">
          <h2 className="font-mono font-extrabold text-[11px] sm:text-xs uppercase tracking-wider">
            Today on the Project
          </h2>
          <span className="font-mono text-[10px] font-bold text-ink/80">
            · {activeDay ? `${activeDay.dayLabel} (${activeDay.dateLabel})` : `Today (${todayDot})`}
          </span>
          <span className="font-mono text-[10px] font-extrabold tabular-nums text-ink/80">
            · {localTime} ({timezoneLabel})
          </span>
        </div>
        <button
          type="button"
          onClick={() => onOpenWindow('schedule')}
          className="btn bg-white text-ink !px-2 !py-0.5 !text-[10px] whitespace-nowrap shrink-0"
        >
          Schedule &amp; Roll Call →
        </button>
      </div>

      <div className="p-2.5 sm:p-3 bg-paper flex flex-col gap-2">
        {/* Top Row: Current / Next Session + Attendance Summary */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-2">
          <div className="lg:col-span-7 border-2 border-ink dark:border-line rounded-lg bg-white dark:bg-[#1B1E26] px-2.5 py-2 flex flex-col justify-between gap-1">
            <div className="flex flex-wrap items-center justify-between gap-1.5">
              <span className="font-mono text-[9.5px] font-extrabold uppercase text-mute leading-none">
                {!activeDay ? 'Live schedule' : currentSlot ? (isLiveTimed ? 'Happening now' : 'Active today') : 'Up next'}
              </span>
              {currentSlot?.time && (
                <span className="font-mono text-[10px] font-bold tabular-nums text-ink dark:text-fg leading-none">
                  {currentSlot.time}
                </span>
              )}
            </div>
            <div>
              <div className="font-extrabold text-xs sm:text-sm uppercase leading-tight">
                {!activeDay
                  ? 'No activities scheduled for today'
                  : (currentSlot ? currentSlot.title : (nextSlot ? nextSlot.title : 'No scheduled slots for this day'))}
              </div>
              <div className="font-mono text-[10px] text-mute mt-0.5 flex flex-wrap items-center gap-x-2">
                {!activeDay ? (
                  <span>
                    {projectDateRange
                      ? `Project dates: ${projectDateRange} · set Start Date or mark a day TODAY in Schedule`
                      : 'Set Project Start Date in Schedule to track today automatically'}
                  </span>
                ) : (
                  <>
                    {currentSlot?.location && <span>📍 {currentSlot.location}</span>}
                    {nextSlot && currentSlot && (
                      <span>
                        Next: <b className="text-ink dark:text-fg">{nextSlot.title}</b> ({nextSlot.time})
                      </span>
                    )}
                    {!currentSlot && nextSlot && (
                      <span>Starts at <b className="text-ink dark:text-fg tabular-nums">{nextSlot.time}</b></span>
                    )}
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 border-2 border-ink dark:border-line rounded-lg bg-white dark:bg-[#1B1E26] px-2.5 py-2 flex flex-col justify-between gap-1">
            <div className="flex items-center justify-between gap-1.5">
              <span className="font-mono text-[9.5px] font-extrabold uppercase text-mute leading-none">
                Session Attendance
              </span>
              {primaryAttendanceSlot?.checkInCode && (
                <span className="tag bg-sun text-ink !text-[9.5px] !px-1.5 !py-0 font-mono tabular-nums">
                  CODE: {primaryAttendanceSlot.checkInCode}
                </span>
              )}
            </div>
            {primaryAttendanceSlot ? (
              <div>
                <div className="flex items-baseline gap-1.5">
                  <span className="text-lg sm:text-xl font-extrabold tabular-nums leading-none">
                    {primaryCheckedInCount} / {projectUsers.length}
                  </span>
                  <span className="font-mono text-[10px] text-mute">checked in</span>
                </div>
                <div className="font-mono text-[10px] text-mute mt-0.5 truncate">
                  {primaryAttendanceSlot.title} · {totalCheckInsToday} unique today
                </div>
              </div>
            ) : (
              <div className="font-mono text-[10.5px] text-mute">
                {activeDay
                  ? `No check-in slot enabled for ${activeDay.dayLabel}.`
                  : 'No session active today.'}
              </div>
            )}
          </div>
        </div>

        {/* Middle Row: Pending Review Queues */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
          <button
            type="button"
            onClick={() => onOpenWindow('activity')}
            className={`border-2 border-ink rounded-lg px-2.5 py-1.5 text-left transition hover:-translate-y-0.5 cursor-pointer ${
              pendingMissions.length > 0 ? 'bg-sun text-ink shadow-b2' : 'bg-white dark:bg-[#1B1E26] text-ink dark:text-fg'
            }`}
          >
            <div className="font-mono text-[9.5px] font-extrabold uppercase opacity-80 leading-none">Missions</div>
            <div className="text-base sm:text-lg font-extrabold tabular-nums mt-0.5 leading-tight">{pendingMissions.length}</div>
            <div className="font-mono text-[9.5px] opacity-75 leading-tight">waiting review</div>
          </button>

          <button
            type="button"
            onClick={() => onOpenWindow('heists')}
            className={`border-2 border-ink rounded-lg px-2.5 py-1.5 text-left transition hover:-translate-y-0.5 cursor-pointer ${
              pendingHeists.length > 0 ? 'bg-[#FF4B72] text-white shadow-b2' : 'bg-white dark:bg-[#1B1E26] text-ink dark:text-fg'
            }`}
          >
            <div className="font-mono text-[9.5px] font-extrabold uppercase opacity-85 leading-none">Heists</div>
            <div className="text-base sm:text-lg font-extrabold tabular-nums mt-0.5 leading-tight">{pendingHeists.length}</div>
            <div className="font-mono text-[9.5px] opacity-80 leading-tight">steal requests</div>
          </button>

          <button
            type="button"
            onClick={() => onOpenWindow('reflection')}
            className={`border-2 border-ink rounded-lg px-2.5 py-1.5 text-left transition hover:-translate-y-0.5 cursor-pointer ${
              pendingReflectionCount > 0 ? 'bg-cobalt text-white shadow-b2' : 'bg-white dark:bg-[#1B1E26] text-ink dark:text-fg'
            }`}
          >
            <div className="font-mono text-[9.5px] font-extrabold uppercase opacity-85 leading-none">Reflections</div>
            <div className="text-base sm:text-lg font-extrabold tabular-nums mt-0.5 leading-tight">{pendingReflectionCount || 0}</div>
            <div className="font-mono text-[9.5px] opacity-80 leading-tight">awaiting review</div>
          </button>

          <button
            type="button"
            onClick={() => onOpenWindow('help')}
            className={`border-2 border-ink rounded-lg px-2.5 py-1.5 text-left transition hover:-translate-y-0.5 cursor-pointer ${
              openHelpCount > 0 ? 'bg-hot text-white shadow-b2' : 'bg-white dark:bg-[#1B1E26] text-ink dark:text-fg'
            }`}
          >
            <div className="font-mono text-[9.5px] font-extrabold uppercase opacity-85 leading-none">Help Desk</div>
            <div className="text-base sm:text-lg font-extrabold tabular-nums mt-0.5 leading-tight">{openHelpCount || 0}</div>
            <div className="font-mono text-[9.5px] opacity-80 leading-tight">open tickets</div>
          </button>
        </div>

        {/* Extra alerts for Secret Deal / Password resets if any */}
        {(pendingSecretDealsCount > 0 || pendingPasswordResetCount > 0 || totalWaiting === 0) && (
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 font-mono text-[10px] text-mute px-0.5">
            {totalWaiting === 0 && <span className="text-[#007a33] dark:text-[#00E676] font-bold">✓ All review queues clear.</span>}
            {pendingSecretDealsCount > 0 && (
              <button type="button" onClick={() => onOpenWindow('secret-deal')} className="underline font-bold text-ink dark:text-fg cursor-pointer">
                {pendingSecretDealsCount} Secret Deal(s) →
              </button>
            )}
            {pendingPasswordResetCount > 0 && (
              <button type="button" onClick={() => onOpenWindow('activity')} className="underline font-bold text-ink dark:text-fg cursor-pointer">
                {pendingPasswordResetCount} PW reset(s) →
              </button>
            )}
          </div>
        )}

        {/* Batch Approve Safe + Quick CSV Exports */}
        <div className="border-t border-ink/15 dark:border-line/35 pt-2 flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center justify-between gap-1.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              disabled={!safeMissions.length || batchBusy}
              onClick={handleApproveSafeBatch}
              className="btn bg-neon text-ink !px-2.5 !py-1 !text-[10.5px] whitespace-nowrap disabled:opacity-45"
            >
              {batchBusy ? batchProgress : `✓ Approve safe (${safeMissions.length})`}
            </button>
            <span className="font-mono text-[10px] text-mute">
              {safeMissions.length > 0
                ? `${safeMissions.length} confirm/link · ${manualMissionsCount + pendingHeists.length + (pendingReflectionCount || 0)} manual`
                : 'No safe missions waiting'}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1">
            <span className="font-mono text-[9.5px] font-bold uppercase text-mute mr-0.5">CSV:</span>
            <button
              type="button"
              onClick={() => exportLeaderboardCsv(users, submissions)}
              className="tag bg-white dark:bg-[#232732] text-ink dark:text-fg !text-[9.5px] !px-1.5 !py-0.5 cursor-pointer hover:bg-sun hover:text-ink whitespace-nowrap"
            >
              ⬇ Leaderboard
            </button>
            <button
              type="button"
              onClick={() => exportScheduleAttendanceCsv(schedule, scheduleAttendance, users)}
              className="tag bg-white dark:bg-[#232732] text-ink dark:text-fg !text-[9.5px] !px-1.5 !py-0.5 cursor-pointer hover:bg-sun hover:text-ink whitespace-nowrap"
            >
              ⬇ Attendance
            </button>
            <button
              type="button"
              disabled={Boolean(exportingKey)}
              onClick={handleExportOscar}
              className="tag bg-white dark:bg-[#232732] text-ink dark:text-fg !text-[9.5px] !px-1.5 !py-0.5 cursor-pointer hover:bg-sun hover:text-ink whitespace-nowrap disabled:opacity-50"
            >
              {exportingKey === 'oscar' ? '…' : '⬇ Oscar'}
            </button>
            <button
              type="button"
              disabled={Boolean(exportingKey)}
              onClick={handleExportYouthpass}
              className="tag bg-white dark:bg-[#232732] text-ink dark:text-fg !text-[9.5px] !px-1.5 !py-0.5 cursor-pointer hover:bg-sun hover:text-ink whitespace-nowrap disabled:opacity-50"
            >
              {exportingKey === 'youthpass' ? '…' : '⬇ Youthpass'}
            </button>
          </div>
        </div>

        {flash && (
          <div
            className={`border-2 border-ink rounded-lg px-2.5 py-1 font-mono text-[10.5px] font-bold flex items-center justify-between gap-2 ${
              flash.ok ? 'bg-neon text-ink' : 'bg-hot text-white'
            }`}
          >
            <span>{flash.ok ? '✓ ' : '⚠ '}{flash.text}</span>
            <button type="button" onClick={() => setFlash(null)} className="text-[11px] font-black cursor-pointer">✕</button>
          </div>
        )}
      </div>
    </section>
  );
}
