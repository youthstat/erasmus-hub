/* =====================================================================================================
   ЄДИНИЙ ФАЙЛ НАЛАШТУВАНЬ — усе, що може змінюватися, змінюйте тільки тут.
   (паролі, контакти, посилання, розклад сесій, правила, тексти, бали). Після змін: збережіть і задеплойте.
   ===================================================================================================== */
import { HUB_STICKERS } from '../assets/stickers/index.js';
import { MOUSE_STICKERS } from '../assets/mouse_stickers/index.js';
import { V2_STICKERS } from '../assets/v2_stickers/index.js';

/* ---------- Паролі та посилання ---------- */
export const ADMIN_PASSWORD = '1234';                           // пароль адміністратора
export const SF_ADMIN_PASSWORD = 'лариска';                     // додатковий пароль для перегляду та редагування Secret Friend (у Діани)
export const SF_SINGLE_VIEW_PASSWORD = '1';                     // пароль для перегляду лише одного імені в Secret Friend
export const PADLET_URL = 'https://padlet.com/auth/login';      // посилання на Padlet (Daily reflection)
export const MEDIA_UPLOAD_URL = '';                             // посилання на папку для завантаження фото та відео
export const REFLECTION_POINTS_PER_DAY = 25;                    // скільки балів щодня отримує кожен учасник команди за рефлексію
export const REFLECTION_PROMPTS = [
  'Add a picture of your family.',
  'How do you feel right now?',
  'What has been the best of the day?',
  'What did you learn?',
  'What could make this experience more meaningful?',
  'Describe the day with emojis',
];

/* ---------- Контакти організаторів (сторінка "Ask the Team") ---------- */
export const CONTACTS = {
  dutyName: 'Duty coordinator (24/7)',   // хто відповідає / черговий координатор
  dutyPhone: '',                         // номер телефону чергового
  telegram: '',                          // Telegram / WhatsApp чергового
  medicalRoom: 'Room 101 (1st floor)',   // медпункт / аптечка
  emergencyNumber: '112',                // єдиний номер екстрених служб
  infoDesk: 'Info desk in the central hall',
};
export const ADMIN_NOTIFY_EMAIL = 'demianets20@gmail.com'; // пошта для сповіщень про звернення "Ask the Team"
export const TELEGRAM_BOT_TOKEN = '';                      // токен Telegram-бота (можна вписати тут або в Адмінці → Help Desk)
export const TELEGRAM_CHAT_ID = '';                        // ID чату або групи Telegram для сповіщень
export const HELP_NOTIFY_WEBHOOK_URL = '';                 // або URL Google Apps Script / Cloudflare Worker, можна також вставити в адмінці
export const RESET_EMAIL_WEBHOOK_URL = 'https://script.google.com/macros/s/AKfycbzRIWNbjQw5cyGjHhaBt-gTw4FDwUM6A0PLxX3N6_TJjossIMauhlOwORG8Ix8Oni8rrA/exec'; // URL скрипта для листів скидання пароля HUB FOR YOUTH

/* ---------- Rattie Patty (мишка) ---------- */
export const GOSSIP_POINTS = 5;          // балів за один госіп
export const GOSSIP_MIN_WORDS = 4;       // мінімум слів (більше трьох = 4+)
export const MAX_GOSSIP_LENGTH = 500;    // максимум символів

