import { useEffect, useState } from 'react';
import Header from '../components/layout/Header.jsx';
import Marquee from '../components/layout/Marquee.jsx';
import { useApp } from '../context/AppContext.jsx';
import { ERASMUS_SPRITES, ERASMUS_STICKERS } from '../assets/erasmus/index.js';
import { JOURNEY_STOPS } from '../data/erasmusGames.js';
import {
  EMPTY_ERASMUS_PROGRESS,
  MAX_STOP_ATTEMPTS,
  awardStop5ExtraReward,
  beginStop5Run,
  completeStop5Challenge,
  recordErasmusGameScore,
  subscribeErasmusProgress,
} from '../firebase/erasmus.js';
import JourneyMap from '../components/erasmus/JourneyMap.jsx';
import ErasmusEssentials from '../components/erasmus/ErasmusEssentials.jsx';
import ErasmusResults from '../components/erasmus/ErasmusResults.jsx';
import {
  ErasmusMemoryGame,
  GrantEscapeGame,
  HackedExchangeGame,
  MythBustersGame,
} from '../components/erasmus/GamesBatchA.jsx';
import {
  CultureIcebergGame,
  ExchangeJourneyGame,
  FinalTestGame,
  PitchLabGame,
  PriorityTetrisGame,
} from '../components/erasmus/GamesBatchB.jsx';

