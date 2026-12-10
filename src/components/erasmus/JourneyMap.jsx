import { ERASMUS_BGS, ERASMUS_PROPS, ERASMUS_SPRITES } from '../../assets/erasmus/index.js';
import { JOURNEY_STOPS } from '../../data/erasmusGames.js';
import { MAX_STOP_ATTEMPTS } from '../../firebase/erasmus.js';

export default function JourneyMap({
  progress,
  onOpenStop,
  onOpenEssentials,
  onOpenResults,
}) {
  const games = progress?.games || {};
  const totalEarned = Math.min(
    100,
    JOURNEY_STOPS.reduce((sum, s) => sum + (Number(games[s.id]?.best) || 0), 0),
  );
  const completedCount = JOURNEY_STOPS.filter((s) => (games[s.id]?.attempts || 0) > 0).length;

  return (
    <div className="flex flex-col gap-4">
      {/* Journey Summary + 9-Color Competence Cheese Progress Bar */}
      <div className="box shadow-b8 overflow-hidden bg-white dark:bg-[#1B1E26]">
        <div className="bg-ink dark:bg-[#0D0F14] text-white px-3.5 py-2.5 sm:px-5 sm:py-3 flex flex-wrap items-center justify-between gap-3 border-b-[3px] border-ink dark:border-line">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src={ERASMUS_BGS.journeyMap}
              alt="Erasmus+ Trail"
              className="hidden sm:block w-24 h-10 object-cover rounded-lg border-2 border-sun shrink-0"
              draggable={false}
            />
            <div className="min-w-0">
              <div className="font-mono text-[10px] font-extrabold uppercase text-sun">
                9 Stops · Auto Hub Rating Points · Max {MAX_STOP_ATTEMPTS} Tries per Stop
              </div>
              <h2 className="text-base sm:text-xl font-extrabold uppercase leading-tight mt-0.5">
                Pretty Patty’s Competence Trail
              </h2>
            </div>
          </div>
        </div>

        <div className="p-3 sm:p-4 flex flex-wrap items-center justify-between gap-3 bg-paper">
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            <img src={ERASMUS_PROPS.cheese} alt="Cheese meter" className="w-7 h-7 sm:w-8 sm:h-8 object-contain shrink-0" draggable={false} />
            <div className="flex-1 min-w-[160px]">
              <div className="flex items-center justify-between font-mono text-[10px] sm:text-[11px] font-extrabold uppercase mb-1">
                <span>Cheese Progress · {completedCount}/9 stops started</span>
                <span className="tabular-nums">{totalEarned} / 100 PTS</span>
              </div>
              <div className="h-3 w-full border-2 border-ink dark:border-line rounded-full bg-white dark:bg-[#14171F] overflow-hidden flex">
                {JOURNEY_STOPS.map((st) => {
                  const best = Number(games[st.id]?.best) || 0;
                  const fillRatio = Math.min(1, best / st.maxPoints);
                  return (
                    <div
                      key={st.id}
                      title={`${st.title}: ${best}/${st.maxPoints} PTS`}
                      className="h-full border-r border-ink/30 dark:border-line/30 last:border-r-0 bg-paper relative"
                      style={{ width: `${(st.maxPoints / 100) * 100}%` }}
                    >
                      <div
                        className="h-full transition-all duration-300"
                        style={{ width: `${fillRatio * 100}%`, backgroundColor: st.barHex }}
                      />
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            <button type="button" onClick={onOpenEssentials} className="btn bg-white dark:bg-[#232732] text-ink dark:text-fg !px-2.5 !py-1 text-[11px]">
              Handbook &amp; Links
            </button>
            <button type="button" onClick={onOpenResults} className="btn bg-sun text-ink !px-2.5 !py-1 text-[11px]">
              Youthpass Radar
            </button>
          </div>
        </div>
      </div>

      {/* 9-Stop Interactive Map Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-3.5">
        {JOURNEY_STOPS.map((stop) => {
          const entry = games[stop.id];
          const best = Number(entry?.best) || 0;
          const attempts = Number(entry?.attempts) || 0;
          const exhausted = attempts >= MAX_STOP_ATTEMPTS;
          const played = attempts > 0;
          const maxed = best >= stop.maxPoints;
          const bg = ERASMUS_BGS[stop.bgKey] || ERASMUS_BGS.mouseHole;

          return (
            <div
              key={stop.id}
              className="box shadow-b4 overflow-hidden flex flex-col justify-between bg-white dark:bg-[#1B1E26] hover:-translate-y-0.5 hover:shadow-b6 transition-all"
            >
              <div>
                <div className="relative h-24 sm:h-28 w-full border-b-[2.5px] border-ink dark:border-line overflow-hidden bg-ink">
                  <img src={bg} alt={stop.location} className="w-full h-full object-cover" draggable={false} />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-black/35" />
                  <div className="absolute top-2 left-2 right-2 flex items-center justify-between gap-1.5">
                    <span className="tag bg-sun text-ink !text-[9px]">
                      Stop {String(stop.id).padStart(2, '0')} · {stop.location}
                    </span>
                    <span
                      className={`tag !text-[9px] tabular-nums ${
                        maxed ? 'bg-neon text-ink' : played ? 'bg-white text-ink' : 'bg-paper text-mute'
                      }`}
                    >
                      {best}/{stop.maxPoints} PTS
                    </span>
                  </div>
                  <img
                    src={ERASMUS_SPRITES[stop.pattyPose] || ERASMUS_SPRITES.pattyIdle}
                    alt=""
                    draggable={false}
                    className="w-10 h-10 sm:w-11 sm:h-11 object-contain absolute bottom-1 right-1.5 drop-shadow-[0_2px_0_rgba(0,0,0,0.65)]"
                  />
                </div>

                <div className="p-3 flex flex-col gap-1">
                  <div className="flex items-center justify-between gap-2 font-mono text-[10px] font-extrabold uppercase text-cobalt dark:text-[#7AA2FF]">
                    <span>{stop.competenceLabel}</span>
                    <span className={`tabular-nums ${exhausted ? 'text-hot' : 'text-ink/75 dark:text-mute'}`}>
                      Tries {attempts}/{MAX_STOP_ATTEMPTS}
                    </span>
                  </div>
                  <h3 className="text-sm sm:text-base font-extrabold uppercase leading-tight">{stop.title}</h3>
                  <p className="text-[11px] sm:text-xs font-medium text-ink/85 dark:text-mute leading-snug">{stop.summary}</p>
                </div>
              </div>

              <div className="px-3 pb-3 pt-1 flex items-center justify-between gap-2">
                <span className="font-mono text-[10px] font-bold uppercase text-mute">
                  {exhausted
                    ? '3/3 tries completed'
                    : maxed
                      ? `Mastered ✓ (${MAX_STOP_ATTEMPTS - attempts} left)`
                      : played
                        ? `${MAX_STOP_ATTEMPTS - attempts} tries left`
                        : `${MAX_STOP_ATTEMPTS} tries available`}
                </span>
                <button
                  type="button"
                  disabled={exhausted}
                  onClick={() => onOpenStop(stop.id)}
                  className={`btn !px-2.5 !py-1 text-[11px] disabled:opacity-50 disabled:cursor-not-allowed ${
                    exhausted ? 'bg-paper text-mute' : played ? 'bg-paper text-ink dark:text-fg' : 'bg-neon text-ink'
                  }`}
                >
                  {exhausted ? 'Locked (3/3)' : played ? 'Replay' : 'Start →'}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
