import { useApp } from '../../context/AppContext.jsx';

export default function RoleSwitcher() {
  const { isAdmin, openAuth, logoutAdmin } = useApp();
  return (
    <div className="flex items-center gap-1 border-[3px] border-ink dark:border-line bg-paper p-1 rounded-xl shadow-b4">
      <button onClick={logoutAdmin}
        className={`border-2 border-ink rounded-lg px-2.5 py-1 sm:px-3.5 sm:py-1.5 font-mono font-bold text-xs sm:text-sm uppercase ${!isAdmin ? 'bg-neon text-ink shadow-b2' : 'bg-white dark:bg-[#232732] dark:text-fg'}`}>USER</button>
      <button onClick={() => !isAdmin && openAuth()}
        className={`border-2 border-ink rounded-lg px-2.5 py-1 sm:px-3.5 sm:py-1.5 font-mono font-bold text-xs sm:text-sm uppercase ${isAdmin ? 'bg-sun text-ink shadow-b2' : 'bg-white dark:bg-[#232732] dark:text-fg hover:bg-sun hover:text-ink'}`}>ADMIN</button>
    </div>
  );
}
