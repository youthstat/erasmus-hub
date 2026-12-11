export const PROJECT_TIMEZONE = 'Europe/Kyiv';
export const DEFAULT_PROJECT_TIMEZONE = 'Europe/Kyiv';

let activeProjectTimezone = DEFAULT_PROJECT_TIMEZONE;
let activeProjectLocation = '';

const formatterCache = new Map();
const weekdayFormatterCache = new Map();

export function isValidTimeZone(tz) {
  const clean = String(tz || '').trim();
  if (!clean) return false;
  try {
    new Intl.DateTimeFormat('en-CA', { timeZone: clean });
    return true;
  } catch {
    return false;
  }
}

export function setActiveProjectTimezone(tz, location) {
  const cleanTz = String(tz || '').trim();
  activeProjectTimezone = isValidTimeZone(cleanTz) ? cleanTz : DEFAULT_PROJECT_TIMEZONE;
  if (location !== undefined) {
    activeProjectLocation = String(location || '').trim();
  }
  return activeProjectTimezone;
}

export function getActiveProjectTimezone() {
  return activeProjectTimezone || DEFAULT_PROJECT_TIMEZONE;
}

export function getActiveProjectLocation() {
  return activeProjectLocation || '';
}

function getDateFormatter(tz) {
  const safeTz = isValidTimeZone(tz) ? tz : DEFAULT_PROJECT_TIMEZONE;
  if (!formatterCache.has(safeTz)) {
    formatterCache.set(
      safeTz,
      new Intl.DateTimeFormat('en-CA', {
        timeZone: safeTz,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hourCycle: 'h23',
      }),
    );
  }
  return formatterCache.get(safeTz);
}

function getWeekdayFormatter(tz) {
  const safeTz = isValidTimeZone(tz) ? tz : DEFAULT_PROJECT_TIMEZONE;
  if (!weekdayFormatterCache.has(safeTz)) {
    weekdayFormatterCache.set(
      safeTz,
      new Intl.DateTimeFormat('en-US', {
        timeZone: safeTz,
        weekday: 'short',
      }),
    );
  }
  return weekdayFormatterCache.get(safeTz);
}

const WEEKDAY_MAP = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };

export function getTimeZoneParts(date = new Date(), timeZone = activeProjectTimezone) {
  const safeTz = isValidTimeZone(timeZone) ? String(timeZone).trim() : DEFAULT_PROJECT_TIMEZONE;
  const parts = getDateFormatter(safeTz).formatToParts(date);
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
  const wdStr = getWeekdayFormatter(safeTz).format(date);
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
    timeZone: safeTz,
  };
}

/**
 * Returns parts in the active project timezone (defaults to activeProjectTimezone).
 */
export function getKyivParts(date = new Date(), timeZone = activeProjectTimezone) {
  return getTimeZoneParts(date, timeZone);
}

export function getTimeZoneShortName(tz = activeProjectTimezone) {
  const safeTz = isValidTimeZone(tz) ? String(tz).trim() : DEFAULT_PROJECT_TIMEZONE;
  const segments = safeTz.split('/');
  const leaf = segments[segments.length - 1] || safeTz;
  return leaf.replace(/_/g, ' ');
}

export function getTimeZoneOffsetLabel(tz = activeProjectTimezone, date = new Date()) {
  const safeTz = isValidTimeZone(tz) ? String(tz).trim() : DEFAULT_PROJECT_TIMEZONE;
  const p = getTimeZoneParts(date, safeTz);
  const localAsUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, 0);
  const utcMinute = Date.UTC(
    date.getUTCFullYear(),
    date.getUTCMonth(),
    date.getUTCDate(),
    date.getUTCHours(),
    date.getUTCMinutes(),
    0,
  );
  const diffMin = Math.round((localAsUtc - utcMinute) / 60000);
  if (diffMin === 0) return 'UTC+0';
  const sign = diffMin > 0 ? '+' : '-';
  const absMin = Math.abs(diffMin);
  const h = Math.floor(absMin / 60);
  const m = absMin % 60;
  return m > 0 ? `UTC${sign}${h}:${String(m).padStart(2, '0')}` : `UTC${sign}${h}`;
}

