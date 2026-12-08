import { useMemo, useState } from 'react';
import Header from '../components/layout/Header.jsx';
import { useApp } from '../context/AppContext.jsx';
import { DEAL_STICKERS } from '../assets/deal_stickers/index.js';
import {
  SECRET_DEAL_MODES,
  SECRET_DEAL_STATUS,
  SECRET_DEAL_TIERS,
  TRUMP_CARDS,
} from '../firebase/secretDeal.js';
import { fileToCover } from '../utils/image.js';
import { formatScore } from '../utils/format.js';

function playCardFx(kind) {
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    const now = ctx.currentTime;
    const notes = kind === 'bust'
      ? [220, 146.83]
      : kind === 'jackpot'
        ? [523.25, 659.25, 783.99, 1046.5]
        : [523.25, 659.25];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = kind === 'bust' ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(freq, now + i * 0.08);
      gain.gain.setValueAtTime(0.06, now + i * 0.08);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.08 + 0.22);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.08);
      osc.stop(now + i * 0.08 + 0.24);
    });
  } catch {
    /* ignore audio restrictions */
  }
}

const STATUS_BADGE = {
  wait: 'bg-sun text-ink',
  raised: 'bg-[#FFB703] text-ink',
  deal: 'bg-cobalt text-white',
  proof_pending: 'bg-[#B89CFF] text-ink',
  no: 'bg-hot text-white',
  fold: 'bg-paper text-mute',
  done: 'bg-ink text-white',
};

const MODE_KEYS = ['earn', 'challenge', 'barter', 'custom'];

