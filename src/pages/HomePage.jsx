import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Marquee from '../components/layout/Marquee.jsx';
import Header from '../components/layout/Header.jsx';
import MissionsSection from '../components/missions/MissionsSection.jsx';
import ModalShell from '../components/modals/ModalShell.jsx';
import { useApp } from '../context/AppContext.jsx';
import { countryOf } from '../hooks/useGame.js';
import PointsDelta from '../components/ui/PointsDelta.jsx';
import RattieBadge from '../components/ui/RattieBadge.jsx';
import MouseAvatar from '../components/ui/MouseAvatar.jsx';
import { SPRITES } from '../components/mascot/sprites.js';
import {
  GOSSIP_MIN_WORDS,
  GOSSIP_POINTS,
  HOME_MARQUEE_BOTTOM,
  HOME_MARQUEE_TOP,
  REFLECTION_POINTS_PER_DAY,
  SF_PROFILE_BONUS,
} from '../config/settings.js';
import { formatScore } from '../utils/format.js';
import { ERASMUS_SPRITES } from '../assets/erasmus/index.js';
import { HUB_STICKERS } from '../assets/stickers/index.js';
import { CUSTOM_STICKERS } from '../assets/custom_stickers/index.js';
import { MOUSE_STICKERS } from '../assets/mouse_stickers/index.js';
import { V2_STICKERS } from '../assets/v2_stickers/index.js';
import { GAME_CARDS } from './GamesPage.jsx';

