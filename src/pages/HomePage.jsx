import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Marquee from '../components/layout/Marquee.jsx';
import Header from '../components/layout/Header.jsx';
import MissionsSection from '../components/missions/MissionsSection.jsx';
import { useApp } from '../context/AppContext.jsx';
import { countryOf } from '../hooks/useGame.js';
import PointsDelta from '../components/ui/PointsDelta.jsx';
import RattieBadge from '../components/ui/RattieBadge.jsx';
import MouseAvatar from '../components/ui/MouseAvatar.jsx';
import { SPRITES } from '../components/mascot/sprites.js';
import { HOME_MARQUEE_TOP, HOME_MARQUEE_BOTTOM } from '../config/settings.js';
import { formatScore } from '../utils/format.js';
import { ERASMUS_SPRITES, ERASMUS_STICKERS } from '../assets/erasmus/index.js';
import { HUB_STICKERS } from '../assets/stickers/index.js';
import { CUSTOM_STICKERS } from '../assets/custom_stickers/index.js';
import { MOUSE_STICKERS } from '../assets/mouse_stickers/index.js';
import kawaiiDragon from '../assets/costumes/kawaii_dragon.png';

const NAV = [
  { id: 'schedule', sticker: ERASMUS_STICKERS.scrollDoc, frames: ['watch1', 'watch2', 'watch3', 'watch4'], anim: 'mascot-breathe', speed: 700, to: '/schedule', title: 'Schedule', titleDesktop: 'Schedule & timeline', text: 'Daily mission timeline, pop-up session alerts, and assigned checkpoints.', cta: 'Open', ctaDesktop: 'View full schedule', cls: 'bg-sun', btn: 'bg-ink text-sun' },
  { id: 'secret-friend', sticker: MOUSE_STICKERS.mouseGift, frames: ['gift1', 'gift3', 'gift2', 'gift4'], anim: 'mascot-breathe', speed: 700, to: '/secret-friend', title: 'Secret friend', titleDesktop: 'Secret friend', text: 'Receive your match, deliver gifts, and uncover who has your wishlist.', cta: 'Open', ctaDesktop: 'Go to secret friend', cls: 'bg-neon', btn: 'bg-ink text-neon' },
  { id: 'killer-game', sticker: MOUSE_STICKERS.mouseSkull, frames: ['mafia1', 'mafia2', 'mafia3', 'mafia4'], anim: 'mascot-breathe', speed: 750, to: '/killer-game', title: 'Killer', titleDesktop: 'Killer game', text: 'Your secret target is assigned. Tag rivals with verbal traps before you get tagged.', cta: 'Open', ctaDesktop: 'Go to killer game', cls: 'bg-hot text-white', btn: 'bg-white text-hot' },
  { id: 'oscar', sticker: MOUSE_STICKERS.mouseOscar, frames: ['oscar1', 'oscar2', 'oscar3', 'oscar4'], anim: 'mascot-breathe', speed: 700, to: '/oscar', title: 'Oscar Night', titleDesktop: 'Oscar Night', text: 'Create your film crew, send your nominees to the voting and cast your Oscar ballot.', cta: 'Open', ctaDesktop: 'Go to Oscar Night', cls: 'bg-ink text-white', btn: 'bg-sun text-ink' },
  { id: 'punishment', sticker: ERASMUS_STICKERS.folderLock, frames: ['guilty1', 'guilty2', 'guilty3'], anim: 'mascot-breathe', speed: 750, to: '/punishment', title: 'Punish box', titleDesktop: 'Punishment box', text: 'Write a punishment (+2 points) or dare to pull one out of the box (−4 points).', cta: 'Open', ctaDesktop: 'Open the box', cls: 'bg-[#FF94B8]', btn: 'bg-ink text-white' },
  { id: 'mouse-run', sticker: ERASMUS_STICKERS.cheese, frames: ['play2048_1', 'play2048_2', 'play2048_3', 'play2048_4'], anim: 'mascot-breathe', speed: 700, to: '/mouse-run', title: 'Rattie 2048', titleDesktop: 'Rattie 2048', text: 'Slide & merge tiles to reach 2048! Your best score is saved — Top 3 win +500, +200 & +100 PTS.', cta: 'Play', ctaDesktop: 'Play 2048', cls: 'bg-[#B89CFF]', btn: 'bg-ink text-white' },
  { id: 'gossips', sticker: MOUSE_STICKERS.mouseMegaphone, customFrames: [MOUSE_STICKERS.mouseMegaphone], anim: 'mascot-breathe', speed: 700, to: '/gossips', title: 'Gossips', titleDesktop: 'Gossip board', text: 'Write a gossip anonymously (+2 points each). Reading the board opens only with the password from the organizers.', cta: 'Open', ctaDesktop: 'Open gossip board', cls: 'bg-[#FF6E2D] text-ink', btn: 'bg-ink text-[#FF6E2D]' },
  { id: 'reflection', sticker: ERASMUS_STICKERS.campfire, frames: ['reflect1', 'reflect2', 'reflect3', 'reflect4'], anim: 'mascot-breathe', speed: 800, to: '/reflection', title: 'Reflection', titleDesktop: 'Daily reflection', text: "Gather with your evening team, answer today's questions & earn +50 PTS together.", cta: 'Open', ctaDesktop: 'Go to reflection', cls: 'bg-cobalt text-white', btn: 'bg-white text-cobalt' },
  { id: 'crocodile', sticker: HUB_STICKERS.crocodileBanner, customFrames: [kawaiiDragon, HUB_STICKERS.crocodileMascot], anim: 'mascot-breathe', speed: 750, to: '/crocodile', title: 'Crocodile', titleDesktop: 'Crocodile', text: 'Team charades across 5 categories! One-time +8 PTS & +800 Coins per participant; turn passes when guessed.', cta: 'Play', ctaDesktop: 'Play Crocodile', cls: 'bg-[#00E676] text-ink', btn: 'bg-ink text-[#00E676]' },
  { id: 'erasmus-plus', sticker: HUB_STICKERS.erasmusBadge, customFrames: [ERASMUS_SPRITES.trioWalk, ERASMUS_SPRITES.trioCurious, ERASMUS_SPRITES.trioCheer], anim: 'mascot-breathe', speed: 750, to: '/erasmus-plus', title: 'Erasmus+', titleDesktop: 'Erasmus+', text: 'Essentials, official links & 9 interactive Pretty Patty competence games (0–100 PTS).', cta: 'Open', ctaDesktop: 'Open Erasmus+', cls: 'bg-[#FFE200] text-ink', btn: 'bg-ink text-[#FFE200]' },
  { id: 'daily-voting', sticker: CUSTOM_STICKERS.dailyVoting, customFrames: [CUSTOM_STICKERS.dailyVoting, CUSTOM_STICKERS.dailyWinner], anim: 'mascot-breathe', speed: 750, to: '/daily-voting', title: 'Voting', titleDesktop: 'Daily voting', text: 'Vote anonymously each day in 6+ categories. Every category winner gets +50 PTS.', cta: 'Vote', ctaDesktop: 'Open daily voting', cls: 'bg-[#CBE6FF] text-ink', btn: 'bg-ink text-[#CBE6FF]' },
];

