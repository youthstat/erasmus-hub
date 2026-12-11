import Header from '../components/layout/Header.jsx';
import LeaderboardTable from '../components/leaderboard/LeaderboardTable.jsx';
import SpriteSequence from '../components/ui/SpriteSequence.jsx';
import { useApp } from '../context/AppContext.jsx';
import podium0 from '../assets/podium_mouse/podium_0.webp';
import podium1 from '../assets/podium_mouse/podium_1.webp';
import podium2 from '../assets/podium_mouse/podium_2.webp';
import podium3 from '../assets/podium_mouse/podium_3.webp';
import podium4 from '../assets/podium_mouse/podium_4.webp';
import podium5 from '../assets/podium_mouse/podium_5.webp';
import podium6 from '../assets/podium_mouse/podium_6.webp';
import podium7 from '../assets/podium_mouse/podium_7.webp';

const PODIUM_FRAMES = [podium0, podium1, podium2, podium3, podium4, podium5, podium6, podium7];

const INFO_CARDS = [
  {
    step: '01. Missions',
    title: 'Site Quests',
    text: 'Explore every tab and finish tasks to earn Hub PTS and Outfit Coins for mouse costumes.',
    bg: 'bg-white dark:bg-[#232732]',
    isBright: false,
  },
  {
    step: '02. Games',
    title: 'Play & Reflect',
    text: 'Score PTS & Coins in Erasmus+ stops, Rattie 2048, Crocodile, Killer, Reflection & Voting.',
    bg: 'bg-white dark:bg-[#232732]',
    isBright: false,
  },
  {
    step: '03. Prizes',
    title: 'Top 3 Win',
    text: 'The 3 highest-scoring participants at the end of the project receive official prizes!',
    bg: 'bg-neon text-ink',
    isBright: true,
  },
];

export default function LeaderboardPage() {
  const { isAdmin } = useApp();

  return (
    <>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 flex flex-col gap-4 sm:gap-5">
        <Header back />

        <div className="box p-3.5 sm:p-6 bg-[#f6f3f2] dark:bg-[#1B1E26] flex flex-col gap-3">
          {/* Title + Description on left, Animated Podium Mouse Sticker on right (above the 3-card row) */}
          <div className="flex items-center justify-between gap-3 sm:gap-6">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2.5">
                <img src={podium7} alt="" className="w-7 h-7 sm:w-9 sm:h-9 object-contain shrink-0" draggable={false} />
                <h1 className="text-xl sm:text-3xl font-extrabold uppercase tracking-tight">Leaderboard</h1>
                {isAdmin && <span className="tag bg-sun text-ink !text-[10px]">ADMIN MODE</span>}
              </div>
              <p className="text-xs sm:text-sm font-medium text-ink/90 dark:text-fg/90 leading-snug mt-1.5 max-w-2xl">
                Live project standings tracking <b>Hub Points (PTS)</b> and <b>Outfit Coins</b> earned through missions, games, and daily activities. The <b>Top 3 finishers</b> receive official project prizes at the finale.
              </p>
            </div>

            <SpriteSequence
              frames={PODIUM_FRAMES}
              intervalMs={260}
              reducedIndex={6}
              alt="Mouse climbing onto the winner podium"
              className="w-20 h-24 sm:w-28 sm:h-32 shrink-0 drop-shadow-[0_3px_0_rgba(17,17,17,0.18)]"
            />
          </div>

          <div className="grid grid-cols-3 gap-1.5 sm:gap-3 pt-1">
            {INFO_CARDS.map((c) => (
              <div key={c.step} className={`border-2 sm:border-[2.5px] border-ink dark:border-line rounded-lg sm:rounded-xl p-2 sm:p-3 flex flex-col gap-0.5 sm:gap-1 ${c.bg}`}>
                <div className={`font-mono text-[8.5px] sm:text-[10px] font-extrabold uppercase leading-none ${c.isBright ? 'text-cobalt' : 'text-cobalt dark:text-[#7AA2FF]'}`}>{c.step}</div>
                <h3 className="font-extrabold text-[11px] sm:text-sm uppercase leading-tight">{c.title}</h3>
                <p className={`text-[9.5px] sm:text-xs font-medium leading-snug ${c.isBright ? 'text-ink/85' : 'text-ink/85 dark:text-mute'}`}>{c.text}</p>
              </div>
            ))}
          </div>
        </div>

        <LeaderboardTable />
      </div>
    </>
  );
}