const NAV = [
  { id: 'schedule', sticker: V2_STICKERS.mouseCalendar, frames: ['watch1', 'watch2', 'watch3', 'watch4'], anim: 'mascot-breathe', speed: 700, to: '/schedule', title: 'Schedule', titleDesktop: 'Schedule & timeline', text: 'Daily mission timeline, pop-up session alerts, and assigned checkpoints. Check when workshops, breaks, and evening events begin each day so you never miss a beat.', cta: 'Open', ctaDesktop: 'View full schedule', cls: 'bg-sun', btn: 'bg-ink text-sun' },
  { id: 'secret-friend', sticker: V2_STICKERS.mouseGift, frames: ['gift1', 'gift3', 'gift2', 'gift4'], anim: 'mascot-breathe', speed: 700, to: '/secret-friend', title: 'Secret friend', titleDesktop: 'Secret friend', text: `Receive your secret match, deliver gifts, and uncover who has your wishlist. Fill in your profile for +${SF_PROFILE_BONUS} PTS & Outfit Coins for mouse costumes.`, cta: 'Open', ctaDesktop: 'Go to secret friend', cls: 'bg-neon', btn: 'bg-ink text-neon' },
  { id: 'killer-game', sticker: MOUSE_STICKERS.mouseSkull, frames: ['mafia1', 'mafia2', 'mafia3', 'mafia4'], anim: 'mascot-breathe', speed: 750, to: '/killer-game', title: 'Killer', titleDesktop: 'Killer game', text: 'Your secret target and mystery item are assigned. Tag rivals quietly before you get caught and stay alive until the end for +200 PTS & Outfit Coins.', cta: 'Open', ctaDesktop: 'Go to killer game', cls: 'bg-hot text-white', btn: 'bg-white text-hot' },
  { id: 'oscar', sticker: V2_STICKERS.mouseClapper, frames: ['oscar1', 'oscar2', 'oscar3', 'oscar4'], anim: 'mascot-breathe', speed: 700, to: '/oscar', title: 'Oscar Night', titleDesktop: 'Oscar Night', text: 'Create your film crew, send your nominees to the voting, and cast your Oscar ballot. Draw your secret filming constraints and compete for Best Movie.', cta: 'Open', ctaDesktop: 'Go to Oscar Night', cls: 'bg-ink text-white', btn: 'bg-sun text-ink' },
  { id: 'punishment', sticker: V2_STICKERS.mouseBox, frames: ['guilty1', 'guilty2', 'guilty3'], anim: 'mascot-breathe', speed: 750, to: '/punishment', title: 'Punishment box', titleDesktop: 'Punishment box', text: 'Write a fun, kind dare (+3 PTS & Outfit Coins for mouse costumes, up to 5 a day) or pull one out of the box (−4 PTS) whenever the group wants a challenge.', cta: 'Open', ctaDesktop: 'Open the box', cls: 'bg-[#FF94B8]', btn: 'bg-ink text-white' },
  { id: 'games', childIds: ['mouse-run', 'crocodile'], folderKey: 'games', sticker: SPRITES.play2048_1.src, frames: ['play2048_1', 'play2048_2', 'play2048_3', 'play2048_4'], anim: 'mascot-breathe', speed: 750, title: 'Games', titleDesktop: 'Games', text: 'Open the Games folder to play Rattie 2048 (Outfit Coins for mouse costumes & Top 3 prizes) or Crocodile (team charades for bonus PTS & Outfit Coins).', cta: 'Play', ctaDesktop: 'Open games folder', cls: 'bg-[#B89CFF] text-ink', btn: 'bg-ink text-white' },
  { id: 'gossips', sticker: V2_STICKERS.mouseMegaphone, customFrames: [V2_STICKERS.mouseMegaphone], anim: 'mascot-breathe', speed: 700, to: '/gossips', title: 'Gossips', titleDesktop: 'Gossip board', text: `Share funny moments anonymously (+${GOSSIP_POINTS} PTS & Outfit Coins for every ${GOSSIP_MIN_WORDS}+ word note). Names stay hidden until organizers unlock the board.`, cta: 'Open', ctaDesktop: 'Open gossip board', cls: 'bg-[#FF6E2D] text-ink', btn: 'bg-ink text-[#FF6E2D]' },
  { id: 'reflection', sticker: V2_STICKERS.mouseHeart, frames: ['reflect1', 'reflect2', 'reflect3', 'reflect4'], anim: 'mascot-breathe', speed: 800, to: '/reflection', title: 'Reflection', titleDesktop: 'Daily reflection', text: `Gather with your evening team, answer today's questions & earn +${REFLECTION_POINTS_PER_DAY} PTS + Outfit Coins together. Also includes your private Diary.`, cta: 'Open', ctaDesktop: 'Go to reflection', cls: 'bg-cobalt text-white', btn: 'bg-white text-cobalt' },
  { id: 'erasmus-plus', sticker: HUB_STICKERS.erasmusBadge, customFrames: [ERASMUS_SPRITES.trioWalk, ERASMUS_SPRITES.trioCurious, ERASMUS_SPRITES.trioCheer], anim: 'mascot-breathe', speed: 750, to: '/erasmus-plus', title: 'Erasmus+', titleDesktop: 'Erasmus+', text: 'Quick essentials, Youthpass competences, and official Erasmus+ links in one place. Play 9 interactive Pretty Patty mini-games to earn up to 100 PTS & Outfit Coins.', cta: 'Open', ctaDesktop: 'Open Erasmus+', cls: 'bg-[#FFE200] text-ink', btn: 'bg-ink text-[#FFE200]' },
  { id: 'daily-voting', sticker: V2_STICKERS.mouseStarcard, customFrames: [CUSTOM_STICKERS.dailyVoting, CUSTOM_STICKERS.dailyWinner], anim: 'mascot-breathe', speed: 750, to: '/daily-voting', title: 'Daily voting', titleDesktop: 'Daily voting', text: 'Vote anonymously each day in community categories to celebrate great teamwork. Winners earn Hub PTS & Outfit Coins when organizers publish results.', cta: 'Vote', ctaDesktop: 'Open daily voting', cls: 'bg-[#CBE6FF] text-ink', btn: 'bg-ink text-[#CBE6FF]' },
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
    <div className="w-14 h-14 sm:w-16 sm:h-16 md:w-[74px] md:h-[74px] shrink-0 flex items-center sm:items-end justify-center transition-transform duration-200 ease-out group-hover:scale-110 group-hover:-rotate-3">
      <img
        src={src}
        alt=""
        draggable={false}
        decoding="async"
        className={`w-full h-full object-contain sm:object-bottom select-none drop-shadow-[0_2px_0_rgba(17,17,17,0.18)] ${hovered ? anim : ''}`}
      />
    </div>
  );
}

