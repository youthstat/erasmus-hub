import { ERASMUS_STICKERS } from '../assets/erasmus/index.js';
import { HUB_STICKERS } from '../assets/stickers/index.js';
import { CUSTOM_STICKERS } from '../assets/custom_stickers/index.js';
import { MOUSE_STICKERS } from '../assets/mouse_stickers/index.js';
import { V2_STICKERS } from '../assets/v2_stickers/index.js';
import { DEAL_STICKERS } from '../assets/deal_stickers/index.js';
import { SPRITES } from '../components/mascot/sprites.js';
import kawaiiDragon from '../assets/costumes/kawaii_dragon.webp';

export const DEFAULT_HIDDEN_IDS = [
  'secret-friend',
  'secret-deal',
  'killer-game',
  'crocodile',
  'mouse-run',
  'oscar',
  'punishment',
  'gossips',
  'erasmus-plus',
  'daily-voting',
  'games',
  'mouse-avatar',
  'media',
];

export const DEFAULT_WHEEL_PREFS = {
  hiddenIds: DEFAULT_HIDDEN_IDS,
  orderIds: [],
  prioritizeTasks: true,
  showAlertsButton: true,
  livePopups: true,
};

export function loadWheelPrefs(accountId) {
  try {
    const raw = localStorage.getItem(`hub_wheel_prefs_v2_${accountId || 'guest'}`);
    if (!raw) return { ...DEFAULT_WHEEL_PREFS, hiddenIds: [...DEFAULT_HIDDEN_IDS] };
    const parsed = JSON.parse(raw);
    return {
      hiddenIds: Array.isArray(parsed.hiddenIds) ? parsed.hiddenIds : [...DEFAULT_HIDDEN_IDS],
      orderIds: Array.isArray(parsed.orderIds) ? parsed.orderIds : [],
      prioritizeTasks: typeof parsed.prioritizeTasks === 'boolean' ? parsed.prioritizeTasks : true,
      showAlertsButton: typeof parsed.showAlertsButton === 'boolean' ? parsed.showAlertsButton : true,
      livePopups: typeof parsed.livePopups === 'boolean' ? parsed.livePopups : true,
    };
  } catch {
    return { ...DEFAULT_WHEEL_PREFS, hiddenIds: [...DEFAULT_HIDDEN_IDS] };
  }
}

export function saveWheelPrefs(accountId, prefs) {
  try {
    localStorage.setItem(`hub_wheel_prefs_v2_${accountId || 'guest'}`, JSON.stringify(prefs));
  } catch {
    /* ignore storage failures */
  }
}

// Core default 7 tabs appear first; everything else is hidden until the participant enables it
export const WHEEL_ITEM_CATALOG = [
  { id: 'home', label: 'Home', icon: 'house', to: '/' },
  { id: 'missions', label: 'Missions', img: ERASMUS_STICKERS.coin, action: 'missions' },
  { id: 'leaderboard', label: 'Leaderboard', img: V2_STICKERS.mousePodium, to: '/leaderboard' },
  { id: 'alerts', label: 'Alerts', img: V2_STICKERS.uiBell, action: 'notifications' },
  { id: 'ask', label: 'Help', img: V2_STICKERS.mouseAlert, to: '/ask', gate: 'ask' },
  { id: 'schedule', label: 'Schedule', img: V2_STICKERS.mouseCalendar, to: '/schedule', gate: 'schedule' },
  { id: 'reflection', label: 'Reflection', img: V2_STICKERS.mouseHeart, to: '/reflection', gate: 'reflection' },
  { id: 'daily-voting', label: 'Voting', img: CUSTOM_STICKERS.dailyVoting, to: '/daily-voting', gate: 'daily-voting' },
  { id: 'secret-friend', label: 'Secret Friend', img: V2_STICKERS.mouseGift, to: '/secret-friend', gate: 'secret-friend' },
  { id: 'secret-deal', label: 'Secret Deal', img: DEAL_STICKERS.look, to: '/secret-deal', gate: 'secret-deal' },
  { id: 'killer-game', label: 'Killer', img: MOUSE_STICKERS.mouseSkull, to: '/killer-game', gate: 'killer-game' },
  { id: 'crocodile', label: 'Crocodile', img: kawaiiDragon, to: '/crocodile', gate: 'crocodile' },
  { id: 'mouse-run', label: '2048', img: SPRITES.play2048_1.src, to: '/mouse-run', gate: 'mouse-run' },
  { id: 'oscar', label: 'Oscar', img: V2_STICKERS.mouseClapper, to: '/oscar', gate: 'oscar' },
  { id: 'punishment', label: 'Punishment', img: V2_STICKERS.mouseBox, to: '/punishment', gate: 'punishment' },
  { id: 'gossips', label: 'Gossips', img: V2_STICKERS.mouseMegaphone, to: '/gossips', gate: 'gossips' },
  { id: 'erasmus-plus', label: 'Erasmus+', img: HUB_STICKERS.erasmusBadge, to: '/erasmus-plus', gate: 'erasmus-plus' },
  { id: 'games', label: 'Games', img: SPRITES.play2048_1.src, to: '/games' },
  { id: 'mouse-avatar', label: 'My Mouse', img: HUB_STICKERS.wardrobeBanner, to: '/mouse-avatar' },
  { id: 'media', label: 'Photos', img: V2_STICKERS.uiCamera, action: 'media' },
];

export function buildOrderedWheelCatalog({ isAdmin, homeReady, homeHidden, wheelPrefs }) {
  const vis = (gate) => !gate || isAdmin || (homeReady && !homeHidden?.[gate]);
  const available = WHEEL_ITEM_CATALOG.filter((item) => vis(item.gate));

  const customOrder = Array.isArray(wheelPrefs?.orderIds) ? wheelPrefs.orderIds : [];
  if (!customOrder.length) return available;

  const orderMap = new Map(customOrder.map((id, idx) => [id, idx]));
  return [...available].sort((a, b) => {
    const ia = orderMap.has(a.id) ? orderMap.get(a.id) : 999;
    const ib = orderMap.has(b.id) ? orderMap.get(b.id) : 999;
    if (ia !== ib) return ia - ib;
    return available.indexOf(a) - available.indexOf(b);
  });
}
