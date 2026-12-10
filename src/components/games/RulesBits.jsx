import { useEffect, useState } from 'react';
import { SPRITES } from '../mascot/sprites.js';

// Animated character used INSIDE feature pages (moves automatically)
export function AnimatedMouse({ frames = ['idle'], speed = 950, className = 'w-20 h-20 sm:w-28 sm:h-28' }) {
  const [idx, setIdx] = useState(0);
  useEffect(() => {
    if (frames.length <= 1) return undefined;
    const t = setInterval(() => setIdx((i) => (i + 1) % frames.length), speed);
    return () => clearInterval(t);
  }, [frames.length, speed]);
  const sp = SPRITES[frames[idx % frames.length]] || SPRITES.idle;
  return (
    <div className={`${className} shrink-0 flex items-end justify-center`}>
      <img
        src={sp.src}
        alt=""
        draggable={false}
        decoding="async"
        className="w-full h-full object-contain object-bottom select-none mascot-breathe drop-shadow-[0_3px_0_rgba(17,17,17,0.22)]"
      />
    </div>
  );
}

// Маленькі блоки для сторінок правил (у стилі сайту)
export const Step = ({ n, tag, title, children, cls = 'bg-sun text-ink', nextArrow = false }) => (
  <div className="border-[2.5px] sm:border-[3px] border-ink dark:border-line rounded-xl sm:rounded-2xl shadow-b4 bg-white dark:bg-[#1B1E26] text-ink dark:text-fg overflow-hidden flex flex-col">
    <div className={`${cls} ${cls.includes('text-') ? '' : 'text-ink'} border-b-[2.5px] sm:border-b-[3px] border-ink dark:border-line px-2.5 sm:px-3.5 py-1.5 sm:py-2 font-mono text-[10px] sm:text-xs font-extrabold uppercase flex items-center justify-between gap-1`}>
      <span className="truncate">Step {n}{nextArrow ? ' →' : ''}</span>
      <span className="shrink-0">{tag}</span>
    </div>
    <div className="p-3 sm:p-4 flex flex-col gap-1 sm:gap-1.5">
      <h3 className="text-sm sm:text-lg font-extrabold uppercase leading-tight tracking-tight">{title}</h3>
      <div className="text-xs sm:text-sm font-semibold leading-snug">{children}</div>
    </div>
  </div>
);

export const Card = ({ title, children, cls = 'bg-white dark:bg-[#1B1E26] text-ink dark:text-fg' }) => {
  const hasExplicitText = cls.includes('text-');
  const isNeutral = cls.includes('bg-white') || cls.includes('bg-paper') || !cls.includes('bg-');
  const textPair = hasExplicitText ? '' : (isNeutral ? 'text-ink dark:text-fg' : 'text-ink');
  return (
    <div className={`border-[2.5px] sm:border-[3px] border-ink dark:border-line rounded-xl sm:rounded-2xl shadow-b4 p-3 sm:p-4 ${cls} ${textPair}`}>
      <h4 className="font-mono text-[11px] sm:text-xs font-extrabold uppercase mb-1 sm:mb-1.5 tracking-wide">{title}</h4>
      <div className="text-xs sm:text-sm font-medium flex flex-col gap-1 sm:gap-1.5 leading-snug">{children}</div>
    </div>
  );
};

export const List = ({ items, mark = '•' }) => (
  <ul className="flex flex-col gap-1 sm:gap-1.5 text-xs sm:text-sm font-medium leading-snug">
    {items.map((t, i) => <li key={i} className="flex gap-1.5 sm:gap-2"><span className="font-mono font-extrabold shrink-0">{mark}</span><span>{t}</span></li>)}
  </ul>
);

export const Banner = ({ title, children, cls = 'bg-sun text-ink', frames }) => {
  const hasExplicitText = cls.includes('text-');
  return (
    <div className={`box shadow-b8 p-4 sm:p-6 md:p-7 flex flex-row items-center justify-between gap-3 sm:gap-4 ${cls} ${hasExplicitText ? '' : 'text-ink'}`}>
      <div className="min-w-0 flex-1">
        <h1 className="text-xl sm:text-3xl font-extrabold uppercase leading-tight tracking-tight">{title}</h1>
        <p className="text-xs sm:text-sm mt-1 sm:mt-2 font-bold max-w-2xl leading-snug">{children}</p>
      </div>
      {frames && frames.length > 0 && (
        <div className="shrink-0">
          <AnimatedMouse frames={frames} className="w-16 h-16 sm:w-24 sm:h-24" />
        </div>
      )}
    </div>
  );
};
