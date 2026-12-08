import { Link } from 'react-router-dom';
import Marquee from '../components/layout/Marquee.jsx';
import Header from '../components/layout/Header.jsx';
import { useApp } from '../context/AppContext.jsx';
import { SPRITES } from '../components/mascot/sprites.js';
import { CROCODILE_TEAM_BONUS_PTS } from '../firebase/crocodile.js';
import kawaiiDragon from '../assets/costumes/kawaii_dragon.webp';

export const GAME_CARDS = [
  {
    id: 'mouse-run',
    to: '/mouse-run',
    title: 'Rattie 2048',
    subtitle: 'Tile-Merging Puzzle · Outfit Coins & Prizes',
    sticker: SPRITES.play2048_1.src,
    headerBg: 'bg-[#B89CFF] text-ink',
    btnCls: 'bg-ink text-white',
    description:
      'Slide and merge matching Rattie tiles to reach 2048 whenever you have a spare minute. Every run saves Outfit Coins for your mouse Wardrobe automatically, and the Top 3 scorers win Hub PTS (+200, +100, and +50 PTS)!',
    highlights: ['Auto-saves Outfit Coins', 'Top 3 Leaderboard bonuses', 'Play solo anytime'],
    cta: 'Play Rattie 2048 →',
  },
  {
    id: 'crocodile',
    to: '/crocodile',
    title: 'Crocodile',
    subtitle: 'Live Team Charades · 5 Categories',
    sticker: kawaiiDragon,
    headerBg: 'bg-[#00E676] text-ink',
    btnCls: 'bg-ink text-[#00E676]',
    description: `Gather your squad for fast-paced charades across 5 themed categories. Act words out without speaking while your team guesses before time runs out — earn a one-time +${CROCODILE_TEAM_BONUS_PTS} PTS team bonus!`,
    highlights: ['5 word categories', 'Timer & team scoreboard', `+${CROCODILE_TEAM_BONUS_PTS} PTS team bonus`],
    cta: 'Play Crocodile →',
  },
];

export default function GamesPage() {
  const { isAdmin, homeHidden, homeReady } = useApp();

  const visibleGames = GAME_CARDS.filter((g) => {
    if (isAdmin) return true;
    return homeReady && !homeHidden?.[g.id];
  });

  return (
    <>
      <Marquee items={['GAMES ARENA', 'RATTIE 2048', 'CROCODILE CHARADES', 'EARN COINS & HUB POINTS']} />
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 flex flex-col gap-5">
        <Header back />

        <div className="box shadow-b8 p-4 sm:p-6 bg-[#f6f3f2] flex items-center justify-between gap-4">
          <div className="min-w-0">
            <div className="font-mono text-[10px] sm:text-xs font-extrabold uppercase text-cobalt">
              Games Category · Pick Your Challenge
            </div>
            <h1 className="text-xl sm:text-3xl font-extrabold uppercase tracking-tight mt-0.5">
              Games
            </h1>
            <p className="text-xs sm:text-sm font-bold text-ink/85 mt-1 max-w-2xl">
              Choose between Rattie 2048 (earn Hub PTS &amp; Outfit Coins for mouse costumes) or live squad charades in Crocodile.
            </p>
          </div>
          <div className="hidden sm:flex items-center gap-2 shrink-0">
            <img src={SPRITES.play2048_1.src} alt="" className="w-12 h-12 object-contain" draggable={false} />
            <img src={kawaiiDragon} alt="" className="w-12 h-12 object-contain" draggable={false} />
          </div>
        </div>

        {visibleGames.length === 0 ? (
          <div className="box p-6 bg-white text-center font-mono text-sm">
            No games are open right now. Check back soon!
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
            {visibleGames.map((g) => {
              const hidden = isAdmin && homeHidden?.[g.id];
              return (
                <Link
                  key={g.id}
                  to={g.to}
                  className={`box shadow-b6 hover:shadow-b8 hover:-translate-y-0.5 transition-all overflow-hidden bg-white flex flex-col justify-between ${
                    hidden ? 'opacity-55' : ''
                  }`}
                >
                  <div>
                    <div className={`${g.headerBg} border-b-[3px] border-ink px-4 sm:px-5 py-3 flex items-center justify-between gap-3`}>
                      <div className="min-w-0">
                        {hidden && <span className="tag bg-sun text-ink !text-[9px] mb-1 inline-block">HIDDEN</span>}
                        <div className="font-mono text-[10px] sm:text-xs font-extrabold uppercase opacity-80">
                          {g.subtitle}
                        </div>
                        <h2 className="text-xl sm:text-2xl font-extrabold uppercase leading-tight">
                          {g.title}
                        </h2>
                      </div>
                      <img
                        src={g.sticker}
                        alt={g.title}
                        className="w-14 h-14 sm:w-16 sm:h-16 object-contain shrink-0 drop-shadow-[0_2px_0_rgba(17,17,17,0.22)]"
                        draggable={false}
                      />
                    </div>

                    <div className="p-4 sm:p-5 flex flex-col gap-3">
                      <p className="text-xs sm:text-sm font-medium text-ink/90 leading-relaxed">
                        {g.description}
                      </p>
                      <div className="font-mono text-[11px] font-bold text-ink/75 flex flex-wrap items-center gap-x-2 gap-y-1">
                        {g.highlights.map((h, idx) => (
                          <span key={h} className="inline-flex items-center gap-2">
                            {idx > 0 && <span aria-hidden="true">·</span>}
                            <span>{h}</span>
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="px-4 sm:px-5 pb-4 sm:pb-5">
                    <span className={`btn !px-4 !py-2 text-xs font-extrabold inline-flex ${g.btnCls}`}>
                      {g.cta}
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </>
  );
}