export default function ErasmusPlusPage() {
  const { accountId, profile, wallet2048, openAccount, setError } = useApp();
  const [tab, setTab] = useState('essentials'); // 'essentials' | 'map' | 'results'
  const [activeStopId, setActiveStopId] = useState(null);
  const [progress, setProgress] = useState(EMPTY_ERASMUS_PROGRESS);

  useEffect(() => {
    const onErr = (e) => setError(e.message);
    return subscribeErasmusProgress(accountId, setProgress, onErr);
  }, [accountId, setError]);

  const totalEarned = Math.min(
    100,
    JOURNEY_STOPS.reduce((sum, s) => sum + (Number(progress?.games?.[s.id]?.best) || 0), 0),
  );

  const openStop = (id) => {
    const used = Number(progress?.games?.[id]?.attempts) || 0;
    if (used >= MAX_STOP_ATTEMPTS) {
      setError(`You have already used all ${MAX_STOP_ATTEMPTS} attempts for Stop ${id}!`);
      return;
    }
    setActiveStopId(id);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const closeStop = () => {
    setActiveStopId(null);
    setTab('map');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleGameFinish = async (stop, earnedScore) => {
    try {
      return await recordErasmusGameScore({
        userId: accountId,
        stopId: stop.id,
        title: stop.title,
        competenceKey: stop.competenceKey,
        score: earnedScore,
        maxPoints: stop.maxPoints,
      });
    } catch (e) {
      setError(e.message);
      return { saved: false, improved: 0, best: earnedScore, totalEarned, attempts: 1 };
    }
  };

  const activeStop = JOURNEY_STOPS.find((s) => s.id === activeStopId) || null;

  const renderActiveGame = () => {
    if (!activeStop) return null;
    const nextId = activeStop.id < 9 ? activeStop.id + 1 : null;
    const nextStopAttempts = nextId ? Number(progress?.games?.[nextId]?.attempts) || 0 : 0;
    const attemptsUsed = Number(progress?.games?.[activeStop.id]?.attempts) || 0;

    const commonProps = {
      stop: activeStop,
      attemptsUsed,
      maxAttempts: MAX_STOP_ATTEMPTS,
      onFinish: (sc) => handleGameFinish(activeStop, sc),
      onBack: closeStop,
      onNextStop: nextId && nextStopAttempts < MAX_STOP_ATTEMPTS ? () => openStop(nextId) : null,
    };

    switch (activeStop.id) {
      case 1:
        return <MythBustersGame {...commonProps} />;
      case 2:
        return <ErasmusMemoryGame {...commonProps} />;
      case 3:
        return <GrantEscapeGame {...commonProps} />;
      case 4:
        return <HackedExchangeGame {...commonProps} />;
      case 5:
        return (
          <ExchangeJourneyGame
            {...commonProps}
            wallet2048={wallet2048}
            onBeginRun={() =>
              beginStop5Run({
                userId: accountId,
                title: activeStop.title,
                competenceKey: activeStop.competenceKey,
                maxPoints: activeStop.maxPoints,
              })
            }
            onExtraReward={(payload) =>
              awardStop5ExtraReward({
                userId: accountId,
                ...payload,
              })
            }
            onCompleteChallenge={(earned) =>
              completeStop5Challenge({
                userId: accountId,
                title: activeStop.title,
                competenceKey: activeStop.competenceKey,
                score: earned,
                maxPoints: activeStop.maxPoints,
              })
            }
          />
        );
      case 6:
        return <PriorityTetrisGame {...commonProps} />;
      case 7:
        return <PitchLabGame {...commonProps} />;
      case 8:
        return <CultureIcebergGame {...commonProps} />;
      case 9:
        return (
          <FinalTestGame
            {...commonProps}
            onOpenResults={() => {
              setActiveStopId(null);
              setTab('results');
            }}
          />
        );
      default:
        return null;
    }
  };

  return (
    <>
      <Marquee
        className="bg-[#FFE200] text-ink"
        items={['ERASMUS+ COMPETENCE GAMES', '9 INTERACTIVE STOPS', 'AUTO HUB POINTS', 'MAX 3 TRIES PER STOP']}
      />
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col gap-6">
        <Header back />

        {!activeStop && (
          <>
            <div className="box shadow-b8 p-3.5 sm:p-6 bg-[#FFE200] flex flex-row items-center justify-between gap-3 sm:gap-6">
              <div className="flex-1 min-w-0 flex flex-col gap-2 sm:gap-2.5">
                <div className="font-mono text-[10px] sm:text-[11px] font-extrabold uppercase text-ink/80 flex items-center gap-1.5 sm:gap-2">
                  <img src={ERASMUS_STICKERS.mapPins} alt="" className="w-4 h-4 sm:w-5 sm:h-5 object-contain shrink-0" draggable={false} />
                  <span>Interactive Learning Module · 8 Key Competences</span>
                </div>
                <h1 className="text-xl sm:text-3xl font-extrabold uppercase leading-none tracking-tight text-ink">
                  Erasmus+
                </h1>
                <p className="text-[11px] sm:text-sm font-bold text-ink/90 max-w-xl leading-snug">
                  Master Erasmus+ rules, grants, digital safety, priorities, and Youthpass competences with Pretty Patty across 9 stops — points add automatically to your Hub Rating (max {MAX_STOP_ATTEMPTS} tries per block)!
                </p>

                <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 pt-0.5 sm:pt-1">
                  <button
                    type="button"
                    onClick={() => setTab('essentials')}
                    className={`btn !px-2.5 !py-1 sm:!px-3.5 sm:!py-1.5 text-[10px] sm:text-xs ${tab === 'essentials' ? 'bg-ink text-[#FFE200]' : 'bg-white text-ink'}`}
                  >
                    Everything you need before your journey
                  </button>
                  <button
                    type="button"
                    onClick={() => setTab('map')}
                    className={`btn !px-2.5 !py-1 sm:!px-3.5 sm:!py-1.5 text-[10px] sm:text-xs ${tab === 'map' ? 'bg-neon text-ink' : 'bg-white text-ink'}`}
                  >
                    Journey Map (9 Games)
                  </button>
                  <button
                    type="button"
                    onClick={() => setTab('results')}
                    className={`btn !px-2.5 !py-1 sm:!px-3.5 sm:!py-1.5 text-[10px] sm:text-xs ${tab === 'results' ? 'bg-[#B89CFF] text-ink' : 'bg-white text-ink'}`}
                  >
                    Youthpass Radar ({totalEarned}/100)
                  </button>
                </div>
              </div>

              <div className="flex items-end shrink-0">
                <img
                  src={ERASMUS_SPRITES.trioWalk}
                  alt="Pretty Patty explorer walking with backpack"
                  className="w-16 h-16 sm:w-28 sm:h-28 object-contain drop-shadow-[0_3px_0_rgba(17,17,17,0.22)] mascot-breathe"
                  draggable={false}
                />
              </div>
            </div>

            {!profile && (
              <div className="box px-4 py-3 bg-sun/35 flex flex-wrap items-center justify-between gap-3">
                <span className="text-xs sm:text-sm font-bold">
                  Sign in with your participant name so points credit automatically to your Hub Rating &amp; Wardrobe Coins!
                </span>
                <button type="button" onClick={() => openAccount(null)} className="btn bg-ink text-sun text-xs">
                  Sign in / Register
                </button>
              </div>
            )}
          </>
        )}

        {activeStop ? (
          renderActiveGame()
        ) : tab === 'essentials' ? (
          <ErasmusEssentials onStartJourney={() => setTab('map')} />
        ) : tab === 'results' ? (
          <ErasmusResults
            progress={progress}
            onOpenStop={openStop}
            onBackToMap={() => setTab('map')}
          />
        ) : (
          <JourneyMap
            progress={progress}
            profile={profile}
            wallet2048={wallet2048}
            onSignIn={() => openAccount(null)}
            onOpenStop={openStop}
            onOpenEssentials={() => setTab('essentials')}
            onOpenResults={() => setTab('results')}
          />
        )}
      </div>
    </>
  );
}
