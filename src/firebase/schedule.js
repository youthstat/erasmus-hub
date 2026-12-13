import {
  collection, doc, setDoc, onSnapshot, runTransaction, serverTimestamp, getDoc,
} from 'firebase/firestore';
import { db } from './config.js';
import { SCHEDULE_STICKERS } from '../assets/schedule_stickers/index.js';
import { buildUserRewardPatch, coinsForPoints, s2048DocRef } from './wallet.js';
import {
  DEFAULT_PROJECT_TIMEZONE,
  isValidTimeZone,
  setActiveProjectTimezone,
} from '../utils/kyivTime.js';

const SCHEDULE_DOC_REF = () => doc(db, 'settings', 'schedule');
const ATTENDANCE_DOC_REF = () => doc(db, 'settings', 'scheduleAttendance');
const noop = () => {};

export const ACTIVITY_CHALLENGE_PRESETS = [
  {
    id: 'ai_buddy_checkin',
    title: 'Cross-Country Buddy Spark',
    prompt: 'Pair up with someone from another country during this session, share 1 surprise takeaway, and submit their name + your shared thought.',
    points: 10,
    proofType: 'comment',
    autoClaim: false,
  },
  {
    id: 'session_snapshot',
    title: 'Session Snapshot -> Google Drive',
    prompt: 'Snap 2 candid photos of this activity, upload them to the shared Google Drive folder, and paste the link.',
    points: 15,
    proofType: 'link',
    autoClaim: false,
  },
  {
    id: 'world_cafe_idea',
    title: 'Bold Idea Pitch',
    prompt: 'Write down the strongest rule, question, or AI myth-buster your table came up with during this activity.',
    points: 10,
    proofType: 'comment',
    autoClaim: false,
  },
  {
    id: 'energizer_highfive',
    title: 'Full-Energy Participation',
    prompt: 'Join the full energizer/session from start to finish and confirm you brought your best vibe!',
    points: 5,
    proofType: 'confirm',
    autoClaim: true,
  },
  {
    id: 'dissemination_clip',
    title: 'Mini Story / Promo Clip',
    prompt: 'Film a 15-second reaction or highlight from this session, post a Story or upload to Drive, and share the link.',
    points: 20,
    proofType: 'link',
    autoClaim: false,
  },
];

const NEUTRAL_CAT_STYLE = {
  bg: 'bg-white dark:bg-[#1B1E26]',
  border: 'border-ink dark:border-line',
  text: 'text-ink dark:text-fg',
  sub: 'text-mute',
  hint: 'text-cobalt dark:text-[#7AA2FF]',
  optional: 'text-hot',
  divider: 'border-ink/15 dark:border-line/40',
  chip: 'bg-paper text-ink dark:text-fg',
};

export const SCHEDULE_CATEGORIES = {
  meal: {
    id: 'meal',
    label: 'Food & Breaks',
    ...NEUTRAL_CAT_STYLE,
    badge: 'bg-[#F26A21] text-white',
    stickerKey: 'coffee',
  },
  session: {
    id: 'session',
    label: 'Activities',
    ...NEUTRAL_CAT_STYLE,
    badge: 'bg-[#7047EB] text-white',
    stickerKey: 'laptopPlay',
  },
  teamwork: {
    id: 'teamwork',
    label: 'Teamwork',
    ...NEUTRAL_CAT_STYLE,
    badge: 'bg-[#008F75] text-white',
    stickerKey: 'puzzle',
  },
  energizer: {
    id: 'energizer',
    label: 'Energizers',
    ...NEUTRAL_CAT_STYLE,
    badge: 'bg-[#8B5CF6] text-white',
    stickerKey: 'energyBoost',
  },
  reflection: {
    id: 'reflection',
    label: 'Reflection',
    ...NEUTRAL_CAT_STYLE,
    badge: 'bg-cobalt text-white',
    stickerKey: 'notebook',
  },
  party: {
    id: 'party',
    label: 'Cultural Evenings',
    ...NEUTRAL_CAT_STYLE,
    badge: 'bg-[#DB3478] text-white',
    stickerKey: 'theatre',
  },
  oscar: {
    id: 'oscar',
    label: 'Oscar Night & Gala',
    ...NEUTRAL_CAT_STYLE,
    badge: 'bg-ink text-sun dark:border-sun/75',
    stickerKey: 'laptopPlay',
  },
  transit: {
    id: 'transit',
    label: 'Arrival / Departure',
    ...NEUTRAL_CAT_STYLE,
    badge: 'bg-[#3478D4] text-white',
    stickerKey: 'calendarPalm',
  },
  free: {
    id: 'free',
    label: 'Free Time',
    ...NEUTRAL_CAT_STYLE,
    badge: 'bg-[#719C27] text-white',
    stickerKey: 'sunbed',
  },
  visit: {
    id: 'visit',
    label: 'Cultural Visit',
    ...NEUTRAL_CAT_STYLE,
    badge: 'bg-[#C18A00] text-white',
    stickerKey: 'strategyMap',
  },
};

const LEGACY_TEMPLATE_CATEGORY_UPGRADE = {
  d1_1: { from: 'free', to: 'transit' },
  d9_1: { from: 'free', to: 'transit' },
  d5_2: { from: 'free', to: 'visit' },
  d7_2: { from: 'free', to: 'visit' },
  d6_12: { from: 'party', to: 'oscar' },
  d2_3: { from: 'session', to: 'teamwork' },
  d2_9: { from: 'session', to: 'teamwork' },
  d3_7: { from: 'session', to: 'teamwork' },
  d3_9: { from: 'session', to: 'teamwork' },
  d4_7: { from: 'session', to: 'teamwork' },
  d6_5: { from: 'session', to: 'teamwork' },
  d6_7: { from: 'session', to: 'teamwork' },
  d6_9: { from: 'session', to: 'teamwork' },
  d7_5: { from: 'party', to: 'free' },
};