export const TELEGRAM_ALERT_SCREENS = [
  {
    id: 'facilitator_help',
    label: 'Facilitator Help',
    screen: 'Ask the Team → Facilitator Help',
    description: 'When a participant requests a facilitator at their location.',
    sticker: V2_STICKERS.uiChatQuestion,
  },
  {
    id: 'help_ticket',
    label: 'Ask the Team (Help Desk)',
    screen: 'Ask the Team → Other Categories',
    description: 'Medical, room, conflict, absence, travel, or general questions.',
    sticker: V2_STICKERS.mouseAlert,
  },
  {
    id: 'mission_submission',
    label: 'Missions & Challenges',
    screen: 'Home Missions / Schedule / Mouse Challenge',
    description: 'When a participant submits a mission or activity challenge for approval.',
    sticker: V2_STICKERS.mouseTarget,
  },
  {
    id: 'heist_pending',
    label: 'Rattie Heists',
    screen: 'Rattie Heists Page',
    description: 'When a participant submits a heist steal request for review.',
    sticker: MOUSE_STICKERS.mouseThief,
  },
  {
    id: 'secret_deal',
    label: "Rattie's Secret Deal",
    screen: 'Secret Deal Page',
    description: 'Proposals/dares to Organizers, proof notes, or reported deals.',
    sticker: V2_STICKERS.uiHandshake,
  },
  {
    id: 'reflection_submitted',
    label: 'Daily Reflection',
    screen: 'Daily Reflection Page',
    description: 'When a team marks today’s reflection as completed.',
    sticker: V2_STICKERS.mouseHeart,
  },
  {
    id: 'password_reset_request',
    label: 'Password Reset Requests',
    screen: 'Account Sign-in Modal',
    description: 'When a participant asks for admin password reset unlock.',
    sticker: V2_STICKERS.uiLock,
  },
  {
    id: 'admin_digest',
    label: 'Admin Report & Gossips',
    screen: 'Rattie "-" Digest Command',
    description: 'Summary report of pending reviews and gossip dump triggered via "-".',
    sticker: V2_STICKERS.mouseChat,
  },
];

export const DEFAULT_TELEGRAM_SCREENS = Object.fromEntries(
  TELEGRAM_ALERT_SCREENS.map((s) => [s.id, true]),
);

/* Категорії звернень. kind: 'absence' = окрема форма "запізнитись / відсутній на сесії"; kind: 'facilitator' = виклик фасилітатора; решта мають однакові поля */
export const HELP_CATEGORIES = [
  { id: 'facilitator', icon: '🙋', sticker: V2_STICKERS.uiChatQuestion, glyph: HUB_STICKERS.iconChat, shortTitle: 'Facilitator', title: 'Facilitator Help', kind: 'facilitator', hint: 'Not sure how a task, mission, or game works? Write where you are right now and a facilitator will come help you.' },
  { id: 'absence',  icon: '🏃', sticker: HUB_STICKERS.helpAbsence, glyph: HUB_STICKERS.iconAlarm, shortTitle: 'Absence', title: 'Late / absent notice', kind: 'absence', hint: 'Tell the organizers that you will be late or absent and why. Write in the comment anything they should know.' },
  { id: 'medical',  icon: '🏥', sticker: HUB_STICKERS.helpMedical, glyph: HUB_STICKERS.iconHeart, shortTitle: 'Medical', title: 'Medical & wellbeing', hint: 'Symptoms, medication, first aid. In an emergency call the number on the right first.' },
  { id: 'room',     icon: '🏠', sticker: HUB_STICKERS.helpRoom, glyph: HUB_STICKERS.iconBed, shortTitle: 'Room', title: 'Accommodation & room', hint: 'Lost key, heating, noise, linen, Wi-Fi in the room.' },
  { id: 'conflict', icon: '🛡️', sticker: HUB_STICKERS.helpConflict, glyph: HUB_STICKERS.iconShield, shortTitle: 'Conflict', title: 'Conflict & safeguarding', hint: 'Any uncomfortable or unsafe situation. You can stay anonymous.' },
  { id: 'mental',   icon: '🧠', sticker: HUB_STICKERS.helpMental, glyph: HUB_STICKERS.iconHeart, shortTitle: 'Mental', title: 'Mental & emotional support', hint: 'Stress, homesickness, burnout. A facilitator will talk to you privately.' },
  { id: 'food',     icon: '🍽️', sticker: HUB_STICKERS.helpFood, glyph: HUB_STICKERS.iconFood, shortTitle: 'Food', title: 'Food & allergies', hint: 'Dietary restrictions, allergies, meal problems.' },
  { id: 'logistics', icon: '📄', sticker: HUB_STICKERS.helpLogistics, glyph: HUB_STICKERS.iconPassport, shortTitle: 'Travel', title: 'Logistics, passport & travel', hint: 'Tickets, transfers, documents, schedule changes.' },
  { id: 'other',    icon: '💬', sticker: HUB_STICKERS.helpOther, glyph: HUB_STICKERS.iconChat, shortTitle: 'Other', title: 'Other question', hint: 'Anything else for the organizers and facilitators.' },
];
export const PRIORITIES = [
  { id: 'normal', label: 'Normal' },
  { id: 'urgent', label: 'Urgent (today / before the next session)' },
  { id: 'emergency', label: 'Emergency (immediately)' },
];
export const COMMON_RESOLUTIONS = [
  'Lost room key or participant badge',
  'Unable to attend a session / illness notice',
  'Medication or temperature check',
  'Interpersonal / team conflict resolution',
  'Schedule, travel tickets or meal adjustments',
];