function NavCard({ n, hiddenTag, dim, onOpenFolder }) {
  const [hovered, setHovered] = useState(false);
  const Wrapper = n.folderKey ? 'button' : n.href ? 'a' : Link;
  const wrapperProps = n.folderKey
    ? { type: 'button', onClick: () => onOpenFolder(n.folderKey) }
    : n.href
      ? { href: n.href, target: '_blank', rel: 'noopener noreferrer' }
      : { to: n.to };

  return (
    <Wrapper
      {...wrapperProps}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocus={() => setHovered(true)}
      onBlur={() => setHovered(false)}
      className={`group relative overflow-hidden border-[2.5px] sm:border-[3px] border-ink p-3 sm:p-4 rounded-xl sm:rounded-2xl shadow-b4 sm:shadow-b6 hover:-translate-y-0.5 hover:shadow-b8 transition-all flex flex-col justify-between min-h-[96px] sm:min-h-0 min-w-0 text-left cursor-pointer ${n.cls} ${dim(n.id, n.childIds)}`}
    >
      {/* Mobile (< sm): full 1-line title + visual CTA on left, vertically centered mouse sticker on the right; whole card is clickable */}
      <div className="sm:hidden flex flex-col justify-between gap-2.5 flex-1">
        <div className="relative z-10 w-full min-w-0 text-left">
          {hiddenTag(n.id, n.childIds)}
          <h3 className="font-extrabold uppercase leading-none tracking-tight whitespace-nowrap text-[13px] xs:text-[14px]">
            {n.title}
          </h3>
        </div>
        <div className="relative z-10 mt-auto flex items-end justify-start">
          <span className={`btn !px-2.5 !py-1 text-[11px] font-extrabold leading-tight self-start ${n.btn}`}>
            <span>{n.cta}</span>
            <span aria-hidden="true">→</span>
          </span>
        </div>
        <div className="pointer-events-none absolute right-1.5 top-1/2 -translate-y-1/2 z-0 flex items-center justify-end">
          <CardMouse frames={n.frames} customFrames={n.customFrames} anim={n.anim} speed={n.speed} hovered={hovered} />
        </div>
      </div>

      {/* Expanded (tablet / desktop): full sticker, title, mouse, centered description & full CTA */}
      <div className="hidden sm:flex flex-col justify-between gap-3 h-full">
        <div>
          {hiddenTag(n.id, n.childIds)}
          <div className="flex items-center gap-1.5 min-w-0">
            {n.sticker && (
              <img src={n.sticker} alt="" draggable={false} className="w-7 h-7 sm:w-8 sm:h-8 xl:w-7 xl:h-7 object-contain shrink-0 drop-shadow-[0_1px_0_rgba(17,17,17,0.2)]" />
            )}
            <h3 className="text-2xl sm:text-[26px] xl:text-[24px] font-extrabold uppercase leading-[1.06] tracking-tight">
              {n.titleDesktop || n.title}
            </h3>
          </div>
        </div>
        <div className="flex items-center justify-between gap-2.5 my-auto">
          {n.text && (
            <p className="font-sans text-xs sm:text-sm font-bold leading-snug flex-1 min-w-0">
              {n.text}
            </p>
          )}
          <CardMouse frames={n.frames} customFrames={n.customFrames} anim={n.anim} speed={n.speed} hovered={hovered} />
        </div>
        <span className={`btn !px-3.5 !py-1.5 text-xs font-extrabold leading-tight self-start ${n.btn}`}>
          <span>{n.ctaDesktop}</span>
          <span aria-hidden="true">→</span>
        </span>
      </div>
    </Wrapper>
  );
}

