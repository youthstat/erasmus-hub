import { ERASMUS_ESSENTIALS, OFFICIAL_LINKS } from '../../data/erasmusGames.js';
import { ERASMUS_PROPS } from '../../assets/erasmus/index.js';

export default function ErasmusEssentials({ onStartJourney }) {
  return (
    <div className="flex flex-col gap-5 sm:gap-6">
      {/* Intro & Action CTA */}
      <div className="box shadow-b8 p-4 sm:p-7 bg-white dark:bg-[#1B1E26] flex flex-col gap-2">
        <div className="font-mono text-[10px] sm:text-xs font-extrabold uppercase text-cobalt dark:text-[#7AA2FF]">
          Erasmus+ Handbook · Official Essentials
        </div>
        <h2 className="text-xl sm:text-3xl font-extrabold uppercase leading-tight">
          Everything you need before your journey
        </h2>
        <p className="text-xs sm:text-base font-medium text-ink/90 dark:text-fg/90 leading-relaxed max-w-3xl">
          {ERASMUS_ESSENTIALS.intro}
        </p>
        {onStartJourney && (
          <button type="button" onClick={onStartJourney} className="btn bg-neon text-ink !px-3.5 !py-1.5 text-[11px] sm:text-xs self-start mt-1">
            Go to Journey Map →
          </button>
        )}
      </div>

      {/* Key Actions KA1 / KA2 / KA3 */}
      <section className="box shadow-b6 overflow-hidden">
        <div className="bg-sun text-ink border-b-[3px] border-ink dark:border-line px-3.5 sm:px-6 py-2.5 sm:py-3 flex items-center justify-between gap-2 whitespace-nowrap">
          <h3 className="text-sm sm:text-lg font-extrabold uppercase truncate">Key Actions Structure (KA1 · KA2 · KA3)</h3>
          <span className="font-mono text-[11px] sm:text-xs font-extrabold uppercase shrink-0">2021–2027</span>
        </div>
        <div className="p-3 sm:p-6 bg-paper grid grid-cols-2 md:grid-cols-3 gap-2.5 sm:gap-4">
          {ERASMUS_ESSENTIALS.keyActions.map((ka, idx) => (
            <div
              key={ka.code}
              className={`border-[2.5px] sm:border-[3px] border-ink dark:border-line rounded-xl sm:rounded-2xl bg-white dark:bg-[#1B1E26] p-3 sm:p-4 shadow-b4 flex flex-col gap-1.5 sm:gap-2 min-w-0 ${
                idx === 2 ? 'col-span-2 w-[78%] mx-auto md:col-span-1 md:w-full' : ''
              }`}
            >
              <div className="flex items-center justify-between gap-1.5">
                <span className={`tag !text-[10px] ${ka.badge} text-ink`}>{ka.code}</span>
                <span className="font-mono text-[10px] sm:text-[11px] font-bold text-mute uppercase">Erasmus+</span>
              </div>
              <h3 className="font-extrabold text-xs sm:text-base uppercase leading-snug">{ka.name}</h3>
              <p className="text-[11px] sm:text-sm font-medium text-ink/90 dark:text-mute leading-snug">{ka.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* 4 Horizontal Priorities */}
      <section className="box shadow-b6 overflow-hidden">
        <div className="bg-ink dark:bg-[#0D0F14] text-white px-3.5 sm:px-6 py-2.5 sm:py-3 flex items-center justify-between gap-2 border-b-[3px] border-ink dark:border-line">
          <h3 className="text-sm sm:text-lg font-extrabold uppercase">4 Horizontal Priorities</h3>
          <span className="font-mono text-sun text-[10px] sm:text-xs font-bold uppercase text-right">Applied across every project</span>
        </div>
        <div className="p-3 sm:p-6 bg-white dark:bg-[#1B1E26] grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4">
          {ERASMUS_ESSENTIALS.priorities.map((p) => (
            <div key={p.id} className={`border-[2.5px] sm:border-[3px] border-ink rounded-xl sm:rounded-2xl p-3 sm:p-4 shadow-b4 flex flex-col gap-1.5 sm:gap-2 min-w-0 text-ink ${p.color}`}>
              <h3 className="font-extrabold uppercase text-xs sm:text-base leading-tight break-words">{p.title}</h3>
              <p className="text-[11px] sm:text-sm font-medium leading-snug">{p.short}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Youth Exchange Basics & Grant Rules */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6">
        <section className="lg:col-span-6 box shadow-b6 overflow-hidden flex flex-col">
          <div className="bg-cobalt text-white border-b-[3px] border-ink dark:border-line px-4 sm:px-6 py-2.5 sm:py-3">
            <h3 className="text-sm sm:text-lg font-extrabold uppercase">Youth Exchanges · Key Rules</h3>
          </div>
          <div className="divide-y-[2px] divide-ink/15 dark:divide-line/20 bg-white dark:bg-[#1B1E26] flex-1">
            {ERASMUS_ESSENTIALS.youthExchangeBasics.map((row) => (
              <div key={row.label} className="px-3.5 sm:px-5 py-2.5 sm:py-3 flex flex-col sm:flex-row sm:items-baseline justify-between gap-0.5 sm:gap-4">
                <span className="font-mono text-[11px] sm:text-xs font-extrabold uppercase text-cobalt dark:text-[#7AA2FF] shrink-0">{row.label}</span>
                <span className="text-xs sm:text-sm font-bold text-ink dark:text-fg sm:text-right">{row.value}</span>
              </div>
            ))}
          </div>
        </section>

        <section className="lg:col-span-6 box shadow-b6 overflow-hidden flex flex-col">
          <div className="bg-[#B89CFF] text-ink border-b-[3px] border-ink dark:border-line px-4 sm:px-6 py-2.5 sm:py-3 flex items-center justify-between gap-2">
            <h3 className="text-sm sm:text-lg font-extrabold uppercase">Unit-Cost Grant Logic</h3>
            <img src={ERASMUS_PROPS.coins} alt="" className="w-5 h-5 sm:w-6 sm:h-6 object-contain" />
          </div>
          <div className="p-3 sm:p-5 bg-paper grid grid-cols-2 gap-2.5 sm:gap-3 flex-1">
            {ERASMUS_ESSENTIALS.grantRules.map((g) => (
              <div key={g.title} className="border-2 border-ink dark:border-line rounded-xl bg-white dark:bg-[#1B1E26] p-2.5 sm:p-3 flex flex-col gap-1 min-w-0">
                <h4 className="font-extrabold text-[11px] sm:text-xs uppercase text-ink dark:text-fg leading-tight">{g.title}</h4>
                <p className="text-[11px] sm:text-xs font-medium text-ink/85 dark:text-mute leading-snug">{g.text}</p>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Youthpass 8 Key Competences */}
      <section className="box shadow-b6 overflow-hidden">
        <div className="bg-sun text-ink border-b-[3px] border-ink dark:border-line px-4 sm:px-6 py-2.5 sm:py-3 flex items-center justify-between gap-2">
          <h3 className="text-sm sm:text-lg font-extrabold uppercase">Youthpass · 8 Key Competences</h3>
          <img src={ERASMUS_PROPS.scroll} alt="" className="w-7 h-5 sm:w-8 sm:h-6 object-contain" />
        </div>
        <div className="p-3 sm:p-6 bg-paper grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3">
          {ERASMUS_ESSENTIALS.keyCompetences.map((c) => (
            <div key={c.key} className="border-[2.5px] sm:border-[3px] border-ink dark:border-line rounded-xl bg-white dark:bg-[#1B1E26] p-2.5 sm:p-3.5 shadow-b2 flex flex-col gap-1 min-w-0">
              <div className="font-extrabold text-xs sm:text-sm uppercase leading-tight">{c.title}</div>
              <p className="text-[11px] sm:text-xs font-medium text-ink/85 dark:text-mute leading-snug">{c.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Learn More · Official Useful Links */}
      <section className="box shadow-b6 overflow-hidden">
        <div className="bg-neon text-ink border-b-[3px] border-ink dark:border-line px-4 sm:px-6 py-2.5 sm:py-3 flex items-center justify-between gap-2">
          <h3 className="text-sm sm:text-lg font-extrabold uppercase">Learn More · Official Erasmus+ Resources</h3>
          <span className="font-mono text-[10px] sm:text-xs font-bold uppercase shrink-0">EU &amp; SALTO links</span>
        </div>
        <div className="p-3 sm:p-6 bg-white dark:bg-[#1B1E26] grid grid-cols-2 lg:grid-cols-3 gap-2.5 sm:gap-3">
          {OFFICIAL_LINKS.map((l) => (
            <a
              key={l.url}
              href={l.url}
              target="_blank"
              rel="noopener noreferrer"
              className="border-2 border-ink dark:border-line rounded-xl p-2.5 sm:p-3 bg-paper hover:bg-sun/40 hover:text-ink transition-colors flex items-center justify-between gap-1.5 sm:gap-2 group min-w-0"
            >
              <div className="min-w-0">
                <div className="font-extrabold text-xs sm:text-sm leading-snug group-hover:underline truncate">{l.label}</div>
                <div className="text-[10px] sm:text-xs text-mute truncate">{l.desc}</div>
              </div>
              <span className="font-mono font-extrabold text-xs sm:text-sm shrink-0">↗</span>
            </a>
          ))}
        </div>
      </section>
    </div>
  );
}
