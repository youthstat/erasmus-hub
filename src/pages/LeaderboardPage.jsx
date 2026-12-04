import Marquee from '../components/layout/Marquee.jsx';
import Header from '../components/layout/Header.jsx';
import LeaderboardTable from '../components/leaderboard/LeaderboardTable.jsx';
import { useApp } from '../context/AppContext.jsx';
import { MOUSE_STICKERS } from '../assets/mouse_stickers/index.js';

export default function LeaderboardPage() {
  const { isAdmin, users } = useApp();
  return (
    <>
      <Marquee items={['LEADERBOARD', 'EARN POINTS IN MISSIONS & GAMES', `${users.length} PARTICIPANTS REGISTERED`]} />
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 flex flex-col gap-5">
        <Header back />
        <div className="box p-4 sm:p-6 bg-[#f6f3f2]">
          <h1 className="text-xl sm:text-3xl font-extrabold uppercase tracking-tight flex items-center gap-3">
            <img src={MOUSE_STICKERS.mousePodium} alt="" className="w-10 h-10 object-contain shrink-0" draggable={false} />
            <span>Leaderboard</span>
          </h1>
          {isAdmin && <p className="tag bg-sun mt-2.5">ADMIN MODE: you can adjust scores</p>}
        </div>
        <LeaderboardTable />
      </div>
    </>
  );
}
