import { ERASMUS_PROPS, ERASMUS_SPRITES } from '../../assets/erasmus/index.js';
import { JOURNEY_STOPS, OFFICIAL_LINKS } from '../../data/erasmusGames.js';
import { MAX_STOP_ATTEMPTS } from '../../firebase/erasmus.js';

const AXES = [
  { key: 'literacy', stopId: 1, short: 'Literacy', full: '1. Literacy' },
  { key: 'multilingual', stopId: 2, short: 'Multilingual', full: '2. Multilingual' },
  { key: 'math', stopId: 3, short: 'Grants/Math', full: '3. Math, Science & Tech' },
  { key: 'digital', stopId: 4, short: 'Digital', full: '4. Digital' },
  { key: 'personal', stopId: 5, short: 'Personal/Social', full: '5. Personal, Social & Learning' },
  { key: 'citizenship', stopId: 6, short: 'Citizenship', full: '6. Citizenship' },
  { key: 'entrepreneurship', stopId: 7, short: 'Pitch/Entrep.', full: '7. Entrepreneurship' },
  { key: 'cultural', stopId: 8, short: 'Cultural', full: '8. Cultural Awareness' },
];

function CompetenceRadarChart({ values }) {
  const size = 340;
  const cx = size / 2;
  const cy = size / 2;
  const maxR = 110;
  const n = AXES.length;

  const ptAt = (idx, ratio) => {
    const angle = (-Math.PI / 2) + (idx * 2 * Math.PI) / n;
    return [
      cx + Math.cos(angle) * maxR * ratio,
      cy + Math.sin(angle) * maxR * ratio,
    ];
  };

  const rings = [0.25, 0.5, 0.75, 1];
  const polyPoints = AXES.map((a, i) => ptAt(i, Math.max(0.08, values[a.key] || 0)).join(',')).join(' ');

  return (
    <svg viewBox={`0 0 ${size} ${size}`} className="w-full max-w-[270px] mx-auto select-none">
      {rings.map((r) => (
        <polygon
          key={r}
          points={AXES.map((_, i) => ptAt(i, r).join(',')).join(' ')}
          className={r === 1 ? 'fill-[#F4F3EE] dark:fill-[#232732] stroke-[#111111]/25 dark:stroke-white/25' : 'fill-none stroke-[#111111]/25 dark:stroke-white/25'}
          strokeWidth="1.5"
        />
      ))}

      {AXES.map((a, i) => {
        const [x2, y2] = ptAt(i, 1);
        const [lx, ly] = ptAt(i, 1.25);
        return (
          <g key={a.key}>
            <line x1={cx} y1={cy} x2={x2} y2={y2} className="stroke-[#111111]/25 dark:stroke-white/25" strokeWidth="1.5" />
            <text
              x={lx}
              y={ly}
              textAnchor="middle"
              dominantBaseline="middle"
              className="fill-[#111111] dark:fill-[#F3F4F6] font-mono text-[10px] font-extrabold uppercase"
            >
              {a.short}
            </text>
          </g>
        );
      })}

      <polygon
        points={polyPoints}
        fill="#FFE200"
        fillOpacity="0.58"
        stroke="#111111"
        strokeWidth="3"
        strokeLinejoin="round"
      />

      {AXES.map((a, i) => {
        const [vx, vy] = ptAt(i, Math.max(0.08, values[a.key] || 0));
        return (
          <circle
            key={a.key}
            cx={vx}
            cy={vy}
            r="4.5"
            fill="#2E5BFF"
            stroke="#111111"
            strokeWidth="2"
          />
        );
      })}
    </svg>
  );
}

