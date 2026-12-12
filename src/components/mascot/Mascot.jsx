import { useEffect, useReducer, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useApp } from '../../context/AppContext.jsx';
import { SPRITES } from './sprites.js';
import { countWords, pts } from '../../firebase/services.js';
import { GOSSIP_POINTS, GOSSIP_MIN_WORDS, MAX_GOSSIP_LENGTH } from '../../config/settings.js';
import { fileToCover } from '../../utils/image.js';
import { countryOf } from '../../hooks/useGame.js';
import { formatScore } from '../../utils/format.js';
import { getKyivParts } from '../../utils/kyivTime.js';
import { MOUSE_CHALLENGE_PTS } from '../../firebase/mouseChallenges.js';
import { computeDailyStealUsed, HEIST_DAILY_CAP } from '../../firebase/rattie.js';
import { RATTIE_STICKERS } from '../../assets/rattie_stickers/index.js';
import { DEAL_STICKERS } from '../../assets/deal_stickers/index.js';
import { normalizeUrl, safeHttpUrl } from '../../utils/mission.js';

/*
  Rattie Patty lives ON the page. She climbs onto the blocks (boxes, cards), sits and sleeps on them,
  nibbles a corner, hides behind a block (only her head sticks out above its edge) and peeks in from the
  screen edge. From time to time she says "Don't click me!" (of course, everybody clicks).

  Depending on the page she wears a matching outfit/props:
  - /punishment      -> guilty sign
  - /secret-friend*  -> gift box
  - /killer-game     -> mafia suit & fedora
  - /oscar*          -> golden Oscar statuette
  And inside her talk panel she offers deals: Gossip (+5 pts), Gift points (to someone from your own stash),
  Steal points (complete an admin heist task + attach photo proof -> sent for admin approval), or Mouse Challenge.
*/
const S = 0.38;                                  // sprite scale (small mouse)
const BOX_W = 54, BOX_H = 50, EDGE_W = 30;       // fixed box she lives in, so the position does not jump between poses
const RUN = ['run1', 'jump', 'run2', 'jump'];
const WARNING = "Don't click me! 🙈";

const JOKES_GENERAL = [
  'Why did the mouse bring a ladder to the snack table? Because the cheese was on a higher tier! 🧀',
  'Careful — I have tiny paws, big ears, and zero impulse control. 👂✨',
];

const JOKES_PAGE = {
  punishment: [
    'Who, me? Guilty of eating all the festival cookies? Never! 🍪👀',
    'Look at this sign… I promise I was framed by a very suspicious pigeon! 🪧🐭',
  ],
  gift: [
    'Secret Friend mode activated! My wrapping skills are 90% tape and 10% luck. 🎁',
    'I hid a gift so well once even I forgot where it was. Happy hunting! 🎀',
  ],
  mafia: [
    'Keep your friends close, and your Secret Weapon closer… capiche? 🕶️🎩',
    'Don’t worry, I’m a certified mouse-fioso. Zero violence, 100% drama! 🕵️',
  ],
  oscar: [
    'And the Oscar for Best Dramatic Cheese-Eating goes to… ME! 🏆✨',
    'I’m ready for my close-up! Just don’t film my tail, it gets stage fright. 🎬',
  ],
  schedule: [
    'Tick-tock! ⌚ Checking my tiny watch so we don’t miss the next session!',
    'Am I early or fashionably late? Let’s check the timeline! ⏰🐭',
  ],
  game2048: [
    'Just one more swipe… I’m SO close to the 2048 tile! 🎮✨',
    'My paws are warmed up and ready to beat the leaderboard! ⌨️🐭',
  ],
  gossip: [
    'I want more gossip! Tell me everything — my notebook is ready! 📝🤫',
    'Ooh, juicy whispers! Keep ’em coming, nobody will ever know it was you! 💋',
  ],
  reflect: [
    'Taking a quiet moment to reflect on today’s memories… 🌱🪞',
    'Mirror, mirror on the wall, who had the best Erasmus+ day of all? ✨',
  ],
  crocodile: [
    'Zero talking, maximum dramatic waving! Even a dragon mouse can mime a pizza! 🐉🍕',
    'Gestures only! Don’t worry, my tail won’t give away the secret word! 🤫🐊',
  ],
  secretDeal: [
    'Shhh… cloak on, cards ready! Got a secret deal to pitch today? 🃏🖤',
    'No risk until you both agree — let’s make an offer nobody can resist! 🤝✨',
  ],
  voting: [
    'Every ballot counts! Drop your pick into the box — 100% anonymous! 🗳️🐭',
    'Don’t forget to vote before the box closes! Who shines brightest today? ✔️✨',
  ],
  leaderboard: [
    'Polishing that golden trophy for our Top 3 champions! 🏆✨',
    'Keep stacking Hub PTS and Outfit Coins — the podium is calling! 🥇🐭',
  ],
  help: [
    'Rescue mouse on standby with my lifebuoy & first-aid kit! Never hesitate to ask! 🛟🩺',
    'Need a facilitator or quick support? Say where you are and I’ll sprint right over! 🐭💨',
  ],
};

const JOKES_THANKS_GOSSIP = [
  'Mmm, delicious! 😻 My ears just grew 2 cm. Got another one?',
  'Ooh, juicy! 🤭 If gossip were cheese, I’d be a billionaire mouse!',
  'Wow, plot twist! 👀 Keep ’em coming — something fresh!',
];

const JOKES_DEAL_GIFT = [
  'My lips are sealed tighter than a cheese vault! 🧀🔒',
  'Delivered like a stealth ninja in tiny slippers! 🎁💨',
  'So generous! Don’t worry, I erased my footprints from the leaderboard. 🐾',
];

const JOKES_DEAL_STEAL = [
  'Heist logged! Remember: if anyone asks, you were just admiring the wallpaper. 🕶️',
  'Smooth operation, partner! Now act natural and eat a snack. 🍿🕵️',
  'Mission proof sent to the bosses! Even Sherlock Holmes wouldn’t suspect a mouse. 🐭💼',
];

const JOKES_DEAL_CHALLENGE = [
  'Paparatzi mouse approves! Those photos & stories will look iconic on the project feed! 📸✨',
  'Boom! Challenge proof delivered straight to the organizers’ desk. Time for celebratory cheese! 🧀🎬',
  'Top-tier youth reporter energy! My whiskers say bonus points are heading your way soon. 🐭🚀',
];

const SEL = '.box, [class*="border-[3px]"][class*="rounded-xl"]';

const rand = (a, b) => a + Math.random() * (b - a);
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const reduced = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const vwidth = () => document.documentElement.clientWidth;

function themeForPath(pathname) {
  if (pathname.startsWith('/punishment')) {
    return {
      key: 'punishment',
      sit: ['guilty1', 'guilty2', 'guilty3', 'guilty4'],
      peek: ['guilty1', 'guilty3'],
      edge: 'guilty2',
      hello: 'guilty1',
    };
  }
  if (pathname.startsWith('/secret-friend')) {
    return {
      key: 'gift',
      sit: ['gift1', 'gift2', 'gift3', 'gift4'],
      peek: ['gift2', 'gift4'],
      edge: 'gift2',
      hello: 'gift3',
    };
  }
  if (pathname.startsWith('/killer-game')) {
    return {
      key: 'mafia',
      sit: ['mafia1', 'mafia2', 'mafia3', 'mafia4'],
      peek: ['mafia2', 'mafia3'],
      edge: 'mafia3',
      hello: 'mafia2',
    };
  }
  if (pathname.startsWith('/oscar')) {
    return {
      key: 'oscar',
      sit: ['oscar1', 'oscar2', 'oscar3', 'oscar4'],
      peek: ['oscar1', 'oscar2'],
      edge: 'oscar2',
      hello: 'oscar3',
    };
  }
  if (pathname.startsWith('/schedule')) {
    return {
      key: 'schedule',
      sit: ['watch1', 'watch2', 'watch3', 'watch4'],
      peek: ['watch3', 'watch4'],
      edge: 'watch2',
      hello: 'watch1',
    };
  }
  if (pathname.startsWith('/mouse-run')) {
    return {
      key: 'game2048',
      sit: ['play2048_1', 'play2048_2', 'play2048_3', 'play2048_4'],
      peek: ['play2048_1', 'play2048_3'],
      edge: 'play2048_2',
      hello: 'play2048_3',
    };
  }
  if (pathname.startsWith('/gossips')) {
    return {
      key: 'gossip',
      sit: ['gossip1', 'gossip2', 'gossip3', 'gossip4'],
      peek: ['gossip2', 'gossip4'],
      edge: 'gossip2',
      hello: 'gossip2',
    };
  }
  if (pathname.startsWith('/reflection')) {
    return {
      key: 'reflect',
      sit: ['reflect1', 'reflect2', 'reflect3', 'reflect4'],
      peek: ['reflect1', 'reflect2'],
      edge: 'reflect2',
      hello: 'reflect4',
    };
  }
  if (pathname.startsWith('/crocodile')) {
    return {
      key: 'crocodile',
      sit: ['play2048_1', 'play2048_2', 'play2048_3', 'play2048_4'],
      peek: ['play2048_1', 'play2048_3'],
      edge: 'play2048_2',
      hello: 'hello',
    };
  }
  if (pathname.startsWith('/secret-deal')) {
    return {
      key: 'secretDeal',
      sit: ['dealHand', 'dealWow', 'dealThink', 'dealCoins', 'dealSmug', 'dealLook'],
      peek: ['dealPeek', 'dealAsk'],
      edge: 'dealPeek',
      hello: 'dealParty',
    };
  }
  if (pathname.startsWith('/daily-voting')) {
    return {
      key: 'voting',
      sit: ['vote1', 'vote2', 'vote3', 'vote4', 'vote5'],
      peek: ['vote1', 'vote4'],
      edge: 'vote4',
      hello: 'vote5',
    };
  }
  if (pathname.startsWith('/leaderboard')) {
    return {
      key: 'leaderboard',
      sit: ['trophy1', 'trophy2', 'trophy3', 'trophy4', 'trophy5'],
      peek: ['trophy1', 'trophy5'],
      edge: 'trophy3',
      hello: 'trophy3',
    };
  }
  if (pathname.startsWith('/ask')) {
    return {
      key: 'help',
      sit: ['rescue1', 'rescue2', 'rescue4', 'rescue5', 'rescue6', 'rescue8', 'rescue9', 'rescue10'],
      peek: ['rescue1', 'rescue6'],
      edge: 'rescue3',
      hello: 'rescue4',
    };
  }
  return {
    key: 'default',
    sit: ['idle', 'side', 'sit2', 'sit3', 'think'],
    peek: ['alert', 'idle'],
    edge: 'alert',
    hello: 'hello',
  };
}