export const PROJECT_LOCATION_PRESETS = [
  { label: 'Kyiv, Ukraine', tz: 'Europe/Kyiv' },
  { label: 'Lviv, Ukraine', tz: 'Europe/Kyiv' },
  { label: 'Warsaw, Poland', tz: 'Europe/Warsaw' },
  { label: 'Kraków, Poland', tz: 'Europe/Warsaw' },
  { label: 'Berlin, Germany', tz: 'Europe/Berlin' },
  { label: 'Prague, Czechia', tz: 'Europe/Prague' },
  { label: 'Vienna, Austria', tz: 'Europe/Vienna' },
  { label: 'Budapest, Hungary', tz: 'Europe/Budapest' },
  { label: 'Bratislava, Slovakia', tz: 'Europe/Bratislava' },
  { label: 'Bucharest, Romania', tz: 'Europe/Bucharest' },
  { label: 'Sofia, Bulgaria', tz: 'Europe/Sofia' },
  { label: 'Athens, Greece', tz: 'Europe/Athens' },
  { label: 'Rome, Italy', tz: 'Europe/Rome' },
  { label: 'Madrid, Spain', tz: 'Europe/Madrid' },
  { label: 'Barcelona, Spain', tz: 'Europe/Madrid' },
  { label: 'Lisbon, Portugal', tz: 'Europe/Lisbon' },
  { label: 'Porto, Portugal', tz: 'Europe/Lisbon' },
  { label: 'Paris, France', tz: 'Europe/Paris' },
  { label: 'Amsterdam, Netherlands', tz: 'Europe/Amsterdam' },
  { label: 'Brussels, Belgium', tz: 'Europe/Brussels' },
  { label: 'London, UK', tz: 'Europe/London' },
  { label: 'Dublin, Ireland', tz: 'Europe/Dublin' },
  { label: 'Stockholm, Sweden', tz: 'Europe/Stockholm' },
  { label: 'Oslo, Norway', tz: 'Europe/Oslo' },
  { label: 'Copenhagen, Denmark', tz: 'Europe/Copenhagen' },
  { label: 'Helsinki, Finland', tz: 'Europe/Helsinki' },
  { label: 'Tallinn, Estonia', tz: 'Europe/Tallinn' },
  { label: 'Riga, Latvia', tz: 'Europe/Riga' },
  { label: 'Vilnius, Lithuania', tz: 'Europe/Vilnius' },
  { label: 'Reykjavik, Iceland', tz: 'Atlantic/Reykjavik' },
  { label: 'Zurich, Switzerland', tz: 'Europe/Zurich' },
  { label: 'Zagreb, Croatia', tz: 'Europe/Zagreb' },
  { label: 'Ljubljana, Slovenia', tz: 'Europe/Ljubljana' },
  { label: 'Belgrade, Serbia', tz: 'Europe/Belgrade' },
  { label: 'Chisinau, Moldova', tz: 'Europe/Chisinau' },
  { label: 'Istanbul, Türkiye', tz: 'Europe/Istanbul' },
  { label: 'Antalya, Türkiye', tz: 'Europe/Istanbul' },
  { label: 'Tbilisi, Georgia', tz: 'Asia/Tbilisi' },
  { label: 'Bakuriani, Georgia', tz: 'Asia/Tbilisi' },
  { label: 'Yerevan, Armenia', tz: 'Asia/Yerevan' },
  { label: 'Baku, Azerbaijan', tz: 'Asia/Baku' },
  { label: 'Nicosia, Cyprus', tz: 'Asia/Nicosia' },
  { label: 'Valletta, Malta', tz: 'Europe/Malta' },
  { label: 'New York, USA', tz: 'America/New_York' },
  { label: 'Chicago, USA', tz: 'America/Chicago' },
  { label: 'Los Angeles, USA', tz: 'America/Los_Angeles' },
  { label: 'Toronto, Canada', tz: 'America/Toronto' },
  { label: 'Rio de Janeiro, Brazil', tz: 'America/Sao_Paulo' },
  { label: 'Dubai, UAE', tz: 'Asia/Dubai' },
  { label: 'Tokyo, Japan', tz: 'Asia/Tokyo' },
  { label: 'Seoul, South Korea', tz: 'Asia/Seoul' },
  { label: 'Bangkok, Thailand', tz: 'Asia/Bangkok' },
  { label: 'Singapore', tz: 'Asia/Singapore' },
  { label: 'Sydney, Australia', tz: 'Australia/Sydney' },
];

