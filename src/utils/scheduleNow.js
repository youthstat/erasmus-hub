import {
  addDaysToDateKey,
  getActiveProjectTimezone,
  getTimeZoneOffsetLabel,
  getTimeZoneParts,
  getTimeZoneShortName,
  isValidTimeZone,
  parseTimeToMinutes,
} from './kyivTime.js';

export function formatDateDotFromYmd(ymd) {
  const m = String(ymd || '').trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return '';
  return `${m[3]}.${m[2]}`;
}

export function isValidYmd(ymd) {
  return /^\d{4}-\d{2}-\d{2}$/.test(String(ymd || '').trim());
}

/**
 * Parses a slot time string such as:
 * - "09:00–10:00", "09:00-10:00"
 * - "20:00" (assumes 90m window)
 * - "All Day" (00:00–23:59)
 */
export function parseSlotTimeRange(timeStr) {
  const raw = String(timeStr || '').trim();
  if (!raw) return null;
  if (/all\s*day/i.test(raw)) {
    return { startMin: 0, endMin: 24 * 60, isAllDay: true };
  }
  const rangeMatch = raw.match(/(\d{1,2}:\d{2})\s*[–—-]\s*(\d{1,2}:\d{2})/);
  if (rangeMatch) {
    const startMin = parseTimeToMinutes(rangeMatch[1]);
    const endMin = parseTimeToMinutes(rangeMatch[2]);
    if (startMin !== null && endMin !== null) {
      return {
        startMin,
        endMin: endMin > startMin ? endMin : startMin + 60,
        isAllDay: false,
      };
    }
  }
  const singleMatch = raw.match(/(\d{1,2}:\d{2})/);
  if (singleMatch) {
    const startMin = parseTimeToMinutes(singleMatch[1]);
    if (startMin !== null) {
      return { startMin, endMin: Math.min(24 * 60, startMin + 90), isAllDay: false };
    }
  }
  return null;
}

/**
 * Picks the active project day STRICTLY for today (no fallback to Day 1 if today isn't scheduled):
 * 1) Explicit admin-featured day (`d.isFeatured`)
 * 2) If `schedule.projectStartDate` (YYYY-MM-DD) is set: match today's Kyiv calendar day index `[0..days.length-1]`
 * 3) Otherwise match `d.dateLabel` against today's DD.MM / DD/MM / YYYY-MM-DD in Europe/Kyiv
 * Returns `null` if today is not in the schedule.
 */
export function pickActiveScheduleDay(scheduleOrDays = [], now = new Date()) {
  const days = Array.isArray(scheduleOrDays)
    ? scheduleOrDays
    : (Array.isArray(scheduleOrDays?.days) ? scheduleOrDays.days : []);
  if (days.length === 0) return null;

  const featured = days.find((d) => d?.isFeatured);
  if (featured) return featured;

  const rawTz = !Array.isArray(scheduleOrDays) ? String(scheduleOrDays?.projectTimezone || '').trim() : '';
  const projectTz = isValidTimeZone(rawTz) ? rawTz : getActiveProjectTimezone();
  const kyiv = getTimeZoneParts(now, projectTz);
  const projectStartDate = !Array.isArray(scheduleOrDays)
    ? String(scheduleOrDays?.projectStartDate || '').trim()
    : '';

  if (isValidYmd(projectStartDate)) {
    const startMs = Date.parse(`${projectStartDate}T00:00:00Z`);
    const todayMs = Date.parse(`${kyiv.dateKey}T00:00:00Z`);
    if (Number.isFinite(startMs) && Number.isFinite(todayMs)) {
      const idx = Math.round((todayMs - startMs) / 86400000);
      if (idx >= 0 && idx < days.length) {
        return days[idx];
      }
      return null;
    }
  }

  const dd = String(kyiv.day).padStart(2, '0');
  const mm = String(kyiv.month).padStart(2, '0');
  const todayDot = `${dd}.${mm}`;
  const todaySlash = `${dd}/${mm}`;
  const matchedByDate = days.find((d) => {
    const lbl = String(d?.dateLabel || '').trim();
    return lbl.includes(todayDot) || lbl.includes(todaySlash) || lbl.includes(kyiv.dateKey);
  });
  return matchedByDate || null;
}