// blocks whose top edge is currently on screen
const visibleBlocks = () => [...document.querySelectorAll(SEL)].filter((el) => {
  if (el.closest('.fixed')) return false;       // modals / the talk panel
  const r = el.getBoundingClientRect();
  return r.width > 150 && r.height > 50 && r.top > 70 && r.top < innerHeight - 110;
});

// where (document coordinates) the box of a scene is
function place(sc) {
  if (!sc) return null;
  const sx = window.scrollX, sy = window.scrollY;
  if (sc.kind === 'edge') return { left: sx + (sc.side === 'l' ? 0 : vwidth() - EDGE_W), top: sc.y, cw: EDGE_W };
  if (!sc.el?.isConnected) return null;
  const r = sc.el.getBoundingClientRect();
  return { left: r.left + sx + sc.dx, top: r.top + sy + 3 - BOX_H, cw: BOX_W };
}

function build(act, el, theme) {
  const r = el.getBoundingClientRect();
  const minDx = Math.max(4, 4 - r.left);
  const maxDx = Math.max(minDx, Math.min(r.width - BOX_W - 4, vwidth() - r.left - BOX_W - 4));
  const dx = rand(minDx, maxDx);
  const base = { kind: 'stand', act, el, dx, dive: 0, flip: pick([1, -1]) };
  switch (act) {
    case 'sleep':
      return theme.key === 'default'
        ? { ...base, pose: 'sleep', extra: 'zzz' }
        : { ...base, pose: pick(theme.sit), extra: 'zzz' };
    case 'gnaw':
      return {
        ...base,
        pose: theme.key === 'default' ? 'idle' : theme.sit[0],
        extra: 'gnaw',
        flip: 1,
        dx: clamp(r.width - BOX_W + 2, minDx, vwidth() - r.left - BOX_W - 2),
      };
    case 'peek':
      return { ...base, pose: pick(theme.peek), dive: 0.45 };
    case 'edge': {
      const side = pick(['l', 'r']);
      return { kind: 'edge', act, side, y: window.scrollY + rand(110, Math.max(130, innerHeight - 150)), pose: theme.edge, dive: 0, flip: side === 'l' ? 1 : -1 };
    }
    default:
      return { ...base, pose: pick(theme.sit) };
  }
}

