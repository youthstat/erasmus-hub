import { useEffect, useState } from 'react';
import { useApp } from '../../context/AppContext.jsx';
import {
  SCHEDULE_CATEGORIES,
  SCHEDULE_STICKER_OPTIONS,
  resolveScheduleSticker,
} from '../../firebase/schedule.js';

const newId = (prefix) => `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;

export default function ScheduleAdminPanel() {
  const { schedule, saveScheduleConfig, resetScheduleToTemplate, removeCulturalGroup } = useApp();

  const [programTitle, setProgramTitle] = useState(schedule?.programTitle || 'AI and Young People');
  const [subtitle, setSubtitle] = useState(schedule?.subtitle || '');
  const [days, setDays] = useState(() => (Array.isArray(schedule?.days) ? schedule.days : []));
  const [selectedDayId, setSelectedDayId] = useState(() => schedule?.days?.[0]?.id || null);

  const [busy, setBusy] = useState(false);
  const [flash, setFlash] = useState('');
  const [err, setErr] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);
  const [confirmDeleteDayId, setConfirmDeleteDayId] = useState(null);

  useEffect(() => {
    if (!schedule) return;
    setProgramTitle(schedule.programTitle || 'AI and Young People');
    setSubtitle(schedule.subtitle || '');
    const nextDays = Array.isArray(schedule.days) ? schedule.days : [];
    setDays(nextDays);
    if (!nextDays.some((d) => d.id === selectedDayId)) {
      setSelectedDayId(nextDays[0]?.id || null);
    }
  }, [schedule]); // eslint-disable-line react-hooks/exhaustive-deps

  const activeIdx = Math.max(0, days.findIndex((d) => d.id === selectedDayId));
  const activeDay = days[activeIdx] || null;

  const updateDay = (dayId, patch) => {
    setDays((prev) => prev.map((d) => {
      if (d.id === dayId) return { ...d, ...patch };
      if (patch.isFeatured) return { ...d, isFeatured: false };
      return d;
    }));
  };

  const addDay = () => {
    const nextNum = days.length + 1;
    const created = {
      id: newId('day'),
      dayLabel: `Day ${nextNum}`,
      dateLabel: 'New',
      title: `Day ${nextNum} Program`,
      subtitle: '',
      stickerKey: 'mouseCalendar',
      isFeatured: false,
      slots: [],
    };
    setDays((prev) => [...prev, created]);
    setSelectedDayId(created.id);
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
  };

  const deleteDay = (dayId) => {
    setDays((prev) => {
      const next = prev.filter((d) => d.id !== dayId);
      if (selectedDayId === dayId) setSelectedDayId(next[0]?.id || null);
      return next;
    });
    setConfirmDeleteDayId(null);
  };

  const addSlot = (dayId) => {
    const created = {
      id: newId('slot'),
      time: '10:00–11:30',
      title: 'New Activity',
      category: 'session',
      stickerKey: 'mouseLaptop',
      optional: false,
      culturalNight: false,
      location: '',
      notes: '',
      culturalGroups: [],
    };
    setDays((prev) => prev.map((d) => (d.id === dayId ? { ...d, slots: [...(d.slots || []), created] } : d)));
  };

  const updateSlot = (dayId, slotId, patch) => {
    setDays((prev) => prev.map((d) => {
      if (d.id !== dayId) return d;
      return {
        ...d,
        slots: (d.slots || []).map((s) => (s.id === slotId ? { ...s, ...patch } : s)),
      };
    }));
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
  };

  const deleteSlot = (dayId, slotId) => {
    setDays((prev) => prev.map((d) => (
      d.id === dayId ? { ...d, slots: (d.slots || []).filter((s) => s.id !== slotId) } : d
    )));
  };

  const handleSaveAll = async (e) => {
    e?.preventDefault?.();
    setBusy(true);
    setErr('');
    setFlash('');
    try {
      await saveScheduleConfig({ programTitle, subtitle, days });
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
      setDays(def.days);
      setSelectedDayId(def.days[0]?.id || null);
      setConfirmReset(false);
      setFlash('Restored default 9-day PDF schedule template!');
      setTimeout(() => setFlash(''), 4000);
    } catch (e2) {
      setErr(e2?.message || 'Could not reset schedule.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col gap-3.5">
      {/* Program Title & Save Bar */}
      <section className="box p-3 bg-white flex flex-col gap-2.5">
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
                  className="tag bg-white text-ink cursor-pointer !text-[10px]"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                disabled={busy}
                onClick={() => setConfirmReset(true)}
                className="btn bg-white text-ink !px-2.5 !py-1 text-[11px]"
              >
                Reset to PDF template
              </button>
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

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <label className="flex flex-col gap-0.5 font-mono text-[10px] font-bold uppercase">
            Schedule Header Title
            <input
              className="input !font-sans !py-1 !px-2 text-[10.5px] sm:text-[11px] font-medium"
              maxLength={100}
              value={programTitle}
              onChange={(e) => setProgramTitle(e.target.value)}
            />
          </label>
          <label className="flex flex-col gap-0.5 font-mono text-[10px] font-bold uppercase">
            Subtitle
            <input
              className="input !font-sans !py-1 !px-2 text-[10.5px] sm:text-[11px] font-medium"
              maxLength={140}
              value={subtitle}
              onChange={(e) => setSubtitle(e.target.value)}
            />
          </label>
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
          <span className="font-mono text-[11px] font-extrabold uppercase text-ink">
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
                  active ? 'bg-[#FFE200] text-ink shadow-b2 ring-2 ring-ink' : 'bg-white text-ink hover:bg-sun/35'
                }`}
              >
                <img src={resolveScheduleSticker(d.stickerKey)} alt="" className="w-3.5 h-3.5 object-contain shrink-0" draggable={false} />
                <span>{d.dayLabel} ({d.dateLabel})</span>
                {d.isFeatured && <span className="tag bg-neon !text-[8.5px] !py-0 !px-1">TODAY</span>}
                <span className="text-[9px] text-mute">#{idx + 1}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Active Day Editor */}
      {activeDay && (
        <section className="box overflow-hidden bg-white">
          <div className="bg-[#FFE200] border-b-[3px] border-ink px-3.5 py-2 flex flex-wrap items-center justify-between gap-2">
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
                  value={activeDay.stickerKey || 'mouseCalendar'}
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
              <label className="sm:col-span-4 flex items-center gap-2 border-2 border-ink rounded-lg bg-white px-2 py-1 cursor-pointer self-end">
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
                const cat = SCHEDULE_CATEGORIES[s.category] || SCHEDULE_CATEGORIES.session;
                const groups = Array.isArray(s.culturalGroups) ? s.culturalGroups : [];
                return (
                  <div key={s.id} className={`border-2 border-ink rounded-xl p-2.5 flex flex-col gap-2 ${cat.bg}`}>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <img
                          src={resolveScheduleSticker(s.stickerKey, s.category)}
                          alt=""
                          className="w-5 h-5 object-contain bg-white border border-ink rounded p-0.5"
                          draggable={false}
                        />
                        <span className="font-mono text-[10px] font-extrabold uppercase">
                          Block #{sIdx + 1}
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
                            className="border-2 border-ink rounded-md bg-white px-1.5 py-0 font-mono text-[9.5px] font-bold cursor-pointer"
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
                          value={s.category || 'session'}
                          onChange={(e) => {
                            const nextCat = e.target.value;
                            updateSlot(activeDay.id, s.id, {
                              category: nextCat,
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
                          value={s.stickerKey || 'mouseCalendar'}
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
                          onChange={(e) => updateSlot(activeDay.id, s.id, { notes: e.target.value })}
                        />
                      </label>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 text-[10px] font-mono font-bold">
                      <label className="inline-flex items-center gap-1.5 bg-white border-2 border-ink rounded-lg px-2 py-0.5 cursor-pointer">
                        <input
                          type="checkbox"
                          className="w-3 h-3 accent-ink"
                          checked={Boolean(s.optional)}
                          onChange={(e) => updateSlot(activeDay.id, s.id, { optional: e.target.checked })}
                        />
                        <span>Mark *not mandatory</span>
                      </label>
                      <label className="inline-flex items-center gap-1.5 bg-white border-2 border-ink rounded-lg px-2 py-0.5 cursor-pointer">
                        <input
                          type="checkbox"
                          className="w-3 h-3 accent-ink"
                          checked={Boolean(s.culturalNight)}
                          onChange={(e) => updateSlot(activeDay.id, s.id, { culturalNight: e.target.checked })}
                        />
                        <span>Enable Cultural Night participant team signup</span>
                      </label>
                    </div>

                    {s.culturalNight && groups.length > 0 && (
                      <div className="bg-white/90 border-2 border-ink rounded-lg p-2 flex flex-col gap-1">
                        <div className="font-mono text-[9.5px] font-extrabold uppercase text-cobalt">
                          Registered Cultural Night Groups ({groups.length})
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {groups.map((g) => (
                            <span key={g.id} className="tag bg-paper text-ink inline-flex items-center gap-1.5 !text-[9.5px]">
                              <span>
                                <b>{g.name}</b> ({(g.members || []).map((m) => m.userName).join(', ')})
                              </span>
                              <button
                                type="button"
                                onClick={() => removeCulturalGroup({ dayId: activeDay.id, slotId: s.id, groupId: g.id })}
                                className="text-hot font-black cursor-pointer"
                                title="Remove group"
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
                <div className="border-2 border-dashed border-ink/30 rounded-xl p-4 text-center font-mono text-[11px] text-mute">
                  No activities in this day yet. Click “+ Add activity” above to build this day’s timetable.
                </div>
              )}
            </div>

            <div className="flex justify-end pt-2 border-t-2 border-ink/15">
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
    </div>
  );
}