export function resolveSlotCategoryId(slot) {
  const raw = slot?.category || 'session';
  if (!slot?.categoryCustom) {
    const up = LEGACY_TEMPLATE_CATEGORY_UPGRADE[slot?.id];
    if (up && raw === up.from) return up.to;
    if (/oscar\s*night/i.test(String(slot?.title || '')) && raw === 'party') return 'oscar';
  }
  return SCHEDULE_CATEGORIES[raw] ? raw : 'session';
}

const LEGACY_TEMPLATE_NOTES = new Set([
  'Room check-in, welcome desk badges & exploring the venue.',
  'Relaxed welcome hangout & quick getting-to-know-each-other games.',
  'Morning wake-up energizer (Adama & group warm-up).',
  'Name gesture circle, Make a step forward, non-verbal line-up & Clock dating.',
  'Project overview, Bora-Bora English rule, quiet hours (23:00–07:00), intercultural night rules & journalist teams.',
  'Expectations Elephant, Fears Snake & Contributions Fish + Draw My Portrait & Secret Friend hat draw.',
  'Collaborative outdoor/group trust challenges.',
  'Quick 1-on-1 question rounds to spark conversations with everyone in the group.',
  'Here you can write which country will present on this Cultural Evening!',
  'Full-day outdoor study visit: city quest, lunch in town, local school visit & sharing discoveries.',
  'Film festival premiere & Oscar voting ceremony!',
  'Wear comfy walking shoes, bring water & enjoy a mindful nature day.',
  '*Not mandatory — take quiet rest or join casual evening socializing.',
  'Secret Friend reveal, Youthpass certificates & warm goodbye letters.',
  'Airport/train transfers, final hugs & safe travels!',
]);

function sanitizeSlotNotes(slotObj) {
  if (!slotObj || typeof slotObj !== 'object') return slotObj;
  const trimmed = String(slotObj.notes || '').trim();
  if (!slotObj.notesCustom && trimmed && LEGACY_TEMPLATE_NOTES.has(trimmed)) {
    return { ...slotObj, notes: '' };
  }
  return slotObj;
}

export function resolveSlotCategory(slot) {
  return SCHEDULE_CATEGORIES[resolveSlotCategoryId(slot)] || SCHEDULE_CATEGORIES.session;
}

export const SCHEDULE_STICKER_OPTIONS = [
  { key: 'calendarPalm', label: 'Calendar & Palm' },
  { key: 'breakfast', label: 'Breakfast' },
  { key: 'lunch', label: 'Lunch' },
  { key: 'dinner', label: 'Dinner' },
  { key: 'coffee', label: 'Coffee Break' },
  { key: 'energyBoost', label: 'Energizer' },
  { key: 'sport', label: 'Sport & Active' },
  { key: 'sunbed', label: 'Free Time / Relax' },
  { key: 'strategyMap', label: 'Trip / City Quest' },
  { key: 'theatre', label: 'Cultural Night / Gala' },
  { key: 'laptopPlay', label: 'Topic Session / Video' },
  { key: 'brain', label: 'AI / Brainstorming' },
  { key: 'books', label: 'Erasmus+ / Study' },
  { key: 'notepadPencil', label: 'Workshop / Notes' },
  { key: 'notebook', label: 'Daily Reflection' },
  { key: 'puzzle', label: 'Icebreaker / Teamwork' },
  { key: 'quiz', label: 'Quiz / Q&A' },
  { key: 'chess', label: 'Strategy Game' },
  { key: 'dice', label: 'Games Night' },
  { key: 'lightbulb', label: 'Ideas & Evaluation' },
];

const LEGACY_SCHEDULE_STICKER_MAP = {
  mouseCalendar: 'calendarPalm',
  mouseCoffee: 'coffee',
  mouseLaptop: 'laptopPlay',
  uiSparkle: 'energyBoost',
  mouseHeart: 'notebook',
  notifCultureNight: 'theatre',
  propMap: 'strategyMap',
  partyPopper: 'theatre',
  mouseClapper: 'laptopPlay',
  mouseCool: 'puzzle',
  mouseTarget: 'brain',
  mouseChat: 'quiz',
  mouseFlag: 'strategyMap',
  secCampfire: 'sunbed',
  secErasmus: 'books',
  propLantern: 'dinner',
  uiSun: 'sunbed',
  uiMusic: 'theatre',
  uiPin: 'strategyMap',
};

export function resolveScheduleSticker(key, category = 'session') {
  const catFallback = SCHEDULE_CATEGORIES[category]?.stickerKey || 'calendarPalm';
  const raw = key || catFallback;
  const mapped = LEGACY_SCHEDULE_STICKER_MAP[raw] || raw;
  return SCHEDULE_STICKERS[mapped] || SCHEDULE_STICKERS[catFallback] || SCHEDULE_STICKERS.calendarPalm;
}

const slot = (id, time, title, category, overrides = {}) => ({
  id,
  time,
  title,
  category,
  stickerKey: overrides.stickerKey || SCHEDULE_CATEGORIES[category]?.stickerKey || 'calendarPalm',
  optional: Boolean(overrides.optional),
  culturalNight: Boolean(overrides.culturalNight),
  location: overrides.location || '',
  notes: overrides.notes || '',
  culturalGroups: Array.isArray(overrides.culturalGroups) ? overrides.culturalGroups : [],
  attendanceEnabled: Boolean(overrides.attendanceEnabled),
  attendancePts: Number(overrides.attendancePts) || 10,
  checkInCode: overrides.checkInCode || '',
  challenge: overrides.challenge || null,
});