const LOCATION_KEYWORDS = [
  [['kyiv', 'kiev', 'lviv', 'odesa', 'odessa', 'kharkiv', 'dnipro', 'ukraine', 'україн', 'київ', 'львів'], 'Europe/Kyiv'],
  [['warsaw', 'krakow', 'kraków', 'wroclaw', 'wrocław', 'gdansk', 'gdańsk', 'zakopane', 'poznan', 'poland', 'польщ', 'варшав', 'краків'], 'Europe/Warsaw'],
  [['berlin', 'munich', 'münchen', 'frankfurt', 'hamburg', 'cologne', 'germany', 'німечч', 'берлін'], 'Europe/Berlin'],
  [['prague', 'praha', 'brno', 'czech', 'чехі', 'праг'], 'Europe/Prague'],
  [['vienna', 'wien', 'salzburg', 'graz', 'austria', 'австрі', 'віден'], 'Europe/Vienna'],
  [['budapest', 'hungary', 'угорщ', 'будапешт'], 'Europe/Budapest'],
  [['bratislava', 'kosice', 'košice', 'slovakia', 'словачч'], 'Europe/Bratislava'],
  [['bucharest', 'cluj', 'brasov', 'brașov', 'romania', 'румун'], 'Europe/Bucharest'],
  [['sofia', 'plovdiv', 'varna', 'bansko', 'bulgaria', 'болгар'], 'Europe/Sofia'],
  [['athens', 'thessaloniki', 'crete', 'rhodes', 'greece', 'греці', 'афін'], 'Europe/Athens'],
  [['rome', 'milan', 'milano', 'naples', 'florence', 'bologna', 'venice', 'italy', 'італі', 'рим'], 'Europe/Rome'],
  [['madrid', 'barcelona', 'valencia', 'seville', 'malaga', 'málaga', 'bilbao', 'spain', 'іспан', 'барселон', 'мадрид'], 'Europe/Madrid'],
  [['tenerife', 'canary', 'gran canaria'], 'Atlantic/Canary'],
  [['lisbon', 'lisboa', 'porto', 'faro', 'coimbra', 'braga', 'portugal', 'португал', 'лісабон'], 'Europe/Lisbon'],
  [['paris', 'lyon', 'marseille', 'nice', 'toulouse', 'strasbourg', 'france', 'франці', 'париж'], 'Europe/Paris'],
  [['amsterdam', 'rotterdam', 'utrecht', 'hague', 'netherlands', 'holland', 'нідерланд'], 'Europe/Amsterdam'],
  [['brussels', 'antwerp', 'ghent', 'bruges', 'belgium', 'бельгі', 'брюссел'], 'Europe/Brussels'],
  [['london', 'manchester', 'edinburgh', 'glasgow', 'birmingham', 'liverpool', 'uk', 'united kingdom', 'britain', 'england', 'scotland', 'британ', 'лондон'], 'Europe/London'],
  [['dublin', 'cork', 'galway', 'ireland', 'ірланд', 'дублін'], 'Europe/Dublin'],
  [['stockholm', 'gothenburg', 'malmo', 'malmö', 'sweden', 'швеці', 'стокгольм'], 'Europe/Stockholm'],
  [['oslo', 'bergen', 'trondheim', 'norway', 'норвег'], 'Europe/Oslo'],
  [['copenhagen', 'aarhus', 'denmark', 'дані', 'копенгаген'], 'Europe/Copenhagen'],
  [['helsinki', 'tampere', 'turku', 'finland', 'фінлянд'], 'Europe/Helsinki'],
  [['tallinn', 'tartu', 'estonia', 'естон', 'таллінн'], 'Europe/Tallinn'],
  [['riga', 'jurmala', 'latvia', 'латві', 'рига'], 'Europe/Riga'],
  [['vilnius', 'kaunas', 'lithuania', 'литв', 'вільнюс'], 'Europe/Vilnius'],
  [['reykjavik', 'iceland', 'ісланд'], 'Atlantic/Reykjavik'],
  [['zurich', 'zürich', 'geneva', 'basel', 'bern', 'switzerland', 'швейцар'], 'Europe/Zurich'],
  [['zagreb', 'split', 'dubrovnik', 'zadar', 'croatia', 'хорват'], 'Europe/Zagreb'],
  [['ljubljana', 'bled', 'slovenia', 'словен'], 'Europe/Ljubljana'],
  [['belgrade', 'novi sad', 'serbia', 'сербі'], 'Europe/Belgrade'],
  [['sarajevo', 'bosnia', 'босні'], 'Europe/Sarajevo'],
  [['podgorica', 'budva', 'kotor', 'montenegro', 'чорногор'], 'Europe/Podgorica'],
  [['skopje', 'ohrid', 'macedonia', 'македон'], 'Europe/Skopje'],
  [['tirana', 'albania', 'албан'], 'Europe/Tirane'],
  [['chisinau', 'chișinău', 'moldova', 'молдов'], 'Europe/Chisinau'],
  [['istanbul', 'ankara', 'izmir', 'antalya', 'cappadocia', 'turkey', 'türkiye', 'туречч', 'стамбул'], 'Europe/Istanbul'],
  [['tbilisi', 'batumi', 'bakuriani', 'kutaisi', 'georgia', 'груз', 'тбілісі'], 'Asia/Tbilisi'],
  [['yerevan', 'armenia', 'вірмен', 'єреван'], 'Asia/Yerevan'],
  [['baku', 'azerbaijan', 'азербайджан'], 'Asia/Baku'],
  [['nicosia', 'limassol', 'larnaca', 'paphos', 'cyprus', 'кіпр'], 'Asia/Nicosia'],
  [['valletta', 'malta', 'мальт'], 'Europe/Malta'],
  [['new york', 'nyc', 'boston', 'miami', 'washington', 'atlanta', 'usa', 'united states'], 'America/New_York'],
  [['chicago', 'austin', 'dallas', 'houston'], 'America/Chicago'],
  [['denver', 'phoenix', 'salt lake'], 'America/Denver'],
  [['los angeles', 'san francisco', 'seattle', 'california'], 'America/Los_Angeles'],
  [['toronto', 'montreal', 'ottawa', 'canada'], 'America/Toronto'],
  [['vancouver'], 'America/Vancouver'],
  [['mexico', 'cancun'], 'America/Mexico_City'],
  [['rio', 'sao paulo', 'são paulo', 'brazil'], 'America/Sao_Paulo'],
  [['buenos aires', 'argentina'], 'America/Argentina/Buenos_Aires'],
  [['cairo', 'alexandria', 'egypt'], 'Africa/Cairo'],
  [['casablanca', 'marrakech', 'rabat', 'morocco'], 'Africa/Casablanca'],
  [['dubai', 'abu dhabi', 'uae', 'emirates'], 'Asia/Dubai'],
  [['doha', 'qatar'], 'Asia/Qatar'],
  [['delhi', 'mumbai', 'bangalore', 'india'], 'Asia/Kolkata'],
  [['bangkok', 'chiang mai', 'phuket', 'thailand'], 'Asia/Bangkok'],
  [['singapore'], 'Asia/Singapore'],
  [['tokyo', 'osaka', 'kyoto', 'japan', 'токіо', 'япон'], 'Asia/Tokyo'],
  [['seoul', 'busan', 'korea'], 'Asia/Seoul'],
  [['beijing', 'shanghai', 'china'], 'Asia/Shanghai'],
  [['hong kong'], 'Asia/Hong_Kong'],
  [['sydney', 'melbourne', 'australia'], 'Australia/Sydney'],
  [['auckland', 'wellington', 'new zealand'], 'Pacific/Auckland'],
];

