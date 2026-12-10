import { useRef } from 'react';
import { useApp } from '../../context/AppContext.jsx';
import { ERASMUS_STICKERS } from '../../assets/erasmus/index.js';
import MissionCard from './MissionCard.jsx';

export default function MissionsSection() {
  const { missions, isAdmin, profile, statusFor, openEditor, openMissions } = useApp();
  const stripRef = useRef(null);

  const isParticipant = !isAdmin && !!profile;
  const sorted = isParticipant
    ? [
        ...missions.filter((m) => statusFor(m) !== 'approved'),
        ...missions.filter((m) => statusFor(m) === 'approved'),
      ]
    : missions;
  const openCount = isParticipant ? missions.filter((m) => statusFor(m) !== 'approved').length : missions.length;

  const scrollStrip = (dir) => {
    const el = stripRef.current;
    if (!el) return;
    const step = Math.max(260, Math.round(el.clientWidth * 0.72));
    el.scrollBy({ left: dir * step, behavior: 'smooth' });
  };

  return (
    <section className="box shadow-b8 overflow-hidden">
      <div className="bg-[#FFE200] text-ink border-b-[3px] border-ink dark:border-line px-3 sm:px-4 py-1.5 sm:py-2 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm sm:text-base font-extrabold uppercase flex items-center gap-2">
          <img src={ERASMUS_STICKERS.coin} alt="" className="w-5 h-5 sm:w-6 sm:h-6 object-contain shrink-0" draggable={false} />
          <span>Missions</span>
        </h2>

        <div className="flex flex-wrap items-center gap-1.5">
          {sorted.length > 1 && (
            <div className="hidden sm:flex items-center gap-1">
              <button
                type="button"
                onClick={() => scrollStrip(-1)}
                aria-label="Scroll missions left"
                className="btn bg-white text-ink !px-2 !py-0.5 text-xs"
              >
                ‹
              </button>
              <button
                type="button"
                onClick={() => scrollStrip(1)}
                aria-label="Scroll missions right"
                className="btn bg-white text-ink !px-2 !py-0.5 text-xs"
              >
                ›
              </button>
            </div>
          )}
          {isAdmin && (
            <button type="button" className="btn bg-ink text-sun !px-2.5 !py-1 text-[10px] sm:text-[11px]" onClick={() => openEditor(null)}>
              + New mission
            </button>
          )}
        </div>
      </div>

      <div className="p-3 sm:p-4 bg-paper">
        {sorted.length > 0 ? (
          <>
            <div
              ref={stripRef}
              className="flex flex-nowrap gap-3 sm:gap-4 overflow-x-auto snap-x snap-mandatory scroll-smooth pb-1.5 -mx-1 px-1 no-scrollbar"
            >
              {sorted.map((m) => (
                <MissionCard
                  key={m.id}
                  mission={m}
                  className="shrink-0 w-[76%] sm:w-[275px] md:w-[290px] snap-start"
                />
              ))}
            </div>
            {sorted.length > 1 && (
              <div className="mt-2 flex items-center justify-between gap-2 font-mono text-[10px] sm:text-[11px] font-bold uppercase text-mute">
                <span>← Swipe sideways like stories →</span>
                <button
                  type="button"
                  onClick={openMissions}
                  className="underline text-ink dark:text-fg hover:text-cobalt dark:hover:text-sun cursor-pointer"
                >
                  See full list
                </button>
              </div>
            )}
          </>
        ) : (
          <p className="font-mono">No missions yet. {isAdmin ? 'Create the first one or load onboarding missions in the Admin panel.' : 'Check back soon.'}</p>
        )}
      </div>
    </section>
  );
}
