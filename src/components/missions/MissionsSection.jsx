import { useRef, useState } from 'react';
import { useApp } from '../../context/AppContext.jsx';
import { ERASMUS_STICKERS } from '../../assets/erasmus/index.js';
import MissionCard from './MissionCard.jsx';
import ModalShell from '../modals/ModalShell.jsx';

export default function MissionsSection() {
  const { missions, isAdmin, profile, statusFor, openEditor } = useApp();
  const [showAll, setShowAll] = useState(false);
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
    <>
      <section className="box shadow-b8 overflow-hidden">
        <div className="bg-[#FFE200] border-b-[3px] border-ink px-4 py-3 flex flex-wrap items-center justify-between gap-2 sm:gap-3">
          <div className="flex items-center gap-2 sm:gap-3">
            <h2 className="text-base sm:text-xl font-extrabold uppercase flex items-center gap-2.5">
              <span className="relative inline-flex shrink-0">
                <img src={ERASMUS_STICKERS.coin} alt="" className="w-7 h-7 sm:w-8 sm:h-8 object-contain" draggable={false} />
                <span
                  aria-label={`${isParticipant ? openCount : missions.length} missions available`}
                  className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-hot text-white border-[2px] border-ink font-mono text-[10px] font-extrabold leading-none flex items-center justify-center shadow-[1px_1px_0_#111]"
                >
                  {isParticipant ? openCount : missions.length}
                </span>
              </span>
              <span>Missions</span>
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            {sorted.length > 1 && (
              <div className="hidden sm:flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => scrollStrip(-1)}
                  aria-label="Scroll missions left"
                  className="btn bg-white text-ink !px-2.5 !py-1 text-xs"
                >
                  ‹
                </button>
                <button
                  type="button"
                  onClick={() => scrollStrip(1)}
                  aria-label="Scroll missions right"
                  className="btn bg-white text-ink !px-2.5 !py-1 text-xs"
                >
                  ›
                </button>
              </div>
            )}
            {sorted.length > 0 && (
              <button
                type="button"
                onClick={() => setShowAll(true)}
                aria-label="See all missions"
                className="btn bg-white text-ink !px-2.5 sm:!px-3 !py-1.5 text-[11px] sm:text-xs"
              >
                <span className="sm:hidden">All →</span>
                <span className="hidden sm:inline">View all →</span>
              </button>
            )}
            {isAdmin && (
              <button type="button" className="btn bg-ink text-sun !px-3 !py-1.5 text-[11px] sm:text-xs" onClick={() => openEditor(null)}>
                + New mission
              </button>
            )}
          </div>
        </div>

        <div className="p-4 sm:p-5 bg-paper">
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
                    onClick={() => setShowAll(true)}
                    className="underline text-ink hover:text-cobalt cursor-pointer"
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

      {showAll && (
        <ModalShell
          title={`All missions (${sorted.length})`}
          onClose={() => setShowAll(false)}
          maxW="max-w-5xl"
          zClass="z-40"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b-2 border-ink">
            <span className="font-mono text-xs font-bold uppercase text-mute">
              Tap any mission to open details and claim points
            </span>
            {isAdmin && (
              <button
                type="button"
                className="btn bg-ink text-sun !px-3 !py-1.5 text-xs"
                onClick={() => openEditor(null)}
              >
                + New mission
              </button>
            )}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {sorted.map((m) => (
              <MissionCard key={m.id} mission={m} />
            ))}
          </div>
          <div className="flex justify-end pt-2 border-t-2 border-ink">
            <button type="button" className="btn bg-sun text-xs" onClick={() => setShowAll(false)}>
              Back to strip
            </button>
          </div>
        </ModalShell>
      )}
    </>
  );
}
