import { Link } from 'react-router-dom';
import Marquee from '../components/layout/Marquee.jsx';
import Header from '../components/layout/Header.jsx';
import { useApp } from '../context/AppContext.jsx';
import { HUB_STICKERS } from '../assets/stickers/index.js';
import { MOUSE_STICKERS } from '../assets/mouse_stickers/index.js';
import { V2_STICKERS } from '../assets/v2_stickers/index.js';

export const PROGRAM_ACTIVITIES = [
  {
    id: 'oscar',
    to: '/oscar',
    title: 'Oscar Night',
    subtitle: 'Film Crews · Red Carpet & Voting',
    sticker: V2_STICKERS.mouseClapper,
    cardCls: 'bg-ink text-white',
    btnCls: 'bg-sun text-ink',
    description:
      'Form your film crew, draw secret filming constraints, submit your movie nominees, and vote on the red carpet ballot for Best Movie.',
    cta: 'Open Oscar Night →',
  },
  {
    id: 'killer-game',
    to: '/killer-game',
    title: 'Killer Game',
    subtitle: 'Secret Target · Mystery Object',
    sticker: MOUSE_STICKERS.mouseSkull,
    cardCls: 'bg-hot text-white',
    btnCls: 'bg-white text-hot',
    description:
      'Receive your secret victim and everyday object. Trick targets quietly without getting caught and survive to the end for +200 PTS.',
    cta: 'Open Killer Game →',
  },
  {
    id: 'erasmus-plus',
    to: '/erasmus-plus',
    title: 'Erasmus+',
    subtitle: '9 Stops · Competence Trail & Youthpass',
    sticker: HUB_STICKERS.erasmusBadge,
    cardCls: 'bg-[#FFE200] text-ink',
    btnCls: 'bg-ink text-[#FFE200]',
    description:
      'Explore Erasmus+ project essentials, official Youthpass links, and 9 interactive Pretty Patty competence games worth up to 100 PTS + Outfit Coins.',
    cta: 'Open Erasmus+ →',
  },
];

export default function ActivitiesPage() {
  const { isAdmin, homeHidden, homeReady } = useApp();

  const visibleActivities = PROGRAM_ACTIVITIES.filter((item) => {
    if (isAdmin) return true;
    return homeReady && !homeHidden?.[item.id];
  });

  return (
    <>
      <Marquee items={['PROGRAM ACTIVITIES', 'OSCAR NIGHT', 'KILLER GAME', 'ERASMUS+']} />
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 flex flex-col gap-5">
        <Header back />

        <div className="box shadow-b8 p-4 sm:p-6 bg-[#f6f3f2]">
          <div className="font-mono text-[10px] sm:text-xs font-extrabold uppercase text-cobalt">
            Schedule Activities Folder
          </div>
          <h1 className="text-xl sm:text-3xl font-extrabold uppercase tracking-tight mt-0.5">
            Program Activities
          </h1>
          <p className="text-xs sm:text-sm font-bold text-ink/85 mt-1">
            All scheduled project-wide activities in one place: Oscar Night, Killer Game, and Erasmus+.
          </p>
        </div>

        {visibleActivities.length === 0 ? (
          <div className="box p-6 bg-white text-center font-mono text-sm">
            No program activities are open yet. Check back soon!
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-5">
            {visibleActivities.map((item) => {
              const hidden = isAdmin && homeHidden?.[item.id];
              return (
                <Link
                  key={item.id}
                  to={item.to}
                  className={`box shadow-b6 hover:shadow-b8 hover:-translate-y-0.5 transition-all p-4 sm:p-5 flex flex-col justify-between gap-4 ${item.cardCls} ${
                    hidden ? 'opacity-55' : ''
                  }`}
                >
                  <div className="flex flex-col gap-2.5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        {hidden && <span className="tag bg-sun text-ink !text-[9px] mb-1 inline-block">HIDDEN</span>}
                        <div className="font-mono text-[10px] font-bold uppercase opacity-80">
                          {item.subtitle}
                        </div>
                        <h2 className="text-xl sm:text-2xl font-extrabold uppercase leading-tight mt-0.5">
                          {item.title}
                        </h2>
                      </div>
                      <img
                        src={item.sticker}
                        alt={item.title}
                        className="w-14 h-14 object-contain shrink-0 drop-shadow-[0_2px_0_rgba(17,17,17,0.22)]"
                        draggable={false}
                      />
                    </div>
                    <p className="text-xs sm:text-sm font-bold leading-snug opacity-95">
                      {item.description}
                    </p>
                  </div>

                  <span className={`btn !px-3.5 !py-1.5 text-xs font-extrabold self-start ${item.btnCls}`}>
                    {item.cta}
                  </span>
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </>
  );
}
