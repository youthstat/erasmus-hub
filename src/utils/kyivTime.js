export const PROJECT_TIMEZONE = 'Europe/Kyiv';

const kyivFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: PROJECT_TIMEZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
});

const kyivWeekdayFormatter = new Intl.DateTimeFormat('en-US', {
  timeZone: PROJECT_TIMEZONE,
  weekday: 'short',
});

const WEEKDAY_MAP = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };

export function getKyivParts(date = new Date()) {
  const parts = kyivFormatter.formatToParts(date);
  const map = {};
  parts.forEach((p) => {
    if (p.type !== 'literal') map[p.type] = p.value;
  });
  const year = Number(map.year);
  const month = Number(map.month);
  const day = Number(map.day);
  const hour = Number(map.hour) % 24;
  const minute = Number(map.minute);
  const second = Number(map.second);
  const wdStr = kyivWeekdayFormatter.format(date);
  const weekday = WEEKDAY_MAP[wdStr] ?? new Date(Date.UTC(year, month - 1, day)).getUTCDay();

  const dateKey = `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  const timeStr = `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
  return {
    year,
    month,
    day,
    hour,
    minute,
    second,
    weekday,
    dateKey,
    timeStr,
    minutesOfDay: hour * 60 + minute,
    secondsOfDay: hour * 3600 + minute * 60 + second,
  };
}

export function parseTimeToMinutes(hhmm) {
  const m = String(hhmm || '').trim().match(/^(\d{1,2}):(\d{2})$/);
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h < 0 || h > 23 || min < 0 || min > 59) return null;
  return h * 60 + min;
}

export function addDaysToDateKey(dateKey, deltaDays) {
  const m = String(dateKey || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return dateKey;
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]) + Number(deltaDays || 0)));
  return d.toISOString().slice(0, 10);
}

export function diffDaysInclusive(startDate, endDate) {
  const ms1 = Date.parse(`${startDate}T00:00:00Z`);
  const ms2 = Date.parse(`${endDate}T00:00:00Z`);
  if (!Number.isFinite(ms1) || !Number.isFinite(ms2)) return 1;
  return Math.max(1, Math.round((ms2 - ms1) / 86400000) + 1);
}

export function weekdayOfDateKey(dateKey) {
  const m = String(dateKey || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return 0;
  return new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]))).getUTCDay();
}

/**
 * Converts a YYYY-MM-DD + HH:MM in Europe/Kyiv into exact UTC milliseconds,
 * properly respecting DST transitions.
 */
export function kyivDateTimeToUtcMs(dateKey, timeStr = '00:00') {
  const dm = String(dateKey || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  const tm = String(timeStr || '00:00').match(/^(\d{1,2}):(\d{2})$/);
  if (!dm || !tm) return null;
  const [, yy, mm, dd] = dm;
  const hh = Number(tm[1]);
  const mi = Number(tm[2]);

  // Initial guess in UTC, then refine twice using Kyiv formatter offset
  let guess = Date.UTC(Number(yy), Number(mm) - 1, Number(dd), hh, mi, 0);
  for (let i = 0; i < 3; i++) {
    const p = getKyivParts(new Date(guess));
    const gotUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, 0);
    const wantedUtc = Date.UTC(Number(yy), Number(mm) - 1, Number(dd), hh, mi, 0);
    const diff = wantedUtc - gotUtc;
    if (diff === 0) break;
    guess += diff;
  }
  return guess;
}

export function formatCountdownMs(ms) {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  if (h > 0) return `${h}h ${String(m).padStart(2, '0')}m ${String(s).padStart(2, '0')}s`;
  return `${m}m ${String(s).padStart(2, '0')}s`;
}

export function isCampaignDayActive(config, dateKey) {
  if (!config || !dateKey) return false;
  if (config.startDate && dateKey < config.startDate) return false;
  if (config.endDate && dateKey > config.endDate) return false;
  const wd = weekdayOfDateKey(dateKey);
  if (Array.isArray(config.inactiveWeekdays) && config.inactiveWeekdays.includes(wd)) return false;
  if (Array.isArray(config.inactiveDates) && config.inactiveDates.includes(dateKey)) return false;
  return true;
}

export function listActiveDaysUpTo(config, maxDateKey) {
  if (!config?.startDate || !config?.endDate) return [];
  const cap = maxDateKey && maxDateKey < config.endDate ? maxDateKey : config.endDate;
  if (cap < config.startDate) return [];
  const out = [];
  let cur = config.startDate;
  for (let i = 0; i < 90 && cur <= cap; i++) {
    if (isCampaignDayActive(config, cur)) out.push(cur);
    cur = addDaysToDateKey(cur, 1);
  }
  return out;
}

export function computeDailyWindowState(config, nowDate = new Date()) {
  const kyiv = getKyivParts(nowDate);
  if (!config) {
    return { phase: 'none', kyiv, msRemaining: 0 };
  }
  if (config.status === 'draft') return { phase: 'draft', kyiv, msRemaining: 0 };
  if (config.status === 'paused') return { phase: 'paused', kyiv, msRemaining: 0 };
  if (config.status === 'ended' || (config.endDate && kyiv.dateKey > config.endDate)) {
    return { phase: 'ended', kyiv, msRemaining: 0 };
  }
  if (config.startDate && kyiv.dateKey < config.startDate) {
    return { phase: 'not_started', kyiv, msRemaining: 0 };
  }
  if (!isCampaignDayActive(config, kyiv.dateKey)) {
    return { phase: 'inactive_day', kyiv, msRemaining: 0 };
  }

  const nowMs = nowDate.getTime();
  const openMs = kyivDateTimeToUtcMs(kyiv.dateKey, config.openTime || '09:00');
  const closeMs = kyivDateTimeToUtcMs(kyiv.dateKey, config.closeTime || '20:00');
  const resultsMs = kyivDateTimeToUtcMs(kyiv.dateKey, config.resultsTime || '21:00');

  if (nowMs < openMs) {
    return { phase: 'before_open', kyiv, msRemaining: openMs - nowMs, openMs, closeMs, resultsMs };
  }
  if (nowMs < closeMs) {
    return { phase: 'open', kyiv, msRemaining: closeMs - nowMs, openMs, closeMs, resultsMs };
  }
  if (nowMs < resultsMs) {
    return { phase: 'closed_waiting_results', kyiv, msRemaining: resultsMs - nowMs, openMs, closeMs, resultsMs };
  }
  return { phase: 'results_ready', kyiv, msRemaining: 0, openMs, closeMs, resultsMs };
}