export function buildDefaultSchedule() {
  return {
    programTitle: 'AI and Young People',
    subtitle: 'Erasmus+ Project · Daily Timetable',
    projectStartDate: '',
    projectLocation: 'Kyiv, Ukraine',
    projectTimezone: DEFAULT_PROJECT_TIMEZONE,
    days: [
      {
        id: 'day_1',
        dayLabel: 'Day 1',
        dateLabel: '25.08',
        title: 'Arrival & Welcome',
        subtitle: 'Check-in, settling in & welcoming evening',
        stickerKey: 'calendarPalm',
        isFeatured: false,
        slots: [
          slot('d1_1', '09:00–18:30', 'Arrival Day', 'transit', {
            stickerKey: 'calendarPalm',
          }),
          slot('d1_2', '18:30–19:30', 'Dinner', 'meal', { stickerKey: 'dinner' }),
          slot('d1_3', '20:00', 'Welcome Evening', 'party', {
            stickerKey: 'dice',
            optional: true,
          }),
        ],
      },
      {
        id: 'day_2',
        dayLabel: 'Day 2',
        dateLabel: '26.08',
        title: 'Group Building & Rules',
        subtitle: 'Icebreakers, agreements & speed friending',
        stickerKey: 'puzzle',
        isFeatured: false,
        slots: [
          slot('d2_1', '09:00–10:00', 'Breakfast', 'meal', { stickerKey: 'breakfast' }),
          slot('d2_2', '10:00–10:30', 'Energizers', 'energizer', {
            stickerKey: 'energyBoost',
          }),
          slot('d2_3', '10:30–12:00', 'Name & ice-breaking games', 'teamwork', {
            stickerKey: 'puzzle',
          }),
          slot('d2_4', '12:00–12:30', 'Coffee Break', 'meal', { stickerKey: 'coffee' }),
          slot('d2_5', '12:30–14:00', 'Code of Conduct and Rules (Official Intro to the Project)', 'session', {
            stickerKey: 'books',
          }),
          slot('d2_6', '14:00–15:00', 'Lunch', 'meal', { stickerKey: 'lunch' }),
          slot('d2_7', '15:00–16:30', 'Expectations & Fears Wall; Learning Agreement', 'session', {
            stickerKey: 'notepadPencil',
          }),
          slot('d2_8', '16:30–17:00', 'Coffee Break', 'meal', { stickerKey: 'coffee' }),
          slot('d2_9', '17:00–18:00', 'Team & trust building: Mission Impossible – AI edition', 'teamwork', {
            stickerKey: 'sport',
          }),
          slot('d2_10', '18:00–18:30', 'Daily Reflection in Learning Families', 'reflection', { stickerKey: 'notebook' }),
          slot('d2_11', '18:30–19:30', 'Dinner', 'meal', { stickerKey: 'dinner' }),
          slot('d2_12', '20:00', 'Speed Dating (Speed Friending)', 'party', {
            stickerKey: 'dice',
          }),
        ],
      },
      {
        id: 'day_3',
        dayLabel: 'Day 3',
        dateLabel: '27.08',
        title: 'AI in Everyday Life',
        subtitle: 'AI Detective, World Café & Intercultural Evening #1',
        stickerKey: 'brain',
        isFeatured: false,
        slots: [
          slot('d3_1', '09:00–10:00', 'Breakfast', 'meal', { stickerKey: 'breakfast' }),
          slot('d3_2', '10:00–10:30', 'Energizers', 'energizer', { stickerKey: 'energyBoost' }),
          slot('d3_3', '10:30–12:00', 'AI in My Pocket: AI Detective (investigate your buddy)', 'session', { stickerKey: 'quiz' }),
          slot('d3_4', '12:00–12:30', 'Coffee Break', 'meal', { stickerKey: 'coffee' }),
          slot('d3_5', '12:30–14:00', 'AI Corners', 'session', { stickerKey: 'brain' }),
          slot('d3_6', '14:00–15:00', 'Lunch', 'meal', { stickerKey: 'lunch' }),
          slot('d3_7', '15:00–16:30', 'World Café: AI Boundaries (create laws by countries)', 'teamwork', { stickerKey: 'chess' }),
          slot('d3_8', '16:30–17:00', 'Coffee Break', 'meal', { stickerKey: 'coffee' }),
          slot('d3_9', '17:00–18:00', 'AI Community', 'teamwork', { stickerKey: 'puzzle' }),
          slot('d3_10', '18:00–18:30', 'Daily Reflection in Learning Families', 'reflection', { stickerKey: 'notebook' }),
          slot('d3_11', '18:30–19:30', 'Dinner', 'meal', { stickerKey: 'dinner' }),
          slot('d3_12', '20:00', 'Intercultural Evening #1', 'party', {
            stickerKey: 'theatre',
            culturalNight: true,
          }),
        ],
      },
      {
        id: 'day_4',
        dayLabel: 'Day 4',
        dateLabel: '28.08',
        title: 'Truth, Ethics & Borders',
        subtitle: 'Fake News Lab, Algorithmic Court & Intercultural Evening #2',
        stickerKey: 'chess',
        isFeatured: false,
        slots: [
          slot('d4_1', '09:00–10:00', 'Breakfast', 'meal', { stickerKey: 'breakfast' }),
          slot('d4_2', '10:00–10:30', 'Energizers', 'energizer', { stickerKey: 'energyBoost' }),
          slot('d4_3', '10:30–12:00', 'Digital Detective Lab: Fake News Investigation', 'session', { stickerKey: 'quiz' }),
          slot('d4_4', '12:00–12:30', 'Coffee Break', 'meal', { stickerKey: 'coffee' }),
          slot('d4_5', '12:30–14:00', 'Digital Borders: AI in Your Country', 'session', { stickerKey: 'strategyMap' }),
          slot('d4_6', '14:00–15:00', 'Lunch', 'meal', { stickerKey: 'lunch' }),
          slot('d4_7', '15:00–16:30', 'The Algorithmic Court: Role-Play', 'teamwork', { stickerKey: 'chess' }),
          slot('d4_8', '16:30–17:00', 'Coffee Break', 'meal', { stickerKey: 'coffee' }),
          slot('d4_9', '17:00–18:00', 'The Algorithmic Court: Verdict & Ethical Debrief', 'session', { stickerKey: 'lightbulb' }),
          slot('d4_10', '18:00–18:30', 'Daily Reflection in Learning Families', 'reflection', { stickerKey: 'notebook' }),
          slot('d4_11', '18:30–19:30', 'Dinner', 'meal', { stickerKey: 'dinner' }),
          slot('d4_12', '20:00', 'Intercultural Evening #2', 'party', {
            stickerKey: 'theatre',
            culturalNight: true,
          }),
        ],
      },
      {
        id: 'day_5',
        dayLabel: 'Day 5',
        dateLabel: '29.08',
        title: 'City Quest & School Visit',
        subtitle: 'Study visit outdoors & Intercultural Evening #3',
        stickerKey: 'strategyMap',
        isFeatured: false,
        slots: [
          slot('d5_1', '09:00–10:00', 'Breakfast', 'meal', { stickerKey: 'breakfast' }),
          slot('d5_2', '10:00–18:00', 'Study Visit: Tech in My Town (city quest) → Lunch in the city → Visit to Local School → Sharing Discoveries', 'visit', {
            stickerKey: 'strategyMap',
          }),
          slot('d5_3', '18:00–18:30', 'Daily Reflection in Learning Families', 'reflection', { stickerKey: 'notebook' }),
          slot('d5_4', '18:30–19:30', 'Dinner', 'meal', { stickerKey: 'dinner' }),
          slot('d5_5', '20:00', 'Intercultural Evening #3', 'party', {
            stickerKey: 'theatre',
            culturalNight: true,
          }),
        ],
      },
      {
        id: 'day_6',
        dayLabel: 'Day 6',
        dateLabel: '30.08',
        title: 'Toolkit Lab & Oscar Night',
        subtitle: 'Content creation challenge & red carpet screening',
        stickerKey: 'laptopPlay',
        isFeatured: false,
        slots: [
          slot('d6_1', '09:00–10:00', 'Breakfast', 'meal', { stickerKey: 'breakfast' }),
          slot('d6_2', '10:00–10:30', 'Energizers', 'energizer', { stickerKey: 'energyBoost' }),
          slot('d6_3', '10:30–12:00', 'Project Lab: AI Literacy Toolkit creation', 'session', { stickerKey: 'books' }),
          slot('d6_4', '12:00–12:30', 'Coffee Break', 'meal', { stickerKey: 'coffee' }),
          slot('d6_5', '12:30–14:00', 'Project Lab: AI Literacy Toolkit creation (final version)', 'teamwork', { stickerKey: 'notepadPencil' }),
          slot('d6_6', '14:00–15:00', 'Lunch', 'meal', { stickerKey: 'lunch' }),
          slot('d6_7', '15:00–16:30', 'Content Creation Challenge: Video materials creation', 'teamwork', { stickerKey: 'laptopPlay' }),
          slot('d6_8', '16:30–17:00', 'Coffee Break', 'meal', { stickerKey: 'coffee' }),
          slot('d6_9', '17:00–18:00', 'Content Creation Challenge: Video presentation', 'teamwork', { stickerKey: 'laptopPlay' }),
          slot('d6_10', '18:00–18:30', 'Daily Reflection in Learning Families', 'reflection', { stickerKey: 'notebook' }),
          slot('d6_11', '18:30–19:30', 'Dinner', 'meal', { stickerKey: 'dinner' }),
          slot('d6_12', '20:00', 'Oscar Night', 'oscar', {
            stickerKey: 'laptopPlay',
          }),
        ],
      },
      {
        id: 'day_7',
        dayLabel: 'Day 7',
        dateLabel: '31.08',
        title: 'Reflective Hike & Picnic',
        subtitle: 'Nature trip, seasonal food & recharge evening',
        stickerKey: 'sunbed',
        isFeatured: false,
        slots: [
          slot('d7_1', '09:00–10:00', 'Breakfast', 'meal', { stickerKey: 'breakfast' }),
          slot('d7_2', '10:00–18:00', 'Trip: AI & Our Planet: Reflective Hike + Picnic (local, seasonal food)', 'visit', {
            stickerKey: 'sunbed',
          }),
          slot('d7_3', '18:00–18:30', 'Daily Reflection in Learning Families', 'reflection', { stickerKey: 'notebook' }),
          slot('d7_4', '18:30–19:30', 'Dinner', 'meal', { stickerKey: 'dinner' }),
          slot('d7_5', '20:00', 'Relax & Recharge: Socialising / Rest', 'free', {
            stickerKey: 'sunbed',
            optional: true,
          }),
        ],
      },
      {
        id: 'day_8',
        dayLabel: 'Day 8',
        dateLabel: '01.09',
        title: 'Youthpass & Farewell Gala',
        subtitle: 'Follow-up, evaluation, certificates & closing party',
        stickerKey: 'books',
        isFeatured: false,
        slots: [
          slot('d8_1', '09:00–10:00', 'Breakfast', 'meal', { stickerKey: 'breakfast' }),
          slot('d8_2', '10:00–10:30', 'Energizers', 'energizer', { stickerKey: 'energyBoost' }),
          slot('d8_3', '10:30–12:00', 'Erasmus+, Youthpass Flower', 'session', { stickerKey: 'books' }),
          slot('d8_4', '12:00–12:30', 'Coffee Break', 'meal', { stickerKey: 'coffee' }),
          slot('d8_5', '12:30–14:00', 'Follow-up & Dissemination Strategy (Launch of AI & Youth Ambassadors Network)', 'session', { stickerKey: 'lightbulb' }),
          slot('d8_6', '14:00–15:00', 'Lunch', 'meal', { stickerKey: 'lunch' }),
          slot('d8_7', '15:00–16:30', 'Reflect & Grow: Final Evaluation', 'session', { stickerKey: 'notepadPencil' }),
          slot('d8_8', '16:30–17:00', 'Coffee Break', 'meal', { stickerKey: 'coffee' }),
          slot('d8_9', '17:00–18:30', 'Final Feedback & Reflections: Youthpass Ceremony & Write me a letter', 'reflection', {
            stickerKey: 'notebook',
          }),
          slot('d8_10', '18:30–19:30', 'Dinner', 'meal', { stickerKey: 'dinner' }),
          slot('d8_11', '20:00', 'Farewell Party (Closing Gala)', 'party', { stickerKey: 'theatre' }),
        ],
      },
      {
        id: 'day_9',
        dayLabel: 'Day 9',
        dateLabel: '02.09',
        title: 'Departure Day',
        subtitle: 'Check-out & safe journeys home',
        stickerKey: 'calendarPalm',
        isFeatured: false,
        slots: [
          slot('d9_1', 'All Day', 'Departure Day', 'transit', {
            stickerKey: 'calendarPalm',
          }),
        ],
      },
    ],
  };
}