export default function HomePage() {
  const { users, accountId, isAdmin, openAuth, logoutAdmin, pendingCount, lastChange, homeHidden, homeReady, dailyVotingConfig } = useApp();
  const [gamesOpen, setGamesOpen] = useState(false);
  const dailyVotingOpen = Boolean(
    dailyVotingConfig &&
    dailyVotingConfig.status === 'active' &&
    dailyVotingConfig.visibleToParticipants !== false,
  );
  const vis = (id) => {
    if (isAdmin) return true;
    if (!homeReady || homeHidden[id]) return false;
    if (id === 'daily-voting') return dailyVotingOpen;
    return true;
  };
  const visCard = (n) => (n.childIds ? (isAdmin || n.childIds.some((cid) => vis(cid))) : vis(n.id));
  const allChildrenHidden = (childIds) => Array.isArray(childIds) && childIds.length > 0 && childIds.every((cid) => homeHidden[cid]);
  const dim = (id, childIds) => {
    if (!isAdmin) return '';
    if (childIds) return allChildrenHidden(childIds) ? 'opacity-50' : '';
    return homeHidden[id] || (id === 'daily-voting' && !dailyVotingOpen) ? 'opacity-50' : '';
  };
  const hiddenTag = (id, childIds) => {
    if (!isAdmin) return null;
    if (childIds) return allChildrenHidden(childIds) ? <span className="tag bg-sun !text-[9px] sm:text-xs">HIDDEN</span> : null;
    if (homeHidden[id]) return <span className="tag bg-sun !text-[9px] sm:text-xs">HIDDEN</span>;
    if (id === 'daily-voting' && !dailyVotingOpen) return <span className="tag bg-paper !text-[9px] sm:text-xs">CLOSED</span>;
    return null;
  };
  const cards = NAV.filter(visCard);
  const visibleGames = GAME_CARDS.filter((g) => isAdmin || (homeReady && !homeHidden?.[g.id]));

  return (
    <>
      <Marquee items={HOME_MARQUEE_TOP} />
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-4 sm:py-8 flex flex-col gap-6 sm:gap-10">
        <div>
          <Header />
          <div className="box shadow-b8 overflow-hidden">
            <div className="bg-[#FFE200] border-b-[3px] border-ink px-3 sm:px-6 py-2 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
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
                <div className="bg-sun border-b-[3px] border-ink px-4 py-3 flex items-center justify-between gap-2 shrink-0">
                  <h2 className="text-base sm:text-xl font-extrabold uppercase flex items-center gap-2.5">
                    <img src={V2_STICKERS.mousePodium} alt="" className="w-7 h-7 sm:w-8 sm:h-8 object-contain shrink-0" draggable={false} />
                    <span>Leaderboard</span>
                  </h2>
                  <span className="font-mono text-[11px] font-bold uppercase lg:hidden">Top 5</span>
                </div>
                <div className="divide-y-[2.5px] divide-ink flex-1 overflow-y-auto">
                  {users.map((p, i) => {
                    const blurMode = p.leaderboardBlur === 'row' || p.leaderboardBlur === 'points' ? p.leaderboardBlur : 'none';
                    const isSelf = p.id === accountId;
                    const hideRow = !isAdmin && !isSelf && blurMode === 'row';
                    const hidePoints = !isAdmin && !isSelf && (blurMode === 'row' || blurMode === 'points');
                    return (
                      <div
                        key={p.id}
                        className={`p-2 sm:p-2.5 items-center justify-between gap-2 ${i >= 5 ? 'hidden lg:flex' : 'flex'} ${isSelf ? 'bg-sun/35' : 'hover:bg-paper/60 transition-colors'}`}
                      >
                        {hideRow ? (
                          <div className="flex items-center gap-2 min-w-0" aria-label="Hidden participant">
                            <img
                              src={MOUSE_STICKERS.anonSunglasses}
                              alt="Anonymous mouse"
                              className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg border-2 border-ink bg-paper object-contain p-0.5 shrink-0"
                              draggable={false}
                            />
                            <div className="min-w-0">
                              <div className="text-xs sm:text-sm truncate">
                                <b className="font-mono uppercase tracking-wider">#{String(i + 1).padStart(2, '0')} XXXXX</b>
                              </div>
                              <div className="font-mono text-[10px] text-mute">Hidden</div>
                            </div>
                          </div>
                        ) : (
                          <div className="flex items-center gap-2 min-w-0">
                            {isSelf ? (
                              <Link
                                to="/mouse-avatar"
                                title="Wardrobe"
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
                                {isSelf && <span className="font-mono text-[9px] font-bold uppercase text-cobalt shrink-0">· You</span>}
                                {(isSelf || isAdmin) && blurMode !== 'none' && (
                                  <span className="font-mono text-[9px] font-bold uppercase text-cobalt shrink-0">🔒</span>
                                )}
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
                        )}
                        <b className="font-mono text-xs sm:text-sm tabular-nums whitespace-nowrap shrink-0">
                          {hidePoints ? (
                            <span className="tracking-wider" aria-label="Hidden points">
                              XXXXX PTS
                            </span>
                          ) : (
                            <>{formatScore(p.score)} PTS<PointsDelta change={lastChange[p.id]} /></>
                          )}
                        </b>
                      </div>
                    );
                  })}
                  {users.length === 0 && <p className="p-3 font-mono text-xs">No participants yet.</p>}
                </div>
                <div className="bg-paper border-t-[3px] border-ink p-2.5 shrink-0">
                  <Link to="/leaderboard" className="btn bg-sun text-ink w-full !py-1.5 text-xs flex items-center justify-center gap-1.5">
                    <img src={V2_STICKERS.mousePodium} alt="" className="w-4 h-4 object-contain shrink-0" draggable={false} />
                    <span>View full leaderboard →</span>
                  </Link>
                </div>
              </div>
            </div>
          )}

          <div className={`${vis('ranking') ? 'lg:col-span-7 lg:grid-cols-2' : 'lg:col-span-12 lg:grid-cols-3'} grid grid-cols-2 gap-2.5 sm:gap-3.5`}>
            {cards.map((n) => (
              <NavCard
                key={n.id}
                n={n}
                hiddenTag={hiddenTag}
                dim={dim}
                onOpenFolder={() => setGamesOpen(true)}
              />
            ))}
          </div>
        </section>
      </div>
      <Marquee className="bg-neon text-ink" items={HOME_MARQUEE_BOTTOM} />

      {gamesOpen && (
        <ModalShell
          title="Games"
          onClose={() => setGamesOpen(false)}
          maxW="max-w-md sm:max-w-lg"
        >
          <div className="flex flex-wrap justify-center gap-3 py-1">
            {visibleGames.map((item) => {
              const hidden = isAdmin && homeHidden?.[item.id];
              return (
                <Link
                  key={item.id}
                  to={item.to}
                  onClick={() => setGamesOpen(false)}
                  className={`w-[calc(50%-6px)] sm:w-[170px] border-[2.5px] sm:border-[3px] border-ink rounded-2xl shadow-b4 hover:-translate-y-0.5 hover:shadow-b6 transition-all p-3.5 sm:p-4 flex flex-col items-center justify-center gap-2 text-center ${item.headerBg} ${
                    hidden ? 'opacity-55' : ''
                  }`}
                >
                  {hidden && <span className="tag bg-sun text-ink !text-[9px]">HIDDEN</span>}
                  <img
                    src={item.sticker}
                    alt={item.title}
                    className="w-14 h-14 sm:w-16 sm:h-16 object-contain drop-shadow-[0_2px_0_rgba(17,17,17,0.22)]"
                    draggable={false}
                  />
                  <span className="text-xs sm:text-sm font-extrabold uppercase leading-tight">
                    {item.title}
                  </span>
                </Link>
              );
            })}
          </div>
        </ModalShell>
      )}
    </>
  );
}
