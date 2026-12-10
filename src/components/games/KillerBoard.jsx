import { useState } from 'react';
import { useGame, countryOf } from '../../hooks/useGame.js';
import { KILL_MOODS } from '../../config/settings.js';
import { MOUSE_STICKERS } from '../../assets/mouse_stickers/index.js';

const PREVIEW_LIMIT = 4;

// Public board: who is still alive and who is already killed (crossed out)
export default function KillerBoard() {
  const { playing, dead, players, nameOf } = useGame('kg');
  const [expanded, setExpanded] = useState(false);
  // stories told by the hunters (no names of the hunters — only who was eliminated and how it went)
  const stories = players.filter((p) => p.dead && (p.killStory?.text || p.killStory?.difficulty)).sort((a, b) => (b.killedAt?.seconds || 0) - (a.killedAt?.seconds || 0));
  const sorted = [...playing].sort((a, b) => Number(dead.has(a.id)) - Number(dead.has(b.id)) || a.name.localeCompare(b.name));
  const aliveCount = playing.filter((u) => !dead.has(u.id)).length;
  const deadCount = playing.length - aliveCount;
  const hasMore = sorted.length > PREVIEW_LIMIT;
  const visible = expanded ? sorted : sorted.slice(0, PREVIEW_LIMIT);

  return (
    <section className="box shadow-b8 overflow-hidden" id="board">
      <div className="bg-ink dark:bg-[#0D0F14] text-white px-4 py-2.5 sm:py-3 flex flex-wrap items-center justify-between gap-2 border-b-[3px] border-ink dark:border-line">
        <span className="text-sm sm:text-lg font-extrabold uppercase">Who is still alive</span>
        <span className="font-mono text-xs sm:text-sm font-bold uppercase"><span className="text-neon">{aliveCount} alive</span> · <span className="text-hot">{deadCount} killed</span></span>
      </div>
      {aliveCount === 1 && deadCount > 0 && (
        <div className="bg-sun text-ink border-b-[3px] border-ink dark:border-line px-4 py-3 font-extrabold uppercase flex items-center gap-2">
          <img src={MOUSE_STICKERS.awardTrophy} alt="" className="w-6 h-6 object-contain shrink-0" draggable={false} />
          <span>Master Killer: {sorted[0].name}</span>
        </div>
      )}
      <div className="p-3.5 sm:p-5 bg-paper flex flex-col gap-3">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-3">
          {visible.map((u) => {
            const isDead = dead.has(u.id);
            return (
              <div key={u.id} className={`border-[2.5px] sm:border-[3px] border-ink dark:border-line rounded-xl p-2.5 sm:p-3 shadow-b2 flex items-center justify-between gap-1.5 ${isDead ? 'bg-white/60 dark:bg-[#1B1E26]/60 text-mute' : 'bg-white dark:bg-[#1B1E26]'}`}>
                <div className="min-w-0">
                  <div className={`font-bold uppercase text-xs sm:text-sm truncate ${isDead ? 'line-through decoration-hot decoration-4' : ''}`}>{u.name}</div>
                  <div className="font-mono text-[10px] sm:text-[11px] text-mute truncate">{countryOf(u)}</div>
                </div>
                <span className={`tag shrink-0 !text-[8px] sm:!text-[9px] !px-1.5 ${isDead ? 'bg-hot text-white' : 'bg-neon text-ink'}`}>{isDead ? 'KILLED' : 'ALIVE'}</span>
              </div>
            );
          })}
          {sorted.length === 0 && <p className="font-mono text-sm col-span-full">No players yet.</p>}
        </div>

        {hasMore && (
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="btn bg-white dark:bg-[#232732] text-ink dark:text-fg !px-3.5 !py-1.5 text-[11px] sm:text-xs self-center"
          >
            {expanded ? `Hide full list ▲` : `Show all ${sorted.length} players (${aliveCount} alive · ${deadCount} killed) ▼`}
          </button>
        )}
      </div>
      {stories.length > 0 && (
        <div className="border-t-[3px] border-ink dark:border-line bg-white dark:bg-[#1B1E26] p-4 sm:p-5 flex flex-col gap-2.5">
          <div className="font-mono text-xs font-bold uppercase">How it happened</div>
          {stories.map((p) => {
            const moodObj = p.killStory.difficulty ? KILL_MOODS.find((m) => m.id === p.killStory.difficulty) : null;
            return (
              <div key={p.id} className="border-[3px] border-ink dark:border-line rounded-xl p-3 bg-paper shadow-b2">
                <div className="flex flex-wrap items-center gap-2">
                  <img src={MOUSE_STICKERS.mouseSkull} alt="" className="w-5 h-5 object-contain shrink-0" draggable={false} />
                  <b className="uppercase text-sm">{nameOf(p.id)}</b>
                  {moodObj && (
                    <span className="tag bg-sun text-ink inline-flex items-center gap-1">
                      {moodObj.sticker && <img src={moodObj.sticker} alt="" className="w-4 h-4 object-contain shrink-0" draggable={false} />}
                      <span>{moodObj.label}</span>
                    </span>
                  )}
                </div>
                {p.killStory.text && <p className="mt-1 text-xs sm:text-sm font-medium break-words">“{p.killStory.text}”</p>}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