export function computeProjectDateRangeLabel(schedule) {
  const days = Array.isArray(schedule?.days) ? schedule.days : [];
  if (!days.length) return '';
  const startYmd = String(schedule?.projectStartDate || '').trim();
  if (isValidYmd(startYmd)) {
    const startDot = formatDateDotFromYmd(startYmd);
    const endDot = formatDateDotFromYmd(addDaysToDateKey(startYmd, days.length - 1));
    return days.length === 1 ? startDot : `${startDot} – ${endDot}`;
  }
  const firstLbl = String(days[0]?.dateLabel || '').trim();
  const lastLbl = String(days[days.length - 1]?.dateLabel || '').trim();
  if (firstLbl && lastLbl && firstLbl !== 'New' && lastLbl !== 'New') {
    return firstLbl === lastLbl ? firstLbl : `${firstLbl} – ${lastLbl}`;
  }
  return '';
}

/**
 * Computes current session, next upcoming session, and attendance-enabled slots for today's active day.
 */
export function getNowAndNextForSchedule(schedule, now = new Date()) {
  const days = Array.isArray(schedule?.days) ? schedule.days : [];
  const rawTz = String(schedule?.projectTimezone || '').trim();
  const projectTimezone = isValidTimeZone(rawTz) ? rawTz : getActiveProjectTimezone();
  const projectLocation = String(schedule?.projectLocation || '').trim();
  const timezoneLabel = projectLocation || getTimeZoneShortName(projectTimezone);
  const utcOffsetLabel = getTimeZoneOffsetLabel(projectTimezone, now);

  const kyiv = getTimeZoneParts(now, projectTimezone);
  const dd = String(kyiv.day).padStart(2, '0');
  const mm = String(kyiv.month).padStart(2, '0');
  const todayDot = `${dd}.${mm}`;
  const projectStartDate = String(schedule?.projectStartDate || '').trim();
  const projectDateRange = computeProjectDateRangeLabel(schedule);

  const activeDay = pickActiveScheduleDay(schedule, now);
  if (!activeDay) {
    let statusReason = 'no_day_today';
    if (isValidYmd(projectStartDate) && days.length > 0) {
      const endYmd = addDaysToDateKey(projectStartDate, days.length - 1);
      if (kyiv.dateKey < projectStartDate) statusReason = 'before_start';
      else if (kyiv.dateKey > endYmd) statusReason = 'after_end';
    }
    return {
      activeDay: null,
      currentSlot: null,
      nextSlot: null,
      attendanceSlots: [],
      kyivTime: kyiv.timeStr,
      localTime: kyiv.timeStr,
      todayDot,
      todayDateKey: kyiv.dateKey,
      projectStartDate,
      projectDateRange,
      projectLocation,
      projectTimezone,
      timezoneLabel,
      utcOffsetLabel,
      statusReason,
      isLiveTimed: false,
    };
  }

  const slots = Array.isArray(activeDay.slots) ? activeDay.slots : [];
  const nowMin = kyiv.minutesOfDay;

  const timedSlots = slots
    .map((s) => ({ slot: s, range: parseSlotTimeRange(s.time) }))
    .filter((item) => item.range !== null);

  // Prefer specific timed slots over "All Day" when matching current slot
  const specificCurrent = timedSlots.find(
    ({ range }) => !range.isAllDay && nowMin >= range.startMin && nowMin < range.endMin,
  );
  const allDayCurrent = timedSlots.find(({ range }) => range.isAllDay);
  const currentSlot = specificCurrent?.slot || allDayCurrent?.slot || null;

  const upcomingTimed = timedSlots
    .filter(({ range }) => !range.isAllDay && range.startMin > nowMin)
    .sort((a, b) => a.range.startMin - b.range.startMin);

  let nextSlot = upcomingTimed[0]?.slot || null;
  if (!nextSlot && currentSlot) {
    const idx = slots.findIndex((s) => s.id === currentSlot.id);
    if (idx >= 0 && idx + 1 < slots.length) nextSlot = slots[idx + 1];
  }
  if (!nextSlot && !currentSlot && slots.length > 0) {
    nextSlot = slots[0];
  }

  const attendanceSlots = slots.filter((s) => Boolean(s.attendanceEnabled));

  return {
    activeDay,
    currentSlot,
    nextSlot,
    attendanceSlots,
    kyivTime: kyiv.timeStr,
    localTime: kyiv.timeStr,
    todayDot,
    todayDateKey: kyiv.dateKey,
    projectStartDate,
    projectDateRange,
    projectLocation,
    projectTimezone,
    timezoneLabel,
    utcOffsetLabel,
    statusReason: 'active',
    isLiveTimed: Boolean(specificCurrent),
  };
}
