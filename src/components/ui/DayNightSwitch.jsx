import { useApp } from '../../context/AppContext.jsx';
import { V2_STICKERS } from '../../assets/v2_stickers/index.js';

function CrescentMoon({ className = 'w-4 h-4', active = false }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <path
        d="M20.2 14.8A8.5 8.5 0 0 1 9.2 3.8a8.5 8.5 0 1 0 11 11Z"
        fill={active ? '#FFE200' : '#94A3B8'}
        stroke="#111111"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export default function DayNightSwitch({ compact = false, className = '' }) {
  const { theme, toggleTheme } = useApp();
  const isDark = theme === 'dark';

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-pressed={isDark}
      aria-label={isDark ? 'Night mode active — switch to Day mode' : 'Day mode active — switch to Night mode'}
      title={isDark ? 'Night mode · Tap to switch to Day' : 'Day mode · Tap to switch to Night'}
      className={`inline-flex items-center border-2 border-ink dark:border-line rounded-lg shadow-b2 hover:-translate-y-0.5 active:translate-y-0 transition-all cursor-pointer select-none overflow-hidden ${
        compact ? 'h-7 px-0.5 py-0.5 gap-0.5' : 'h-6 px-1 py-0.5 gap-0.5'
      } ${isDark ? 'bg-[#1B2238] text-white' : 'bg-white text-ink'} ${className}`}
    >
      <span
        className={`inline-flex items-center justify-center rounded-md px-1 py-0.5 transition-colors ${
          !isDark
            ? 'bg-[#FFE200] border border-ink'
            : 'opacity-55'
        }`}
      >
        <img
          src={V2_STICKERS.uiSun}
          alt=""
          draggable={false}
          className="w-3.5 h-3.5 object-contain shrink-0"
        />
      </span>

      <span className="font-mono text-[9px] font-black opacity-35 leading-none" aria-hidden="true">/</span>

      <span
        className={`inline-flex items-center justify-center rounded-md px-1 py-0.5 transition-colors ${
          isDark
            ? 'bg-[#2C365E] border border-[#FFE200]/70'
            : 'opacity-65'
        }`}
      >
        <CrescentMoon
          className="w-3.5 h-3.5 shrink-0"
          active={isDark}
        />
      </span>
    </button>
  );
}
