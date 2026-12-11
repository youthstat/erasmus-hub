import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import Header from '../components/layout/Header.jsx';
import MouseAvatar from '../components/ui/MouseAvatar.jsx';
import SpriteSequence from '../components/ui/SpriteSequence.jsx';
import { useApp } from '../context/AppContext.jsx';
import { countryOf } from '../hooks/useGame.js';
import { CUSTOM_STICKERS } from '../assets/custom_stickers/index.js';
import { SPRITES } from '../components/mascot/sprites.js';
import { computeDailyWindowState } from '../utils/kyivTime.js';

const VOTE_STICKER_FRAMES = [
  SPRITES.vote1.src,
  SPRITES.vote2.src,
  SPRITES.vote3.src,
  SPRITES.vote4.src,
  SPRITES.vote5.src,
];

function CategoryExplanationModal({ category, onClose }) {
  if (!category) return null;
  const sticker = CUSTOM_STICKERS[category.stickerKey] || CUSTOM_STICKERS.catCustom;

  return (
    <div
      className="fixed inset-0 z-50 bg-ink/60 backdrop-blur-[1px] flex items-center justify-center p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`${category.title} explanation`}
    >
      <div
        className="w-full max-w-md border-[3px] border-ink dark:border-line rounded-2xl bg-white dark:bg-[#1B1E26] shadow-b8 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="bg-[#E8F4FF] text-ink border-b-[3px] border-ink px-4 py-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <img src={sticker} alt="" className="w-9 h-9 object-contain shrink-0" draggable={false} />
            <div className="min-w-0">
              <div className="font-extrabold uppercase text-base leading-tight truncate">{category.title}</div>
              {category.role && (
                <div className="font-mono text-[10px] font-bold uppercase text-ink/80">{category.role}</div>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close explanation"
            className="w-8 h-8 border-2 border-ink rounded-lg bg-white text-ink font-black text-sm flex items-center justify-center shrink-0 cursor-pointer"
          >
            ✕
          </button>
        </div>
        <div className="p-4 sm:p-5 flex flex-col gap-4">
          <p className="text-sm sm:text-base font-medium text-ink dark:text-fg leading-relaxed">
            {category.description || 'Vote for the participant who stood out in this category today.'}
          </p>
          <p className="font-mono text-[11px] text-mute">
            Viewing this explanation does not cast a vote. Pick a participant below whenever you are ready.
          </p>
          <button type="button" onClick={onClose} className="btn bg-ink dark:bg-[#232732] text-sun text-xs self-end">
            Got it
          </button>
        </div>
      </div>
    </div>
  );
}

function CandidatePicker({
  candidates,
  duplicateNames,
  selectedUser,
  onSelect,
  onClear,
  disabled,
}) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const wrapRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('touchstart', onDown, { passive: true });
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('touchstart', onDown);
    };
  }, [open]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return candidates.filter((u) => {
      if (!q) return true;
      const nm = (u.name || '').toLowerCase();
      const ct = (countryOf(u) || '').toLowerCase();
      return nm.includes(q) || ct.includes(q);
    });
  }, [candidates, search]);

  return (
    <div ref={wrapRef} className="relative flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          disabled={disabled}
          onClick={() => !disabled && setOpen((v) => !v)}
          className={`flex-1 min-w-0 border-[2.5px] border-ink rounded-xl px-2.5 py-1.5 flex items-center justify-between gap-2 text-left transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
            selectedUser ? 'bg-[#D7ECFF] text-ink' : 'bg-paper text-ink dark:text-fg hover:bg-[#EBF5FF] hover:text-ink'
          }`}
        >
          {selectedUser ? (
            <div className="flex items-center gap-2 min-w-0">
              <MouseAvatar
                user={selectedUser}
                size="w-7 h-7"
                rounded="rounded-lg"
                border="border-2 border-ink"
              />
              <div className="min-w-0">
                <div className="font-extrabold text-xs sm:text-sm truncate">{selectedUser.name}</div>
                <div className="font-mono text-[10px] text-ink/75 truncate">
                  {countryOf(selectedUser) || 'Participant'}
                  {duplicateNames.has((selectedUser.name || '').trim().toLowerCase()) && ` · #${selectedUser.id.slice(0, 4)}`}
                </div>
              </div>
            </div>
          ) : (
            <span className="font-mono text-[11px] font-bold text-mute">
              Select a participant (or skip)…
            </span>
          )}
          <span className={`font-mono text-[11px] font-extrabold shrink-0 ${selectedUser ? 'text-ink' : 'text-ink dark:text-fg'}`}>
            {open ? '▲' : '▼'}
          </span>
        </button>

        {selectedUser && !disabled && (
          <button
            type="button"
            onClick={() => {
              setOpen(false);
              onClear();
            }}
            className="border-[2.5px] border-ink rounded-xl px-2.5 py-1.5 bg-white dark:bg-[#232732] text-ink dark:text-fg hover:bg-hot hover:text-white font-mono text-[11px] font-extrabold uppercase cursor-pointer transition shrink-0"
          >
            Clear
          </button>
        )}
      </div>

      {open && !disabled && (
        <div className="border-[3px] border-ink rounded-xl bg-white dark:bg-[#1B1E26] shadow-b6 overflow-hidden z-30">
          <div className="p-2 bg-paper border-b-2 border-ink/15">
            <input
              type="text"
              autoFocus
              className="input !py-1.5 text-xs"
              placeholder="Search participant by name or country…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <ul className="max-h-56 overflow-y-auto divide-y divide-ink/10">
            {filtered.map((u) => {
              const isSelected = selectedUser?.id === u.id;
              const isDup = duplicateNames.has((u.name || '').trim().toLowerCase());
              return (
                <li key={u.id}>
                  <button
                    type="button"
                    onClick={() => {
                      onSelect(u);
                      setOpen(false);
                      setSearch('');
                    }}
                    className={`w-full text-left px-3 py-2 flex items-center justify-between gap-2 cursor-pointer transition ${
                      isSelected ? 'bg-[#D7ECFF] text-ink' : 'hover:bg-[#F3F8FF] dark:hover:bg-[#232732]'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <MouseAvatar user={u} size="w-7 h-7" rounded="rounded-lg" border="border border-ink" />
                      <div className="min-w-0">
                        <div className="font-bold text-sm truncate">{u.name}</div>
                        <div className={`font-mono text-[10px] truncate ${isSelected ? 'text-ink/75' : 'text-mute'}`}>
                          {countryOf(u) || 'Participant'}
                          {isDup ? ` · ${u.email || `#${u.id.slice(0, 5)}`}` : ''}
                        </div>
                      </div>
                    </div>
                    {isSelected && <span className="tag bg-[#BDE0FE] text-ink !text-[9px] shrink-0">Picked</span>}
                  </button>
                </li>
              );
            })}
            {filtered.length === 0 && (
              <li className="px-3 py-3 font-mono text-xs text-mute text-center">
                No listed participants match &ldquo;{search}&rdquo;.
              </li>
            )}
          </ul>
        </div>
      )}
    </div>
  );
}

function ResultsDayBlock({ res, usersById, highlightUserId }) {
  if (!res) return null;
  const categories = res.categories || [];
  const iWonToday = Boolean(highlightUserId && Array.isArray(res.winnerUserIds) && res.winnerUserIds.includes(highlightUserId));

  return (
    <div className="flex flex-col gap-3">
      {iWonToday && (
        <div className="border-[3px] border-ink rounded-2xl bg-gradient-to-br from-[#FFE200] via-[#FFF6B8] to-[#C8FF4D] p-3 shadow-b4 flex items-center gap-3">
          <img src={CUSTOM_STICKERS.partyPopper} alt="" className="w-9 h-9 object-contain shrink-0" draggable={false} />
          <div className="min-w-0 flex-1">
            <div className="font-extrabold uppercase text-sm sm:text-base leading-tight text-ink">
              Congratulations! You are one of Our Winners!
            </div>
          </div>
          <img src={CUSTOM_STICKERS.dailyWinner} alt="" className="w-9 h-9 object-contain shrink-0 hidden sm:block" draggable={false} />
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
        {categories.map((c) => {
          const sticker = CUSTOM_STICKERS[c.stickerKey] || CUSTOM_STICKERS.catCustom;
          const winners = c.winners || [];
          return (
            <div key={c.categoryId} className="border-[2.5px] border-ink rounded-xl bg-white dark:bg-[#1B1E26] shadow-b4 overflow-hidden flex flex-col">
              <div className="bg-[#E8F4FF] text-ink border-b-2 border-ink px-3 py-1.5 flex items-center gap-2">
                <img src={sticker} alt="" className="w-6 h-6 object-contain shrink-0" draggable={false} />
                <span className="font-extrabold uppercase text-xs sm:text-sm truncate">{c.categoryTitle}</span>
              </div>
              <div className="p-2.5 sm:p-3 flex flex-col gap-1.5">
                {winners.length > 0 ? (
                  winners.map((w) => {
                    const u = usersById.get(w.userId);
                    const isMe = w.userId === highlightUserId;
                    return (
                      <div
                        key={w.userId}
                        className={`border-2 border-ink rounded-xl px-2.5 py-1.5 flex items-center gap-2 ${
                          isMe ? 'bg-[#FFF3C4] text-ink' : 'bg-paper'
                        }`}
                      >
                        <MouseAvatar user={u || { id: w.userId, name: w.name }} size="w-7 h-7" rounded="rounded-lg" border="border border-ink" />
                        <div className="min-w-0">
                          <div className="font-extrabold text-xs sm:text-sm truncate">
                            {u?.name || w.name}{isMe ? ' (You)' : ''}
                          </div>
                          {u && countryOf(u) && (
                            <div className={`font-mono text-[10px] truncate ${isMe ? 'text-ink/75' : 'text-mute'}`}>{countryOf(u)}</div>
                          )}
                        </div>
                      </div>
                    );
                  })
                ) : (
                  <p className="font-mono text-[11px] text-mute">
                    No winner announced in this category.
                  </p>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default function DailyVotingPage() {
  const {
    profile,
    isAdmin,
    users,
    openAccount,
    dailyVotingConfig,
    myDailyVotes,
    dailyResults,
    submitDailyBallot,
    submitCategorySuggestion,
  } = useApp();

  const [nowMs, setNowMs] = useState(() => Date.now());
  const [draftPicks, setDraftPicks] = useState({});
  const [justSubmittedKey, setJustSubmittedKey] = useState('');
  const [explainingCat, setExplainingCat] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const [suggestionText, setSuggestionText] = useState('');
  const [suggBusy, setSuggBusy] = useState(false);
  const [suggMsg, setSuggMsg] = useState('');
  const [suggErr, setSuggErr] = useState('');

  const [historyOpen, setHistoryOpen] = useState(false);

  useEffect(() => {
    const t = setInterval(() => setNowMs(Date.now()), 15000);
    return () => clearInterval(t);
  }, []);

  const win = useMemo(
    () => computeDailyWindowState(dailyVotingConfig, new Date(nowMs)),
    [dailyVotingConfig, nowMs],
  );
  const todayKey = win.activeDay || win.kyiv.dateKey;

  const usersById = useMemo(() => new Map(users.map((u) => [u.id, u])), [users]);

  const candidates = useMemo(() => (
    users
      .filter((u) => !u.isDemo && u.id !== profile?.id)
      .sort((a, b) => (a.name || '').localeCompare(b.name || ''))
  ), [users, profile?.id]);

  const duplicateNames = useMemo(() => {
    const counts = new Map();
    candidates.forEach((u) => {
      const key = (u.name || '').trim().toLowerCase();
      counts.set(key, (counts.get(key) || 0) + 1);
    });
    return new Set([...counts.entries()].filter(([, n]) => n > 1).map(([k]) => k));
  }, [candidates]);

  const roundKey = dailyVotingConfig?.campaignId ? `${dailyVotingConfig.campaignId}__${todayKey}__${profile?.id || ''}` : '';

  const hasVotedToday = useMemo(() => {
    if (!dailyVotingConfig?.campaignId || !profile?.id) return false;
    if (justSubmittedKey && justSubmittedKey === roundKey) return true;
    return (myDailyVotes || []).some(
      (v) => v.campaignId === dailyVotingConfig.campaignId && v.day === todayKey,
    );
  }, [myDailyVotes, dailyVotingConfig?.campaignId, profile?.id, todayKey, justSubmittedKey, roundKey]);

  // Clear local draft whenever round or voter changes so no past picks ever appear
  useEffect(() => {
    setDraftPicks({});
    setErr('');
  }, [roundKey]);

  const activeCategories = useMemo(
    () => (dailyVotingConfig?.categories || []).filter((c) => c.active !== false),
    [dailyVotingConfig],
  );

  const campaignResults = useMemo(() => {
    if (!dailyVotingConfig?.campaignId) return [];
    return (dailyResults || [])
      .filter((r) => r.campaignId === dailyVotingConfig.campaignId)
      .sort((a, b) => (b.day || '').localeCompare(a.day || ''));
  }, [dailyResults, dailyVotingConfig?.campaignId]);

  const todayResult = campaignResults.find((r) => r.day === todayKey) || null;
  const pastResults = campaignResults.filter((r) => r.day !== todayKey);

  const isVotingOpenForParticipants = Boolean(
    dailyVotingConfig &&
    dailyVotingConfig.status === 'active' &&
    dailyVotingConfig.visibleToParticipants !== false &&
    win.phase === 'open',
  );
  const canParticipantsSee = Boolean(isAdmin || isVotingOpenForParticipants);

  const handleSubmitVotes = async (e) => {
    e.preventDefault();
    setBusy(true);
    setErr('');
    try {
      await submitDailyBallot({
        config: dailyVotingConfig,
        voter: profile,
        selections: draftPicks,
      });
      setDraftPicks({});
      setJustSubmittedKey(roundKey);
    } catch (e2) {
      setErr(e2?.message || 'Could not save your votes.');
    } finally {
      setBusy(false);
    }
  };

  const handleClearCategory = (catId) => {
    setDraftPicks((prev) => {
      const next = { ...prev };
      delete next[catId];
      return next;
    });
  };

  const handleSuggest = async (e) => {
    e.preventDefault();
    setSuggBusy(true);
    setSuggErr('');
    setSuggMsg('');
    try {
      await submitCategorySuggestion({ user: profile, text: suggestionText });
      setSuggestionText('');
      setSuggMsg('Thank you! Your category idea was sent to the organizers.');
      setTimeout(() => setSuggMsg(''), 4500);
    } catch (e2) {
      setSuggErr(e2?.message || 'Could not submit suggestion.');
    } finally {
      setSuggBusy(false);
    }
  };

  const statusMeta = (() => {
    if (todayResult && win.phase !== 'open') {
      return {
        cls: 'bg-[#FFE999] text-ink',
        label: 'OUR WINNERS ARE LIVE!',
        sub: 'Voting for this round has ended. See Our Winners listed under each category below.',
      };
    }
    switch (win.phase) {
      case 'open':
        return {
          cls: 'bg-[#D7ECFF] text-ink',
          label: 'VOTING IS OPEN',
          sub: hasVotedToday
            ? 'You have already submitted your vote for this round.'
            : 'Vote anonymously once for this round. After sending, your picks are sealed and cannot be viewed or edited.',
        };
      case 'closed_waiting_results':
        return {
          cls: 'bg-[#FCE3EC] text-ink',
          label: 'VOTING CLOSED · PREPARING WINNERS',
          sub: 'Ballots are locked. The organizer will announce Our Winners at the end of the day.',
        };
      case 'ended':
        return {
          cls: 'bg-ink text-sun',
          label: 'VOTING COMPLETED',
          sub: 'See Our Winners across all categories below.',
        };
      default:
        return {
          cls: 'bg-paper text-ink',
          label: 'NOT ACTIVE YET',
          sub: 'The organizers have not opened daily voting yet.',
        };
    }
  })();

  const pickedCount = Object.keys(draftPicks).length;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 flex flex-col gap-5">
      <Header back />

      {/* Top Banner */}
      <section className="box shadow-b8 overflow-hidden bg-white dark:bg-[#1B1E26]">
        <div className="bg-[#2C4E7E] text-white border-b-[3px] border-ink px-4 sm:px-6 py-3 sm:py-4 flex items-center justify-between gap-3 sm:gap-5">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <img
                src={CUSTOM_STICKERS.dailyVoting}
                alt=""
                className="w-5 h-5 sm:w-6 sm:h-6 object-contain shrink-0"
                draggable={false}
              />
              <span className="font-mono text-[10px] font-extrabold uppercase tracking-wider text-[#FFE999]">
                Anonymous Community Voting
              </span>
            </div>
            <h1 className="text-lg sm:text-2xl font-extrabold uppercase leading-tight tracking-tight break-words mt-1">
              {dailyVotingConfig?.title || 'Daily Voting'}
            </h1>
            <p className="text-xs sm:text-sm font-medium text-white/90 leading-snug mt-1 max-w-2xl">
              Daily peer awards recognizing standout teammates across rotating categories. Cast one anonymous, sealed vote per active round before results lock.
            </p>
            {isAdmin && (
              <div className="mt-2">
                <Link to="/admin?w=daily-voting" className="btn bg-[#FFE999] text-ink !px-2.5 !py-1 text-[11px]">
                  Admin Voting Controls →
                </Link>
              </div>
            )}
          </div>

          <SpriteSequence
            frames={VOTE_STICKER_FRAMES}
            intervalMs={320}
            reducedIndex={4}
            alt="Daily voting mascot"
            className="w-16 h-16 sm:w-24 sm:h-24 shrink-0 drop-shadow-[0_3px_0_rgba(17,17,17,0.32)]"
          />
        </div>

        <div className={`px-4 sm:px-5 py-2.5 flex flex-wrap items-center justify-between gap-2 ${statusMeta.cls}`}>
          <div className="flex flex-col gap-0.5 min-w-0">
            <div className="font-mono text-xs font-extrabold uppercase tracking-wide">
              {statusMeta.label}
            </div>
            <p className="text-[11px] sm:text-xs font-medium opacity-90">{statusMeta.sub}</p>
          </div>
          <span className="tag bg-white text-ink !text-[10px] shrink-0">
            Round: {todayKey}
          </span>
        </div>
      </section>

      {isAdmin && !isVotingOpenForParticipants && (
        <div className="border-[3px] border-ink rounded-2xl bg-sun/85 text-ink px-4 py-2.5 font-mono text-xs font-bold flex flex-wrap items-center justify-between gap-2">
          <span>
            ADMIN PREVIEW ONLY: Daily Voting is currently closed for participants until you open &amp; show it in the Admin Panel.
          </span>
          <Link to="/admin?w=daily-voting" className="tag bg-ink text-sun">
            Open Voting Controls →
          </Link>
        </div>
      )}

      {!canParticipantsSee ? (
        <section className="box p-5 sm:p-6 bg-white dark:bg-[#1B1E26] text-center flex flex-col items-center gap-3 shadow-b6">
          <img src={CUSTOM_STICKERS.badgeZzz} alt="" className="w-12 h-12 object-contain" draggable={false} />
          <h2 className="text-lg sm:text-xl font-extrabold uppercase">Daily Voting Is Currently Closed</h2>
          <p className="text-xs sm:text-sm font-medium text-mute max-w-md">
            Voting is only accessible when the organizer opens it. Wait for the voting notification — as soon as the organizer opens voting, this page unlocks!
          </p>
          <Link to="/" className="btn bg-sun text-ink text-xs">
            ← Back home
          </Link>
        </section>
      ) : (
        <>
          {/* Today's Voting Form (only active during open window) */}
          {win.phase === 'open' && (
            <section className="flex flex-col gap-3.5">
              {!profile ? (
                <div className="box p-4 sm:p-5 bg-white dark:bg-[#1B1E26] flex flex-wrap items-center justify-between gap-3 shadow-b6">
                  <div>
                    <h2 className="text-base sm:text-lg font-extrabold uppercase">Sign in to cast your daily vote</h2>
                    <p className="text-xs sm:text-sm text-mute mt-0.5">
                      Each participant can vote anonymously once per category each day.
                    </p>
                  </div>
                  <button type="button" onClick={() => openAccount(null)} className="btn bg-[#9BD0FF] hover:bg-[#82C3FF] text-ink text-xs">
                    Sign in / Register
                  </button>
                </div>
              ) : hasVotedToday ? (
                <div className="box p-5 sm:p-6 bg-gradient-to-br from-[#FFF9D6] via-white to-[#D7ECFF] shadow-b6 flex flex-col items-center text-center gap-2.5">
                  <img
                    src={SPRITES.vote5.src}
                    alt=""
                    className="w-16 h-16 object-contain"
                    draggable={false}
                  />
                  <h2 className="text-lg sm:text-xl font-extrabold uppercase text-ink">
                    Thank you for your vote!
                  </h2>
                  <p className="text-xs sm:text-sm font-bold text-ink/85 max-w-md">
                    Please wait for the next voting. Your vote matters.
                  </p>
                </div>
              ) : (
                <form onSubmit={handleSubmitVotes} className="flex flex-col gap-3.5">
                  <div className="border-[2.5px] border-ink rounded-xl bg-[#EEF7FF] p-2.5 sm:p-3 shadow-b4 flex flex-wrap items-center justify-between gap-2">
                    <div className="font-mono text-[11px] font-bold text-ink">
                      Tap any category icon or name to read its meaning (does not count as a vote). You can vote once per round — after submitting, your picks are hidden and locked.
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                    {activeCategories.map((cat) => {
                      const sticker = CUSTOM_STICKERS[cat.stickerKey] || CUSTOM_STICKERS.catCustom;
                      const picked = draftPicks[cat.id] || null;
                      return (
                        <div
                          key={cat.id}
                          className={`border-[2.5px] border-ink rounded-xl bg-white dark:bg-[#1B1E26] shadow-b4 flex flex-col justify-between transition ${
                            picked ? 'ring-2 ring-[#5AA9E6] ring-offset-1 dark:ring-offset-[#14171F]' : ''
                          }`}
                        >
                          {/* Category Header — click to read description without voting */}
                          <button
                            type="button"
                            onClick={() => setExplainingCat(cat)}
                            className="w-full text-left bg-[#E8F4FF] text-ink hover:bg-[#D5ECFF] border-b-[2.5px] border-ink px-3 py-2 rounded-t-[9px] flex items-center justify-between gap-2 cursor-pointer transition"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <img
                                src={sticker}
                                alt=""
                                className="w-8 h-8 object-contain shrink-0"
                                draggable={false}
                              />
                              <div className="min-w-0">
                                <div className="font-extrabold uppercase text-sm sm:text-base leading-tight truncate">
                                  {cat.title}
                                </div>
                                {cat.role && (
                                  <div className="font-mono text-[9px] font-bold uppercase text-ink/75 truncate">
                                    {cat.role}
                                  </div>
                                )}
                              </div>
                            </div>
                            <div className="flex items-center gap-1 shrink-0">
                              <img
                                src={CUSTOM_STICKERS.badgeQuestionBubble}
                                alt="What is this?"
                                title="Read category explanation"
                                className="w-5 h-5 object-contain"
                                draggable={false}
                              />
                            </div>
                          </button>

                          {/* Searchable Participant Picker */}
                          <div className="p-2.5 sm:p-3 flex flex-col gap-1.5">
                            <CandidatePicker
                              candidates={candidates}
                              duplicateNames={duplicateNames}
                              selectedUser={picked}
                              onSelect={(u) => {
                                setDraftPicks((prev) => ({ ...prev, [cat.id]: u }));
                                setErr('');
                              }}
                              onClear={() => handleClearCategory(cat.id)}
                              disabled={busy}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {err && <p className="font-mono text-xs font-bold text-hot">{err}</p>}

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                    <span className="font-mono text-xs font-bold text-mute">
                      Selected {pickedCount} of {activeCategories.length} categories
                    </span>
                    <button
                      type="submit"
                      disabled={busy || pickedCount === 0}
                      className="btn bg-[#9BD0FF] hover:bg-[#82C3FF] text-ink !py-1.5 text-xs sm:text-sm disabled:opacity-50"
                    >
                      {busy ? 'Sending votes…' : 'Submit my votes →'}
                    </button>
                  </div>
                </form>
              )}

              {/* Optional Category Suggestion Input */}
              <form onSubmit={handleSuggest} className="box p-3 sm:p-4 bg-white dark:bg-[#1B1E26] shadow-b4 flex flex-col gap-2">
                <div className="flex items-center gap-2">
                  <img src={CUSTOM_STICKERS.catCustom} alt="" className="w-5 h-5 object-contain shrink-0" draggable={false} />
                  <label htmlFor="missing-cat-input" className="font-mono text-[11px] font-extrabold uppercase text-ink dark:text-fg">
                    Which category is missing? (Optional)
                  </label>
                </div>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    id="missing-cat-input"
                    type="text"
                    maxLength={120}
                    className="input flex-1 !py-1.5 text-xs sm:text-sm"
                    placeholder="Suggest a fun category idea for organizers…"
                    value={suggestionText}
                    onChange={(e) => {
                      setSuggestionText(e.target.value);
                      setSuggErr('');
                    }}
                  />
                  <button
                    type="submit"
                    disabled={suggBusy || suggestionText.trim().length < 2}
                    className="btn bg-[#E8F4FF] hover:bg-[#D5ECFF] text-ink !py-1.5 text-xs shrink-0 disabled:opacity-50"
                  >
                    {suggBusy ? 'Sending…' : 'Suggest idea'}
                  </button>
                </div>
                {suggErr && <p className="font-mono text-xs font-bold text-hot">{suggErr}</p>}
                {suggMsg && <p className="font-mono text-xs font-bold text-[#146534] dark:text-neon">{suggMsg}</p>}
              </form>
            </section>
          )}

          {/* Non-open status category preview so participants can still see categories & explanations */}
          {win.phase !== 'open' && win.phase !== 'none' && activeCategories.length > 0 && !todayResult && (
            <section className="box p-3.5 sm:p-4 bg-white dark:bg-[#1B1E26] shadow-b4 flex flex-col gap-2.5">
              <div className="font-mono text-xs font-extrabold uppercase text-ink dark:text-fg">
                Today’s Categories (tap any card to read details)
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
                {activeCategories.map((cat) => {
                  const sticker = CUSTOM_STICKERS[cat.stickerKey] || CUSTOM_STICKERS.catCustom;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setExplainingCat(cat)}
                      className="border-2 border-ink rounded-xl bg-paper text-ink dark:text-fg hover:bg-[#E8F4FF] hover:text-ink p-2 flex flex-col items-center text-center gap-1 cursor-pointer transition"
                    >
                      <img src={sticker} alt="" className="w-8 h-8 object-contain" draggable={false} />
                      <span className="font-extrabold uppercase text-[11px] leading-tight">{cat.title}</span>
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          {/* Today's Published Winners — Our Winners (name-only per category) */}
          {todayResult && (
            <section className="box shadow-b8 overflow-hidden bg-white dark:bg-[#1B1E26]">
              <div className="bg-[#FFE999] text-ink border-b-[3px] border-ink px-4 sm:px-5 py-2.5 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <img src={CUSTOM_STICKERS.dailyWinner} alt="" className="w-6 h-6 object-contain shrink-0" draggable={false} />
                  <h2 className="font-extrabold uppercase text-sm sm:text-lg">
                    Our Winners — {todayResult.day}
                  </h2>
                </div>
              </div>
              <div className="p-3.5 sm:p-5 bg-paper">
                <ResultsDayBlock
                  res={todayResult}
                  usersById={usersById}
                  highlightUserId={profile?.id}
                />
              </div>
            </section>
          )}

          {/* Past Days Results History */}
          {pastResults.length > 0 && (
            <section className="box shadow-b6 overflow-hidden bg-white dark:bg-[#1B1E26]">
              <button
                type="button"
                onClick={() => setHistoryOpen((v) => !v)}
                className="w-full bg-ink dark:bg-[#0D0F14] border-b-[3px] border-ink dark:border-line text-white px-4 sm:px-6 py-3 font-mono text-xs sm:text-sm font-bold uppercase flex items-center justify-between gap-2 cursor-pointer"
              >
                <span>Previous Days — Our Winners ({pastResults.length})</span>
                <span>{historyOpen ? 'Hide ▲' : 'Show ▼'}</span>
              </button>
              {historyOpen && (
                <div className="p-4 sm:p-6 bg-paper flex flex-col gap-6 divide-y-2 divide-ink/15 dark:divide-line/20">
                  {pastResults.map((res, idx) => (
                    <div key={res.id} className={idx > 0 ? 'pt-6' : ''}>
                      <div className="font-mono text-xs font-extrabold uppercase text-cobalt dark:text-[#7AA2FF] mb-3">
                        Our Winners · {res.day}
                      </div>
                      <ResultsDayBlock
                        res={res}
                        usersById={usersById}
                        highlightUserId={profile?.id}
                      />
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}
        </>
      )}

      <CategoryExplanationModal
        category={explainingCat}
        onClose={() => setExplainingCat(null)}
      />
    </div>
  );
}