export function subscribeSchedule(cb, onErr = noop) {
  return onSnapshot(
    SCHEDULE_DOC_REF(),
    (snap) => {
      if (snap.exists() && Array.isArray(snap.data()?.days)) {
        const d = snap.data();
        const projectLocation = String(d.projectLocation || '').trim();
        const rawTz = String(d.projectTimezone || '').trim();
        const projectTimezone = isValidTimeZone(rawTz) ? rawTz : DEFAULT_PROJECT_TIMEZONE;
        setActiveProjectTimezone(projectTimezone, projectLocation);
        const cleanedDays = d.days.map((day) => ({
          ...day,
          slots: Array.isArray(day.slots) ? day.slots.map(sanitizeSlotNotes) : [],
        }));
        cb({
          programTitle: d.programTitle || 'AI and Young People',
          subtitle: d.subtitle || 'Erasmus+ Project · Daily Timetable',
          projectStartDate: String(d.projectStartDate || '').trim(),
          projectLocation,
          projectTimezone,
          days: cleanedDays,
        });
      } else {
        const def = buildDefaultSchedule();
        setActiveProjectTimezone(def.projectTimezone, def.projectLocation);
        cb(def);
      }
    },
    onErr,
  );
}

export async function ensureScheduleSeeded() {
  const ref = SCHEDULE_DOC_REF();
  const snap = await getDoc(ref);
  if (!snap.exists() || !Array.isArray(snap.data()?.days)) {
    const def = buildDefaultSchedule();
    await setDoc(ref, { ...def, updatedAt: serverTimestamp() });
  }
}