// Static image by default; animates only when hovered
function CardMouse({ frames, customFrames, anim, speed = 700, hovered }) {
  const list = customFrames || frames || [];
  const [idx, setIdx] = useState(0);
  useEffect(() => {
    if (!hovered || list.length <= 1) {
      setIdx(0);
      return undefined;
    }
    const t = setInterval(() => setIdx((i) => (i + 1) % list.length), speed);
    return () => clearInterval(t);
  }, [hovered, list.length, speed]);

  const src = customFrames
    ? customFrames[idx % customFrames.length]
    : (SPRITES[frames[idx % frames.length]] || SPRITES.idle).src;
  return (
    <div className="w-14 h-14 sm:w-20 sm:h-20 xl:w-[88px] xl:h-[88px] shrink-0 flex items-end justify-center transition-transform duration-200 ease-out group-hover:scale-110 group-hover:-rotate-3">
      <img
        src={src}
        alt=""
        draggable={false}
        decoding="async"
        className={`w-full h-full object-contain object-bottom select-none drop-shadow-[0_2px_0_rgba(17,17,17,0.18)] ${hovered ? anim : ''}`}
      />
    </div>
  );
}

function NavCard({ n, hiddenTag, dim }) {
  const [hovered, setHovered] = useState(false);
  return (
    <div
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocus={() => setHovered(true)}
      onBlur={() => setHovered(false)}
      className={`group border-[2.5px] sm:border-[3px] border-ink p-3 sm:p-4 rounded-xl sm:rounded-2xl shadow-b4 sm:shadow-b6 hover:-translate-y-0.5 hover:shadow-b8 transition-all flex flex-row items-stretch justify-between gap-2 sm:gap-3 min-w-0 ${n.cls} ${dim(n.id)}`}
    >
      <div className="min-w-0 flex-1 flex flex-col justify-between items-start gap-2.5 sm:gap-3 text-left">
        <div className="min-w-0 w-full">
          {hiddenTag(n.id)}
          <div className="flex items-center gap-1.5 min-w-0">
            {n.sticker && (
              <img src={n.sticker} alt="" draggable={false} className="hidden sm:block w-6 h-6 object-contain shrink-0 drop-shadow-[0_1px_0_rgba(17,17,17,0.2)]" />
            )}
            <h3 className="text-[15px] sm:text-xl xl:text-[22px] font-extrabold uppercase leading-[1.08] tracking-tight break-words">
              <span className="sm:hidden">{n.title}</span>
              <span className="hidden sm:inline">{n.titleDesktop || n.title}</span>
            </h3>
          </div>
        </div>
        {n.href ? (
          <a href={n.href} target="_blank" rel="noopener noreferrer" className={`btn !px-2.5 !py-1 sm:!px-3.5 sm:!py-1.5 text-[11px] sm:text-xs font-extrabold leading-tight self-start ${n.btn}`}>
            <span className="sm:hidden">{n.cta}</span>
            <span className="hidden sm:inline">{n.ctaDesktop}</span>
            <span aria-hidden="true">→</span>
          </a>
        ) : (
          <Link to={n.to} className={`btn !px-2.5 !py-1 sm:!px-3.5 sm:!py-1.5 text-[11px] sm:text-xs font-extrabold leading-tight self-start ${n.btn}`}>
            <span className="sm:hidden">{n.cta}</span>
            <span className="hidden sm:inline">{n.ctaDesktop}</span>
            <span aria-hidden="true">→</span>
          </Link>
        )}
      </div>
      <div className="shrink-0 flex items-center sm:items-end justify-end self-stretch">
        <CardMouse frames={n.frames} customFrames={n.customFrames} anim={n.anim} speed={n.speed} hovered={hovered} />
      </div>
    </div>
  );
}

