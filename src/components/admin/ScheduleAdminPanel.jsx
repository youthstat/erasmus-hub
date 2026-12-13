import { useEffect, useMemo, useState } from 'react';
import { useApp } from '../../context/AppContext.jsx';
import {
  SCHEDULE_CATEGORIES,
  SCHEDULE_STICKER_OPTIONS,
  ACTIVITY_CHALLENGE_PRESETS,
  resolveScheduleSticker,
  resolveSlotCategory,
  scheduleSlotKey,
} from '../../firebase/schedule.js';
import { exportScheduleAttendanceCsv } from '../../utils/csvExport.js';
import {
  DEFAULT_PROJECT_TIMEZONE,
  PROJECT_LOCATION_PRESETS,
  addDaysToDateKey,
  getSupportedTimezones,
  getTimeZoneOffsetLabel,
  getTimeZoneParts,
  inferTimezoneFromLocation,
  isValidTimeZone,
} from '../../utils/kyivTime.js';
import { formatDateDotFromYmd, isValidYmd } from '../../utils/scheduleNow.js';

const newId = (prefix) => `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;

const genCheckInCode = () => {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 4; i += 1) out += chars[Math.floor(Math.random() * chars.length)];
  return out;
};

export default function ScheduleAdminPanel({ onDirtyChange = null }) {
  const {
    schedule,
    scheduleAttendance,
    users,
    saveScheduleConfig,
    resetScheduleToTemplate,
    removeCulturalGroup,
    markSlotAttendance,
    markSlotAttendanceBatch,
  } = useApp();

  const [programTitle, setProgramTitle] = useState(schedule?.programTitle || 'AI and Young People');
  const [subtitle, setSubtitle] = useState(schedule?.subtitle || '');
  const [projectStartDate, setProjectStartDate] = useState(schedule?.projectStartDate || '');
  const [projectLocation, setProjectLocation] = useState(schedule?.projectLocation || '');
  const [projectTimezone, setProjectTimezone] = useState(
    isValidTimeZone(schedule?.projectTimezone) ? schedule.projectTimezone : DEFAULT_PROJECT_TIMEZONE,
  );
  const timezoneOptions = useMemo(
    () => getSupportedTimezones().map((tz) => ({ tz, label: `${tz} (${getTimeZoneOffsetLabel(tz)})` })),
    [],
  );
  const [days, setDays] = useState(() => (Array.isArray(schedule?.days) ? schedule.days : []));
  const [selectedDayId, setSelectedDayId] = useState(() => schedule?.days?.[0]?.id || null);

  const [rollCallTarget, setRollCallTarget] = useState(null); // { dayId, dayLabel, slotId }
  const [rcSearch, setRcSearch] = useState('');
  const [rcBusyId, setRcBusyId] = useState(null);
  const [rcMsg, setRcMsg] = useState('');

  const [busy, setBusy] = useState(false);
  const [flash, setFlash] = useState('');
  const [err, setErr] = useState('');
  const [dirty, setDirty] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [confirmDeleteDayId, setConfirmDeleteDayId] = useState(null);

  useEffect(() => {
    if (!schedule || dirty) return;
    setProgramTitle(schedule.programTitle || 'AI and Young People');
    setSubtitle(schedule.subtitle || '');
    setProjectStartDate(schedule.projectStartDate || '');
    setProjectLocation(schedule.projectLocation || '');
    setProjectTimezone(
      isValidTimeZone(schedule.projectTimezone) ? schedule.projectTimezone : DEFAULT_PROJECT_TIMEZONE,
    );
    const nextDays = Array.isArray(schedule.days) ? schedule.days : [];
    setDays(nextDays);
    if (!nextDays.some((d) => d.id === selectedDayId)) {
      setSelectedDayId(nextDays[0]?.id || null);
    }
  }, [schedule, dirty]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    onDirtyChange?.(dirty);
  }, [dirty, onDirtyChange]);

  const activeIdx = Math.max(0, days.findIndex((d) => d.id === selectedDayId));
  const activeDay = days[activeIdx] || null;

  const updateDay = (dayId, patch) => {
    setDays((prev) => prev.map((d) => {
      if (d.id === dayId) return { ...d, ...patch };
      if (patch.isFeatured) return { ...d, isFeatured: false };
      return d;
    }));
    setDirty(true);
  };

  const applyProjectStartDate = (nextStartYmd, alsoFillDays = true) => {
    const clean = String(nextStartYmd || '').trim();
    setProjectStartDate(clean);
    if (alsoFillDays && isValidYmd(clean)) {
      setDays((prev) => prev.map((d, i) => ({
        ...d,
        dateLabel: formatDateDotFromYmd(addDaysToDateKey(clean, i)),
      })));
    }
    setDirty(true);
  };

  const addDay = () => {
    const nextNum = days.length + 1;
    const autoDate = isValidYmd(projectStartDate)
      ? formatDateDotFromYmd(addDaysToDateKey(projectStartDate, days.length))
      : 'New';
    const created = {
      id: newId('day'),
      dayLabel: `Day ${nextNum}`,
      dateLabel: autoDate,
      title: `Day ${nextNum} Program`,
      subtitle: '',
      stickerKey: 'calendarPalm',
      isFeatured: false,
      slots: [],
    };
    setDays((prev) => [...prev, created]);
    setSelectedDayId(created.id);
    setDirty(true);
  };

  const moveDay = (idx, dir) => {
    const target = idx + dir;
    if (target < 0 || target >= days.length) return;
    setDays((prev) => {
      const copy = [...prev];
      const [item] = copy.splice(idx, 1);
      copy.splice(target, 0, item);
      return copy;
    });
    setDirty(true);
  };

  const deleteDay = (dayId) => {
    setDays((prev) => {
      const next = prev.filter((d) => d.id !== dayId);
      if (selectedDayId === dayId) setSelectedDayId(next[0]?.id || null);
      return next;
    });
    setConfirmDeleteDayId(null);
    setDirty(true);
  };

  const addSlot = (dayId) => {
    const created = {
      id: newId('slot'),
      time: '10:00–11:30',
      title: 'New Activity',
      category: 'session',
      stickerKey: 'laptopPlay',
      optional: false,
      culturalNight: false,
      location: '',
      notes: '',
      culturalGroups: [],
      attendanceEnabled: false,
      attendancePts: 10,
      checkInCode: '',
      challenge: null,
    };
    setDays((prev) => prev.map((d) => (d.id === dayId ? { ...d, slots: [...(d.slots || []), created] } : d)));
    setDirty(true);
  };

  const updateSlot = (dayId, slotId, patch) => {
    setDays((prev) => prev.map((d) => {
      if (d.id !== dayId) return d;
      return {
        ...d,
        slots: (d.slots || []).map((s) => (s.id === slotId ? { ...s, ...patch } : s)),
      };
    }));
    setDirty(true);
  };

  const moveSlot = (dayId, slotIdx, dir) => {
    setDays((prev) => prev.map((d) => {
      if (d.id !== dayId) return d;
      const slots = [...(d.slots || [])];
      const target = slotIdx + dir;
      if (target < 0 || target >= slots.length) return d;
      const [item] = slots.splice(slotIdx, 1);
      slots.splice(target, 0, item);
      return { ...d, slots };
    }));
    setDirty(true);
  };

  const moveSlotToDay = (fromDayId, slotId, toDayId) => {
    if (!toDayId || fromDayId === toDayId) return;
    let moved = null;
    setDays((prev) => {
      const removed = prev.map((d) => {
        if (d.id !== fromDayId) return d;
        const found = (d.slots || []).find((s) => s.id === slotId);
        if (found) moved = found;
        return { ...d, slots: (d.slots || []).filter((s) => s.id !== slotId) };
      });
      if (!moved) return prev;
      return removed.map((d) => (d.id === toDayId ? { ...d, slots: [...(d.slots || []), moved] } : d));
    });
    setDirty(true);
  };

  const deleteSlot = (dayId, slotId) => {
    setDays((prev) => prev.map((d) => (
      d.id === dayId ? { ...d, slots: (d.slots || []).filter((s) => s.id !== slotId) } : d
    )));
    setDirty(true);
  };

  const handleLocationChange = (nextVal) => {
    setProjectLocation(nextVal);
    const inferred = inferTimezoneFromLocation(nextVal);
    if (inferred && isValidTimeZone(inferred)) {
      setProjectTimezone(inferred);
    }
    setDirty(true);
  };

  const handleSaveAll = async (e) => {
    e?.preventDefault?.();
    setBusy(true);
    setErr('');
    setFlash('');
    try {
      await saveScheduleConfig({
        programTitle,
        subtitle,
        projectStartDate,
        projectLocation,
        projectTimezone,
        days,
      });
      setDirty(false);
      setFlash('Schedule saved and synced live to all participants!');
      setTimeout(() => setFlash(''), 4000);
    } catch (e2) {
      setErr(e2?.message || 'Could not save schedule.');
    } finally {
      setBusy(false);
    }
  };

  const handleResetTemplate = async () => {
    setBusy(true);
    setErr('');
    setFlash('');
    try {
      const def = await resetScheduleToTemplate();
      setProgramTitle(def.programTitle);
      setSubtitle(def.subtitle);
      setProjectStartDate(def.projectStartDate || '');
      setProjectLocation(def.projectLocation || 'Kyiv, Ukraine');
      setProjectTimezone(def.projectTimezone || DEFAULT_PROJECT_TIMEZONE);
      setDays(def.days);
      setSelectedDayId(def.days[0]?.id || null);
      setDirty(false);
      setConfirmReset(false);
      setFlash('Restored default 9-day PDF schedule template!');
      setTimeout(() => setFlash(''), 4000);
    } catch (e2) {
      setErr(e2?.message || 'Could not reset schedule.');
    } finally {
      setBusy(false);
    }
  };

  const realUsers = (users || [])
    .filter((u) => !u.isDemo)
    .sort((a, b) => (a.name || '').localeCompare(b.name || ''));

  const liveRollCallDay = rollCallTarget ? days.find((d) => d.id === rollCallTarget.dayId) : null;
  const liveRollCallSlot = liveRollCallDay?.slots?.find((s) => s.id === rollCallTarget?.slotId) || null;
  const savedRollCallSlot = rollCallTarget
    ? schedule?.days?.find((d) => d.id === rollCallTarget.dayId)?.slots?.find((s) => s.id === rollCallTarget.slotId) || null
    : null;

  const handleSetAttendance = async (userId, status) => {
    if (!rollCallTarget || !liveRollCallSlot) return;
    setRcBusyId(userId);
    setRcMsg('');
    const pts = Math.max(0, Math.round(Number(liveRollCallSlot.attendancePts) || 0));
    try {
      const res = await markSlotAttendance({
        dayId: rollCallTarget.dayId,
        dayLabel: rollCallTarget.dayLabel,
        slotId: liveRollCallSlot.id,
        slotTitle: liveRollCallSlot.title,
        userId,
        status,
        pts,
      });
      if (res?.rewardedNow) {
        setRcMsg(`✓ Credited +${res.pts} PTS`);
      }
    } catch (err) {
      setRcMsg(err?.message || 'Could not update attendance.');
    } finally {
      setRcBusyId(null);
    }
  };

  const handleMarkAllUnmarkedPresent = async (unmarkedIds) => {
    if (!rollCallTarget || !liveRollCallSlot || !unmarkedIds.length) return;
    setRcBusyId('__batch__');
    setRcMsg('');
    const pts = Math.max(0, Math.round(Number(liveRollCallSlot.attendancePts) || 0));
    try {
      const res = await markSlotAttendanceBatch({
        dayId: rollCallTarget.dayId,
        dayLabel: rollCallTarget.dayLabel,
        slotId: liveRollCallSlot.id,
        slotTitle: liveRollCallSlot.title,
        userIds: unmarkedIds,
        pts,
      });
      setRcMsg(`✓ Marked ${unmarkedIds.length} present · ${res?.count || 0} newly rewarded (+${pts} PTS).`);
    } catch (err) {
      setRcMsg(err?.message || 'Batch roll call failed.');
    } finally {
      setRcBusyId(null);
    }
  };

  return (
    <div className="flex flex-col gap-3.5">
      {/* Program Title & Save Bar */}
      <section className="box p-3 bg-white dark:bg-[#1B1E26] flex flex-col gap-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-ink pb-2">
          <div>
            <h3 className="font-extrabold uppercase text-xs sm:text-sm">
              Schedule Builder &amp; Day Editor
            </h3>
            <p className="font-mono text-[10px] text-mute">
              Edit day dates, reorder blocks, add organizer notes, toggle Cultural Night signup &amp; save live.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => exportScheduleAttendanceCsv(schedule, scheduleAttendance, users)}
              className="btn bg-sun text-ink !px-2.5 !py-1 text-[11px] whitespace-nowrap"
            >
              ⬇ Attendance CSV
            </button>
            {confirmReset ? (
              <div className="inline-flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleResetTemplate}
                  className="tag bg-hot text-white cursor-pointer !text-[10px]"
                >
                  Confirm reset template
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setConfirmReset(false)}
                  className="tag bg-white dark:bg-[#232732] text-ink dark:text-fg cursor-pointer !text-[10px]"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                disabled={busy}
                onClick={() => setConfirmReset(true)}
                className="btn bg-white dark:bg-[#232732] text-ink dark:text-fg !px-2.5 !py-1 text-[11px]"
              >
                Reset to PDF template
              </button>
            )}
            {dirty && (
              <span className="tag bg-[#FFE600] text-ink !text-[10px]">Unsaved</span>
            )}
            <button
              type="button"
              disabled={busy}
              onClick={handleSaveAll}
              className="btn bg-neon text-ink !px-3 !py-1 text-[11px] disabled:opacity-50"
            >
              {busy ? 'Saving…' : 'Save all changes →'}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
          <label className="sm:col-span-6 flex flex-col gap-0.5 font-mono text-[10px] font-bold uppercase">
            Schedule Header Title
            <input
              className="input !font-sans !py-1 !px-2 text-[10.5px] sm:text-[11px] font-medium"
              maxLength={100}
              value={programTitle}
              onChange={(e) => { setProgramTitle(e.target.value); setDirty(true); }}
            />
          </label>
          <label className="sm:col-span-6 flex flex-col gap-0.5 font-mono text-[10px] font-bold uppercase">
            Subtitle
            <input
              className="input !font-sans !py-1 !px-2 text-[10.5px] sm:text-[11px] font-medium"
              maxLength={140}
              value={subtitle}
              onChange={(e) => { setSubtitle(e.target.value); setDirty(true); }}
            />
          </label>

          <div className="sm:col-span-4 flex flex-col gap-0.5">
            <label className="flex flex-col gap-0.5 font-mono text-[10px] font-bold uppercase">
              Project Start Date (Day 1)
              <div className="flex items-center gap-1.5">
                <input
                  type="date"
                  className="input !font-mono !py-1 !px-2 text-[10.5px] sm:text-[11px] font-bold flex-1 min-w-0"
                  value={projectStartDate}
                  onChange={(e) => applyProjectStartDate(e.target.value, true)}
                />
                {projectStartDate && (
                  <button
                    type="button"
                    onClick={() => applyProjectStartDate('', false)}
                    title="Clear start date"
                    className="tag bg-white dark:bg-[#232732] text-ink dark:text-fg !text-[9.5px] cursor-pointer shrink-0"
                  >
                    Clear
                  </button>
                )}
              </div>
            </label>
            <div className="font-mono text-[9.5px] text-mute leading-tight">
              {isValidYmd(projectStartDate) && days.length > 0
                ? `Auto-tracks ${formatDateDotFromYmd(projectStartDate)} – ${formatDateDotFromYmd(addDaysToDateKey(projectStartDate, days.length - 1))} (${days.length}d)`
                : 'Set start date to auto-fill Day 1..N dates & track live today'}
            </div>
          </div>

          <div className="sm:col-span-4 flex flex-col gap-0.5">
            <label className="flex flex-col gap-0.5 font-mono text-[10px] font-bold uppercase">
              Project Location (City / Country)
              <input
                list="project-location-presets"
                className="input !font-sans !py-1 !px-2 text-[10.5px] sm:text-[11px] font-medium"
                placeholder="e.g. Kraków, Poland or Lisbon, Portugal"
                maxLength={80}
                value={projectLocation}
                onChange={(e) => handleLocationChange(e.target.value)}
              />
              <datalist id="project-location-presets">
                {PROJECT_LOCATION_PRESETS.map((p) => (
                  <option key={p.label} value={p.label} />
                ))}
              </datalist>
            </label>
            <div className="font-mono text-[9.5px] text-mute leading-tight">
              Auto-detects timezone from city or country
            </div>
          </div>

          <div className="sm:col-span-4 flex flex-col gap-0.5">
            <label className="flex flex-col gap-0.5 font-mono text-[10px] font-bold uppercase">
              Project Timezone
              <select
                className="input !font-mono !py-1 !px-2 text-[10.5px] sm:text-[11px] font-bold"
                value={projectTimezone}
                onChange={(e) => { setProjectTimezone(e.target.value); setDirty(true); }}
              >
                {timezoneOptions.map((opt) => (
                  <option key={opt.tz} value={opt.tz}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>
            <div className="font-mono text-[9.5px] font-bold text-cobalt dark:text-[#7AA2FF] leading-tight tabular-nums">
              Local time now: {getTimeZoneParts(new Date(), projectTimezone).timeStr} · {getTimeZoneParts(new Date(), projectTimezone).dateKey} ({getTimeZoneOffsetLabel(projectTimezone)})
            </div>
          </div>
        </div>

        {err && <p className="font-mono text-[11px] font-bold text-hot">{err}</p>}
        {flash && (
          <div className="border-2 border-ink rounded-lg bg-neon px-2.5 py-1 font-mono text-[11px] font-bold text-ink">
            ✓ {flash}
          </div>
        )}
      </section>

      {/* Day Switcher */}
      <section className="box p-3 bg-paper flex flex-col gap-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-mono text-[11px] font-extrabold uppercase text-ink dark:text-fg">
            Days ({days.length})
          </span>
          <button
            type="button"
            onClick={addDay}
            className="btn bg-sun text-ink !px-2.5 !py-0.5 text-[11px]"
          >
            + Add day
          </button>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {days.map((d, idx) => {
            const active = d.id === activeDay?.id;
            return (
              <button
                key={d.id}
                type="button"
                onClick={() => setSelectedDayId(d.id)}
                className={`border-2 border-ink rounded-lg px-2 py-1 font-mono text-[11px] font-extrabold uppercase flex items-center gap-1.5 cursor-pointer transition ${
                  active ? 'bg-[#FFE200] text-ink shadow-b2 ring-2 ring-ink' : 'bg-white dark:bg-[#232732] text-ink dark:text-fg hover:bg-sun/35 hover:text-ink'
                }`}
              >
                <img src={resolveScheduleSticker(d.stickerKey)} alt="" className="w-3.5 h-3.5 object-contain shrink-0" draggable={false} />
                <span>{d.dayLabel} ({d.dateLabel})</span>
                {d.isFeatured && <span className="tag bg-neon text-ink !text-[8.5px] !py-0 !px-1">TODAY</span>}
                <span className={`text-[9px] ${active ? 'text-ink/60' : 'text-mute'}`}>#{idx + 1}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Active Day Editor */}
      {activeDay && (
        <section className="box overflow-hidden bg-white dark:bg-[#1B1E26]">
          <div className="bg-[#FFE200] text-ink border-b-[3px] border-ink px-3.5 py-2 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-mono text-xs font-extrabold uppercase">
              <img src={resolveScheduleSticker(activeDay.stickerKey)} alt="" className="w-5 h-5 object-contain" draggable={false} />
              <span>Editing {activeDay.dayLabel} · {activeDay.dateLabel}</span>
            </div>
            <div className="flex flex-wrap items-center gap-1">
              <button
                type="button"
                disabled={activeIdx === 0}
                onClick={() => moveDay(activeIdx, -1)}
                className="tag bg-white text-ink disabled:opacity-40 cursor-pointer !text-[10px]"
              >
                ◀ Move earlier
              </button>
              <button
                type="button"
                disabled={activeIdx >= days.length - 1}
                onClick={() => moveDay(activeIdx, 1)}
                className="tag bg-white text-ink disabled:opacity-40 cursor-pointer !text-[10px]"
              >
                Move later ▶
              </button>
              {days.length > 1 && (
                confirmDeleteDayId === activeDay.id ? (
                  <div className="inline-flex items-center gap-1">
                    <button type="button" onClick={() => deleteDay(activeDay.id)} className="tag bg-hot text-white cursor-pointer !text-[10px]">
                      Confirm delete day
                    </button>
                    <button type="button" onClick={() => setConfirmDeleteDayId(null)} className="tag bg-white text-ink cursor-pointer !text-[10px]">
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteDayId(activeDay.id)}
                    className="tag bg-white text-hot hover:bg-hot hover:text-white cursor-pointer !text-[10px]"
                  >
                    Delete day
                  </button>
                )
              )}
            </div>
          </div>

          <div className="p-3 flex flex-col gap-3">
            {/* Day Metadata Fields */}
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 bg-paper border-2 border-ink rounded-xl p-2.5">
              <label className="sm:col-span-2 flex flex-col gap-0.5 font-mono text-[9.5px] font-bold uppercase">
                Day label
                <input
                  className="input !font-sans !py-1 !px-2 text-[10.5px] sm:text-[11px] font-medium"
                  value={activeDay.dayLabel || ''}
                  onChange={(e) => updateDay(activeDay.id, { dayLabel: e.target.value })}
                />
              </label>
              <label className="sm:col-span-2 flex flex-col gap-0.5 font-mono text-[9.5px] font-bold uppercase">
                Date
                <input
                  className="input !font-sans !py-1 !px-2 text-[10.5px] sm:text-[11px] font-medium"
                  value={activeDay.dateLabel || ''}
                  onChange={(e) => updateDay(activeDay.id, { dateLabel: e.target.value })}
                />
              </label>
              <label className="sm:col-span-4 flex flex-col gap-0.5 font-mono text-[9.5px] font-bold uppercase">
                Day title
                <input
                  className="input !font-sans !py-1 !px-2 text-[10.5px] sm:text-[11px] font-medium"
                  value={activeDay.title || ''}
                  onChange={(e) => updateDay(activeDay.id, { title: e.target.value })}
                />
              </label>
              <label className="sm:col-span-4 flex flex-col gap-0.5 font-mono text-[9.5px] font-bold uppercase">
                Day sticker
                <select
                  className="input !font-sans !py-1 !px-2 text-[10.5px] sm:text-[11px] font-medium"
                  value={activeDay.stickerKey || 'calendarPalm'}
                  onChange={(e) => updateDay(activeDay.id, { stickerKey: e.target.value })}
                >
                  {SCHEDULE_STICKER_OPTIONS.map((opt) => (
                    <option key={opt.key} value={opt.key}>{opt.label}</option>
                  ))}
                </select>
              </label>
              <label className="sm:col-span-8 flex flex-col gap-0.5 font-mono text-[9.5px] font-bold uppercase">
                Subtitle
                <input
                  className="input !font-sans !py-1 !px-2 text-[10.5px] sm:text-[11px] font-medium"
                  value={activeDay.subtitle || ''}
                  onChange={(e) => updateDay(activeDay.id, { subtitle: e.target.value })}
                />
              </label>
              <label className="sm:col-span-4 flex items-center gap-2 border-2 border-ink rounded-lg bg-white dark:bg-[#232732] text-ink dark:text-fg px-2 py-1 cursor-pointer self-end">
                <input
                  type="checkbox"
                  className="w-3.5 h-3.5 accent-ink"
                  checked={Boolean(activeDay.isFeatured)}
                  onChange={(e) => updateDay(activeDay.id, { isFeatured: e.target.checked })}
                />
                <span className="font-mono text-[9.5px] font-extrabold uppercase">
                  Highlight as TODAY
                </span>
              </label>
            </div>

            {/* Activities List */}
            <div className="flex items-center justify-between gap-2">
              <h4 className="font-mono text-[11px] font-extrabold uppercase">
                Time Blocks ({(activeDay.slots || []).length})
              </h4>
              <button
                type="button"
                onClick={() => addSlot(activeDay.id)}
                className="btn bg-neon text-ink !px-2.5 !py-0.5 text-[11px]"
              >
                + Add activity
              </button>
            </div>

            <div className="flex flex-col gap-2">
              {(activeDay.slots || []).map((s, sIdx) => {
                const cat = resolveSlotCategory(s);
                const groups = Array.isArray(s.culturalGroups) ? s.culturalGroups : [];
                return (
                  <div key={s.id} className={`border-2 ${cat.border || 'border-ink'} rounded-xl p-2.5 flex flex-col gap-2 ${cat.bg} ${cat.text || 'text-ink'}`}>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <img
                          src={resolveScheduleSticker(s.stickerKey, cat.id)}
                          alt=""
                          className="w-5 h-5 object-contain bg-white border border-ink rounded p-0.5"
                          draggable={false}
                        />
                        <span className="font-mono text-[10px] font-extrabold uppercase">
                          Block #{sIdx + 1}
                        </span>
                        <span className={`tag !text-[9px] !py-0 !px-1.5 ${cat.badge || 'bg-paper text-ink'}`}>
                          {cat.label}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-1">
                        <button
                          type="button"
                          disabled={sIdx === 0}
                          onClick={() => moveSlot(activeDay.id, sIdx, -1)}
                          className="tag bg-white text-ink disabled:opacity-40 cursor-pointer !text-[9.5px] !py-0 !px-1.5"
                        >
                          ▲ Up
                        </button>
                        <button
                          type="button"
                          disabled={sIdx >= (activeDay.slots || []).length - 1}
                          onClick={() => moveSlot(activeDay.id, sIdx, 1)}
                          className="tag bg-white text-ink disabled:opacity-40 cursor-pointer !text-[9.5px] !py-0 !px-1.5"
                        >
                          ▼ Down
                        </button>
                        {days.length > 1 && (
                          <select
                            aria-label="Move activity to another day"
                            value=""
                            onChange={(e) => moveSlotToDay(activeDay.id, s.id, e.target.value)}
                            className="border-2 border-ink rounded-md bg-white text-ink px-1.5 py-0 font-mono text-[9.5px] font-bold cursor-pointer"
                          >
                            <option value="">Move to day…</option>
                            {days
                              .filter((other) => other.id !== activeDay.id)
                              .map((other) => (
                                <option key={other.id} value={other.id}>
                                  {other.dayLabel} ({other.dateLabel})
                                </option>
                              ))}
                          </select>
                        )}
                        <button
                          type="button"
                          onClick={() => deleteSlot(activeDay.id, s.id)}
                          className="tag bg-white text-hot hover:bg-hot hover:text-white cursor-pointer !text-[9.5px] !py-0 !px-1.5"
                        >
                          Delete
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-1.5">
                      <label className="sm:col-span-3 flex flex-col gap-0.5 font-mono text-[9.5px] font-bold uppercase">
                        Time
                        <input
                          className="input !font-sans !py-1 !px-2 text-[10.5px] sm:text-[11px] font-medium"
                          value={s.time || ''}
                          onChange={(e) => updateSlot(activeDay.id, s.id, { time: e.target.value })}
                          placeholder="e.g. 10:30–12:00"
                        />
                      </label>
                      <label className="sm:col-span-5 flex flex-col gap-0.5 font-mono text-[9.5px] font-bold uppercase">
                        Activity title
                        <input
                          className="input !font-sans !py-1 !px-2 text-[10.5px] sm:text-[11px] font-medium"
                          value={s.title || ''}
                          onChange={(e) => updateSlot(activeDay.id, s.id, { title: e.target.value })}
                        />
                      </label>
                      <label className="sm:col-span-2 flex flex-col gap-0.5 font-mono text-[9.5px] font-bold uppercase">
                        Category
                        <select
                          className="input !font-sans !py-1 !px-2 text-[10.5px] sm:text-[11px] font-medium"
                          value={cat.id}
                          onChange={(e) => {
                            const nextCat = e.target.value;
                            updateSlot(activeDay.id, s.id, {
                              category: nextCat,
                              categoryCustom: true,
                              stickerKey: SCHEDULE_CATEGORIES[nextCat]?.stickerKey || s.stickerKey,
                            });
                          }}
                        >
                          {Object.values(SCHEDULE_CATEGORIES).map((c) => (
                            <option key={c.id} value={c.id}>{c.label}</option>
                          ))}
                        </select>
                      </label>
                      <label className="sm:col-span-2 flex flex-col gap-0.5 font-mono text-[9.5px] font-bold uppercase">
                        Sticker
                        <select
                          className="input !font-sans !py-1 !px-2 text-[10.5px] sm:text-[11px] font-medium"
                          value={s.stickerKey || 'calendarPalm'}
                          onChange={(e) => updateSlot(activeDay.id, s.id, { stickerKey: e.target.value })}
                        >
                          {SCHEDULE_STICKER_OPTIONS.map((opt) => (
                            <option key={opt.key} value={opt.key}>{opt.label}</option>
                          ))}
                        </select>
                      </label>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-1.5">
                      <label className="sm:col-span-4 flex flex-col gap-0.5 font-mono text-[9.5px] font-bold uppercase">
                        Place / Room (optional)
                        <input
                          className="input !font-sans !py-1 !px-2 text-[10.5px] sm:text-[11px] font-medium"
                          placeholder="e.g. Main Hall"
                          value={s.location || ''}
                          onChange={(e) => updateSlot(activeDay.id, s.id, { location: e.target.value })}
                        />
                      </label>
                      <label className="sm:col-span-8 flex flex-col gap-0.5 font-mono text-[9.5px] font-bold uppercase">
                        Organizer note / description (participants tap card to read)
                        <input
                          className="input !font-sans !py-1 !px-2 text-[10.5px] sm:text-[11px] font-medium"
                          placeholder="Instructions, what to bring, reminders…"
                          value={s.notes || ''}
                          onChange={(e) => updateSlot(activeDay.id, s.id, { notes: e.target.value, notesCustom: true })}
                        />
                      </label>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 text-[10px] font-mono font-bold">
                      <label className="inline-flex items-center gap-1.5 bg-white text-ink border-2 border-ink rounded-lg px-2 py-0.5 cursor-pointer">
                        <input
                          type="checkbox"
                          className="w-3 h-3 accent-ink"
                          checked={Boolean(s.optional)}
                          onChange={(e) => updateSlot(activeDay.id, s.id, { optional: e.target.checked })}
                        />
                        <span>Mark *not mandatory</span>
                      </label>
                      <label className="inline-flex items-center gap-1.5 bg-white text-ink border-2 border-ink rounded-lg px-2 py-0.5 cursor-pointer">
                        <input
                          type="checkbox"
                          className="w-3 h-3 accent-ink"
                          checked={Boolean(s.culturalNight)}
                          onChange={(e) => updateSlot(activeDay.id, s.id, { culturalNight: e.target.checked })}
                        />
                        <span>Enable Cultural Night participant team signup</span>
                      </label>
                      <label className="inline-flex items-center gap-1.5 bg-white text-ink border-2 border-ink rounded-lg px-2 py-0.5 cursor-pointer">
                        <input
                          type="checkbox"
                          className="w-3 h-3 accent-ink"
                          checked={Boolean(s.attendanceEnabled)}
                          onChange={(e) => updateSlot(activeDay.id, s.id, {
                            attendanceEnabled: e.target.checked,
                            attendancePts: s.attendancePts ?? 10,
                          })}
                        />
                        <span>📋 Attendance check</span>
                      </label>
                      <label className="inline-flex items-center gap-1.5 bg-white text-ink border-2 border-ink rounded-lg px-2 py-0.5 cursor-pointer">
                        <input
                          type="checkbox"
                          className="w-3 h-3 accent-ink"
                          checked={Boolean(s.challenge?.enabled)}
                          onChange={(e) => {
                            const on = e.target.checked;
                            updateSlot(activeDay.id, s.id, {
                              challenge: on
                                ? {
                                    enabled: true,
                                    title: s.challenge?.title || ACTIVITY_CHALLENGE_PRESETS[0].title,
                                    prompt: s.challenge?.prompt || ACTIVITY_CHALLENGE_PRESETS[0].prompt,
                                    points: Number(s.challenge?.points) || ACTIVITY_CHALLENGE_PRESETS[0].points,
                                    proofType: s.challenge?.proofType || ACTIVITY_CHALLENGE_PRESETS[0].proofType,
                                    autoClaim: Boolean(s.challenge?.autoClaim),
                                  }
                                : { ...(s.challenge || {}), enabled: false },
                            });
                          }}
                        />
                        <span>★ Bonus activity challenge</span>
                      </label>
                    </div>

                    {s.attendanceEnabled && (() => {
                      const attMap = scheduleAttendance?.[scheduleSlotKey(activeDay.id, s.id)] || {};
                      const presentCount = realUsers.filter((u) => attMap[u.id]?.status === 'present').length;
                      const attPts = Math.max(0, Math.round(Number(s.attendancePts ?? 10) || 0));
                      return (
                        <div className="bg-white/95 dark:bg-[#1B1E26] text-ink dark:text-fg border-2 border-ink rounded-lg p-2 flex flex-col gap-2">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-mono text-[9.5px] font-extrabold uppercase text-cobalt dark:text-[#7AA2FF]">
                              📋 Attendance &amp; Check-In (+{attPts} PTS)
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                setRcSearch('');
                                setRcMsg('');
                                setRollCallTarget({ dayId: activeDay.id, dayLabel: activeDay.dayLabel, slotId: s.id });
                              }}
                              className="tag bg-[#5CE1E6] text-ink cursor-pointer !text-[9.5px]"
                            >
                              📋 Roll Call ({presentCount}/{realUsers.length})
                            </button>
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-12 gap-1.5 items-end">
                            <label className="sm:col-span-4 flex flex-col gap-0.5 font-mono text-[9px] font-bold uppercase">
                              Attendance PTS
                              <input
                                type="number"
                                min={0}
                                max={200}
                                className="input !font-mono !py-1 !px-2 text-[11px]"
                                value={s.attendancePts ?? 10}
                                onChange={(e) => updateSlot(activeDay.id, s.id, { attendancePts: Number(e.target.value) })}
                              />
                            </label>
                            <label className="sm:col-span-5 flex flex-col gap-0.5 font-mono text-[9px] font-bold uppercase">
                              Self check-in code (optional)
                              <input
                                type="text"
                                maxLength={12}
                                placeholder="e.g. AI25 (blank = Roll Call only)"
                                className="input !font-mono uppercase !py-1 !px-2 text-[11px]"
                                value={s.checkInCode || ''}
                                onChange={(e) => updateSlot(activeDay.id, s.id, { checkInCode: e.target.value.toUpperCase() })}
                              />
                            </label>
                            <div className="sm:col-span-3 flex gap-1">
                              <button
                                type="button"
                                onClick={() => updateSlot(activeDay.id, s.id, { checkInCode: genCheckInCode() })}
                                className="btn bg-sun text-ink !py-1 !px-2 text-[10px] flex-1"
                              >
                                Generate code
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })()}

                    {s.challenge?.enabled && (() => {
                      const ch = s.challenge;
                      const chPts = Math.max(1, Math.round(Number(ch.points) || 10));
                      return (
                        <div className="bg-[#F4FCE3] text-ink border-2 border-ink rounded-lg p-2 flex flex-col gap-1.5">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-mono text-[9.5px] font-extrabold uppercase text-[#15803D]">
                              ★ Activity Bonus Challenge (+{chPts} PTS)
                            </span>
                            <select
                              aria-label="Apply activity challenge preset"
                              value=""
                              onChange={(e) => {
                                const preset = ACTIVITY_CHALLENGE_PRESETS.find((p) => p.id === e.target.value);
                                if (!preset) return;
                                updateSlot(activeDay.id, s.id, {
                                  challenge: {
                                    enabled: true,
                                    title: preset.title,
                                    prompt: preset.prompt,
                                    points: preset.points,
                                    proofType: preset.proofType,
                                    autoClaim: Boolean(preset.autoClaim),
                                  },
                                });
                              }}
                              className="border-2 border-ink rounded-md bg-white text-ink px-1.5 py-0.5 font-mono text-[9.5px] font-bold cursor-pointer"
                            >
                              <option value="">Apply preset challenge…</option>
                              {ACTIVITY_CHALLENGE_PRESETS.map((p) => (
                                <option key={p.id} value={p.id}>
                                  {p.title} (+{p.points} PTS)
                                </option>
                              ))}
                            </select>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-12 gap-1.5">
                            <label className="sm:col-span-5 flex flex-col gap-0.5 font-mono text-[9px] font-bold uppercase">
                              Challenge title
                              <input
                                className="input !font-sans !py-1 !px-2 text-[10.5px] font-medium"
                                maxLength={90}
                                value={ch.title || ''}
                                onChange={(e) => updateSlot(activeDay.id, s.id, { challenge: { ...ch, title: e.target.value } })}
                              />
                            </label>
                            <label className="sm:col-span-3 flex flex-col gap-0.5 font-mono text-[9px] font-bold uppercase">
                              Bonus PTS
                              <input
                                type="number"
                                min={1}
                                max={200}
                                className="input !font-mono !py-1 !px-2 text-[11px]"
                                value={ch.points ?? 10}
                                onChange={(e) => updateSlot(activeDay.id, s.id, { challenge: { ...ch, points: Number(e.target.value) } })}
                              />
                            </label>
                            <label className="sm:col-span-4 flex flex-col gap-0.5 font-mono text-[9px] font-bold uppercase">
                              Proof type
                              <select
                                className="input !font-sans !py-1 !px-2 text-[10.5px] font-medium"
                                value={ch.proofType || 'comment'}
                                onChange={(e) => {
                                  const nextType = e.target.value;
                                  updateSlot(activeDay.id, s.id, {
                                    challenge: {
                                      ...ch,
                                      proofType: nextType,
                                      autoClaim: nextType === 'confirm' ? Boolean(ch.autoClaim) : false,
                                    },
                                  });
                                }}
                              >
                                <option value="comment">Short text answer</option>
                                <option value="link">Google Drive / Post link</option>
                                <option value="confirm">1-tap self confirmation</option>
                              </select>
                            </label>
                          </div>

                          <label className="flex flex-col gap-0.5 font-mono text-[9px] font-bold uppercase">
                            Instructions for participant
                            <input
                              className="input !font-sans !py-1 !px-2 text-[10.5px] font-medium"
                              maxLength={280}
                              value={ch.prompt || ''}
                              onChange={(e) => updateSlot(activeDay.id, s.id, { challenge: { ...ch, prompt: e.target.value } })}
                            />
                          </label>

                          {ch.proofType === 'confirm' && (
                            <label className="inline-flex items-center gap-1.5 font-mono text-[9.5px] font-bold cursor-pointer self-start">
                              <input
                                type="checkbox"
                                className="w-3 h-3 accent-ink"
                                checked={Boolean(ch.autoClaim)}
                                onChange={(e) => updateSlot(activeDay.id, s.id, { challenge: { ...ch, autoClaim: e.target.checked } })}
                              />
                              <span>Instant points (no admin review needed)</span>
                            </label>
                          )}
                        </div>
                      );
                    })()}

                    {s.culturalNight && groups.length > 0 && (
                      <div className="bg-white/90 dark:bg-[#1B1E26] text-ink dark:text-fg border-2 border-ink rounded-lg p-2 flex flex-col gap-1">
                        <div className="font-mono text-[9.5px] font-extrabold uppercase text-cobalt dark:text-[#7AA2FF]">
                          Registered Cultural Night Countries ({groups.length})
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {groups.map((g) => (
                            <span key={g.id} className="tag bg-paper dark:bg-[#232732] text-ink dark:text-fg inline-flex items-center gap-1.5 !text-[9.5px]">
                              <b>{g.name}</b>
                              <button
                                type="button"
                                onClick={() => removeCulturalGroup({ dayId: activeDay.id, slotId: s.id, groupId: g.id })}
                                className="text-hot font-black cursor-pointer"
                                title="Remove country"
                              >
                                ✕
                              </button>
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}

              {(activeDay.slots || []).length === 0 && (
                <div className="border-2 border-dashed border-ink/30 dark:border-line/30 rounded-xl p-4 text-center font-mono text-[11px] text-mute">
                  No activities in this day yet. Click “+ Add activity” above to build this day’s timetable.
                </div>
              )}
            </div>

            <div className="flex justify-end pt-2 border-t-2 border-ink/15 dark:border-line/20">
              <button
                type="button"
                disabled={busy}
                onClick={handleSaveAll}
                className="btn bg-neon text-ink !px-3.5 !py-1.5 text-[11px] disabled:opacity-50"
              >
                {busy ? 'Saving…' : 'Save all changes →'}
              </button>
            </div>
          </div>
        </section>
      )}

      {/* Live Attendance Roll Call Modal */}
      {rollCallTarget && liveRollCallSlot && (() => {
        const slotKey = scheduleSlotKey(rollCallTarget.dayId, liveRollCallSlot.id);
        const slotAttMap = scheduleAttendance?.[slotKey] || {};
        const attPts = Math.max(0, Math.round(Number(liveRollCallSlot.attendancePts ?? 10) || 0));

        const presentN = realUsers.filter((u) => slotAttMap[u.id]?.status === 'present').length;
        const lateN = realUsers.filter((u) => slotAttMap[u.id]?.status === 'late').length;
        const absentN = realUsers.filter((u) => slotAttMap[u.id]?.status === 'absent').length;
        const unmarkedIds = realUsers.filter((u) => !slotAttMap[u.id]?.status).map((u) => u.id);
        const visibleUsers = realUsers.filter((u) => {
          const q = rcSearch.trim().toLowerCase();
          if (!q) return true;
          return (u.name || '').toLowerCase().includes(q) || (u.country || '').toLowerCase().includes(q);
        });
        const unsavedNotice = !savedRollCallSlot?.attendanceEnabled
          || (liveRollCallSlot.checkInCode || '') !== (savedRollCallSlot?.checkInCode || '');

        return (
          <div
            className="fixed inset-0 z-[80] bg-ink/80 flex items-center justify-center p-3 sm:p-4"
            onClick={() => setRollCallTarget(null)}
          >
            <div
              role="dialog"
              aria-modal="true"
              className="w-full max-w-2xl bg-white dark:bg-[#1B1E26] text-ink dark:text-fg border-4 border-ink rounded-2xl shadow-b8 overflow-hidden flex flex-col max-h-[86vh]"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="bg-[#5CE1E6] text-ink border-b-[3px] border-ink px-4 py-2.5 flex items-center justify-between gap-2 shrink-0">
                <div className="min-w-0">
                  <div className="font-mono text-[10px] font-black uppercase text-ink/80">
                    📋 Live Attendance Roll Call · {rollCallTarget.dayLabel}
                  </div>
                  <div className="font-extrabold text-sm sm:text-base truncate">
                    {liveRollCallSlot.title} (+{attPts} PTS)
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setRollCallTarget(null)}
                  className="w-7 h-7 border-2 border-ink rounded-md bg-white text-ink font-black text-sm shrink-0 cursor-pointer"
                  aria-label="Close Roll Call"
                >
                  ✕
                </button>
              </div>

              <div className="p-3 sm:p-4 flex flex-col gap-2.5 overflow-y-auto">
                {unsavedNotice && (
                  <div className="border-2 border-ink rounded-lg bg-sun/60 dark:bg-sun/85 text-ink px-2.5 py-1.5 font-mono text-[10px] font-bold">
                    Reminder: click <b>Save all changes</b> on the schedule page so participants see self check-in &amp; codes live.
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap gap-1.5 font-mono text-[10px] font-extrabold">
                    <span className="tag bg-neon text-ink">✓ Present: {presentN}</span>
                    <span className="tag bg-sun text-ink">⏰ Late: {lateN}</span>
                    <span className="tag bg-hot text-white">✕ Absent: {absentN}</span>
                    <span className="tag bg-paper dark:bg-[#232732] text-ink dark:text-fg">Unmarked: {unmarkedIds.length}</span>
                  </div>
                  <button
                    type="button"
                    disabled={rcBusyId !== null || unmarkedIds.length === 0}
                    onClick={() => handleMarkAllUnmarkedPresent(unmarkedIds)}
                    className="btn bg-neon text-ink !px-2.5 !py-1 text-[11px] disabled:opacity-45"
                  >
                    {rcBusyId === '__batch__' ? 'Awarding…' : `✓ Mark ${unmarkedIds.length} unmarked Present`}
                  </button>
                </div>

                <input
                  type="text"
                  value={rcSearch}
                  onChange={(e) => setRcSearch(e.target.value)}
                  placeholder="Filter participants by name or country…"
                  className="input !py-1.5 !px-2.5 text-xs"
                />

                {rcMsg && (
                  <div className="border-2 border-ink rounded-lg bg-neon/40 dark:bg-neon text-ink px-2.5 py-1 font-mono text-[11px] font-bold">
                    {rcMsg}
                  </div>
                )}

                <div className="divide-y-2 divide-ink/15 dark:divide-line/20 border-2 border-ink rounded-xl bg-paper overflow-hidden">
                  {visibleUsers.map((u) => {
                    const rec = slotAttMap[u.id] || null;
                    const st = rec?.status || null;
                    const rowBusy = rcBusyId === u.id || rcBusyId === '__batch__';
                    return (
                      <div key={u.id} className="px-3 py-2 flex flex-wrap items-center justify-between gap-2 bg-white dark:bg-[#1B1E26]">
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-bold text-xs sm:text-sm truncate">{u.name}</span>
                            {u.country && <span className="tag bg-paper dark:bg-[#232732] text-ink dark:text-fg !text-[9px] !py-0">{u.country}</span>}
                            {rec?.rewarded && (
                              <span className="tag bg-neon text-ink !text-[9px] !py-0">
                                +{rec.pts} PTS
                              </span>
                            )}
                          </div>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            disabled={rowBusy}
                            onClick={() => handleSetAttendance(u.id, 'present')}
                            className={`tag cursor-pointer !text-[10px] ${st === 'present' ? 'bg-neon text-ink ring-2 ring-ink' : 'bg-paper dark:bg-[#232732] text-ink dark:text-fg'}`}
                          >
                            ✓ Present
                          </button>
                          <button
                            type="button"
                            disabled={rowBusy}
                            onClick={() => handleSetAttendance(u.id, 'late')}
                            className={`tag cursor-pointer !text-[10px] ${st === 'late' ? 'bg-sun text-ink ring-2 ring-ink' : 'bg-paper dark:bg-[#232732] text-ink dark:text-fg'}`}
                          >
                            ⏰ Late
                          </button>
                          <button
                            type="button"
                            disabled={rowBusy}
                            onClick={() => handleSetAttendance(u.id, 'absent')}
                            className={`tag cursor-pointer !text-[10px] ${st === 'absent' ? 'bg-hot text-white ring-2 ring-ink' : 'bg-paper dark:bg-[#232732] text-ink dark:text-fg'}`}
                          >
                            ✕ Absent
                          </button>
                          {st && (
                            <button
                              type="button"
                              disabled={rowBusy}
                              onClick={() => handleSetAttendance(u.id, null)}
                              className="tag bg-white dark:bg-[#232732] text-mute cursor-pointer !text-[10px]"
                              title="Clear mark"
                            >
                              Clear
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                  {visibleUsers.length === 0 && (
                    <div className="p-4 text-center font-mono text-xs text-mute">No matching participants.</div>
                  )}
                </div>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