export default function SecretDealPage() {
  const {
    profile,
    secretDealTasks,
    mySecretDeals,
    openAccount,
    createSecretDeal,
    respondSecretDealCounteroffer,
    submitSecretDealProof,
  } = useApp();

  // view: 'lobby' | 'cards' | 'terms' | 'detail'
  const [view, setView] = useState('lobby');
  const [activeDealId, setActiveDealId] = useState(null);
  const [showRules, setShowRules] = useState(true);

  // 6-card draw & deal proposal draft
  const [deckOrder, setDeckOrder] = useState(() => [...TRUMP_CARDS].sort(() => Math.random() - 0.5));
  const [pickedCard, setPickedCard] = useState(null);
  const [mode, setMode] = useState('earn'); // 'earn' | 'challenge' | 'barter' | 'custom'
  const [selectedTaskId, setSelectedTaskId] = useState('');
  const [taskTitle, setTaskTitle] = useState('');
  const [targetOrganizer, setTargetOrganizer] = useState('');
  const [give, setGive] = useState('');
  const [want, setWant] = useState('');
  const [notes, setNotes] = useState('');
  const [price, setPrice] = useState(50);
  const [pointsDirection, setPointsDirection] = useState('earn'); // 'earn' | 'spend' | 'none'

  // Completion proof notes state
  const [proofNote, setProofNote] = useState('');
  const [proofLink, setProofLink] = useState('');
  const [proofPhoto, setProofPhoto] = useState('');
  const [zoomProof, setZoomProof] = useState('');

  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const myScore = Math.max(0, Math.floor(Number(profile?.score) || 0));

  const activeDeal = useMemo(
    () => mySecretDeals.find((d) => d.id === activeDealId) || null,
    [mySecretDeals, activeDealId],
  );

  const resetDraft = (nextMode = 'earn', card = null) => {
    setErr('');
    setPickedCard(card);
    setMode(nextMode);
    setSelectedTaskId('');
    setTaskTitle('');
    setTargetOrganizer('');
    setGive('');
    setWant('');
    setNotes('');
    setPrice(card?.cardPts || (nextMode === 'challenge' ? Math.min(20, Math.max(5, myScore)) : 50));
    setPointsDirection(nextMode === 'challenge' ? 'spend' : nextMode === 'earn' ? 'earn' : 'earn');
  };

  const startCardDraw = () => {
    resetDraft('earn', null);
    setDeckOrder([...TRUMP_CARDS].sort(() => Math.random() - 0.5));
    setView('cards');
  };

  const startDirectCustomProposal = () => {
    resetDraft('custom', null);
    setView('terms');
  };

  const handleFlipMysteryCard = (card) => {
    if (pickedCard) return;
    playCardFx('flip');
    setPickedCard(card);
    setPrice(card.cardPts);
  };

  const switchMode = (nextMode) => {
    setErr('');
    setMode(nextMode);
    if (nextMode === 'challenge') {
      setPointsDirection('spend');
      setPrice((prev) => {
        const cap = Math.max(1, myScore || 10);
        return Math.min(cap, Math.max(5, Number(prev) || 15));
      });
    } else if (nextMode === 'earn') {
      setPointsDirection('earn');
      setPrice(pickedCard?.cardPts || 50);
    } else if (nextMode === 'barter') {
      setPointsDirection('none');
      setPrice(0);
    } else {
      setPointsDirection('earn');
      setPrice(pickedCard?.cardPts || 40);
    }
  };

  const applyTemplateTask = (task) => {
    setErr('');
    setSelectedTaskId(task.id);
    setTaskTitle(task.title);
    setGive(task.details || task.title);
    setWant(`+${task.suggestedPts} PTS upon organizer confirmation`);
    setPrice(Math.min(300, Math.max(10, Number(task.suggestedPts) || 40)));
  };

  const handleCreateDeal = async (e) => {
    e.preventDefault();
    if (busy) return;
    setErr('');
    setBusy(true);
    try {
      const cardMeta = pickedCard || {
        k: 'custom',
        title: mode === 'custom' ? 'Custom Proposal' : SECRET_DEAL_MODES[mode]?.shortLabel || 'Secret Deal',
        cardPts: 25,
      };
      const id = await createSecretDeal({
        mode,
        cardKey: cardMeta.k,
        cardName: cardMeta.title,
        cardPts: cardMeta.cardPts,
        taskId: selectedTaskId || null,
        taskTitle: taskTitle.trim() || SECRET_DEAL_MODES[mode]?.label,
        targetOrganizer,
        give,
        want,
        notes,
        price,
        pointsDirection,
      });
      playCardFx('jackpot');
      setActiveDealId(id);
      setProofNote('');
      setProofLink('');
      setProofPhoto('');
      setView('detail');
    } catch (error) {
      setErr(error.message || 'Could not send proposal.');
    } finally {
      setBusy(false);
    }
  };

  const handleCounterResponse = async (accept) => {
    if (busy || !activeDeal) return;
    setErr('');
    setBusy(true);
    try {
      await respondSecretDealCounteroffer(activeDeal.id, accept);
      playCardFx(accept ? 'flip' : 'bust');
    } catch (error) {
      setErr(error.message || 'Could not update deal.');
    } finally {
      setBusy(false);
    }
  };

  const handleProofFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErr('');
    try {
      const dataUrl = await fileToCover(file, 720);
      setProofPhoto(dataUrl);
    } catch (error) {
      setErr(error.message || 'Could not load optional photo.');
    }
  };

  const handleSubmitProof = async (e) => {
    e.preventDefault();
    if (busy || !activeDeal) return;
    setErr('');
    setBusy(true);
    try {
      await submitSecretDealProof(activeDeal.id, {
        proofNote,
        proofLink,
        proofPhoto,
      });
      setProofNote('');
      setProofLink('');
      setProofPhoto('');
      playCardFx('flip');
    } catch (error) {
      setErr(error.message || 'Could not submit proof notes.');
    } finally {
      setBusy(false);
    }
  };

  const openDeal = (deal) => {
    setErr('');
    setProofNote('');
    setProofLink('');
    setProofPhoto('');
    setActiveDealId(deal.id);
    setView('detail');
  };

  const resolvedCardPts = pickedCard?.cardPts || 25;

  return (
    <div className="max-w-4xl mx-auto px-3 sm:px-6 py-4 sm:py-6 flex flex-col gap-4 sm:gap-5">
      <Header back />

      {/* Title Banner (Avatar, Background & Name Preserved) */}
      <section className="box bg-[#1F172E] text-white p-4 sm:p-6 shadow-b8 relative overflow-hidden">
        <div className="flex flex-col sm:flex-row items-center gap-4">
          <img
            src={DEAL_STICKERS.ask}
            alt="Rattie's Secret Deal"
            draggable={false}
            className="w-24 h-24 sm:w-28 sm:h-28 object-contain shrink-0 drop-shadow-[0_4px_0_rgba(0,0,0,0.65)]"
          />
          <div className="flex-1 text-center sm:text-left">
            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
              <span className="tag bg-[#FFB703] text-ink">Name Your Price &amp; Terms</span>
              <span className="tag bg-white text-ink">6 Mystery Cards</span>
              {profile && (
                <span className="tag bg-neon text-ink tabular-nums">
                  Your Balance: {formatScore(profile.score)} PTS
                </span>
              )}
            </div>
            <h1 className="text-2xl sm:text-4xl font-extrabold uppercase tracking-tight mt-2 text-white">
              Rattie&apos;s Secret Deal
            </h1>
            <p className="text-xs sm:text-sm text-white/85 mt-1 max-w-xl leading-relaxed">
              Draw 1 of 6 mystery cards, propose your own price and conditions to the organizers — earn points for tasks, dare a specific organizer at 3× stakes, or pitch a custom barter deal.
            </p>
          </div>
        </div>
      </section>

      {!profile ? (
        <section className="box p-6 bg-white text-center flex flex-col items-center gap-3">
          <img src={DEAL_STICKERS.peek} alt="" className="w-20 h-20 object-contain" draggable={false} />
          <h2 className="text-xl font-extrabold uppercase">Sign in to negotiate a Secret Deal</h2>
          <p className="text-sm text-mute max-w-md">
            Log in or register first so your proposals, organizer notes, and leaderboard point settlements stay linked to your account.
          </p>
          <button type="button" onClick={() => openAccount(null)} className="btn bg-neon text-ink">
            Sign in / Register
          </button>
        </section>
      ) : (
        <>
          {/* Professional Terms & Rules Explanation */}
          <section className="box bg-white overflow-hidden">
            <button
              type="button"
              onClick={() => setShowRules((v) => !v)}
              className="w-full px-4 py-2.5 bg-sun border-b-[3px] border-ink flex items-center justify-between gap-2 font-mono text-xs font-extrabold uppercase text-ink cursor-pointer"
            >
              <span>Deal Terms, Conditions &amp; How It Works</span>
              <span>{showRules ? 'Hide ▲' : 'Read Terms ▼'}</span>
            </button>
            {showRules && (
              <div className="p-4 grid sm:grid-cols-2 gap-3 text-xs leading-relaxed bg-paper">
                <div className="border-2 border-ink rounded-xl bg-white p-3 space-y-1">
                  <div className="font-mono font-extrabold uppercase text-cobalt">1 · Draw 1 of 6 Mystery Cards</div>
                  <p className="text-ink/85">
                    Tap any face-down card on Rattie&apos;s table to reveal its mystery point value (+15 to +100 PTS). Unlimited deals, no daily cap.
                  </p>
                </div>
                <div className="border-2 border-ink rounded-xl bg-white p-3 space-y-1">
                  <div className="font-mono font-extrabold uppercase text-cobalt">2 · Propose Your Price &amp; Conditions</div>
                  <p className="text-ink/85">
                    Pitch a task you will deliver for points, propose a mutual barter swap (&ldquo;you do X, I do Y&rdquo;), or send an open custom proposal in Notes directly to the Admin Inbox.
                  </p>
                </div>
                <div className="border-2 border-ink rounded-xl bg-[#FFE8EE] p-3 space-y-1">
                  <div className="font-mono font-extrabold uppercase text-hot">3 · Challenge an Organizer (3× Stakes vs Card Bonus)</div>
                  <p className="text-ink/90">
                    Name a specific organizer and offer points from your balance for them to perform your dare. <b>If they approve &amp; complete it, 3× your offered points are deducted</b> from your score. <b>If they fail or decline the dare, you win the bonus points of the mystery card you drew!</b>
                  </p>
                </div>
                <div className="border-2 border-ink rounded-xl bg-white p-3 space-y-1">
                  <div className="font-mono font-extrabold uppercase text-[#15803D]">4 · Completion Notes &amp; Organizer Reply</div>
                  <p className="text-ink/85">
                    Once approved, complete your agreement and log all proofs and details inside <b>Completion Notes</b>. Organizers review your notes and send back their confirmation note along with your points update.
                  </p>
                </div>
              </div>
            )}
          </section>

          {err && (
            <div role="alert" className="border-[3px] border-ink rounded-xl bg-hot text-white px-4 py-2.5 font-mono text-xs font-bold flex items-center justify-between gap-2 shadow-b4">
              <span>{err}</span>
              <button type="button" onClick={() => setErr('')} className="tag bg-white text-ink !text-[10px]">✕</button>
            </div>
          )}

          {/* VIEW: LOBBY */}
          {view === 'lobby' && (
            <div className="flex flex-col gap-4">
              <div className="box p-4 sm:p-5 bg-white flex flex-col gap-4">
                <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
                  <div className="flex items-center gap-3.5">
                    <img src={DEAL_STICKERS.hand} alt="" className="w-16 h-16 object-contain shrink-0" draggable={false} />
                    <div>
                      <h2 className="text-lg sm:text-xl font-extrabold uppercase">Ready to make a deal?</h2>
                      <p className="text-xs sm:text-sm text-mute mt-0.5">
                        Draw 1 of 6 mystery cards to set your card value, or send a custom deal at your own price straight to the Admin Inbox.
                      </p>
                    </div>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2.5">
                  <button
                    type="button"
                    onClick={startCardDraw}
                    className="btn bg-[#FFB703] text-ink flex-1 sm:flex-initial"
                  >
                    Draw 1 of 6 Mystery Cards →
                  </button>
                  <button
                    type="button"
                    onClick={startDirectCustomProposal}
                    className="btn bg-white text-ink flex-1 sm:flex-initial"
                  >
                    ✎ Propose Custom Deal at Your Price
                  </button>
                </div>
              </div>

              {/* Participant's Deals Inbox / History */}
              <section className="box bg-white overflow-hidden">
                <div className="bg-ink text-white px-4 py-2.5 font-mono text-xs font-extrabold uppercase flex items-center justify-between">
                  <span>Your Secret Deals ({mySecretDeals.length})</span>
                  <span className="text-sun">Tap any deal to open</span>
                </div>
                {mySecretDeals.length === 0 ? (
                  <div className="p-6 text-center flex flex-col items-center gap-2 bg-paper">
                    <img src={DEAL_STICKERS.think} alt="" className="w-16 h-16 object-contain" draggable={false} />
                    <p className="font-bold text-sm">No secret deals sent yet.</p>
                    <p className="text-xs text-mute max-w-sm">
                      Draw a card or propose a custom deal above to negotiate with the organizers!
                    </p>
                  </div>
                ) : (
                  <div className="divide-y-2 divide-ink/15">
                    {mySecretDeals.map((d) => {
                      const modeMeta = SECRET_DEAL_MODES[d.mode] || SECRET_DEAL_MODES.custom;
                      const needsAction = d.status === 'raised' || (d.status === 'deal' && d.mode !== 'challenge');
                      return (
                        <button
                          key={d.id}
                          type="button"
                          onClick={() => openDeal(d)}
                          className={`w-full text-left p-3.5 sm:p-4 flex flex-wrap items-center justify-between gap-3 transition cursor-pointer ${
                            needsAction ? 'bg-[#FFFBE6] hover:bg-sun/35' : 'bg-white hover:bg-paper'
                          }`}
                        >
                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className={`tag !text-[10px] ${STATUS_BADGE[d.status] || 'bg-paper text-ink'}`}>
                                {SECRET_DEAL_STATUS[d.status] || d.status}
                              </span>
                              <span className={`tag !text-[10px] ${modeMeta.badgeCls}`}>
                                {modeMeta.shortLabel}
                              </span>
                              {d.cardPts > 0 && (
                                <span className="tag bg-white text-ink !text-[10px]">
                                  {d.cardName} (+{d.cardPts} PTS)
                                </span>
                              )}
                              {d.price > 0 && (
                                <span className="font-mono text-xs font-extrabold tabular-nums text-ink">
                                  {d.mode === 'challenge'
                                    ? `Offer ${d.price} PTS (3× = ${d.price * 3})`
                                    : `${d.pointsDirection === 'spend' ? '−' : '+'}${d.price} PTS`}
                                </span>
                              )}
                            </div>
                            <div className="font-extrabold text-sm truncate">
                              {d.mode === 'challenge' && d.targetOrganizer
                                ? `Dare for ${d.targetOrganizer}: ${d.want || d.notes || d.taskTitle}`
                                : d.taskTitle || d.give || d.notes}
                            </div>
                            {(d.adminNote || d.reply || d.result) && (
                              <div className="text-xs text-cobalt font-bold truncate">
                                Organizer: {d.result || d.adminNote || d.reply}
                              </div>
                            )}
                          </div>
                          <span className="btn bg-white text-ink !px-3 !py-1 text-xs shrink-0">
                            {d.status === 'deal' && d.mode !== 'challenge'
                              ? 'Add Proof Notes →'
                              : d.status === 'raised'
                                ? 'Counteroffer →'
                                : 'Open →'}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </section>
            </div>
          )}

          {/* VIEW: 6 MYSTERY CARDS DRAW */}
          {view === 'cards' && (
            <section className="box bg-[#241B33] text-white p-4 sm:p-6 shadow-b8 flex flex-col gap-4">
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setView('lobby')}
                  className="btn bg-white text-ink !px-3 !py-1 text-xs"
                >
                  ← Back
                </button>
                <span className="tag bg-[#FFB703] text-ink">Step 1 · Tap 1 of 6 Cards</span>
              </div>

              <div className="flex flex-col sm:flex-row items-center gap-3 bg-[#17121F] border-2 border-white/20 rounded-2xl p-3.5">
                <img
                  src={pickedCard ? DEAL_STICKERS.wow : DEAL_STICKERS.hand}
                  alt=""
                  draggable={false}
                  className="w-20 h-20 object-contain shrink-0"
                />
                <div className="bg-white text-ink border-[2.5px] border-ink rounded-xl px-3.5 py-2.5 font-bold text-xs sm:text-sm flex-1 shadow-b2">
                  {pickedCard ? pickedCard.say : 'Pick one face-down card! It reveals your mystery point value — and if an organizer fails your dare, you win that exact bonus!'}
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2.5 sm:gap-4 max-w-xl mx-auto w-full">
                {deckOrder.map((card, idx) => {
                  const isOpen = pickedCard?.k === card.k;
                  return (
                    <button
                      key={card.k}
                      type="button"
                      disabled={Boolean(pickedCard) && !isOpen}
                      onClick={() => handleFlipMysteryCard(card)}
                      aria-label={isOpen ? `${card.title} +${card.cardPts} points` : `Face-down card ${idx + 1}`}
                      className={`deal-card aspect-[5/7] w-full cursor-pointer disabled:opacity-55 ${isOpen ? 'is-open' : ''}`}
                    >
                      <div className="deal-card-inner">
                        <div className="deal-card-face rounded-xl border-[3px] border-ink bg-[#35264E] flex flex-col items-center justify-center shadow-b4">
                          <div className="w-[82%] h-[84%] rounded-lg border-2 border-[#FFB703]/75 flex flex-col items-center justify-center gap-1">
                            <span className="font-mono text-2xl sm:text-3xl font-black text-[#FFB703]">R</span>
                            <span className="font-mono text-[9px] uppercase tracking-widest text-white/70">DEAL</span>
                          </div>
                        </div>
                        <div className="deal-card-face deal-card-front rounded-xl border-[3px] border-ink bg-[#FBF6EE] text-ink p-2 flex flex-col items-center justify-center gap-1 shadow-b4 text-center">
                          <span className="text-2xl sm:text-3xl font-black text-[#D94862]">{card.icon}</span>
                          <span className="font-mono font-black text-sm sm:text-base text-cobalt tabular-nums">
                            +{card.cardPts} PTS
                          </span>
                          <span className="font-extrabold uppercase text-[10px] sm:text-xs leading-tight">{card.title}</span>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="flex justify-center pt-1">
                <button
                  type="button"
                  disabled={!pickedCard}
                  onClick={() => setView('terms')}
                  className="btn bg-[#FFB703] text-ink disabled:opacity-45"
                >
                  Write Your Terms &amp; Price →
                </button>
              </div>
            </section>
          )}

          {/* VIEW: DEAL PROPOSAL BUILDER */}
          {view === 'terms' && (
            <form onSubmit={handleCreateDeal} className="box bg-white p-4 sm:p-6 shadow-b8 flex flex-col gap-5">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b-[3px] border-ink">
                <button
                  type="button"
                  onClick={() => setView(pickedCard ? 'cards' : 'lobby')}
                  className="btn bg-white text-ink !px-3 !py-1 text-xs"
                >
                  ← {pickedCard ? 'Another Card' : 'Back'}
                </button>
                <span className="tag bg-[#1F172E] text-[#FFB703]">
                  {pickedCard
                    ? `${pickedCard.icon} ${pickedCard.title} (+${pickedCard.cardPts} PTS)`
                    : '✎ Custom Proposal · Direct to Admin'}
                </span>
              </div>

              {/* 1. Deal Type Switcher */}
              <div className="flex flex-col gap-2">
                <span className="font-mono text-xs font-extrabold uppercase">1 · Select Proposal Type</span>
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
                  {MODE_KEYS.map((key) => {
                    const m = SECRET_DEAL_MODES[key];
                    const active = mode === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => switchMode(key)}
                        className={`border-[2.5px] border-ink rounded-xl p-2.5 text-left transition cursor-pointer ${
                          active ? `${m.badgeCls} shadow-b4` : 'bg-paper text-ink hover:bg-sun/25'
                        }`}
                      >
                        <div className="font-extrabold uppercase text-xs leading-tight">{m.shortLabel}</div>
                        <div className={`text-[10px] mt-1 leading-snug ${active ? 'opacity-95' : 'text-mute'}`}>
                          {key === 'earn' && 'Do a task & earn your price'}
                          {key === 'challenge' && 'Dare an organizer (3× risk)'}
                          {key === 'barter' && 'Mutual swap / trade terms'}
                          {key === 'custom' && 'Other custom deal & notes'}
                        </div>
                      </button>
                    );
                  })}
                </div>
                <div className="border-2 border-ink rounded-xl bg-paper px-3 py-2 text-xs font-medium text-ink flex items-center gap-2.5">
                  <img src={DEAL_STICKERS.think} alt="" className="w-10 h-10 object-contain shrink-0" draggable={false} />
                  <span>{SECRET_DEAL_MODES[mode]?.summary}</span>
                </div>
              </div>

              {/* Optional template ideas for Earn mode */}
              {mode === 'earn' && secretDealTasks.length > 0 && (
                <div className="flex flex-col gap-2">
                  <span className="font-mono text-xs font-extrabold uppercase">
                    Optional · Quick-Fill Organizer Ideas (or write your own below)
                  </span>
                  <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2">
                    {secretDealTasks.map((t) => {
                      const tierMeta = SECRET_DEAL_TIERS[t.tier] || SECRET_DEAL_TIERS.creator;
                      const active = selectedTaskId === t.id;
                      return (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => applyTemplateTask(t)}
                          className={`text-left border-2 border-ink rounded-xl p-2.5 transition cursor-pointer flex flex-col justify-between gap-1 ${
                            active ? 'bg-[#FFF3B0] shadow-b2 ring-2 ring-ink' : 'bg-white hover:bg-paper'
                          }`}
                        >
                          <div>
                            <span className={`tag !text-[9px] ${tierMeta.badgeCls}`}>{t.suggestedPts} PTS</span>
                            <div className="font-extrabold uppercase text-xs mt-1">{t.title}</div>
                            <p className="text-[11px] text-mute mt-0.5 line-clamp-2">{t.details}</p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* MODE: CHALLENGE AN ORGANIZER */}
              {mode === 'challenge' && (
                <div className="flex flex-col gap-4 border-[3px] border-ink rounded-2xl bg-[#FFF4F6] p-4">
                  <div className="grid sm:grid-cols-2 gap-3">
                    <label className="flex flex-col gap-1 font-mono text-xs font-extrabold uppercase">
                      <span>2 · Which Organizer Do You Challenge? *</span>
                      <input
                        type="text"
                        required
                        maxLength={60}
                        value={targetOrganizer}
                        onChange={(e) => setTargetOrganizer(e.target.value)}
                        placeholder="Enter organizer’s exact name..."
                        className="input shadow-none bg-white font-sans font-semibold"
                      />
                    </label>
                    <label className="flex flex-col gap-1 font-mono text-xs font-extrabold uppercase">
                      <span>3 · Points Offered from Your Balance ({myScore} PTS) *</span>
                      <input
                        type="number"
                        min={1}
                        max={Math.max(1, myScore)}
                        required
                        value={price}
                        onChange={(e) => setPrice(Math.max(1, Number(e.target.value) || 0))}
                        className="input shadow-none bg-white font-mono font-black tabular-nums"
                      />
                    </label>
                  </div>

                  <label className="flex flex-col gap-1 font-mono text-xs font-extrabold uppercase">
                    <span>4 · What Must {targetOrganizer.trim() || 'This Organizer'} Do? *</span>
                    <textarea
                      rows={3}
                      required
                      maxLength={500}
                      value={want}
                      onChange={(e) => setWant(e.target.value)}
                      placeholder="Write the exact challenge or task for the named organizer..."
                      className="input shadow-none bg-white font-sans font-medium text-sm"
                    />
                  </label>

                  <label className="flex flex-col gap-1 font-mono text-xs font-extrabold uppercase">
                    <span>5 · Extra Conditions &amp; Notes (optional)</span>
                    <textarea
                      rows={2}
                      maxLength={600}
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="Deadline, location, or special conditions..."
                      className="input shadow-none bg-white font-sans font-medium text-sm"
                    />
                  </label>

                  {/* 3x Deduction vs Card Win Outcome Box */}
                  <div className="grid sm:grid-cols-2 gap-2.5 text-xs">
                    <div className="border-2 border-ink rounded-xl bg-hot text-white p-3">
                      <div className="font-mono text-[10px] font-extrabold uppercase">If Organizer Accepts &amp; Succeeds</div>
                      <div className="font-mono text-lg font-black tabular-nums mt-0.5">
                        −{(Math.max(1, Number(price) || 0) * 3)} PTS deducted
                      </div>
                      <p className="text-[11px] opacity-90 mt-0.5">
                        3× your offered {price || 0} PTS is subtracted from your Leaderboard score.
                      </p>
                    </div>
                    <div className="border-2 border-ink rounded-xl bg-neon text-ink p-3">
                      <div className="font-mono text-[10px] font-extrabold uppercase">If Organizer Fails or Refuses</div>
                      <div className="font-mono text-lg font-black tabular-nums mt-0.5">
                        +{resolvedCardPts} PTS added
                      </div>
                      <p className="text-[11px] opacity-90 mt-0.5">
                        You win the value of your {pickedCard ? pickedCard.title : 'Mystery Card'}!
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {/* MODE: EARN POINTS / BARTER / CUSTOM */}
              {mode !== 'challenge' && (
                <div className="flex flex-col gap-4">
                  <label className="flex flex-col gap-1 font-mono text-xs font-extrabold uppercase">
                    <span>Deal Headline / Subject</span>
                    <input
                      type="text"
                      maxLength={100}
                      value={taskTitle}
                      onChange={(e) => setTaskTitle(e.target.value)}
                      placeholder={
                        mode === 'barter'
                          ? 'e.g. Morning Energizer + Room Setup Swap'
                          : mode === 'custom'
                            ? 'e.g. Special Creative Proposal for Tomorrow'
                            : 'e.g. Film & Publish a Project Reel'
                      }
                      className="input shadow-none font-sans font-semibold"
                    />
                  </label>

                  <div className="grid sm:grid-cols-2 gap-3">
                    <label className="flex flex-col gap-1 font-mono text-xs font-extrabold uppercase">
                      <span>{mode === 'barter' ? 'What I Offer / Will Do *' : 'What I Commit To Deliver *'}</span>
                      <textarea
                        rows={3}
                        required
                        maxLength={500}
                        value={give}
                        onChange={(e) => setGive(e.target.value)}
                        placeholder={
                          mode === 'custom'
                            ? 'Describe your offer or proposal in clear terms...'
                            : 'Describe what you will do, film, organize, or contribute...'
                        }
                        className="input shadow-none font-sans font-medium text-sm"
                      />
                    </label>

                    <label className="flex flex-col gap-1 font-mono text-xs font-extrabold uppercase">
                      <span>{mode === 'barter' ? 'What Organizers Give / Do In Return *' : 'Conditions For Organizers'}</span>
                      <textarea
                        rows={3}
                        required={mode === 'barter'}
                        maxLength={500}
                        value={want}
                        onChange={(e) => setWant(e.target.value)}
                        placeholder={
                          mode === 'barter'
                            ? 'e.g. Extra song request at cultural night + 30 PTS...'
                            : 'e.g. Approval of my Reel & +80 PTS to my ranking...'
                        }
                        className="input shadow-none font-sans font-medium text-sm"
                      />
                    </label>
                  </div>

                  {/* Price & Direction */}
                  <div className="border-2 border-ink rounded-xl p-4 bg-[#1F172E] text-white flex flex-col gap-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono text-xs font-extrabold uppercase text-white/85">
                        Your Proposed Price (PTS)
                      </span>
                      <span className="font-mono text-2xl font-black text-[#FFB703] tabular-nums">
                        {pointsDirection === 'none'
                          ? 'Pure Barter (0 PTS)'
                          : `${pointsDirection === 'spend' ? '−' : '+'}${price} PTS`}
                      </span>
                    </div>

                    {(mode === 'barter' || mode === 'custom') && (
                      <div className="flex flex-wrap gap-2">
                        {[
                          ['earn', '+ Receive Points'],
                          ['spend', '− Give My Points'],
                          ['none', '0 PTS (Mutual Barter)'],
                        ].map(([dirKey, dirLabel]) => (
                          <button
                            key={dirKey}
                            type="button"
                            onClick={() => {
                              setPointsDirection(dirKey);
                              if (dirKey === 'none') setPrice(0);
                              else if (price === 0) setPrice(pickedCard?.cardPts || 30);
                            }}
                            className={`tag cursor-pointer !text-[10px] ${
                              pointsDirection === dirKey ? 'bg-[#FFB703] text-ink' : 'bg-white/15 text-white'
                            }`}
                          >
                            {dirLabel}
                          </button>
                        ))}
                      </div>
                    )}

                    {pointsDirection !== 'none' && (
                      <div className="flex items-center gap-3">
                        <input
                          type="range"
                          min={5}
                          max={300}
                          step={5}
                          value={price}
                          onChange={(e) => setPrice(Number(e.target.value))}
                          aria-label="Proposed price in points"
                          className="flex-1 accent-[#FFB703] cursor-pointer"
                        />
                        <input
                          type="number"
                          min={1}
                          max={500}
                          value={price}
                          onChange={(e) => setPrice(Math.max(1, Math.min(500, Number(e.target.value) || 0)))}
                          aria-label="Exact price in points"
                          className="w-24 border-2 border-ink rounded-lg px-2 py-1 bg-white text-ink font-mono font-black text-right tabular-nums"
                        />
                      </div>
                    )}
                  </div>

                  {/* Detailed Proposal Notes */}
                  <label className="flex flex-col gap-1 font-mono text-xs font-extrabold uppercase">
                    <span>Detailed Proposal Notes (Sent Directly to Admin Inbox)</span>
                    <textarea
                      rows={4}
                      maxLength={800}
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="Write out all details, timelines, links, people involved, or anything else organizers should know about your deal..."
                      className="input shadow-none font-sans font-medium text-sm"
                    />
                  </label>
                </div>
              )}

              <button
                type="submit"
                disabled={busy}
                className="btn bg-neon text-ink py-2.5 text-sm disabled:opacity-50"
              >
                {busy ? 'Sending to Admin Inbox…' : 'Send Deal Proposal to Organizers →'}
              </button>
            </form>
          )}

          {/* VIEW: DEAL DETAIL, PROOF NOTES & ORGANIZER NOTES */}
          {view === 'detail' && activeDeal && (
            <div className="flex flex-col gap-4">
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setView('lobby')}
                  className="btn bg-white text-ink !px-3 !py-1 text-xs"
                >
                  ← All Deals
                </button>
                <span className={`tag ${STATUS_BADGE[activeDeal.status] || 'bg-paper text-ink'}`}>
                  {SECRET_DEAL_STATUS[activeDeal.status] || activeDeal.status}
                </span>
              </div>

              {/* Rattie Status Speech Card */}
              <div className="box bg-[#241B33] text-white p-4 sm:p-5 flex flex-col sm:flex-row items-center gap-4">
                <img
                  src={
                    activeDeal.status === 'wait'
                      ? DEAL_STICKERS.peek
                      : activeDeal.status === 'raised'
                        ? DEAL_STICKERS.coins
                        : activeDeal.status === 'deal'
                          ? DEAL_STICKERS.smug
                          : activeDeal.status === 'proof_pending'
                            ? DEAL_STICKERS.look
                            : activeDeal.status === 'done' && !activeDeal.lost
                              ? DEAL_STICKERS.party
                              : DEAL_STICKERS.back
                  }
                  alt=""
                  draggable={false}
                  className="w-24 h-24 object-contain shrink-0"
                />
                <div className="bg-white text-ink border-[2.5px] border-ink rounded-xl p-3.5 text-xs sm:text-sm font-bold flex-1 shadow-b2 text-center sm:text-left">
                  {activeDeal.status === 'wait' && 'Sent directly to the Admin Inbox! Organizers will review your terms and send back their decision or note.'}
                  {activeDeal.status === 'raised' && 'Organizers sent a counteroffer! Accept the updated terms below or withdraw cleanly.'}
                  {activeDeal.status === 'deal' && (
                    activeDeal.mode === 'challenge'
                      ? `Dare accepted! Waiting to see if ${activeDeal.targetOrganizer || 'the organizer'} completes it (−${activeDeal.price * 3} PTS if they do, +${activeDeal.cardPts} PTS to you if they don’t!).`
                      : 'Deal approved! Complete your part and write all your proofs & details in the Completion Notes form below.'
                  )}
                  {activeDeal.status === 'proof_pending' && 'Your Proof Notes are in the Admin Inbox! Organizers will confirm your points and may send you a note.'}
                  {activeDeal.status === 'no' && 'Organizers declined this deal. You can pitch a new deal anytime!'}
                  {activeDeal.status === 'fold' && 'You withdrew this deal cleanly. Ready whenever you want to pitch another!'}
                  {activeDeal.status === 'done' && (activeDeal.result || 'This deal has been finalized!')}
                </div>
              </div>

              {/* Contract Summary */}
              <section className="box bg-[#FBF6EE] p-4 sm:p-5 flex flex-col gap-3">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b-2 border-ink/20">
                  <div>
                    <div className="font-mono text-[10px] font-bold uppercase text-mute">
                      {(SECRET_DEAL_MODES[activeDeal.mode] || SECRET_DEAL_MODES.custom).label}
                      {activeDeal.cardName ? ` · ${activeDeal.cardName} (+${activeDeal.cardPts || 0} PTS)` : ''}
                    </div>
                    <h2 className="text-base sm:text-lg font-extrabold uppercase">
                      {activeDeal.mode === 'challenge' && activeDeal.targetOrganizer
                        ? `Dare for ${activeDeal.targetOrganizer}`
                        : activeDeal.taskTitle || 'Custom Secret Deal'}
                    </h2>
                  </div>
                  <div className="tag bg-[#FFB703] text-ink text-sm tabular-nums">
                    {activeDeal.mode === 'challenge'
                      ? `Offer: ${activeDeal.price} PTS (3× = ${activeDeal.price * 3})`
                      : activeDeal.price > 0
                        ? `${activeDeal.pointsDirection === 'spend' ? '−' : '+'}${activeDeal.price} PTS`
                        : 'Barter / 0 PTS'}
                  </div>
                </div>

                <div className="grid sm:grid-cols-2 gap-3 text-xs sm:text-sm">
                  {activeDeal.give && (
                    <div className="bg-white border-2 border-ink rounded-xl p-3">
                      <div className="font-mono text-[10px] font-extrabold uppercase text-mute mb-1">
                        {activeDeal.mode === 'challenge' ? 'Your Offer' : 'Your Commitment'}
                      </div>
                      <p className="font-medium whitespace-pre-line break-words">{activeDeal.give}</p>
                    </div>
                  )}
                  {activeDeal.want && (
                    <div className="bg-white border-2 border-ink rounded-xl p-3">
                      <div className="font-mono text-[10px] font-extrabold uppercase text-mute mb-1">
                        {activeDeal.mode === 'challenge' ? `Challenge for ${activeDeal.targetOrganizer || 'Organizer'}` : 'In Return / Terms'}
                      </div>
                      <p className="font-medium whitespace-pre-line break-words">{activeDeal.want}</p>
                    </div>
                  )}
                </div>

                {activeDeal.notes && (
                  <div className="bg-white border-2 border-ink rounded-xl p-3 text-xs sm:text-sm">
                    <div className="font-mono text-[10px] font-extrabold uppercase text-mute mb-1">Proposal Notes</div>
                    <p className="font-medium whitespace-pre-line break-words">{activeDeal.notes}</p>
                  </div>
                )}

                {(activeDeal.adminNote || activeDeal.reply) && (
                  <div className="bg-sun/65 border-2 border-ink rounded-xl p-3 text-xs sm:text-sm">
                    <span className="font-mono text-[10px] font-extrabold uppercase block mb-0.5">Note from Organizers</span>
                    <p className="font-bold whitespace-pre-line break-words">{activeDeal.adminNote || activeDeal.reply}</p>
                  </div>
                )}

                {activeDeal.result && (
                  <div className={`border-2 border-ink rounded-xl p-3 text-xs sm:text-sm font-extrabold ${
                    activeDeal.lost ? 'bg-hot text-white' : 'bg-neon text-ink'
                  }`}>
                    {activeDeal.result}
                  </div>
                )}
              </section>

              {/* Counteroffer Response */}
              {activeDeal.status === 'raised' && (
                <div className="box bg-white p-4 flex flex-wrap gap-3">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleCounterResponse(true)}
                    className="btn bg-neon text-ink flex-1"
                  >
                    ✓ Accept New Terms ({activeDeal.price} PTS)
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleCounterResponse(false)}
                    className="btn bg-white text-ink flex-1"
                  >
                    Withdraw Deal
                  </button>
                </div>
              )}

              {/* Completion & Proof Notes Form (for non-challenge deals once accepted) */}
              {activeDeal.status === 'deal' && activeDeal.mode !== 'challenge' && (
                <form onSubmit={handleSubmitProof} className="box bg-white p-4 sm:p-5 flex flex-col gap-3">
                  <h3 className="font-extrabold uppercase text-base">
                    Submit Completion &amp; Proof Notes
                  </h3>
                  <p className="text-xs text-mute">
                    Write all details and proofs inside the note below (what you completed, links, handles, names, and context) so organizers can verify and credit your points.
                  </p>
                  {activeDeal.proofRejectReason && (
                    <div className="border-2 border-ink rounded-xl bg-[#FFE4EC] text-hot px-3 py-2 text-xs font-bold">
                      Organizers requested more info: {activeDeal.proofRejectReason}
                    </div>
                  )}
                  <label className="flex flex-col gap-1 font-mono text-xs font-extrabold uppercase">
                    <span>1 · Proof Notes &amp; Full Description *</span>
                    <textarea
                      rows={4}
                      required
                      maxLength={1200}
                      value={proofNote}
                      onChange={(e) => setProofNote(e.target.value)}
                      placeholder="Describe everything you did, include all proofs, social handles, session details, or witnesses..."
                      className="input shadow-none font-sans font-medium text-sm"
                    />
                  </label>
                  <label className="flex flex-col gap-1 font-mono text-xs font-extrabold uppercase">
                    <span>2 · Optional Link (Reel / Post / Drive)</span>
                    <input
                      type="url"
                      value={proofLink}
                      onChange={(e) => setProofLink(e.target.value)}
                      placeholder="https://..."
                      className="input shadow-none"
                    />
                  </label>
                  <label className="flex flex-col gap-1 font-mono text-xs font-extrabold uppercase">
                    <span>3 · Optional Photo / Screenshot</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleProofFile}
                      className="text-xs font-sans file:mr-3 file:border-2 file:border-ink file:rounded-lg file:bg-sun file:px-3 file:py-1.5 file:font-mono file:text-xs file:font-extrabold file:cursor-pointer"
                    />
                  </label>
                  {proofPhoto && (
                    <img
                      src={proofPhoto}
                      alt="Optional proof preview"
                      className="w-full max-h-56 object-contain border-2 border-ink rounded-xl bg-paper"
                    />
                  )}
                  <button type="submit" disabled={busy} className="btn bg-neon text-ink disabled:opacity-50">
                    {busy ? 'Sending Proof Notes…' : 'Send Confirmation Notes to Organizers →'}
                  </button>
                </form>
              )}

              {/* Submitted Proof Preview */}
              {(activeDeal.status === 'proof_pending' || (activeDeal.status === 'done' && activeDeal.proofNote)) && (
                <section className="box bg-white p-4 flex flex-col gap-2">
                  <div className="font-mono text-xs font-extrabold uppercase text-cobalt">
                    Your Submitted Proof Notes
                  </div>
                  {activeDeal.proofNote && (
                    <p className="text-xs sm:text-sm whitespace-pre-line break-words bg-paper border border-ink/25 rounded-xl p-3">
                      {activeDeal.proofNote}
                    </p>
                  )}
                  {activeDeal.proofLink && (
                    <a href={activeDeal.proofLink} target="_blank" rel="noopener noreferrer" className="text-xs font-mono text-cobalt underline break-all">
                      {activeDeal.proofLink}
                    </a>
                  )}
                  {activeDeal.proofPhoto && (
                    <button
                      type="button"
                      onClick={() => setZoomProof(activeDeal.proofPhoto)}
                      className="self-start border-2 border-ink rounded-xl overflow-hidden bg-paper cursor-pointer"
                    >
                      <img src={activeDeal.proofPhoto} alt="Attached proof" className="max-h-48 object-contain" />
                    </button>
                  )}
                </section>
              )}

              {(activeDeal.status === 'done' || activeDeal.status === 'no' || activeDeal.status === 'fold') && (
                <div className="flex flex-wrap gap-2.5">
                  <button type="button" onClick={startCardDraw} className="btn bg-[#FFB703] text-ink">
                    Draw Another Card →
                  </button>
                  <button type="button" onClick={startDirectCustomProposal} className="btn bg-white text-ink">
                    ✎ Propose Custom Deal
                  </button>
                </div>
              )}
            </div>
          )}
        </>
      )}

      {zoomProof && (
        <div
          className="fixed inset-0 z-[80] bg-ink/85 flex items-center justify-center p-4"
          onClick={() => setZoomProof('')}
        >
          <div className="relative max-w-2xl w-full bg-white border-4 border-ink rounded-2xl p-3 shadow-b8" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => setZoomProof('')}
              className="absolute right-3 top-3 w-8 h-8 border-2 border-ink bg-white font-bold cursor-pointer"
            >
              ✕
            </button>
            <img src={zoomProof} alt="Attached proof" className="w-full max-h-[80vh] object-contain rounded-lg" />
          </div>
        </div>
      )}
    </div>
  );
}