export default function HomePage() {
  const { users, accountId, isAdmin, openAuth, logoutAdmin, pendingCount, lastChange, homeHidden, homeReady } = useApp();
  const vis = (id) => isAdmin || (homeReady && !homeHidden[id]);      // hidden by the admin = not shown to participants
  const dim = (id) => (isAdmin && homeHidden[id] ? 'opacity-50' : '');
  const hiddenTag = (id) => isAdmin && homeHidden[id] && <span className="tag bg-sun !text-[9px] sm:text-xs">HIDDEN</span>;
  const cards = NAV.filter((n) => vis(n.id));
  return (
    <>
      <Marquee items={HOME_MARQUEE_TOP} />
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-4 sm:py-8 flex flex-col gap-6 sm:gap-10">
        <div>
          <Header />
          <div className="box shadow-b8 overflow-hidden">
            <div className="bg-[#FFE200] border-b-[3px] border-ink px-3 sm:px-6 py-2 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span className="inline-block w-2.5 h-2.5 bg-ink shrink-0" />
                <span className="font-mono font-extrabold text-xs tracking-wider uppercase text-ink truncate">ERASMUS+</span>
                {isAdmin && <span className="tag bg-white text-ink !text-[9px]">ADMIN</span>}
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => isAdmin && logoutAdmin()}
                  title="Participant view"
                  aria-label="Participant view"
                  className={`border-2 border-ink rounded-lg px-2.5 py-0.5 font-mono text-[10px] sm:text-[11px] font-extrabold uppercase transition flex items-center gap-1 cursor-pointer ${
                    !isAdmin
                      ? 'bg-neon text-ink shadow-b2'
                      : 'bg-white text-ink/70 hover:text-ink'
                  }`}
                >
                  <span>User</span>
                </button>
                {isAdmin ? (
                  <Link
                    to="/admin"
                    title="Open Admin Panel"
                    aria-label="Open Admin Panel"
                    className="relative bg-white border-2 border-ink text-ink rounded-lg px-2.5 py-0.5 font-mono text-[10px] sm:text-[11px] font-extrabold uppercase shadow-b2 transition flex items-center gap-1"
                  >
                    <span>Admin</span>
                    {pendingCount > 0 && (
                      <span className="absolute -top-1.5 -right-1.5 min-w-[17px] h-[17px] px-1 rounded-full bg-hot text-white border-[1.5px] border-ink font-mono text-[9px] font-extrabold inline-flex items-center justify-center leading-none pointer-events-none">
                        {pendingCount > 99 ? '99+' : pendingCount}
                      </span>
                    )}
                  </Link>
                ) : (
                  <button
                    type="button"
                    onClick={openAuth}
                    title="Admin Login"
                    aria-label="Admin Login"
                    className="bg-white border-2 border-ink text-ink/85 hover:text-ink rounded-lg px-2.5 py-0.5 font-mono text-[10px] sm:text-[11px] font-extrabold uppercase transition flex items-center gap-1 cursor-pointer"
                  >
                    <span>Admin</span>
                  </button>
                )}
              </div>
            </div>
            <div className="px-4 py-3 sm:px-6 sm:py-4 bg-white flex flex-wrap items-center justify-between gap-2">
              <h1 className="text-xl sm:text-3xl font-extrabold uppercase leading-none tracking-tight">HUB FOR YOUTH</h1>
              <span className="font-mono text-[10px] sm:text-xs font-bold uppercase text-mute">Daily missions · games · leaderboard</span>
            </div>
          </div>
        </div>

        {vis('missions') && <div className={dim('missions')}>{hiddenTag('missions')}<MissionsSection /></div>}

        <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6">
          {vis('ranking') && (
            <div className={`lg:col-span-5 lg:relative lg:min-h-[18rem] ${dim('ranking')}`}>
              <div className="box overflow-hidden flex flex-col lg:absolute lg:inset-0">
                <div className="bg-sun border-b-[3px] border-ink px-3.5 py-2 font-mono font-extrabold uppercase flex items-center justify-between gap-2 shrink-0 text-xs sm:text-sm">
                  <span className="flex items-center gap-2">
                    <img src={MOUSE_STICKERS.awardTrophy} alt="" className="w-6 h-6 object-contain shrink-0" draggable={false} />
                    <span>Leaderboard</span>
                  </span>
                  <span className="font-mono text-[11px] lg:hidden">Top 5</span>
                </div>
                <div className="divide-y-[2.5px] divide-ink flex-1 overflow-y-auto">
                  {users.map((p, i) => (
                    <div
                      key={p.id}
                      className={`p-2 sm:p-2.5 items-center justify-between gap-2 ${i >= 5 ? 'hidden lg:flex' : 'flex'} ${p.id === accountId ? 'bg-sun/35' : 'hover:bg-paper/60 transition-colors'}`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        {p.id === accountId ? (
                          <Link
                            to="/mouse-avatar"
                            title="Customize my mouse"
                            className="shrink-0 rounded-lg hover:scale-105 hover:ring-2 hover:ring-ink transition-transform"
                          >
                            <MouseAvatar user={p} size="w-7 h-7 sm:w-8 sm:h-8" rounded="rounded-lg" border="border-2 border-ink" />
                          </Link>
                        ) : (
                          <MouseAvatar user={p} size="w-7 h-7 sm:w-8 sm:h-8" rounded="rounded-lg" border="border-2 border-ink" />
                        )}
                        <div className="min-w-0">
                          <div className="flex items-center gap-1 min-w-0 text-xs sm:text-sm">
                            <b className="truncate">#{String(i + 1).padStart(2, '0')} {p.name}</b>
                            {p.id === accountId && <span className="font-mono text-[9px] font-bold uppercase text-cobalt shrink-0">· You</span>}
                            <RattieBadge event={p.lastRattieEvent} />
                          </div>
                          <div className="font-mono text-[10px] text-mute flex flex-wrap items-center gap-1.5">
                            <span>{countryOf(p) || '—'}</span>
                            {isAdmin && !p.isDemo && (
                              <span
                                className={`inline-block border border-ink rounded px-1 py-0 text-[8px] font-extrabold uppercase leading-tight ${
                                  p.fromProject === false ? 'bg-paper text-mute' : 'bg-neon text-ink'
                                }`}
                              >
                                {p.fromProject === false ? 'Outside' : 'Project'}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                      <b className="font-mono text-xs sm:text-sm tabular-nums whitespace-nowrap shrink-0">{formatScore(p.score)} PTS<PointsDelta change={lastChange[p.id]} /></b>
                    </div>
                  ))}
                  {users.length === 0 && <p className="p-3 font-mono text-xs">No participants yet.</p>}
                </div>
                <div className="bg-paper border-t-[3px] border-ink p-2.5 shrink-0">
                  <Link to="/leaderboard" className="btn bg-sun text-ink w-full !py-1.5 text-xs flex items-center justify-center gap-1.5">
                    <img src={MOUSE_STICKERS.awardTrophy} alt="" className="w-4 h-4 object-contain shrink-0" draggable={false} />
                    <span>View full leaderboard →</span>
                  </Link>
                </div>
              </div>
            </div>
          )}

          <div className={`${vis('ranking') ? 'lg:col-span-7 lg:grid-cols-2 xl:grid-cols-3' : 'lg:col-span-12 lg:grid-cols-3'} grid grid-cols-2 gap-2.5 sm:gap-3.5`}>
            {cards.map((n) => (
              <NavCard
                key={n.to}
                n={n}
                hiddenTag={hiddenTag}
                dim={dim}
              />
            ))}
          </div>
        </section>
      </div>
      <Marquee className="bg-neon text-ink" items={HOME_MARQUEE_BOTTOM} />
    </>
  );
}