export default function Mascot() {
  const {
    users,
    profile,
    heistTasks,
    heistConfig,
    myStealRequests,
    submissions,
    hubSettings,
    mouseChallengesConfig,
    myMouseChallenge,
    sendGossip,
    giftPoints,
    submitStealRequest,
    drawMouseChallenge,
    submitMouseChallengeProof,
    openAccount,
  } = useApp();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const theme = themeForPath(pathname);

  const [scene, setScene] = useState(null);
  const [frame, setFrame] = useState(0);
  const [open, setOpen] = useState(false);
  // login | hello | write | gift | steal-task | steal-form | challenge | deal-done
  const [phase, setPhase] = useState('hello');
  const [joke, setJoke] = useState('');

  // Gossip state
  const [text, setText] = useState('');
  const [note, setNote] = useState(null);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(0);
  const [happy, setHappy] = useState(false);

  // Gift state
  const [targetFilter, setTargetFilter] = useState('');
  const [giftTargetId, setGiftTargetId] = useState('');
  const [giftAmount, setGiftAmount] = useState('10');
  const [giftComment, setGiftComment] = useState('');

  // Steal state (supports splitting across one or more participants)
  const [selectedTaskId, setSelectedTaskId] = useState('');
  const [stealPhoto, setStealPhoto] = useState('');
  const [stealDesc, setStealDesc] = useState('');
  const [stealComment, setStealComment] = useState('');
  const [stealPicks, setStealPicks] = useState([]); // [{ id, amount }]

  // Mouse Challenge state
  const [challengeLink, setChallengeLink] = useState('');
  const [challengeNote, setChallengeNote] = useState('');

  // Deal completion state
  const [dealDoneInfo, setDealDoneInfo] = useState(null); // { kind: 'gift' | 'steal' | 'challenge', targetName, joke, rewardPts }

  const [, relayout] = useReducer((n) => n + 1, 0);
  const ref = useRef(null);
  const show = (sc) => { ref.current = sc; setScene(sc); };

  // blocks move when the window is resized or content loads -> re-read their positions
  useEffect(() => {
    window.addEventListener('resize', relayout);
    const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(relayout) : null;
    ro?.observe(document.body);
    return () => { window.removeEventListener('resize', relayout); ro?.disconnect(); };
  }, []);

  // running frames
  useEffect(() => {
    if (!scene?.walking) return;
    const i = setInterval(() => setFrame((f) => f + 1), 120);
    return () => clearInterval(i);
  }, [scene?.walking]);

  // the life of the mouse
  useEffect(() => {
    if (open) return;
    let dead = false;
    show(null);
    const wait = (ms) => new Promise((res) => setTimeout(() => res(!dead), ms));
    const patch = (o) => { if (ref.current) show({ ...ref.current, ...o }); };
    const pageTheme = themeForPath(pathname);

    // hide behind the current block, reappear (rise) at the next place
    const reveal = async (next) => {
      if (ref.current) { patch({ dive: 1, walking: false, say: null, extra: null }); if (!(await wait(500))) return false; }
      show({ ...next, dive: 1, instant: true });
      if (!(await wait(80))) return false;
      show({ ...next, instant: false });
      return wait(550);
    };
    // run over the blocks to the next place
    const walk = async (next) => {
      const a = place(ref.current), b = place(next);
      const ms = clamp(350 + Math.hypot(b.left - a.left, b.top - a.top) * 3, 500, 2200);
      const flip = b.left >= a.left ? 1 : -1;
      show({ ...next, dive: 0, walking: true, flip, ms, extra: null, pose: 'run1' });
      if (!(await wait(ms))) return false;
      show({ ...next, flip: next.act === 'gnaw' ? 1 : flip, walking: false });
      return true;
    };
    const gossip = async (ms) => {
      if (!(await wait(900))) return false;
      patch({ say: WARNING });
      if (!(await wait(2600))) return false;
      patch({ say: null });
      return wait(ms);
    };

    (async () => {
      if (!(await wait(1500))) return;
      if (reduced()) { const l = visibleBlocks(); if (l[0]) show(build('sit', l[0], pageTheme)); return; }
      while (!dead) {
        const list = visibleBlocks();
        if (!list.length) { if (!(await wait(2500))) return; continue; }
        const others = list.filter((b) => b !== ref.current?.el);
        const act = pick(['sit', 'sit', 'sleep', 'gnaw', 'peek', 'peek', 'edge']);
        const next = build(act, pick(others.length ? others : list), pageTheme);
        const cur = ref.current;
        const smooth = cur && place(cur) && cur.kind === 'stand' && cur.dive === 0 && next.kind === 'stand' && next.dive === 0;
        if (!(await (smooth ? walk(next) : reveal(next)))) return;

        let ok = true;
        if (act === 'sleep') ok = await wait(rand(7000, 10000));
        else if (act === 'gnaw') ok = await wait(rand(5000, 7000));
        else if (Math.random() < 0.5) ok = await gossip(800);
        else ok = await wait(rand(3500, 5500));
        if (!ok) return;
      }
    })();
    return () => { dead = true; };
  }, [open, pathname]);

  const resetForms = () => {
    setText('');
    setNote(null);
    setHappy(false);
    setSent(0);
    setTargetFilter('');
    setGiftTargetId('');
    setGiftAmount('10');
    setGiftComment('');
    setSelectedTaskId(heistTasks[0]?.id || '');
    setStealPhoto('');
    setStealDesc('');
    setStealComment('');
    setStealPicks([]);
    setChallengeLink('');
    setChallengeNote('');
    setDealDoneInfo(null);
  };

  const onClick = () => {
    resetForms();
    const pool = JOKES_PAGE[theme.key] ? [...JOKES_PAGE[theme.key], ...JOKES_GENERAL] : JOKES_GENERAL;
    setJoke(pick(pool));
    setPhase(profile ? 'hello' : 'login');
    setOpen(true);
  };

  const close = () => {
    setOpen(false);
    setPhase('hello');
    resetForms();
  };

  const others = users
    .filter((u) => u.id !== profile?.id && (!u.isDemo || profile?.isDemo))
    .filter((u) => !targetFilter.trim() || u.name.toLowerCase().includes(targetFilter.trim().toLowerCase()))
    .sort((a, b) => a.name.localeCompare(b.name));

  const submitGossip = async () => {
    if (busy) return;
    if (countWords(text) < GOSSIP_MIN_WORDS) {
      return setNote({ kind: 'warn', text: `Hmm, that’s too short! Write at least ${GOSSIP_MIN_WORDS} words and I’ll pay you ${pts(GOSSIP_POINTS)}.` });
    }
    setBusy(true);
    try {
      await sendGossip(text, false);
      setText('');
      setSent((n) => n + 1);
      setHappy(true);
      setNote({ kind: 'ok', text: JOKES_THANKS_GOSSIP[sent % JOKES_THANKS_GOSSIP.length] });
      setTimeout(() => setHappy(false), 2600);
    } catch (e) {
      if (e.code === 'duplicate') setNote({ kind: 'warn', text: 'I already know this one! 😼 Tell me something new.' });
      else if (e.code === 'short') setNote({ kind: 'warn', text: 'Tell me a bit more!' });
      else setNote({ kind: 'err', text: e.message || 'Something went wrong.' });
    } finally { setBusy(false); }
  };

  const submitGift = async (e) => {
    e.preventDefault();
    if (busy) return;
    setNote(null);
    const amt = Math.floor(Number(giftAmount));
    const rawScore = Number(profile?.score);
    const myScore = Number.isFinite(rawScore) ? rawScore : 0;
    if (!giftTargetId) return setNote({ kind: 'warn', text: 'Pick someone to gift points to first!' });
    if (!Number.isFinite(amt) || amt <= 0) return setNote({ kind: 'warn', text: 'Enter at least 1 point to gift.' });
    if (myScore <= 0 || amt > myScore) return setNote({ kind: 'warn', text: `You only have ${formatScore(profile?.score)} PTS! Can’t gift more than you’ve got.` });

    const recipient = users.find((u) => u.id === giftTargetId);
    setBusy(true);
    try {
      await giftPoints(giftTargetId, amt, giftComment);
      setDealDoneInfo({ kind: 'gift', targetName: recipient?.name || 'them', joke: pick(JOKES_DEAL_GIFT) });
      setPhase('deal-done');
    } catch (err) {
      setNote({ kind: 'err', text: err.message || 'Could not send gift.' });
    } finally {
      setBusy(false);
    }
  };

  const handlePhoto = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setNote(null);
    try {
      const dataUrl = await fileToCover(file, 640);
      setStealPhoto(dataUrl);
    } catch (err) {
      setNote({ kind: 'err', text: err.message });
    }
  };

  const todayKey = getKyivParts().dateKey;
  const dailyStealCap = Math.max(1, Number(heistConfig?.dailyCap) || HEIST_DAILY_CAP);
  const usedStealToday = computeDailyStealUsed(myStealRequests, todayKey);
  const remainingStealToday = Math.max(0, dailyStealCap - usedStealToday);

  const resolvedStealPicks = stealPicks
    .map((p) => {
      const user = users.find((u) => u.id === p.id);
      if (!user) return null;
      const rawScore = Number(user.score);
      const score = Number.isFinite(rawScore) ? Math.max(0, Math.floor(rawScore)) : 0;
      const amt = Math.max(0, Math.floor(Number(p.amount) || 0));
      return { id: user.id, user, name: user.name, score, rawAmount: String(p.amount ?? ''), amount: amt };
    })
    .filter(Boolean);

  const totalStealRequested = resolvedStealPicks.reduce((sum, p) => sum + p.amount, 0);

  const toggleStealTarget = (user) => {
    setNote(null);
    const rawScore = Number(user?.score);
    const vScore = Number.isFinite(rawScore) ? Math.max(0, Math.floor(rawScore)) : 0;
    if (vScore <= 0) return;
    setStealPicks((prev) => {
      const exists = prev.some((p) => p.id === user.id);
      if (exists) return prev.filter((p) => p.id !== user.id);
      const alreadyUsed = prev.reduce((s, p) => s + Math.max(0, Math.floor(Number(p.amount) || 0)), 0);
      const leftInBudget = Math.max(0, remainingStealToday - alreadyUsed);
      const suggested = leftInBudget > 0 ? Math.min(10, vScore, leftInBudget) : Math.min(10, vScore);
      return [...prev, { id: user.id, amount: String(Math.max(1, suggested)) }];
    });
  };

  const setStealPickAmount = (userId, nextVal) => {
    setNote(null);
    setStealPicks((prev) => prev.map((p) => (p.id === userId ? { ...p, amount: nextVal } : p)));
  };

  const submitSteal = async (e) => {
    e.preventDefault();
    if (busy) return;
    setNote(null);
    const task = heistTasks.find((t) => t.id === selectedTaskId) || heistTasks[0];
    if (!task) return setNote({ kind: 'warn', text: 'No active heist task selected.' });
    if (remainingStealToday <= 0) {
      return setNote({
        kind: 'warn',
        text: `You reached today’s ${dailyStealCap} PTS steal limit! Try again tomorrow.`,
      });
    }
    if (!stealPhoto) return setNote({ kind: 'warn', text: 'Attach a photo showing you completed the task!' });
    if (stealDesc.trim().length < 5) return setNote({ kind: 'warn', text: 'Write a short description of what you did (at least 5 characters).' });
    if (resolvedStealPicks.length === 0) return setNote({ kind: 'warn', text: 'Pick at least one participant to steal points from!' });

    for (const p of resolvedStealPicks) {
      if (p.score <= 0) {
        return setNote({ kind: 'warn', text: `${p.name} has ${formatScore(p.user.score)} PTS — nothing to steal!` });
      }
      if (!Number.isFinite(p.amount) || p.amount <= 0) {
        return setNote({ kind: 'warn', text: `Enter at least 1 PTS to steal from ${p.name}.` });
      }
      if (p.amount > p.score) {
        return setNote({ kind: 'warn', text: `${p.name} only has ${p.score} PTS.` });
      }
    }

    if (totalStealRequested <= 0) return setNote({ kind: 'warn', text: 'Enter how many points to steal.' });
    if (totalStealRequested > remainingStealToday) {
      return setNote({
        kind: 'warn',
        text: `Daily limit is ${dailyStealCap} PTS/day (${remainingStealToday} PTS left today — lower one of the splits by ${totalStealRequested - remainingStealToday} PTS).`,
      });
    }

    setBusy(true);
    try {
      const targets = resolvedStealPicks.map((p) => ({
        victimId: p.id,
        victimName: p.name,
        amount: p.amount,
      }));
      await submitStealRequest({
        targets,
        taskId: task.id,
        taskTitle: task.title,
        description: stealDesc,
        comment: stealComment,
        photo: stealPhoto,
      });
      const summaryLabel = targets.length === 1
        ? targets[0].victimName
        : `${targets.length} participants (${totalStealRequested} PTS total)`;
      setDealDoneInfo({ kind: 'steal', targetName: summaryLabel, joke: pick(JOKES_DEAL_STEAL) });
      setPhase('deal-done');
    } catch (err) {
      setNote({ kind: 'err', text: err.message || 'Could not submit heist.' });
    } finally {
      setBusy(false);
    }
  };
  const rewardPts = Math.max(1, Number(mouseChallengesConfig?.rewardPts) || MOUSE_CHALLENGE_PTS);
  const dailyMaxDraws = Math.max(1, Number(mouseChallengesConfig?.dailyMaxDraws) || 3);
  const sameDayMc = myMouseChallenge?.day === todayKey;
  const drawsToday = sameDayMc ? Number(myMouseChallenge?.drawsToday) || 0 : 0;
  const remainingChances = Math.max(0, dailyMaxDraws - drawsToday);
  const mcTasks = Array.isArray(mouseChallengesConfig?.tasks) ? mouseChallengesConfig.tasks : [];
  const currentTask = sameDayMc && myMouseChallenge?.currentTaskId
    ? mcTasks.find((t) => t.id === myMouseChallenge.currentTaskId) || null
    : null;
  const todayMcSubmission = submissions.find(
    (s) => myMouseChallenge?.submittedDay === todayKey && s.id === myMouseChallenge?.lastSubmissionId,
  ) || null;
  const completedMcCount = Array.isArray(myMouseChallenge?.completedTaskIds)
    ? myMouseChallenge.completedTaskIds.length
    : 0;

  const handleDrawChallenge = async (isSkip = false) => {
    if (busy) return;
    setNote(null);
    setBusy(true);
    try {
      await drawMouseChallenge(isSkip);
      if (isSkip) {
        setChallengeLink('');
        setChallengeNote('');
        setNote({ kind: 'ok', text: 'New challenge drawn from Rattie’s box!' });
      }
    } catch (err) {
      setNote({ kind: 'warn', text: err.message || 'Could not draw a challenge right now.' });
    } finally {
      setBusy(false);
    }
  };

  const handleSubmitChallenge = async (e) => {
    e.preventDefault();
    if (busy || !currentTask) return;
    setNote(null);
    setBusy(true);
    try {
      const res = await submitMouseChallengeProof({
        task: currentTask,
        proofLink: challengeLink,
        proofNote: challengeNote,
      });
      setDealDoneInfo({
        kind: 'challenge',
        targetName: currentTask.title,
        rewardPts: res?.points || rewardPts,
        joke: pick(JOKES_DEAL_CHALLENGE),
      });
      setPhase('deal-done');
    } catch (err) {
      setNote({ kind: 'err', text: err.message || 'Could not submit challenge proof.' });
    } finally {
      setBusy(false);
    }
  };

  /* ---------- talk panel (after a click) ---------- */
  if (open) {
    const wide = phase === 'write' || phase === 'gift' || phase === 'steal-task' || phase === 'steal-form' || phase === 'challenge' || phase === 'deal-done';
    let pose = theme.hello;
    if (phase === 'login') pose = theme.key === 'default' ? 'love' : theme.hello;
    else if (phase === 'write') pose = happy ? 'thanks' : text.trim() ? 'secret' : 'wait';
    else if (phase === 'gift') pose = giftTargetId ? 'gift2' : 'gift1';
    else if (phase === 'steal-task') pose = 'thief3';
    else if (phase === 'steal-form') pose = stealPhoto ? 'thief1' : 'thief4';
    else if (phase === 'challenge') pose = currentTask ? ((challengeLink.trim() || challengeNote.trim()) ? 'thanks' : 'think') : 'alert';
    else if (phase === 'deal-done') pose = dealDoneInfo?.kind === 'gift' ? 'gift3' : dealDoneInfo?.kind === 'challenge' ? 'thanks' : 'thief2';

    const s = SPRITES[pose] || SPRITES.hello;
    const words = countWords(text);
    const rawMyScore = Number(profile?.score);
    const myScore = Number.isFinite(rawMyScore) ? rawMyScore : 0;
    const myScoreText = formatScore(profile?.score);
    const selectedTask = heistTasks.find((t) => t.id === selectedTaskId) || heistTasks[0] || null;
    const giftTarget = users.find((u) => u.id === giftTargetId) || null;

    const panelBadge = (() => {
      if (phase === 'write') return { icon: RATTIE_STICKERS.lock, text: 'Anonymous' };
      if (phase === 'gift') return { icon: SPRITES.gift3.src, text: `Gift · ${myScoreText} PTS` };
      if (phase === 'steal-task' || phase === 'steal-form') return { icon: SPRITES.thief2.src, text: 'Heist' };
      if (phase === 'challenge') return { icon: RATTIE_STICKERS.dice, text: `+${rewardPts} PTS` };
      if (phase === 'deal-done') return { icon: RATTIE_STICKERS.handshake, text: 'Deal Closed' };
      return null;
    })();

    return (
      <div
        className="fixed inset-0 z-[60] bg-black/60 backdrop-blur-[3px] flex items-center justify-center p-3 sm:p-4"
        onClick={close}
      >
        <div
          aria-labelledby="rattie-modal-title"
          aria-modal="true"
          role="dialog"
          className={`mascot-pop relative w-full ${wide ? 'max-w-[332px] sm:max-w-[360px]' : 'max-w-[300px] sm:max-w-[320px]'} bg-white dark:bg-[#1B1E26] text-ink dark:text-fg border-[3px] border-ink dark:border-line rounded-2xl shadow-b6 flex flex-col overflow-visible`}
          onClick={(e) => e.stopPropagation()}
        >
          {/* Neo-Brutalist Top Window Frame */}
          <header className="bg-[#FFE200] border-b-[2.5px] border-ink px-3 py-2 rounded-t-[13px] flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="inline-block w-2.5 h-2.5 bg-ink shrink-0" />
              <span id="rattie-modal-title" className="font-mono font-black text-xs tracking-wider text-ink uppercase truncate">
                RATTIE PATTY
              </span>
              {panelBadge && (
                <span className="tag bg-white text-ink !text-[9px] !px-1.5 !py-0.5 inline-flex items-center gap-1 truncate max-w-[130px]">
                  <img src={panelBadge.icon} alt="" draggable={false} className="w-3.5 h-3.5 object-contain shrink-0" />
                  <span className="truncate">{panelBadge.text}</span>
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={close}
              aria-label="Close"
              className="w-6 h-6 shrink-0 bg-[#FF4766] border-2 border-ink rounded-md flex items-center justify-center text-white font-black text-xs shadow-b2 active:translate-x-[1px] active:translate-y-[1px] active:shadow-none cursor-pointer"
            >
              ✕
            </button>
          </header>

          {/* Modal Body */}
          <div className="p-3 sm:p-3.5 pb-5 flex flex-col gap-2.5 text-xs font-bold overflow-y-auto max-h-[72vh]">
            {phase === 'login' && (<>
              <div className="border-2 border-ink dark:border-line rounded-xl p-2.5 bg-white dark:bg-[#232732] space-y-1.5">
                <h2 className="text-base leading-tight font-extrabold text-ink dark:text-fg flex items-center gap-1.5">
                  Hi, I’m Rattie Patty!
                  <img src={RATTIE_STICKERS.heart} alt="" draggable={false} className="w-5 h-5 object-contain shrink-0" />
                </h2>
                {joke && (
                  <div className="bg-[#ECEBE4] dark:bg-[#2A2F3D] border-2 border-ink dark:border-line rounded-xl p-3 shadow-inner">
                    <p className="font-sans font-bold italic text-[13px] leading-snug text-ink dark:text-fg">“{joke}”</p>
                  </div>
                )}
                <p className="font-medium text-xs leading-snug">
                  Sign in or register — then we can gossip, gift points, or pull off a cheeky heist!
                </p>
              </div>
              <button className="btn bg-neon text-ink text-xs w-full" onClick={() => { close(); openAccount(null); }}>
                Register / Sign in
              </button>
            </>)}

            {phase === 'hello' && (<>
              <div className="border-2 border-ink dark:border-line rounded-xl p-2.5 bg-white dark:bg-[#232732] space-y-1">
                <h2 className="text-base leading-tight font-extrabold text-ink dark:text-fg tracking-tight flex items-center gap-1.5">
                  Hi, I’m Rattie Patty!
                  <img src={RATTIE_STICKERS.heart} alt="" draggable={false} className="w-4 h-4 object-contain shrink-0" />
                </h2>
                <div className="flex flex-wrap items-center gap-1 text-[11px] sm:text-xs font-bold text-ink dark:text-fg">
                  <span>Nice to see you, <b className="break-words">{profile?.name}</b>! You have</span>
                  <span className="inline-block bg-[#FFE200] border-2 border-ink font-mono font-black text-[11px] text-ink px-1.5 py-0.5 rounded shadow-[1.5px_1.5px_0_#111]">
                    {myScoreText} PTS
                  </span>
                </div>
              </div>

              <div>
                <h3 className="font-mono font-black text-[10px] tracking-widest text-[#4B4B4B] dark:text-mute uppercase">
                  PICK YOUR DEAL:
                </h3>
              </div>

              <div className="flex flex-col gap-1.5">
                <button
                  type="button"
                  className="btn w-full bg-neon text-ink !px-2.5 !py-1.5 justify-between rounded-xl whitespace-nowrap"
                  onClick={() => { setNote(null); setPhase('write'); }}
                >
                  <span className="inline-flex items-center gap-1.5 font-mono font-black text-[11px] tracking-wide uppercase">
                    <img src={RATTIE_STICKERS.shh} alt="" draggable={false} className="w-5 h-5 object-contain shrink-0" />
                    Tell a gossip
                  </span>
                  <span className="bg-[#FFE200] border-2 border-ink rounded-md px-1.5 py-0.5 font-mono font-black text-[10px] text-ink shadow-[1px_1px_0_#111] shrink-0">
                    +{GOSSIP_POINTS} PTS
                  </span>
                </button>

                <button
                  type="button"
                  className="btn w-full bg-[#FFE600] text-ink !px-2.5 !py-1.5 justify-between rounded-xl whitespace-nowrap"
                  onClick={() => { setNote(null); setTargetFilter(''); setPhase('gift'); }}
                >
                  <span className="inline-flex items-center gap-1.5 font-mono font-black text-[11px] tracking-wide uppercase">
                    <img src={SPRITES.gift3.src} alt="" draggable={false} className="w-5 h-5 object-contain shrink-0" />
                    Gift points
                  </span>
                  <span className="bg-[#FF4B72] border-2 border-ink rounded-md px-1.5 py-0.5 font-mono font-black text-[10px] text-white shadow-[1px_1px_0_#111] shrink-0">
                    SECRET
                  </span>
                </button>

                <button
                  type="button"
                  className="btn w-full bg-[#FF4B72] text-white !px-2.5 !py-1.5 justify-between rounded-xl whitespace-nowrap"
                  onClick={() => { setNote(null); setSelectedTaskId(heistTasks[0]?.id || ''); setPhase('steal-task'); }}
                >
                  <span className="inline-flex items-center gap-1.5 font-mono font-black text-[11px] tracking-wide uppercase">
                    <img src={SPRITES.thief2.src} alt="" draggable={false} className="w-5 h-5 object-contain shrink-0" />
                    Steal points
                  </span>
                  <span className="bg-ink border-2 border-ink rounded-md px-1.5 py-0.5 font-mono font-black text-[10px] text-[#FFE200] shadow-[1px_1px_0_#111] shrink-0">
                    {remainingStealToday}/{dailyStealCap} PTS
                  </span>
                </button>

                <button
                  type="button"
                  className="btn w-full bg-cobalt text-white !px-2.5 !py-1.5 justify-between rounded-xl whitespace-nowrap"
                  onClick={() => {
                    setNote(null);
                    setChallengeLink('');
                    setChallengeNote('');
                    setPhase('challenge');
                  }}
                >
                  <span className="inline-flex items-center gap-1.5 font-mono font-black text-[11px] tracking-wide uppercase">
                    <img src={RATTIE_STICKERS.dice} alt="" draggable={false} className="w-5 h-5 object-contain shrink-0" />
                    Mouse challenge
                  </span>
                  <span className="bg-neon border-2 border-ink rounded-md px-1.5 py-0.5 font-mono font-black text-[10px] text-ink shadow-[1px_1px_0_#111] shrink-0">
                    +{rewardPts} PTS
                  </span>
                </button>

                <button
                  type="button"
                  className="btn w-full bg-[#1F172E] text-white !px-2.5 !py-1.5 justify-between rounded-xl whitespace-nowrap"
                  onClick={() => {
                    close();
                    navigate('/secret-deal');
                  }}
                >
                  <span className="inline-flex items-center gap-1.5 font-mono font-black text-[11px] tracking-wide uppercase">
                    <img src={DEAL_STICKERS.ask} alt="" draggable={false} className="w-5 h-5 object-contain shrink-0" />
                    Rattie&apos;s Secret Deal
                  </span>
                  <span className="bg-[#FFB703] border-2 border-ink rounded-md px-1.5 py-0.5 font-mono font-black text-[10px] text-ink shadow-[1px_1px_0_#111] shrink-0">
                    DEAL
                  </span>
                </button>
              </div>
            </>)}

            {phase === 'write' && (<>
              <button type="button" onClick={() => { setNote(null); setPhase('hello'); }} className="self-start font-mono text-xs underline text-mute">
                ← Back to deals
              </button>
              <div className="bg-[#ECEBE4] dark:bg-[#262B38] border-2 border-ink dark:border-line rounded-xl px-3 py-2.5 shadow-inner">
                <p className="font-bold text-xs sm:text-sm">
                  {note ? (
                    <span className={note.kind === 'ok' ? 'text-[#15803D] dark:text-[#4ADE80]' : note.kind === 'err' ? 'text-hot font-mono text-xs' : 'text-[#c4263f] dark:text-[#FF758F]'}>
                      {note.text}
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5">
                      <img src={RATTIE_STICKERS.ear} alt="" draggable={false} className="w-5 h-5 object-contain shrink-0" />
                      <span>I’m all ears… tell me a juicy gossip for <span className="text-[#c4263f] dark:text-[#FF758F]">{pts(GOSSIP_POINTS)}</span>!</span>
                    </span>
                  )}
                </p>
              </div>
              <textarea
                autoFocus
                rows={4}
                maxLength={MAX_GOSSIP_LENGTH}
                value={text}
                disabled={busy}
                onChange={(e) => { setText(e.target.value); if (note?.kind !== 'ok') setNote(null); }}
                onKeyDown={(e) => (e.metaKey || e.ctrlKey) && e.key === 'Enter' && submitGossip()}
                placeholder="Write your gossip here…"
                className="w-full resize-none border-[3px] border-ink dark:border-line rounded-xl px-3 py-2 font-sans text-sm font-medium bg-white dark:bg-[#14171F] text-ink dark:text-fg shadow-b2 focus:outline-none focus:bg-sun/20"
              />
              <div className="flex items-center justify-between gap-2">
                <span className={`font-mono text-[11px] font-bold ${words >= GOSSIP_MIN_WORDS ? 'text-[#15803D] dark:text-[#4ADE80]' : 'text-mute'}`}>
                  {words} {words === 1 ? 'word' : 'words'} · {GOSSIP_MIN_WORDS}+ = {GOSSIP_POINTS} {GOSSIP_POINTS === 1 ? 'pt' : 'pts'}
                </span>
                <button className="btn bg-neon text-ink !text-[11px] !px-3.5 !py-1.5 shrink-0 whitespace-nowrap" disabled={busy} onClick={submitGossip}>
                  {busy ? '…' : 'Send'}
                </button>
              </div>
              <p className="font-mono text-[11px] font-normal text-mute leading-snug flex items-start gap-1.5">
                <img src={RATTIE_STICKERS.shh} alt="" draggable={false} className="w-4 h-4 object-contain shrink-0 mt-0.5" />
                <span><b className="font-bold text-ink dark:text-fg">100% anonymous!</b> Your name is never stored — nobody will ever know who sent it.</span>
              </p>
            </>)}

            {phase === 'gift' && (
              <form onSubmit={submitGift} className="flex flex-col gap-2">
                <button type="button" onClick={() => { setNote(null); setPhase('hello'); }} className="self-start font-mono text-[11px] underline text-mute">
                  ← Back to deals
                </button>
                <div className="bg-[#ECEBE4] dark:bg-[#262B38] border-2 border-ink dark:border-line rounded-xl p-2 text-[11px] font-medium leading-snug shadow-inner flex items-start gap-2">
                  <img src={SPRITES.gift3.src} alt="" draggable={false} className="w-5 h-5 object-contain shrink-0 mt-0.5" />
                  <span><b>How gifting works:</b> Pick a participant you want to reward. Your gift arrives anonymously — they will never know it was from you!</span>
                </div>
                <label className="flex flex-col gap-1 font-mono text-[10px] uppercase">
                  <span>1 · Choose recipient</span>
                  <input
                    type="text"
                    value={targetFilter}
                    onChange={(e) => setTargetFilter(e.target.value)}
                    placeholder="Filter by name…"
                    className="border-2 border-ink dark:border-line rounded-lg px-2 py-1 font-sans text-[11px] font-medium bg-white dark:bg-[#14171F] text-ink dark:text-fg"
                  />
                  <select
                    className="border-2 border-ink dark:border-line rounded-xl px-2 py-1.5 font-mono text-[11px] bg-white dark:bg-[#14171F] text-ink dark:text-fg"
                    value={giftTargetId}
                    onChange={(e) => { setGiftTargetId(e.target.value); setNote(null); }}
                  >
                    <option value="">Select a participant…</option>
                    {others.map((u) => (
                      <option key={u.id} value={u.id}>{u.name}{countryOf(u) ? ` (${countryOf(u)})` : ''}</option>
                    ))}
                  </select>
                </label>
                <label className="flex flex-col gap-1 font-mono text-[10px] uppercase">
                  <span>2 · Points to gift (you have {myScoreText} PTS)</span>
                  <input
                    type="number"
                    min="1"
                    max={Math.max(1, myScore)}
                    value={giftAmount}
                    onChange={(e) => { setGiftAmount(e.target.value); setNote(null); }}
                    className="border-2 border-ink dark:border-line rounded-xl px-2.5 py-1 font-mono text-xs bg-white dark:bg-[#14171F] text-ink dark:text-fg"
                  />
                </label>
                <div className="flex flex-wrap gap-1">
                  {[5, 10, 25, 50].filter((n) => n <= myScore).map((n) => (
                    <button type="button" key={n} onClick={() => setGiftAmount(String(n))} className="tag !text-[10px] bg-white dark:bg-[#232732] dark:text-fg hover:bg-sun hover:text-ink">+{n}</button>
                  ))}
                </div>
                <label className="flex flex-col gap-1 font-mono text-[10px] uppercase">
                  <span>3 · Anonymous note (optional)</span>
                  <textarea
                    rows={2}
                    maxLength={200}
                    value={giftComment}
                    onChange={(e) => setGiftComment(e.target.value)}
                    placeholder="Leave a kind message for them (they won’t know it’s you)…"
                    className="w-full resize-none border-2 border-ink dark:border-line rounded-xl px-2 py-1.5 font-sans text-[11px] font-medium bg-white dark:bg-[#14171F] text-ink dark:text-fg"
                  />
                </label>
                {giftTarget && Number(giftAmount) > 0 && Number(giftAmount) <= myScore && (
                  <div className="font-mono text-[10px] text-[#15803D] dark:text-[#4ADE80]">
                    Ready to deliver secretly to {giftTarget.name}!
                  </div>
                )}
                {note && <p className="font-mono text-[11px] text-hot">{note.text}</p>}
                <button type="submit" disabled={busy || myScore <= 0} className="btn bg-neon text-ink !px-3 !py-1.5 text-[11px] inline-flex items-center justify-center gap-1.5 disabled:opacity-50">
                  <img src={SPRITES.gift3.src} alt="" draggable={false} className="w-4 h-4 object-contain shrink-0" />
                  <span>{busy ? 'Sending…' : myScore <= 0 ? 'Insufficient PTS' : 'Gift points now'}</span>
                </button>
              </form>
            )}

            {phase === 'steal-task' && (<>
              <button type="button" onClick={() => { setNote(null); setPhase('hello'); }} className="self-start font-mono text-[11px] underline text-mute">
                ← Back to deals
              </button>
              <div className="border-2 border-ink dark:border-line rounded-xl p-2 text-[11px] space-y-1 shadow-b2 bg-[#ECEBE4] dark:bg-[#262B38]">
                <div className="flex flex-wrap items-center justify-between gap-1">
                  <span className="font-mono font-black uppercase text-[10px]">Stealing Rules</span>
                  <span className="tag bg-white dark:bg-[#1B1E26] text-ink dark:text-fg !text-[9px]">
                    Left today: {remainingStealToday} / {dailyStealCap} PTS
                  </span>
                </div>
                <p className="font-semibold text-[10.5px] leading-snug text-ink/90 dark:text-fg/90">
                  Complete any task below, attach proof, and steal up to <b>{dailyStealCap} PTS/day</b> total — all from one person or split across several participants!
                </p>
              </div>
              {heistTasks.length === 0 ? (
                <div className="border-2 border-ink dark:border-line rounded-xl bg-white dark:bg-[#232732] p-2.5 text-[11px] font-medium shadow-b2">
                  No heist tasks are posted yet! Ask an organizer to add tasks in <b>Admin panel → Rattie Patty: heists</b>.
                </div>
              ) : (
                <>
                  <div className="font-mono text-[10px] uppercase text-mute">Choose a heist task:</div>
                  <div className="flex flex-col gap-1.5">
                    {heistTasks.map((t) => {
                      const active = (selectedTask?.id === t.id);
                      const lockedByDailyCap = remainingStealToday <= 0;
                      return (
                        <button
                          type="button"
                          key={t.id}
                          onClick={() => setSelectedTaskId(t.id)}
                          className={`text-left border-2 border-ink rounded-xl p-2 transition ${active ? 'bg-sun text-ink shadow-b2' : 'bg-white dark:bg-[#232732] text-ink dark:text-fg'} ${lockedByDailyCap ? 'opacity-65' : ''}`}
                        >
                          <div className="font-extrabold uppercase text-[11px]">{active ? '✓ ' : ''}{t.title}</div>
                          {t.details && <div className={`text-[11px] font-medium mt-0.5 leading-snug ${active ? 'text-[#3b3728]' : 'text-[#3b3728] dark:text-mute'}`}>{t.details}</div>}
                        </button>
                      );
                    })}
                  </div>
                  <button
                    type="button"
                    className="btn bg-[#FF4B72] text-white !px-3 !py-1.5 text-[11px] mt-0.5 disabled:opacity-50"
                    disabled={remainingStealToday <= 0}
                    onClick={() => { setNote(null); setTargetFilter(''); setPhase('steal-form'); }}
                  >
                    {remainingStealToday <= 0
                      ? `Daily ${dailyStealCap} PTS limit reached today`
                      : 'I’ve done this — attach proof →'}
                  </button>
                </>
              )}
            </>)}

            {phase === 'steal-form' && (
              <form onSubmit={submitSteal} className="flex flex-col gap-2">
                <button type="button" onClick={() => { setNote(null); setPhase('steal-task'); }} className="self-start font-mono text-[11px] underline text-mute">
                  ← Change task
                </button>
                <div className="border-2 border-ink rounded-xl px-2.5 py-1.5 text-[11px] shadow-b2 bg-sun text-ink">
                  <div className="flex flex-wrap items-center justify-between gap-1">
                    <span><b>Task:</b> {selectedTask?.title}</span>
                    <span className="tag !text-[9px] bg-white text-ink">
                      {remainingStealToday}/{dailyStealCap} PTS left
                    </span>
                  </div>
                </div>
                <label className="flex flex-col gap-1 font-mono text-[10px] uppercase">
                  <span>1 · Photo proof *</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handlePhoto}
                    className="text-[11px] font-sans file:mr-2 file:border-2 file:border-ink file:rounded-lg file:bg-sun file:text-ink file:px-2 file:py-0.5 file:font-mono file:text-[10px] file:font-bold"
                  />
                </label>
                {stealPhoto && (
                  <img src={stealPhoto} alt="Task proof preview" className="w-full h-20 object-cover border-2 border-ink rounded-xl" />
                )}
                <label className="flex flex-col gap-1 font-mono text-[10px] uppercase">
                  <span>2 · What did you do? *</span>
                  <textarea
                    rows={2}
                    maxLength={500}
                    value={stealDesc}
                    onChange={(e) => { setStealDesc(e.target.value); setNote(null); }}
                    placeholder="Describe how you completed the task…"
                    className="w-full resize-none border-2 border-ink dark:border-line rounded-xl px-2 py-1.5 font-sans text-[11px] font-medium bg-white dark:bg-[#14171F] text-ink dark:text-fg"
                  />
                </label>

                <div className="flex flex-col gap-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-1 font-mono text-[10px] uppercase">
                    <span>3 · Pick target(s) &amp; split points *</span>
                    <span className="text-[10px] font-bold text-cobalt dark:text-[#7AA2FF]">{resolvedStealPicks.length} chosen</span>
                  </div>
                  <input
                    type="text"
                    value={targetFilter}
                    onChange={(e) => setTargetFilter(e.target.value)}
                    placeholder="Filter participants by name…"
                    className="border-2 border-ink dark:border-line rounded-lg px-2 py-1 font-sans text-[11px] font-medium bg-white dark:bg-[#14171F] text-ink dark:text-fg"
                  />
                  <div className="max-h-28 overflow-y-auto border-2 border-ink dark:border-line rounded-xl bg-white dark:bg-[#232732] divide-y divide-ink/15 dark:divide-line/25">
                    {others.map((u) => {
                      const picked = stealPicks.some((p) => p.id === u.id);
                      const rawU = Number(u.score);
                      const uScore = Number.isFinite(rawU) ? Math.max(0, Math.floor(rawU)) : 0;
                      const empty = uScore <= 0;
                      return (
                        <button
                          key={u.id}
                          type="button"
                          disabled={empty && !picked}
                          onClick={() => toggleStealTarget(u)}
                          className={`w-full px-2 py-1 text-left flex items-center justify-between gap-2 text-[11px] transition ${
                            picked ? 'bg-sun/70 text-ink font-bold' : 'hover:bg-paper'
                          } ${empty && !picked ? 'opacity-45 cursor-not-allowed' : 'cursor-pointer'}`}
                        >
                          <span className="truncate font-bold">{u.name}</span>
                          <span className="flex items-center gap-1 shrink-0 font-mono text-[10px]">
                            <span className={picked ? 'text-ink/75' : 'text-mute'}>{formatScore(u.score)} PTS</span>
                            <span className={`px-1.5 py-0.5 rounded border border-ink font-black text-[9px] ${
                              picked ? 'bg-neon text-ink' : empty ? 'bg-paper text-mute' : 'bg-white dark:bg-[#1B1E26] text-ink dark:text-fg'
                            }`}>
                              {picked ? '✓ Picked' : empty ? '0 PTS' : '+ Pick'}
                            </span>
                          </span>
                        </button>
                      );
                    })}
                    {others.length === 0 && (
                      <div className="px-2.5 py-1.5 font-mono text-[10px] text-mute">No matching participants.</div>
                    )}
                  </div>

                  {resolvedStealPicks.length > 0 && (
                    <div className="flex flex-col gap-1.5 pt-0.5">
                      <div className="font-mono text-[9.5px] uppercase text-mute">
                        Amount from each (max {remainingStealToday} PTS today):
                      </div>
                      {resolvedStealPicks.map((p) => {
                        const otherTotal = totalStealRequested - p.amount;
                        const maxForTarget = Math.max(0, Math.min(p.score, remainingStealToday - otherTotal));
                        const overVictim = p.amount > p.score;
                        return (
                          <div key={p.id} className="border-2 border-ink dark:border-line rounded-xl bg-white dark:bg-[#232732] p-1.5 flex flex-col gap-1 shadow-b2">
                            <div className="flex items-center justify-between gap-2">
                              <div className="min-w-0">
                                <span className="font-bold text-[11px] truncate block">{p.name}</span>
                                <span className={`font-mono text-[9.5px] ${overVictim ? 'text-hot font-bold' : 'text-mute'}`}>
                                  Has {p.score} PTS {overVictim ? '(too high!)' : ''}
                                </span>
                              </div>
                              <div className="flex items-center gap-1 shrink-0">
                                <input
                                  type="number"
                                  min="1"
                                  max={Math.max(1, Math.min(p.score, remainingStealToday))}
                                  value={p.rawAmount}
                                  onChange={(e) => setStealPickAmount(p.id, e.target.value)}
                                  aria-label={`Points to steal from ${p.name}`}
                                  className="w-16 border-2 border-ink dark:border-line rounded-lg px-1.5 py-0.5 font-mono text-[11px] font-bold bg-paper text-ink dark:text-fg text-right"
                                />
                                <span className="font-mono text-[9.5px] font-bold">PTS</span>
                                <button
                                  type="button"
                                  onClick={() => toggleStealTarget(p.user)}
                                  aria-label={`Remove ${p.name}`}
                                  className="w-5 h-5 border-2 border-ink rounded bg-hot text-white font-bold text-[10px] flex items-center justify-center"
                                >
                                  ✕
                                </button>
                              </div>
                            </div>
                            <div className="flex flex-wrap gap-1">
                              {[5, 10, 25, 50].filter((n) => n <= p.score && n <= remainingStealToday).map((n) => (
                                <button
                                  key={n}
                                  type="button"
                                  onClick={() => setStealPickAmount(p.id, String(n))}
                                  className={`tag !text-[9px] !px-1.5 !py-0.5 ${p.amount === n ? 'bg-sun text-ink' : 'bg-white dark:bg-[#1B1E26] dark:text-fg hover:bg-sun hover:text-ink'}`}
                                >
                                  {n}
                                </button>
                              ))}
                              {maxForTarget > 0 && (
                                <button
                                  type="button"
                                  onClick={() => setStealPickAmount(p.id, String(maxForTarget))}
                                  className="tag !text-[9px] !px-1.5 !py-0.5 bg-paper hover:bg-sun hover:text-ink"
                                >
                                  Max ({maxForTarget})
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                      <div className={`border-2 border-ink rounded-lg px-2 py-1 font-mono text-[10px] flex flex-wrap items-center justify-between gap-1 ${
                        totalStealRequested > remainingStealToday ? 'bg-[#FFD6E0] text-hot font-bold' : 'bg-[#E2FFD6] text-ink font-bold'
                      }`}>
                        <span>Total: {totalStealRequested} PTS</span>
                        <span>
                          {totalStealRequested > remainingStealToday
                            ? `Over by ${totalStealRequested - remainingStealToday} PTS!`
                            : `Left after: ${remainingStealToday - totalStealRequested} / ${dailyStealCap} PTS`}
                        </span>
                      </div>
                    </div>
                  )}
                </div>

                <label className="flex flex-col gap-1 font-mono text-[10px] uppercase">
                  <span>4 · Secret note to target(s) (optional)</span>
                  <input
                    type="text"
                    maxLength={200}
                    value={stealComment}
                    onChange={(e) => setStealComment(e.target.value)}
                    placeholder="Optional anonymous message…"
                    className="border-2 border-ink dark:border-line rounded-xl px-2 py-1 font-sans text-[11px] font-medium bg-white dark:bg-[#14171F] text-ink dark:text-fg"
                  />
                </label>
                {note && <p className="font-mono text-[11px] text-hot">{note.text}</p>}
                <button
                  type="submit"
                  disabled={busy || remainingStealToday <= 0 || resolvedStealPicks.length === 0 || totalStealRequested <= 0 || totalStealRequested > remainingStealToday}
                  className="btn bg-[#FF4B72] text-white !px-3 !py-1.5 text-[11px] inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
                >
                  <img src={SPRITES.thief2.src} alt="" draggable={false} className="w-4 h-4 object-contain shrink-0" />
                  <span>{busy ? 'Sending…' : totalStealRequested > 0 ? `Submit heist (${totalStealRequested} PTS)` : 'Submit for approval'}</span>
                </button>
              </form>
            )}

            {phase === 'challenge' && (
              <div className="flex flex-col gap-2.5">
                <button type="button" onClick={() => { setNote(null); setPhase('hello'); }} className="self-start font-mono text-xs underline text-cobalt dark:text-[#7AA2FF] font-bold">
                  ← Back to deals
                </button>

                <div className="bg-gradient-to-br from-[#FFF380] via-[#FFE200] to-[#FFD23F] border-[3px] border-ink rounded-xl p-2.5 text-xs leading-snug shadow-b2 space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <span className="font-mono font-black uppercase text-ink inline-flex items-center gap-1.5">
                      <img src={RATTIE_STICKERS.dice} alt="" draggable={false} className="w-4 h-4 object-contain shrink-0" />
                      Daily Challenge Box
                    </span>
                    <span className="bg-cobalt border-2 border-ink rounded-md px-2 py-0.5 font-mono font-black text-[10px] text-white shadow-[1px_1px_0_#111]">
                      Chances left today: {remainingChances} / {dailyMaxDraws}
                    </span>
                  </div>
                  <p className="font-semibold text-ink/90">
                    Tasks stay in the shared box, you never repeat a completed mission ({completedMcCount} done), and skipping uses 1 daily chance.
                  </p>
                </div>

                {!todayMcSubmission && !currentTask && (
                  <div className="border-[3px] border-ink rounded-xl bg-gradient-to-br from-[#FFF6A6] via-[#E7FCFD] to-[#FFD6E8] p-3.5 text-center space-y-2.5 shadow-b2">
                    <p className="text-xs font-bold text-ink">
                      Tap below to pull today’s surprise media or dissemination mission from Rattie’s box!
                    </p>
                    <button
                      type="button"
                      disabled={busy || remainingChances <= 0}
                      onClick={() => handleDrawChallenge(false)}
                      className="btn bg-neon text-ink text-xs w-full inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
                    >
                      <img src={RATTIE_STICKERS.dice} alt="" draggable={false} className="w-4 h-4 object-contain shrink-0" />
                      <span>{busy ? 'Drawing…' : remainingChances <= 0 ? 'No draws left today' : 'Get today’s challenge'}</span>
                    </button>
                  </div>
                )}

                {currentTask && (!todayMcSubmission || todayMcSubmission.status === 'rejected') && (
                  <form onSubmit={handleSubmitChallenge} className="flex flex-col gap-2.5">
                    <div className="border-[3px] border-ink rounded-xl bg-cobalt text-white p-3 space-y-1.5 shadow-b2">
                      <div className="flex flex-wrap items-center justify-between gap-1.5">
                        <span className="font-mono text-[10px] font-black uppercase text-ink bg-white border-2 border-ink rounded px-1.5 py-0.5">TODAY’S CHALLENGE</span>
                        <span className="tag bg-[#FFE200] text-ink text-[10px]">+{rewardPts} PTS</span>
                      </div>
                      <div className="font-extrabold uppercase text-sm leading-tight text-white">{currentTask.title}</div>
                      {currentTask.details && (
                        <p className="text-xs font-semibold leading-snug text-white/95">{currentTask.details}</p>
                      )}
                      {currentTask.needsDrive !== false && (safeHttpUrl(hubSettings?.mediaUploadUrl) || normalizeUrl(hubSettings?.mediaUploadUrl)) && (
                        <a
                          href={safeHttpUrl(hubSettings.mediaUploadUrl) || normalizeUrl(hubSettings.mediaUploadUrl)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 mt-1 border-2 border-ink rounded-lg bg-[#FFE200] px-2.5 py-1 font-mono text-[11px] font-black text-ink shadow-[1.5px_1.5px_0_#111] hover:bg-neon"
                        >
                          <img src={RATTIE_STICKERS.plane} alt="" draggable={false} className="w-4 h-4 object-contain shrink-0" />
                          <span>Open Google Drive folder ↗</span>
                        </a>
                      )}
                    </div>

                    {todayMcSubmission?.status === 'rejected' && (
                      <div className="border-2 border-ink rounded-xl bg-[#FF4B72] px-3 py-2 text-xs font-bold text-white shadow-b2 flex items-start gap-1.5">
                        <img src={RATTIE_STICKERS.cross} alt="" draggable={false} className="w-4 h-4 object-contain shrink-0 mt-0.5" />
                        <span>
                          Organizers asked for updated proof — edit &amp; re-send below.
                          {todayMcSubmission.rejectedNote ? ` (${todayMcSubmission.rejectedNote})` : ''}
                        </span>
                      </div>
                    )}

                    {!todayMcSubmission && (
                      <button
                        type="button"
                        disabled={busy || remainingChances <= 0}
                        onClick={() => handleDrawChallenge(true)}
                        className="btn bg-[#FFE200] text-ink text-[11px] py-1.5 inline-flex items-center justify-center gap-1.5 disabled:opacity-45"
                      >
                        <img src={RATTIE_STICKERS.plane} alt="" draggable={false} className="w-4 h-4 object-contain shrink-0" />
                        <span>Skip &amp; take another (−1 chance · {remainingChances} left)</span>
                      </button>
                    )}

                    <label className="flex flex-col gap-1 font-mono text-[11px] uppercase text-ink dark:text-fg">
                      <span>1 · Google Drive / Story / Post Link</span>
                      <input
                        type="url"
                        value={challengeLink}
                        onChange={(e) => { setChallengeLink(e.target.value); setNote(null); }}
                        placeholder="https://drive.google.com/… or social link"
                        className="border-[3px] border-ink dark:border-line rounded-xl px-2.5 py-1.5 font-sans text-xs font-medium bg-[#FFFBE6] dark:bg-[#14171F] text-ink dark:text-fg focus:bg-white dark:focus:bg-[#1B1E26] focus:outline-none"
                      />
                    </label>

                    <label className="flex flex-col gap-1 font-mono text-[11px] uppercase text-ink dark:text-fg">
                      <span>2 · Short note to organizers</span>
                      <textarea
                        rows={2}
                        maxLength={320}
                        value={challengeNote}
                        onChange={(e) => { setChallengeNote(e.target.value); setNote(null); }}
                        placeholder={currentTask.proofHint || 'Where did you upload/post it? Add any extra detail…'}
                        className="w-full resize-none border-[3px] border-ink dark:border-line rounded-xl px-2.5 py-1.5 font-sans text-xs font-medium bg-[#F0FCFF] dark:bg-[#14171F] text-ink dark:text-fg focus:bg-white dark:focus:bg-[#1B1E26] focus:outline-none"
                      />
                    </label>

                    {note && (
                      <p className={`font-mono text-xs ${note.kind === 'ok' ? 'text-[#15803D] dark:text-[#4ADE80]' : 'text-hot'}`}>
                        {note.text}
                      </p>
                    )}

                    <button type="submit" disabled={busy} className="btn bg-neon text-ink text-xs inline-flex items-center justify-center gap-1.5 disabled:opacity-50">
                      <img src={RATTIE_STICKERS.check} alt="" draggable={false} className="w-4 h-4 object-contain shrink-0" />
                      <span>{busy ? 'Sending proof…' : `Submit proof (+${rewardPts} PTS)`}</span>
                    </button>
                  </form>
                )}

                {todayMcSubmission && todayMcSubmission.status !== 'rejected' && (
                  <div className="border-[3px] border-ink rounded-xl bg-gradient-to-br from-[#E2FFD6] via-[#FFF9CC] to-[#E0FBFC] p-3 space-y-2 shadow-b2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-extrabold uppercase text-xs text-ink">
                        {currentTask?.title || myMouseChallenge?.currentTaskTitle || 'Today’s Mouse Challenge'}
                      </span>
                      <span className={`tag text-[10px] inline-flex items-center gap-1 ${todayMcSubmission.status === 'approved' ? 'bg-neon text-ink' : 'bg-[#FFE200] text-ink'}`}>
                        <img
                          src={todayMcSubmission.status === 'approved' ? RATTIE_STICKERS.check : RATTIE_STICKERS.clock}
                          alt=""
                          draggable={false}
                          className="w-3.5 h-3.5 object-contain shrink-0"
                        />
                        <span>
                          {todayMcSubmission.status === 'approved'
                            ? `Approved (+${todayMcSubmission.points || rewardPts} PTS)`
                            : 'Sent for review'}
                        </span>
                      </span>
                    </div>
                    {todayMcSubmission.proofValue && (
                      <p className="text-xs font-semibold text-ink break-words bg-white border-2 border-ink rounded-lg px-2.5 py-1.5">
                        {todayMcSubmission.proofValue}
                      </p>
                    )}
                    <p className="font-mono text-[11px] font-bold text-ink/80">
                      {todayMcSubmission.status === 'approved'
                        ? 'Your points have been added to your account! Draw another challenge tomorrow.'
                        : 'Organizers are reviewing your proof in Submissions. Points arrive right after approval.'}
                    </p>
                  </div>
                )}

                {note && !currentTask && !todayMcSubmission && (
                  <p className="font-mono text-xs text-hot">{note.text}</p>
                )}
              </div>
            )}

            {phase === 'deal-done' && (<>
              <div className="tag bg-neon text-ink self-start !text-[9px]">Deal sealed</div>
              <div className="border-2 border-ink dark:border-line rounded-xl px-2.5 py-2 bg-white dark:bg-[#232732] space-y-1.5">
                <p className="text-xs sm:text-sm font-extrabold uppercase flex items-center gap-1.5">
                  <span>Thank you for the deal, my friend! — Rattie Patty</span>
                  <img src={RATTIE_STICKERS.handshake} alt="" draggable={false} className="w-5 h-5 object-contain shrink-0" />
                </p>
                <p className="font-medium text-[11px] leading-snug">
                  {dealDoneInfo?.kind === 'gift'
                    ? `Your secret gift has been delivered anonymously to ${dealDoneInfo.targetName}! Nobody will ever know it was you!`
                    : dealDoneInfo?.kind === 'challenge'
                      ? `Mouse challenge sent to organizers! +${dealDoneInfo.rewardPts || rewardPts} PTS will be credited after review.`
                      : `Your heist request on ${dealDoneInfo?.targetName || 'them'} has been sent to the organizers for approval. Once approved, they’ll never know who robbed them!`}
                </p>
                <div className="bg-[#ECEBE4] dark:bg-[#2A2F3D] border-2 border-ink dark:border-line rounded-lg p-2 shadow-inner">
                  <p className="font-sans font-bold italic text-[11px] text-ink dark:text-fg">“{dealDoneInfo?.joke}”</p>
                </div>
              </div>
              <div className="flex gap-2 pt-0.5">
                <button className="btn bg-sun text-ink !px-2.5 !py-1.5 text-[11px] flex-1" onClick={() => { resetForms(); setPhase('hello'); }}>Another deal</button>
                <button className="btn bg-white dark:bg-[#232732] text-ink dark:text-fg !px-2.5 !py-1.5 text-[11px] flex-1" onClick={close}>Bye, Rattie!</button>
              </div>
            </>)}
          </div>

          {/* User's own Rattie Patty sprite peeking on the corner */}
          <div aria-hidden="true" className="absolute -right-3 -bottom-6 sm:-right-4 sm:-bottom-7 w-16 h-16 sm:w-20 sm:h-20 pointer-events-none z-30">
            {happy && (
              <span key={sent} className="mascot-float absolute left-1/2 -top-3 -translate-x-1/2 border-2 border-ink bg-neon text-ink rounded px-2 py-0.5 font-mono font-bold text-xs shadow-b2">
                +{GOSSIP_POINTS}
              </span>
            )}
            <img
              src={s.src}
              alt=""
              draggable={false}
              decoding="async"
              className="w-full h-full object-contain mascot-breathe"
              style={{
                filter: 'drop-shadow(2px 3px 0 rgba(17,17,17,0.85))',
              }}
            />
          </div>
        </div>
      </div>
    );
  }

  /* ---------- roaming on the page ---------- */
  const p = place(scene);
  if (!scene || !p) return null;
  const pose = scene.walking ? RUN[frame % RUN.length] : scene.pose;
  const sp = SPRITES[pose] || SPRITES.idle;
  const w = sp.w * S, h = sp.h * S;
  const edge = scene.kind === 'edge';
  const ty = edge ? 0 : scene.dive * BOX_H;
  const tx = !edge ? 0 : scene.side === 'l' ? -(w - EDGE_W) - EDGE_W * scene.dive : EDGE_W * scene.dive;
  const anim = scene.walking ? 'mascot-hop' : scene.extra === 'gnaw' ? 'mascot-nibble' : !edge && (pose === 'idle' || pose === 'alert') && !scene.dive ? 'mascot-breathe' : '';
  const bubbleRight = p.left > vwidth() * 0.55;

  return (
    <div className="absolute left-0 top-0 w-full h-0 z-40 pointer-events-none" style={{ overflowX: 'clip' }}>
      <div role="button" tabIndex={0} title="Don’t click me!" aria-label="Rattie Patty — please don’t click"
        onClick={onClick} onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && onClick()}
        className="absolute cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-cobalt focus-visible:rounded-xl hover:scale-110 transition-transform duration-150"
        style={{
          left: p.left, top: p.top, width: p.cw, height: BOX_H,
          pointerEvents: scene.dive >= 0.95 ? 'none' : 'auto',
          transition: scene.instant ? 'transform 150ms ease' : scene.walking ? `left ${scene.ms}ms linear, top ${scene.ms}ms linear, transform 150ms ease` : 'transform 150ms ease',
        }}>
        <div className={anim}>
          <div style={{ width: p.cw, height: BOX_H, overflow: 'hidden', display: 'flex', alignItems: 'flex-end', justifyContent: edge ? 'flex-start' : 'center' }}>
            <img src={sp.src} alt="" draggable={false} decoding="async"
              style={{ width: w, height: h, objectFit: 'contain', flexShrink: 0, userSelect: 'none', filter: 'drop-shadow(0 2px 1px rgba(17,17,17,0.18))', transform: `translate(${tx}px, ${ty}px) scaleX(${scene.flip})`, transition: 'transform .45s ease' }} />
          </div>
        </div>

        {scene.say && (
          <span className="mascot-pop absolute whitespace-nowrap border-2 border-ink dark:border-line bg-white dark:bg-[#1B1E26] text-ink dark:text-fg rounded px-2 py-1 font-mono text-[11px] font-bold shadow-b2"
            style={{ bottom: `calc(100% - ${Math.round(ty)}px + 4px)`, ...(bubbleRight ? { right: 0 } : { left: 0 }) }}>{WARNING}</span>
        )}
        {scene.extra === 'zzz' && !scene.walking && scene.dive < 0.5 && (<>
          <span className="mascot-zzz absolute font-mono font-bold text-[11px]" style={{ right: -2, top: 8 }}>z</span>
          <span className="mascot-zzz absolute font-mono font-bold text-[9px]" style={{ right: -9, top: 2, animationDelay: '.8s' }}>z</span>
        </>)}
        {scene.extra === 'gnaw' && !scene.walking && [0, 1, 2].map((i) => (
          <span key={i} className="mascot-crumb absolute w-1 h-1 bg-ink" style={{ left: BOX_W - 3 + i * 3, top: BOX_H - 12, animationDelay: `${i * 0.3}s`, '--dx': `${4 + i * 3}px` }} />
        ))}
      </div>
    </div>
  );
}
