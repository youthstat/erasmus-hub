import Header from '../components/layout/Header.jsx';
import LeaderboardTable from '../components/leaderboard/LeaderboardTable.jsx';
import { useApp } from '../context/AppContext.jsx';
import { V2_STICKERS } from '../assets/v2_stickers/index.js';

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
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2.5">
              <img src={V2_STICKERS.mousePodium} alt="" className="w-8 h-8 sm:w-10 sm:h-10 object-contain shrink-0" draggable={false} />
              <h1 className="text-xl sm:text-3xl font-extrabold uppercase tracking-tight">Leaderboard</h1>
              {isAdmin && <span className="tag bg-sun text-ink !text-[10px]">ADMIN MODE</span>}
            </div>
            <p className="text-xs sm:text-sm font-medium text-ink/90 dark:text-fg/90 leading-relaxed mt-2 max-w-3xl">
              This is the live ranking of our project: throughout the entire program, you collect <b>Hub Points (PTS)</b> and <b>Outfit Coins</b> (for buying mouse costumes &amp; backgrounds in the Wardrobe) across missions, games, and activities on the site. At the end of the project, the <b>Top 3 winners</b> will receive special prizes!
            </p>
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