export default function ErasmusResults({
  progress,
  onOpenStop,
  onBackToMap,
}) {
  const games = progress?.games || {};
  const totalScore = Math.min(
    100,
    JOURNEY_STOPS.reduce((sum, s) => sum + (Number(games[s.id]?.best) || 0), 0),
  );
  const finalBest = Number(games[9]?.best) || 0;

  const competenceRatios = {};
  AXES.forEach((ax) => {
    const stop = JOURNEY_STOPS.find((s) => s.id === ax.stopId);
    const earned = Number(games[ax.stopId]?.best) || 0;
    const stopRatio = stop ? earned / stop.maxPoints : 0;
    competenceRatios[ax.key] = Math.min(1, stopRatio);
  });

  return (
    <div className="flex flex-col gap-4 sm:gap-5">
      {/* Top Score & Rating Card */}
      <div className="box shadow-b8 p-4 sm:p-5 bg-white dark:bg-[#1B1E26] grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
        <div className="lg:col-span-6 flex flex-col gap-2.5">
          <div className="flex items-center gap-2.5">
            <img src={ERASMUS_PROPS.scroll} alt="Youthpass scroll" className="w-10 h-9 object-contain" draggable={false} />
            <div>
              <div className="font-mono text-[11px] font-extrabold uppercase text-cobalt dark:text-[#7AA2FF]">
                Your Erasmus+ Competence Profile
              </div>
              <h2 className="text-xl sm:text-2xl font-extrabold uppercase leading-none mt-0.5">
                {totalScore} / 100 PTS
              </h2>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-0.5">
            <span className="font-mono text-xs font-bold text-mute">
              Final Test: {finalBest}/30 PTS
            </span>
          </div>

          <p className="text-xs sm:text-sm font-medium text-ink/90 dark:text-fg/90 leading-relaxed">
            Your 8-axis Youthpass Radar updates automatically as you complete stops across Pretty Patty’s Competence Trail.
          </p>

          <div className="p-2.5 sm:p-3 rounded-xl border-2 border-ink dark:border-line bg-paper text-[11px] sm:text-xs font-medium">
            <b>Youthpass Tip:</b> Use the scores on your 8-axis chart below to pick which competences felt strongest and which ones you practised most during your project reflection!
          </div>

          <div className="flex flex-wrap gap-2 pt-0.5">
            <button type="button" onClick={onBackToMap} className="btn bg-sun text-ink !px-3 !py-1.5 text-xs">
              ← Back to Journey Map
            </button>
          </div>
        </div>

        <div className="lg:col-span-6 border-[2.5px] border-ink dark:border-line rounded-xl bg-paper p-3 flex flex-col items-center">
          <div className="font-mono text-[11px] font-extrabold uppercase text-ink dark:text-fg mb-1">
            8 Key Competences Radar
          </div>
          <CompetenceRadarChart values={competenceRatios} />
        </div>
      </div>

      {/* Per-Competence Breakdown */}
      <section className="box shadow-b6 overflow-hidden">
        <div className="bg-sun text-ink border-b-[3px] border-ink dark:border-line px-4 py-2.5 font-mono text-xs sm:text-sm font-extrabold uppercase flex items-center justify-between">
          <span>Breakdown by Stop &amp; Competence</span>
          <img src={ERASMUS_SPRITES.trioCheer} alt="" className="w-6 h-6 object-contain" draggable={false} />
        </div>
        <div className="p-3 sm:p-4 bg-paper grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5 sm:gap-3">
          {JOURNEY_STOPS.map((stop) => {
            const earned = Number(games[stop.id]?.best) || 0;
            const attempts = Number(games[stop.id]?.attempts) || 0;
            const exhausted = attempts >= MAX_STOP_ATTEMPTS;
            const pct = Math.round((earned / stop.maxPoints) * 100);
            return (
              <div key={stop.id} className="border-[2.5px] border-ink dark:border-line rounded-xl bg-white dark:bg-[#1B1E26] p-3 shadow-b2 flex flex-col justify-between gap-2">
                <div>
                  <div className="flex items-center justify-between gap-2 font-mono text-[10px] font-extrabold uppercase text-cobalt dark:text-[#7AA2FF]">
                    <span>{stop.competenceLabel}</span>
                    <span className="tabular-nums text-ink dark:text-fg">{earned}/{stop.maxPoints} PTS</span>
                  </div>
                  <h4 className="font-extrabold text-xs sm:text-sm uppercase mt-0.5">{stop.title}</h4>
                  <div className="h-2 w-full border-2 border-ink dark:border-line rounded-full bg-paper overflow-hidden mt-1.5">
                    <div className="h-full bg-neon" style={{ width: `${pct}%` }} />
                  </div>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    disabled={exhausted}
                    onClick={() => onOpenStop(stop.id)}
                    className="btn bg-paper text-ink dark:text-fg text-[11px] !px-2.5 !py-1 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {exhausted ? 'Locked (3/3)' : earned > 0 ? 'Replay stop' : 'Play stop →'}
                  </button>
                  <span className="font-mono text-[10px] font-bold text-mute tabular-nums">
                    {attempts}/{MAX_STOP_ATTEMPTS} tries
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Useful Links */}
      <section className="box shadow-b6 overflow-hidden">
        <div className="bg-cobalt text-white border-b-[3px] border-ink dark:border-line px-4 py-2.5 font-mono text-xs sm:text-sm font-extrabold uppercase">
          Keep Exploring · Official Youthpass &amp; Erasmus+ Links
        </div>
        <div className="p-3 sm:p-4 bg-white dark:bg-[#1B1E26] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {OFFICIAL_LINKS.slice(0, 6).map((l) => (
            <a
              key={l.url}
              href={l.url}
              target="_blank"
              rel="noopener noreferrer"
              className="border-2 border-ink dark:border-line rounded-xl p-2.5 bg-paper hover:bg-sun/40 hover:text-ink transition-colors flex items-center justify-between gap-2"
            >
              <span className="font-extrabold text-xs sm:text-sm truncate">{l.label}</span>
              <span className="font-mono font-extrabold text-xs shrink-0">↗</span>
            </a>
          ))}
        </div>
      </section>
    </div>
  );
}