export async function saveScheduleConfig({
  programTitle,
  subtitle,
  projectStartDate,
  projectLocation,
  projectTimezone,
  days,
}) {
  const cleanTitle = String(programTitle || 'AI and Young People').trim().slice(0, 100);
  const cleanSub = String(subtitle || '').trim().slice(0, 140);
  const rawStart = String(projectStartDate || '').trim();
  const cleanStart = /^\d{4}-\d{2}-\d{2}$/.test(rawStart) ? rawStart : '';
  const cleanLocation = String(projectLocation || '').trim().slice(0, 80);
  const rawTz = String(projectTimezone || '').trim();
  const cleanTz = isValidTimeZone(rawTz) ? rawTz : DEFAULT_PROJECT_TIMEZONE;
  const incomingDays = Array.isArray(days) ? days : [];

  await runTransaction(db, async (tx) => {
    const ref = SCHEDULE_DOC_REF();
    const snap = await tx.get(ref);
    const liveGroupsMap = new Map();
    if (snap.exists() && Array.isArray(snap.data()?.days)) {
      snap.data().days.forEach((d) => {
        (d.slots || []).forEach((s) => {
          liveGroupsMap.set(`${d.id}__${s.id}`, Array.isArray(s.culturalGroups) ? s.culturalGroups : []);
        });
      });
    }

    const mergedDays = incomingDays.map((d) => ({
      ...d,
      slots: (d.slots || []).map((s) => {
        const key = `${d.id}__${s.id}`;
        const liveGroups = liveGroupsMap.has(key)
          ? liveGroupsMap.get(key)
          : (Array.isArray(s.culturalGroups) ? s.culturalGroups : []);
        return { ...s, culturalGroups: liveGroups };
      }),
    }));

    tx.set(ref, {
      programTitle: cleanTitle || 'Schedule & Timeline',
      subtitle: cleanSub,
      projectStartDate: cleanStart,
      projectLocation: cleanLocation,
      projectTimezone: cleanTz,
      days: mergedDays,
      updatedAt: serverTimestamp(),
    });
  });
  setActiveProjectTimezone(cleanTz, cleanLocation);
}

export async function resetScheduleToTemplate() {
  const def = buildDefaultSchedule();
  await setDoc(SCHEDULE_DOC_REF(), {
    ...def,
    updatedAt: serverTimestamp(),
  });
  return def;
}