/* ---------- Oscar Night ---------- */
export const MAX_TEAM_SIZE = 6;          // максимум людей у команді
export const OSCAR_STAGES = [            // етапи вечора (сторінка Oscar Night)
  { title: 'Squad formation', text: 'Create your film crew: title, director and up to 6 members.' },
  { title: 'Secret topic draw', text: 'Receive the mandatory constraints: a prop, a spoken keyphrase and a genre.' },
  { title: 'Shooting & editing sprint', text: 'Shoot across campus and render the final MP4. Finish before the screening.' },
  { title: 'Red carpet premiere', text: 'All films are screened in the auditorium. Before it, send your crew to the voting.' },
  { title: 'Voting & awards ceremony', text: 'Everybody votes once. The winners are announced live.' },
];
export const OSCAR_PRIZES = [
  { label: 'Grand jury prize', value: '+1,000 PTS', note: 'Best Movie' },
  { label: 'Category winners', value: '+400 PTS', note: 'Acting / sound / camera…' },
  { label: 'Official selection', value: '+150 PTS', note: 'All validated entries' },
];
/* Питання голосування за замовчуванням (адмін може змінювати їх в Admin panel → Oscar Night).
   target: 'person' = учасники команд, яких висунули  ·  'film' = фільм (команда)  ·  'text' = вільний текст.
   required: чи обов'язкове для відправки бюлетеня. */
export const OSCAR_QUESTIONS = [
  { id: 'sound',    title: 'Best sound',      text: 'Score, mixing, dialogue clarity and foley.', target: 'person', required: true },
  { id: 'camera',   title: 'Best camera',     text: 'Cinematography, framing, lighting.', target: 'person', required: true },
  { id: 'director', title: 'Best director',   text: 'Vision, cast coordination, pacing.', target: 'person', required: true },
  { id: 'creative', title: 'Most creative',   text: 'Original concept, bold experiments, inventive set design.', target: 'film', required: true },
  { id: 'actor',    title: 'Best actor',      text: 'Outstanding male lead or ensemble performance.', target: 'person', required: true },
  { id: 'actress',  title: 'Best actress',    text: 'Outstanding female lead or ensemble performance.', target: 'person', required: true },
  { id: 'movie',    title: 'Best movie',      text: 'The best film of the festival.', target: 'film', required: true },
  { id: 'script',   title: 'Best screenplay & storytelling', text: 'Narrative arc, dialogue, emotional payoff.', target: 'film', required: true },
  { id: 'editing',  title: 'Best editing & pacing', text: 'Rhythm, cuts and transitions.', target: 'film', required: true },
  { id: 'meme',     title: 'Funniest moment / meme', text: 'Describe the shot, blooper or quote that made the room laugh.', target: 'text', required: false },
  { id: 'praise',   title: 'Personal praise (optional)', text: 'A kind word for a team or a person.', target: 'text', required: false },
];
export const OSCAR_THANKS = 'Thank you for filling in the form! Your vote has been recorded.';

/* ---------- Головна сторінка ---------- */
export const HOME_MARQUEE_TOP = ['PROTOCOL V2.4 ONLINE', 'ALL-HANDS LIVE TRANSMISSION', 'DISPATCH SIGNALS ONLY'];
export const HOME_MARQUEE_BOTTOM = ['TERMINAL ACTIVE', 'NEXT SECRET GATHERING: ANNOUNCED SOON', 'BRING PHYSICAL BADGES'];

/* ---------- Punishment box ---------- */
export const PUNISHMENT_COST = 4;          // скільки балів віднімається за кожен витягнутий панішмент
export const PUNISHMENT_REWARD = 3;        // скільки балів додається за кожен написаний панішмент
export const PUNISHMENT_DAILY_LIMIT = 5;   // скільки панішментів одна людина може написати за день
export const PUNISHMENT_MIN_LENGTH = 5;    // мінімум символів
export const PUNISHMENT_MAX_LENGTH = 200;  // максимум символів