export function inferTimezoneFromLocation(locationText) {
  const clean = String(locationText || '').trim().toLowerCase();
  if (!clean) return null;
  if (isValidTimeZone(locationText)) return String(locationText).trim();
  for (const [keywords, tz] of LOCATION_KEYWORDS) {
    if (keywords.some((kw) => clean.includes(kw))) {
      return tz;
    }
  }
  return null;
}

export function getSupportedTimezones() {
  const presetTzs = PROJECT_LOCATION_PRESETS.map((p) => p.tz);
  try {
    if (typeof Intl.supportedValuesOf === 'function') {
      const all = Intl.supportedValuesOf('timeZone');
      return [...new Set([...presetTzs, ...all])];
    }
  } catch {
    /* fallback below */
  }
  return [...new Set(presetTzs)];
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
 * Converts a YYYY-MM-DD + HH:MM in the specified (or active project) timezone into exact UTC milliseconds,
 * properly respecting DST transitions.
 */
export function dateTimeToUtcMs(dateKey, timeStr = '00:00', timeZone = activeProjectTimezone) {
  const dm = String(dateKey || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  const tm = String(timeStr || '00:00').match(/^(\d{1,2}):(\d{2})$/);
  if (!dm || !tm) return null;
  const [, yy, mm, dd] = dm;
  const hh = Number(tm[1]);
  const mi = Number(tm[2]);

  let guess = Date.UTC(Number(yy), Number(mm) - 1, Number(dd), hh, mi, 0);
  for (let i = 0; i < 3; i++) {
    const p = getTimeZoneParts(new Date(guess), timeZone);
    const gotUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, 0);
    const wantedUtc = Date.UTC(Number(yy), Number(mm) - 1, Number(dd), hh, mi, 0);
    const diff = wantedUtc - gotUtc;
    if (diff === 0) break;
    guess += diff;
  }
  return guess;
}

export function kyivDateTimeToUtcMs(dateKey, timeStr = '00:00', timeZone = activeProjectTimezone) {
  return dateTimeToUtcMs(dateKey, timeStr, timeZone);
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
  const tz = getActiveProjectTimezone();
  const kyiv = getTimeZoneParts(nowDate, tz);
  if (!config) {
    return { phase: 'none', kyiv, activeDay: kyiv.dateKey, msRemaining: 0 };
  }
  const activeDay = config.activeDay || kyiv.dateKey;
  if (config.status === 'draft') {
    return { phase: 'draft', kyiv, activeDay, msRemaining: 0 };
  }
  if (config.status === 'active') {
    return { phase: 'open', kyiv, activeDay, msRemaining: 0 };
  }
  if (config.status === 'paused') {
    return { phase: 'closed_waiting_results', kyiv, activeDay, msRemaining: 0 };
  }
  if (config.status === 'ended') {
    return { phase: 'ended', kyiv, activeDay, msRemaining: 0 };
  }
  return { phase: 'draft', kyiv, activeDay, msRemaining: 0 };
}