const makeGroupId = () => `cg_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;

function updateCulturalSlotInDays(days, dayId, slotId, updater) {
  let touched = false;
  const nextDays = (days || []).map((d) => {
    if (d.id !== dayId) return d;
    const nextSlots = (d.slots || []).map((s) => {
      if (s.id !== slotId) return s;
      touched = true;
      return updater(s);
    });
    return { ...d, slots: nextSlots };
  });
  return { nextDays, touched };
}

export async function createCulturalGroup({ dayId, slotId, groupName, user }) {
  const cleanName = String(groupName || '').trim().slice(0, 60);
  if (cleanName.length < 2) throw new Error('Enter a country name (at least 2 characters).');
  if (!user?.id) throw new Error('Sign in first to add a country.');

  await runTransaction(db, async (tx) => {
    const ref = SCHEDULE_DOC_REF();
    const snap = await tx.get(ref);
    const base = snap.exists() && Array.isArray(snap.data()?.days) ? snap.data() : buildDefaultSchedule();
    const { nextDays, touched } = updateCulturalSlotInDays(base.days, dayId, slotId, (s) => {
      const groups = Array.isArray(s.culturalGroups) ? s.culturalGroups : [];
      const newGroup = {
        id: makeGroupId(),
        name: cleanName,
        createdBy: user.id,
        members: [],
      };
      return { ...s, culturalGroups: [...groups, newGroup] };
    });
    if (!touched) throw new Error('Schedule slot was not found.');
    tx.set(ref, {
      programTitle: base.programTitle || 'AI and Young People',
      subtitle: base.subtitle || '',
      projectStartDate: String(base.projectStartDate || ''),
      projectLocation: String(base.projectLocation || ''),
      projectTimezone: isValidTimeZone(base.projectTimezone) ? base.projectTimezone : DEFAULT_PROJECT_TIMEZONE,
      days: nextDays,
      updatedAt: serverTimestamp(),
    });
  });
}

export async function joinCulturalGroup({ dayId, slotId, groupId, user }) {
  if (!user?.id) throw new Error('Sign in first to join a cultural evening group.');
  await runTransaction(db, async (tx) => {
    const ref = SCHEDULE_DOC_REF();
    const snap = await tx.get(ref);
    const base = snap.exists() && Array.isArray(snap.data()?.days) ? snap.data() : buildDefaultSchedule();
    const { nextDays, touched } = updateCulturalSlotInDays(base.days, dayId, slotId, (s) => {
      const groups = Array.isArray(s.culturalGroups) ? s.culturalGroups : [];
      const nextGroups = groups.map((g) => {
        if (g.id !== groupId) return g;
        const members = Array.isArray(g.members) ? g.members : [];
        if (members.some((m) => m.userId === user.id)) return g;
        return {
          ...g,
          members: [...members, { userId: user.id, userName: user.name || 'Participant', country: user.country || '' }],
        };
      });
      return { ...s, culturalGroups: nextGroups };
    });
    if (!touched) throw new Error('Schedule slot was not found.');
    tx.set(ref, {
      programTitle: base.programTitle || 'AI and Young People',
      subtitle: base.subtitle || '',
      projectStartDate: String(base.projectStartDate || ''),
      projectLocation: String(base.projectLocation || ''),
      projectTimezone: isValidTimeZone(base.projectTimezone) ? base.projectTimezone : DEFAULT_PROJECT_TIMEZONE,
      days: nextDays,
      updatedAt: serverTimestamp(),
    });
  });
}

export async function leaveCulturalGroup({ dayId, slotId, groupId, userId }) {
  if (!userId) return;
  await runTransaction(db, async (tx) => {
    const ref = SCHEDULE_DOC_REF();
    const snap = await tx.get(ref);
    const base = snap.exists() && Array.isArray(snap.data()?.days) ? snap.data() : buildDefaultSchedule();
    const { nextDays, touched } = updateCulturalSlotInDays(base.days, dayId, slotId, (s) => {
      const groups = Array.isArray(s.culturalGroups) ? s.culturalGroups : [];
      const nextGroups = groups
        .map((g) => (
          g.id === groupId
            ? { ...g, members: (g.members || []).filter((m) => m.userId !== userId) }
            : g
        ))
        .filter((g) => (g.members || []).length > 0);
      return { ...s, culturalGroups: nextGroups };
    });
    if (!touched) return;
    tx.set(ref, {
      programTitle: base.programTitle || 'AI and Young People',
      subtitle: base.subtitle || '',
      projectStartDate: String(base.projectStartDate || ''),
      projectLocation: String(base.projectLocation || ''),
      projectTimezone: isValidTimeZone(base.projectTimezone) ? base.projectTimezone : DEFAULT_PROJECT_TIMEZONE,
      days: nextDays,
      updatedAt: serverTimestamp(),
    });
  });
}

export async function removeCulturalGroup({ dayId, slotId, groupId }) {
  await runTransaction(db, async (tx) => {
    const ref = SCHEDULE_DOC_REF();
    const snap = await tx.get(ref);
    if (!snap.exists()) return;
    const base = snap.data();
    const { nextDays, touched } = updateCulturalSlotInDays(base.days || [], dayId, slotId, (s) => ({
      ...s,
      culturalGroups: (s.culturalGroups || []).filter((g) => g.id !== groupId),
    }));
    if (!touched) return;
    tx.set(ref, {
      programTitle: base.programTitle || 'AI and Young People',
      subtitle: base.subtitle || '',
      projectStartDate: String(base.projectStartDate || ''),
      projectLocation: String(base.projectLocation || ''),
      projectTimezone: isValidTimeZone(base.projectTimezone) ? base.projectTimezone : DEFAULT_PROJECT_TIMEZONE,
      days: nextDays,
      updatedAt: serverTimestamp(),
    });
  });
}

/* ---------- Activity Attendance Roll Call & Self Check-In ----------
   Stored in `settings/scheduleAttendance` -> { slots: { [`${dayId}__${slotId}`]: { [userId]: { status, rewarded, pts, coins, updatedAtMs } } } }
   Idempotently awards Hub PTS + Outfit Coins (10x) on first 'present' check-in for each slot! */
export const scheduleSlotKey = (dayId, slotId) => `${dayId}__${slotId}`;

export function subscribeScheduleAttendance(cb, onErr = noop) {
  return onSnapshot(
    ATTENDANCE_DOC_REF(),
    (snap) => {
      const data = snap.exists() ? snap.data() : {};
      cb(data?.slots && typeof data.slots === 'object' ? data.slots : {});
    },
    onErr,
  );
}

export async function markSlotAttendance({
  dayId,
  dayLabel = '',
  slotId,
  slotTitle = 'Activity',
  userId,
  status, // 'present' | 'late' | 'absent' | null
  pts = 10,
  coins = null,
}) {
  if (!dayId || !slotId || !userId) return { rewardedNow: false };
  const key = scheduleSlotKey(dayId, slotId);
  const cleanPts = Math.max(0, Math.round(Number(pts) || 0));
  const cleanCoins = coinsForPoints(cleanPts, coins);

  return runTransaction(db, async (tx) => {
    const aRef = ATTENDANCE_DOC_REF();
    const uRef = doc(db, 'users', userId);
    const sRef = s2048DocRef(userId);
    const [aSnap, uSnap, sSnap] = await Promise.all([
      tx.get(aRef),
      tx.get(uRef),
      status === 'present' ? tx.get(sRef) : null,
    ]);

    const slots = aSnap.exists() && aSnap.data()?.slots && typeof aSnap.data().slots === 'object'
      ? { ...aSnap.data().slots }
      : {};
    const slotMap = slots[key] && typeof slots[key] === 'object' ? { ...slots[key] } : {};
    const prevRec = slotMap[userId] || null;
    const alreadyRewarded = Boolean(prevRec?.rewarded);

    let rewardedNow = false;
    if (!status) {
      if (alreadyRewarded) {
        slotMap[userId] = { ...prevRec, status: null, updatedAtMs: Date.now() };
      } else {
        delete slotMap[userId];
      }
    } else {
      const shouldReward = status === 'present' && !alreadyRewarded && (cleanPts > 0 || cleanCoins > 0) && uSnap.exists();
      if (shouldReward) {
        tx.update(uRef, buildUserRewardPatch(uSnap.data(), sSnap, cleanPts, cleanCoins));
        tx.set(doc(collection(db, 'pointsLog')), {
          userId,
          delta: cleanPts,
          ...(cleanCoins > 0 ? { coinsDelta: cleanCoins } : {}),
          reason: `✓ Attendance: ${dayLabel ? `${dayLabel} · ` : ''}${slotTitle}`,
          createdAt: serverTimestamp(),
        });
        if (!uSnap.data()?.isDemo && cleanPts > 0) {
          tx.set(doc(collection(db, 'pointNotices')), {
            userId,
            kind: 'admin',
            amount: cleanPts,
            ...(cleanCoins > 0 ? { coinsDelta: cleanCoins } : {}),
            title: `Attendance reward +${cleanPts} PTS`,
            comment: `${dayLabel ? `${dayLabel} · ` : ''}${slotTitle}`,
            seen: false,
            createdAt: serverTimestamp(),
          });
        }
        rewardedNow = true;
      }
      slotMap[userId] = {
        status,
        rewarded: alreadyRewarded || rewardedNow,
        pts: alreadyRewarded ? (prevRec?.pts || cleanPts) : (rewardedNow ? cleanPts : 0),
        coins: alreadyRewarded ? (prevRec?.coins || cleanCoins) : (rewardedNow ? cleanCoins : 0),
        updatedAtMs: Date.now(),
      };
    }

    slots[key] = slotMap;
    tx.set(aRef, { slots, updatedAt: serverTimestamp() }, { merge: true });
    return { rewardedNow, pts: rewardedNow ? cleanPts : 0, coins: rewardedNow ? cleanCoins : 0 };
  });
}

export async function markSlotAttendanceBatch({
  dayId,
  dayLabel = '',
  slotId,
  slotTitle = 'Activity',
  userIds = [],
  pts = 10,
  coins = null,
}) {
  const uniqueIds = [...new Set((userIds || []).filter(Boolean))];
  if (!dayId || !slotId || !uniqueIds.length) return { count: 0 };
  const key = scheduleSlotKey(dayId, slotId);
  const cleanPts = Math.max(0, Math.round(Number(pts) || 0));
  const cleanCoins = coinsForPoints(cleanPts, coins);
  let newlyRewarded = 0;

  for (let i = 0; i < uniqueIds.length; i += 25) {
    const chunk = uniqueIds.slice(i, i + 25);
    await runTransaction(db, async (tx) => {
      const aRef = ATTENDANCE_DOC_REF();
      const [aSnap, uSnaps, sSnaps] = await Promise.all([
        tx.get(aRef),
        Promise.all(chunk.map((uid) => tx.get(doc(db, 'users', uid)))),
        Promise.all(chunk.map((uid) => tx.get(s2048DocRef(uid)))),
      ]);

      const slots = aSnap.exists() && aSnap.data()?.slots && typeof aSnap.data().slots === 'object'
        ? { ...aSnap.data().slots }
        : {};
      const slotMap = slots[key] && typeof slots[key] === 'object' ? { ...slots[key] } : {};

      chunk.forEach((uid, idx) => {
        const prevRec = slotMap[uid] || null;
        if (prevRec?.status === 'present') return;
        const uSnap = uSnaps[idx];
        const sSnap = sSnaps[idx];
        const alreadyRewarded = Boolean(prevRec?.rewarded);
        let rewardedNow = false;
        if (!alreadyRewarded && (cleanPts > 0 || cleanCoins > 0) && uSnap?.exists()) {
          tx.update(doc(db, 'users', uid), buildUserRewardPatch(uSnap.data(), sSnap, cleanPts, cleanCoins));
          tx.set(doc(collection(db, 'pointsLog')), {
            userId: uid,
            delta: cleanPts,
            ...(cleanCoins > 0 ? { coinsDelta: cleanCoins } : {}),
            reason: `✓ Attendance: ${dayLabel ? `${dayLabel} · ` : ''}${slotTitle}`,
            createdAt: serverTimestamp(),
          });
          if (!uSnap.data()?.isDemo && cleanPts > 0) {
            tx.set(doc(collection(db, 'pointNotices')), {
              userId: uid,
              kind: 'admin',
              amount: cleanPts,
              ...(cleanCoins > 0 ? { coinsDelta: cleanCoins } : {}),
              title: `Attendance reward +${cleanPts} PTS`,
              comment: `${dayLabel ? `${dayLabel} · ` : ''}${slotTitle}`,
              seen: false,
              createdAt: serverTimestamp(),
            });
          }
          rewardedNow = true;
          newlyRewarded += 1;
        }
        slotMap[uid] = {
          status: 'present',
          rewarded: alreadyRewarded || rewardedNow,
          pts: alreadyRewarded ? (prevRec?.pts || cleanPts) : (rewardedNow ? cleanPts : 0),
          coins: alreadyRewarded ? (prevRec?.coins || cleanCoins) : (rewardedNow ? cleanCoins : 0),
          updatedAtMs: Date.now(),
        };
      });

      slots[key] = slotMap;
      tx.set(aRef, { slots, updatedAt: serverTimestamp() }, { merge: true });
    });
  }

  return { count: newlyRewarded };
}

export async function selfCheckInSlot({ dayId, dayLabel = '', slotId, slotTitle = '', code, user }) {
  if (!user?.id) throw new Error('Sign in first to check in.');
  const entered = String(code || '').trim().toUpperCase();
  if (!entered) throw new Error('Enter the check-in code from your organizer.');
  const key = scheduleSlotKey(dayId, slotId);

  return runTransaction(db, async (tx) => {
    const schedRef = SCHEDULE_DOC_REF();
    const aRef = ATTENDANCE_DOC_REF();
    const uRef = doc(db, 'users', user.id);
    const sRef = s2048DocRef(user.id);
    const [schedSnap, aSnap, uSnap, sSnap] = await Promise.all([
      tx.get(schedRef),
      tx.get(aRef),
      tx.get(uRef),
      tx.get(sRef),
    ]);

    const days = schedSnap.exists() && Array.isArray(schedSnap.data()?.days)
      ? schedSnap.data().days
      : buildDefaultSchedule().days;
    const foundDay = days.find((d) => d.id === dayId);
    const foundSlot = foundDay?.slots?.find((s) => s.id === slotId);
    if (!foundSlot || !foundSlot.attendanceEnabled) {
      throw new Error('Attendance check-in is not open for this activity.');
    }
    const expectedCode = String(foundSlot.checkInCode || '').trim().toUpperCase();
    if (!expectedCode) {
      throw new Error('Self check-in code is not active — ask an organizer to mark you on the roll call.');
    }
    if (entered !== expectedCode) {
      throw new Error('Wrong check-in code. Double-check with the organizer in the room.');
    }

    const slots = aSnap.exists() && aSnap.data()?.slots && typeof aSnap.data().slots === 'object'
      ? { ...aSnap.data().slots }
      : {};
    const slotMap = slots[key] && typeof slots[key] === 'object' ? { ...slots[key] } : {};
    const prevRec = slotMap[user.id] || null;
    if (prevRec?.status === 'present') {
      throw new Error('You are already checked in for this activity!');
    }

    const pts = Math.max(0, Math.round(Number(foundSlot.attendancePts) || 0));
    const coins = coinsForPoints(pts);
    const alreadyRewarded = Boolean(prevRec?.rewarded);
    let rewardedNow = false;
    if (!alreadyRewarded && (pts > 0 || coins > 0) && uSnap.exists()) {
      tx.update(uRef, buildUserRewardPatch(uSnap.data(), sSnap, pts, coins));
      tx.set(doc(collection(db, 'pointsLog')), {
        userId: user.id,
        delta: pts,
        ...(coins > 0 ? { coinsDelta: coins } : {}),
        reason: `✓ Check-in: ${dayLabel || foundDay?.dayLabel || ''} · ${slotTitle || foundSlot.title}`.trim(),
        createdAt: serverTimestamp(),
      });
      rewardedNow = true;
    }

    slotMap[user.id] = {
      status: 'present',
      rewarded: alreadyRewarded || rewardedNow,
      pts: alreadyRewarded ? (prevRec?.pts || pts) : (rewardedNow ? pts : 0),
      coins: alreadyRewarded ? (prevRec?.coins || coins) : (rewardedNow ? coins : 0),
      updatedAtMs: Date.now(),
    };
    slots[key] = slotMap;
    tx.set(aRef, { slots, updatedAt: serverTimestamp() }, { merge: true });
    return { rewardedNow, pts: rewardedNow ? pts : 0, coins: rewardedNow ? coins : 0 };
  });
}