/* ---------- Що показується учасникам на головному екрані (Admin panel → Home screen) ---------- */
/* ---------- Rattie Run (гра-бігалка) ---------- */
export const MOUSERUN_POINTS_PER_STAR = 1;     // скільки балів дає одна зірочка при обміні після пройденого рівня
export const MOUSERUN_GAMEOVER_RATE = 0.5;     // якщо життя закінчились — обмін за зниженим курсом (0.5 = половина)
export const MOUSERUN_DAILY_CAP = 30;          // максимум балів на людину за день з цієї гри

export const HOME_SECTIONS = [
  { id: 'missions', title: 'Missions', kind: 'block' },
  { id: 'ranking', title: 'Leaderboard (list of participants)', kind: 'block' },
  { id: 'schedule', title: 'Schedule & timeline', kind: 'card' },
  { id: 'secret-friend', title: 'Secret friend', kind: 'card' },
  { id: 'killer-game', title: 'Killer game', kind: 'card' },
  { id: 'oscar', title: 'Oscar Night', kind: 'card' },
  { id: 'punishment', title: 'Punishment box', kind: 'card' },
  { id: 'mouse-run', title: 'Rattie 2048 (game)', kind: 'card' },
  { id: 'ask', title: 'Ask the Team', kind: 'card' },
  { id: 'gossips', title: 'Gossip board', kind: 'card' },
  { id: 'reflection', title: 'Daily reflection', kind: 'card' },
  { id: 'crocodile', title: 'Crocodile (charades game)', kind: 'card' },
  { id: 'erasmus-plus', title: 'Erasmus+ (competence games)', kind: 'card' },
  { id: 'daily-voting', title: 'Daily voting (anonymous awards)', kind: 'card' },
];

/* ---------- Secret friend chat ---------- */
export const SF_DAILY_QUESTIONS = 5;     // скільки повідомлень за день сікрет френд може надіслати тому, кому дарує
export const SF_WARD_DAILY_MESSAGES = 5; // скільки повідомлень за день учасник може надіслати своєму сікрет френду першим
export const SF_QUESTION_MAX = 200;
export const SF_ANSWER_MAX = 300;

/* ---------- Killer game: історія вбивства ---------- */
export const KILL_STORY_MAX = 300;
export const KILL_MOODS = [
  { id: 'easy', label: 'Easy peasy', sticker: MOUSE_STICKERS.mouseHeadCool },
  { id: 'tricky', label: 'Tricky', sticker: MOUSE_STICKERS.mouseHeadThink },
  { id: 'hard', label: 'Super hard', sticker: MOUSE_STICKERS.mouseHeadSweat },
  { id: 'funny', label: 'Hilarious', sticker: MOUSE_STICKERS.mouseHeadLaugh },
];

/* ---------- Secret friend: profile (all fields optional, photo optional) ---------- */
export const SF_PROFILE_BONUS = 30;     // одноразово за детально заповнений профіль
export const SF_PROFILE_MIN = 15;       // скільки символів у кожному текстовому полі вважається «детально»
export const SF_PROFILE_MAX = 300;
export const SF_PROFILE_FIELDS = [
  { id: 'drinks', sticker: V2_STICKERS.mouseCoffee, title: 'Favourite drinks, sweets & snacks', ph: 'Earl Grey tea, dark chocolate, sour gummies…' },
  { id: 'hobbies', sticker: V2_STICKERS.uiHeadphones, title: 'Hobbies, music & vibe', ph: 'Film photography, indie playlists, board games, hiking…' },
  { id: 'wishlist', sticker: V2_STICKERS.uiGift, title: 'Small joys & wishlist', ph: 'A postcard from your hometown, cozy socks, stickers, a handwritten note…' },
  { id: 'allergies', sticker: V2_STICKERS.uiWarning, title: 'Allergies & things I do not like', ph: 'No nuts, vegetarian, no coffee, no loud surprises…', danger: true },
];

/* ---------- Авторські права та бренд ---------- */
export const COPYRIGHT = {
  year: 2026,
  owner: 'Diana Demianets',
  email: 'demianets20@gmail.com',
};

export const SITE_BRAND = {
  name: 'HUB FOR YOUTH',
  teamSignature: 'HUB FOR YOUTH Team',
  developerEmail: 'demianets20@gmail.com',
  publicUrl: 'https://youthstat.github.io/erasmus-hub/',
};
