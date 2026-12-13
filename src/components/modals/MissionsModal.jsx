import { useState } from 'react';
import { Link } from 'react-router-dom';
import ModalShell from './ModalShell.jsx';
import MissionCard from '../missions/MissionCard.jsx';
import { useApp } from '../../context/AppContext.jsx';
import { ERASMUS_STICKERS } from '../../assets/erasmus/index.js';

export default function MissionsModal() {
  const { missions, isAdmin, profile, statusFor, openEditor, closeModal } = useApp();
  const [filter, setFilter] = useState('all'); // 'all' | 'open' | 'done'

  const isParticipant = !isAdmin && !!profile;
  const sorted = isParticipant
    ? [
        ...missions.filter((m) => statusFor(m) !== 'approved'),
        ...missions.filter((m) => statusFor(m) === 'approved'),
      ]
    : missions;

  const filtered = sorted.filter((m) => {
    if (!isParticipant || filter === 'all') return true;
    const done = statusFor(m) === 'approved';
    return filter === 'done' ? done : !done;
  });

  const openCount = isParticipant ? missions.filter((m) => statusFor(m) !== 'approved').length : missions.length;

  return (
    <ModalShell title={`Missions (${missions.length})`} onClose={closeModal} maxW="max-w-5xl" zClass="z-50">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b-2 border-ink dark:border-line">
        <div className="flex items-center gap-2">
          <img src={ERASMUS_STICKERS.coin} alt="" className="w-5 h-5 object-contain shrink-0" draggable={false} />
          <span className="font-mono text-xs font-extrabold uppercase text-ink dark:text-fg">
            {isParticipant ? `${openCount} open · ${missions.length} total` : `${missions.length} available missions`}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {isParticipant && (
            <div className="flex items-center gap-1">
              {[
                ['all', 'All'],
                ['open', `Open (${openCount})`],
                ['done', 'Completed'],
              ].map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setFilter(id)}
                  className={`border-2 border-ink rounded-lg px-2 py-0.5 sm:px-2.5 sm:py-1 font-mono text-[10px] sm:text-[11px] font-extrabold uppercase cursor-pointer ${
                    filter === id ? 'bg-sun text-ink shadow-b2' : 'bg-white dark:bg-[#232732] text-ink dark:text-fg'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          )}
          {isAdmin && (
            <button
              type="button"
              className="btn bg-ink text-sun !px-2.5 !py-1 sm:!px-3 sm:!py-1.5 text-[11px] sm:text-xs"
              onClick={() => openEditor(null)}
            >
              + New mission
            </button>
          )}
        </div>
      </div>

      {filtered.length > 0 ? (
        <div className="grid grid-cols-2 lg:grid-cols-3 gap-2 sm:gap-3.5">
          {filtered.map((m) => (
            <MissionCard key={m.id} mission={m} returnToList compactGrid />
          ))}
        </div>
      ) : (
        <div className="border-[3px] border-ink dark:border-line rounded-xl bg-paper p-6 text-center font-mono text-sm text-mute">
          {filter === 'open'
            ? 'You have completed all available missions!'
            : filter === 'done'
              ? 'No completed missions yet — pick one to earn points!'
              : 'No missions available yet.'}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t-2 border-ink dark:border-line">
        <Link to="/" onClick={closeModal} className="font-mono text-xs font-bold underline text-cobalt dark:text-[#7AA2FF]">
          Go to Home screen →
        </Link>
        <button type="button" className="btn bg-sun text-ink text-xs" onClick={closeModal}>
          Close
        </button>
      </div>
    </ModalShell>
  );
}
