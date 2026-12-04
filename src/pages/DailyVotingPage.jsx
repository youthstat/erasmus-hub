import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import Header from '../components/layout/Header.jsx';
import MouseAvatar from '../components/ui/MouseAvatar.jsx';
import { useApp } from '../context/AppContext.jsx';
import { countryOf } from '../hooks/useGame.js';
import { CUSTOM_STICKERS } from '../assets/custom_stickers/index.js';
import {
  computeDailyWindowState,
  formatCountdownMs,
} from '../utils/kyivTime.js';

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
        className="w-full max-w-md border-[3px] border-ink rounded-2xl bg-white shadow-b8 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="bg-[#E8F4FF] border-b-[3px] border-ink px-4 py-3 flex items-center justify-between gap-2">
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
          <p className="text-sm sm:text-base font-medium text-ink leading-relaxed">
            {category.description || 'Vote for the participant who stood out in this category today.'}
          </p>
          <p className="font-mono text-[11px] text-mute">
            Viewing this explanation does not cast a vote. Pick a participant below whenever you are ready.
          </p>
          <button type="button" onClick={onClose} className="btn bg-ink text-sun text-xs self-end">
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
  savedElsewhere,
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
          className={`flex-1 min-w-0 border-[3px] border-ink rounded-xl px-3 py-2 flex items-center justify-between gap-2 text-left transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
            selectedUser ? 'bg-[#D7ECFF]/70' : 'bg-paper hover:bg-[#EBF5FF]'
          }`}
        >
          {selectedUser ? (
            <div className="flex items-center gap-2.5 min-w-0">
              <MouseAvatar
                user={selectedUser}
                size="w-8 h-8"
                rounded="rounded-lg"
                border="border-2 border-ink"
              />
              <div className="min-w-0">
                <div className="font-extrabold text-sm truncate">{selectedUser.name}</div>
                <div className="font-mono text-[10px] text-ink/75 truncate">
                  {countryOf(selectedUser) || 'Participant'}
                  {duplicateNames.has((selectedUser.name || '').trim().toLowerCase()) && ` · #${selectedUser.id.slice(0, 4)}`}
                </div>
              </div>
            </div>
          ) : (
            <span className="font-mono text-xs font-bold text-mute">
              Select a participant (or skip)…
            </span>
          )}
          <span className="font-mono text-xs font-extrabold shrink-0 text-ink">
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
            className="border-[3px] border-ink rounded-xl px-3 py-2 bg-white hover:bg-hot hover:text-white font-mono text-xs font-extrabold uppercase cursor-pointer transition shrink-0"
          >
            {savedElsewhere ? 'Clear vote' : 'Clear'}
          </button>
        )}
      </div>

      {open && !disabled && (
        <div className="border-[3px] border-ink rounded-xl bg-white shadow-b6 overflow-hidden z-30">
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
                      isSelected ? 'bg-[#D7ECFF]/70' : 'hover:bg-[#F3F8FF]'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <MouseAvatar user={u} size="w-7 h-7" rounded="rounded-lg" border="border border-ink" />
                      <div className="min-w-0">
                        <div className="font-bold text-sm truncate">{u.name}</div>
                        <div className="font-mono text-[10px] text-mute truncate">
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

function ResultsDayBlock({ res, usersById, rewardPointsFallback, highlightUserId }) {
  if (!res) return null;
  const pts = Number(res.rewardPoints) || Number(rewardPointsFallback) || 50;
  const categories = res.categories || [];
  const iWonToday = Boolean(highlightUserId && Array.isArray(res.winnerUserIds) && res.winnerUserIds.includes(highlightUserId));

  return (
    <div className="flex flex-col gap-4">
      {iWonToday && (
        <div className="border-[3px] border-ink rounded-2xl bg-gradient-to-br from-[#FFE200] via-[#FFF6B8] to-[#C8FF4D] p-4 shadow-b6 flex items-center gap-3.5">
          <img src={CUSTOM_STICKERS.partyPopper} alt="" className="w-12 h-12 object-contain shrink-0" draggable={false} />
          <div className="min-w-0 flex-1">
            <div className="font-extrabold uppercase text-base sm:text-lg leading-tight text-ink">
              Congratulations! You are a Daily Voting Winner!
            </div>
            <p className="font-mono text-xs font-bold text-ink/85 mt-0.5">
              Your points (+{pts} PTS per winning category) have been added automatically to the leaderboard.
            </p>
          </div>
          <img src={CUSTOM_STICKERS.dailyWinner} alt="" className="w-12 h-12 object-contain shrink-0 hidden sm:block" draggable={false} />
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
        {categories.map((c) => {
          const sticker = CUSTOM_STICKERS[c.stickerKey] || CUSTOM_STICKERS.catCustom;
          const winners = c.winners || [];
          return (
            <div key={c.categoryId} className="border-[3px] border-ink rounded-2xl bg-white shadow-b4 overflow-hidden flex flex-col">
              <div className="bg-[#E8F4FF] border-b-2 border-ink px-3.5 py-2 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <img src={sticker} alt="" className="w-7 h-7 object-contain shrink-0" draggable={false} />
                  <span className="font-extrabold uppercase text-sm truncate">{c.categoryTitle}</span>
                </div>
                {winners.length > 0 && (
                  <span className="tag bg-[#BDE0FE] text-ink !text-[10px] shrink-0">+{pts} PTS</span>
                )}
              </div>
              <div className="p-3.5 flex flex-col gap-2">
                {winners.length > 0 ? (
                  <>
                    {winners.map((w) => {
                      const u = usersById.get(w.userId);
                      const isMe = w.userId === highlightUserId;
                      return (
                        <div
                          key={w.userId}
                          className={`border-2 border-ink rounded-xl px-3 py-2 flex items-center justify-between gap-2 ${
                            isMe ? 'bg-[#FFF3C4]' : 'bg-paper'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <MouseAvatar user={u || { id: w.userId, name: w.name }} size="w-8 h-8" rounded="rounded-lg" border="border border-ink" />
                            <div className="min-w-0">
                              <div className="font-extrabold text-sm truncate">
                                {u?.name || w.name}{isMe ? ' (You)' : ''}
                              </div>
                              {u && countryOf(u) && (
                                <div className="font-mono text-[10px] text-mute truncate">{countryOf(u)}</div>
                              )}
                            </div>
                          </div>
                          <span className="tag bg-white text-ink !text-[10px] shrink-0">
                            {w.votes} {w.votes === 1 ? 'vote' : 'votes'}
                          </span>
                        </div>
                      );
                    })}
                    {winners.length > 1 && (
                      <span className="font-mono text-[10px] font-bold text-cobalt uppercase">
                        Tie! Full +{pts} PTS awarded to each tied leader.
                      </span>
                    )}
                  </>
                ) : (
                  <p className="font-mono text-xs text-mute">
                    No votes cast in this category — no winner for this day.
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
    clearMyVoteForCategory,
    submitCategorySuggestion,
  } = useApp();

  const [nowMs, setNowMs] = useState(() => Date.now());
  const [draftPicks, setDraftPicks] = useState({});
  const [explainingCat, setExplainingCat] = useState(null);
  const [busy, setBusy] = useState(false);
  const [flash, setFlash] = useState('');
  const [err, setErr] = useState('');

  const [suggestionText, setSuggestionText] = useState('');
  const [suggBusy, setSuggBusy] = useState(false);
  const [suggMsg, setSuggMsg] = useState('');
  const [suggErr, setSuggErr] = useState('');

  const [historyOpen, setHistoryOpen] = useState(false);

  useEffect(() => {
    const t = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  const win = useMemo(
    () => computeDailyWindowState(dailyVotingConfig, new Date(nowMs)),
    [dailyVotingConfig, nowMs],
  );
  const todayKey = win.kyiv.dateKey;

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

  const myTodayVotesMap = useMemo(() => {
    const map = {};
    if (!dailyVotingConfig?.campaignId) return map;
    (myDailyVotes || []).forEach((v) => {
      if (v.campaignId === dailyVotingConfig.campaignId && v.day === todayKey) {
        map[v.categoryId] = v;
      }
    });
    return map;
  }, [myDailyVotes, dailyVotingConfig?.campaignId, todayKey]);

  // Sync saved votes into local draft when today's saved map or profile changes
  useEffect(() => {
    const next = {};
    Object.entries(myTodayVotesMap).forEach(([catId, v]) => {
      const cand = usersById.get(v.candidateId) || { id: v.candidateId, name: v.candidateName };
      if (cand?.id) next[catId] = cand;
    });
    setDraftPicks(next);
  }, [myTodayVotesMap, usersById]);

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

  const canParticipantsSee = Boolean(
    dailyVotingConfig && (dailyVotingConfig.visibleToParticipants !== false || isAdmin),
  );

  const handleSubmitVotes = async (e) => {
    e.preventDefault();
    setBusy(true);
    setErr('');
    setFlash('');
    try {
      const res = await submitDailyBallot({
        config: dailyVotingConfig,
        voter: profile,
        selections: draftPicks,
      });
      setFlash(`Saved ${res.count} vote${res.count === 1 ? '' : 's'} for today! You can update or change picks until ${dailyVotingConfig.closeTime} Kyiv time.`);
      setTimeout(() => setFlash(''), 6000);
    } catch (e2) {
      setErr(e2?.message || 'Could not save your votes.');
    } finally {
      setBusy(false);
    }
  };

  const handleClearCategory = async (catId) => {
    setDraftPicks((prev) => {
      const next = { ...prev };
      delete next[catId];
      return next;
    });
    if (myTodayVotesMap[catId]) {
      try {
        await clearMyVoteForCategory({
          config: dailyVotingConfig,
          voterId: profile.id,
          categoryId: catId,
        });
        setFlash('Vote cleared for that category.');
        setTimeout(() => setFlash(''), 3000);
      } catch (e2) {
        setErr(e2?.message || 'Could not clear saved vote.');
      }
    }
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
    switch (win.phase) {
      case 'open':
        return {
          cls: 'bg-[#D7ECFF] text-ink',
          label: `VOTING OPEN · CLOSES IN ${formatCountdownMs(win.msRemaining)}`,
          sub: `Daily window: ${dailyVotingConfig?.openTime} – ${dailyVotingConfig?.closeTime} (Europe/Kyiv) · Winners get +${dailyVotingConfig?.rewardPoints || 50} PTS at ${dailyVotingConfig?.resultsTime}.`,
        };
      case 'before_open':
        return {
          cls: 'bg-[#FFF3C4] text-ink',
          label: `OPENS IN ${formatCountdownMs(win.msRemaining)}`,
          sub: `Today’s voting opens at ${dailyVotingConfig?.openTime} and closes at ${dailyVotingConfig?.closeTime} (Europe/Kyiv).`,
        };
      case 'closed_waiting_results':
        return {
          cls: 'bg-[#FCE3EC] text-ink',
          label: `VOTING CLOSED · RESULTS IN ${formatCountdownMs(win.msRemaining)}`,
          sub: `Ballots are locked and kept anonymous. Winners & +${dailyVotingConfig?.rewardPoints || 50} PTS rewards appear at ${dailyVotingConfig?.resultsTime} Kyiv time.`,
        };
      case 'results_ready':
        return {
          cls: 'bg-[#FFE999] text-ink',
          label: `TODAY’S RESULTS ARE LIVE`,
          sub: `All today’s category winners received +${dailyVotingConfig?.rewardPoints || 50} PTS!`,
        };
      case 'paused':
        return {
          cls: 'bg-sun text-ink',
          label: 'VOTING PAUSED BY ORGANIZER',
          sub: 'Voting is temporarily paused. Check back soon or review past winners below.',
        };
      case 'inactive_day':
        return {
          cls: 'bg-paper text-ink',
          label: 'REST DAY — NO VOTING TODAY',
          sub: 'Today is marked as an inactive day in the schedule. Previous winners remain visible below.',
        };
      case 'not_started':
        return {
          cls: 'bg-sun text-ink',
          label: `STARTS ON ${dailyVotingConfig?.startDate}`,
          sub: `Campaign runs from ${dailyVotingConfig?.startDate} to ${dailyVotingConfig?.endDate} (${dailyVotingConfig?.openTime}–${dailyVotingConfig?.closeTime} Europe/Kyiv).`,
        };
      case 'ended':
        return {
          cls: 'bg-ink text-sun',
          label: 'VOTING CAMPAIGN COMPLETED',
          sub: 'Explore the final daily winners and awards history below.',
        };
      default:
        return {
          cls: 'bg-paper text-ink',
          label: 'NOT ACTIVE YET',
          sub: 'The organizers have not launched daily voting yet.',
        };
    }
  })();

  const votedCategoryCount = Object.keys(myTodayVotesMap).length;
  const pickedCount = Object.keys(draftPicks).length;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col gap-6">
      <Header back />

      {/* Top Banner */}
      <section className="box shadow-b8 overflow-hidden bg-white">
        <div className="bg-[#2C4E7E] text-white border-b-[3px] border-ink px-4 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src={CUSTOM_STICKERS.dailyVoting}
              alt=""
              className="w-10 h-10 sm:w-12 sm:h-12 object-contain shrink-0 drop-shadow-[0_2px_0_rgba(17,17,17,0.3)]"
              draggable={false}
            />
            <div className="min-w-0">
              <div className="font-mono text-[10px] sm:text-[11px] font-extrabold uppercase text-[#FFE999]">
                Anonymous Daily Awards · +{dailyVotingConfig?.rewardPoints || 50} PTS / Category
              </div>
              <h1 className="text-xl sm:text-3xl font-extrabold uppercase leading-none tracking-tight break-words">
                {dailyVotingConfig?.title || 'Daily Voting'}
              </h1>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {isAdmin && (
              <Link to="/admin?w=daily-voting" className="btn bg-[#FFE999] text-ink !px-3 !py-1.5 text-xs">
                Admin Voting Controls →
              </Link>
            )}
          </div>
        </div>

        <div className={`px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-2 ${statusMeta.cls}`}>
          <div className="flex flex-col gap-0.5 min-w-0">
            <div className="font-mono text-xs sm:text-sm font-extrabold uppercase tracking-wide">
              {statusMeta.label}
            </div>
            <p className="text-xs sm:text-sm font-medium opacity-90">{statusMeta.sub}</p>
          </div>
          <span className="tag bg-white text-ink !text-[10px] shrink-0">
            Kyiv: {win.kyiv.dateKey} · {win.kyiv.timeStr}
          </span>
        </div>
      </section>

      {isAdmin && dailyVotingConfig?.visibleToParticipants === false && (
        <div className="border-[3px] border-ink rounded-2xl bg-sun/60 px-4 py-3 font-mono text-xs font-bold flex flex-wrap items-center justify-between gap-2">
          <span>
            ADMIN PREVIEW ONLY: Daily Voting is currently hidden from participants until you make it visible in the Admin Panel.
          </span>
          <Link to="/admin?w=daily-voting" className="tag bg-ink text-sun">
            Change visibility →
          </Link>
        </div>
      )}

      {!canParticipantsSee ? (
        <section className="box p-6 sm:p-8 bg-white text-center flex flex-col items-center gap-3 shadow-b6">
          <img src={CUSTOM_STICKERS.badgeZzz} alt="" className="w-16 h-16 object-contain" draggable={false} />
          <h2 className="text-xl sm:text-2xl font-extrabold uppercase">Daily Voting Is Not Published Yet</h2>
          <p className="text-sm font-medium text-mute max-w-md">
            The organizer has not opened or published daily voting for participants yet. Check back once an announcement is sent!
          </p>
        </section>
      ) : (
        <>
          {/* Today's Voting Form (only active during open window) */}
          {win.phase === 'open' && (
            <section className="flex flex-col gap-4">
              {!profile ? (
                <div className="box p-6 bg-white flex flex-wrap items-center justify-between gap-3 shadow-b6">
                  <div>
                    <h2 className="text-xl font-extrabold uppercase">Sign in to cast your daily vote</h2>
                    <p className="text-sm text-mute mt-0.5">
                      Each participant can vote anonymously once per category each day.
                    </p>
                  </div>
                  <button type="button" onClick={() => openAccount(null)} className="btn bg-[#9BD0FF] hover:bg-[#82C3FF] text-ink">
                    Sign in / Register
                  </button>
                </div>
              ) : (
                <form onSubmit={handleSubmitVotes} className="flex flex-col gap-4">
                  <div className="border-[3px] border-ink rounded-2xl bg-[#EEF7FF] p-3.5 sm:p-4 shadow-b4 flex flex-wrap items-center justify-between gap-2">
                    <div className="font-mono text-xs font-bold text-ink">
                      Tap any category icon or name to read its meaning (does not count as a vote). Voting is completely anonymous — you cannot vote for yourself, and you can skip categories or update votes until {dailyVotingConfig?.closeTime}.
                    </div>
                    {votedCategoryCount > 0 && (
                      <span className="tag bg-[#BDE0FE] text-ink shrink-0 inline-flex items-center gap-1">
                        <img src={CUSTOM_STICKERS.badgeCheck} alt="" className="w-3.5 h-3.5 object-contain" draggable={false} />
                        <span>{votedCategoryCount} saved today</span>
                      </span>
                    )}
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {activeCategories.map((cat) => {
                      const sticker = CUSTOM_STICKERS[cat.stickerKey] || CUSTOM_STICKERS.catCustom;
                      const picked = draftPicks[cat.id] || null;
                      const isSaved = Boolean(myTodayVotesMap[cat.id]);
                      return (
                        <div
                          key={cat.id}
                          className={`border-[3px] border-ink rounded-2xl bg-white shadow-b6 flex flex-col justify-between transition ${
                            picked ? 'ring-2 ring-[#5AA9E6] ring-offset-2' : ''
                          }`}
                        >
                          {/* Category Header — click to read description without voting */}
                          <button
                            type="button"
                            onClick={() => setExplainingCat(cat)}
                            className="w-full text-left bg-[#E8F4FF] hover:bg-[#D5ECFF] border-b-[3px] border-ink px-4 py-3 rounded-t-[13px] flex items-center justify-between gap-3 cursor-pointer transition"
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <img
                                src={sticker}
                                alt=""
                                className="w-11 h-11 object-contain shrink-0"
                                draggable={false}
                              />
                              <div className="min-w-0">
                                <div className="font-extrabold uppercase text-base sm:text-lg leading-tight truncate">
                                  {cat.title}
                                </div>
                                {cat.role && (
                                  <div className="font-mono text-[10px] font-bold uppercase text-ink/75 truncate">
                                    {cat.role}
                                  </div>
                                )}
                              </div>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              {isSaved && (
                                <img src={CUSTOM_STICKERS.badgeCheck} alt="Voted" className="w-5 h-5 object-contain" draggable={false} />
                              )}
                              <img
                                src={CUSTOM_STICKERS.badgeQuestionBubble}
                                alt="What is this?"
                                title="Read category explanation"
                                className="w-6 h-6 object-contain"
                                draggable={false}
                              />
                            </div>
                          </button>

                          {/* Searchable Participant Picker */}
                          <div className="p-3.5 sm:p-4 flex flex-col gap-2">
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
                              savedElsewhere={isSaved}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {err && <p className="font-mono text-sm font-bold text-hot">{err}</p>}
                  {flash && (
                    <div className="border-[3px] border-ink rounded-xl bg-[#D7ECFF] px-4 py-3 font-mono text-xs sm:text-sm font-bold text-ink shadow-b4">
                      {flash}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                    <span className="font-mono text-xs font-bold text-mute">
                      Selected {pickedCount} of {activeCategories.length} categories
                    </span>
                    <button
                      type="submit"
                      disabled={busy || pickedCount === 0}
                      className="btn bg-[#9BD0FF] hover:bg-[#82C3FF] text-ink text-xs sm:text-sm disabled:opacity-50"
                    >
                      {busy
                        ? 'Saving votes…'
                        : votedCategoryCount > 0
                          ? 'Update my votes →'
                          : 'Submit my votes →'}
                    </button>
                  </div>
                </form>
              )}

              {/* Optional Category Suggestion Input */}
              <form onSubmit={handleSuggest} className="box p-4 sm:p-5 bg-white shadow-b4 flex flex-col gap-2.5">
                <div className="flex items-center gap-2">
                  <img src={CUSTOM_STICKERS.catCustom} alt="" className="w-6 h-6 object-contain shrink-0" draggable={false} />
                  <label htmlFor="missing-cat-input" className="font-mono text-xs font-extrabold uppercase text-ink">
                    Which category is missing? (Optional)
                  </label>
                </div>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    id="missing-cat-input"
                    type="text"
                    maxLength={120}
                    className="input flex-1 !py-2 text-sm"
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
                    className="btn bg-[#E8F4FF] hover:bg-[#D5ECFF] text-ink !py-2 text-xs shrink-0 disabled:opacity-50"
                  >
                    {suggBusy ? 'Sending…' : 'Suggest idea'}
                  </button>
                </div>
                {suggErr && <p className="font-mono text-xs font-bold text-hot">{suggErr}</p>}
                {suggMsg && <p className="font-mono text-xs font-bold text-[#146534]">{suggMsg}</p>}
              </form>
            </section>
          )}

          {/* Non-open status category preview so participants can still see categories & explanations */}
          {win.phase !== 'open' && win.phase !== 'none' && activeCategories.length > 0 && !todayResult && (
            <section className="box p-4 sm:p-5 bg-white shadow-b4 flex flex-col gap-3">
              <div className="font-mono text-xs font-extrabold uppercase text-ink">
                Today’s Categories (tap any card to read details)
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
                {activeCategories.map((cat) => {
                  const sticker = CUSTOM_STICKERS[cat.stickerKey] || CUSTOM_STICKERS.catCustom;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setExplainingCat(cat)}
                      className="border-2 border-ink rounded-xl bg-paper hover:bg-[#E8F4FF] p-2.5 flex flex-col items-center text-center gap-1.5 cursor-pointer transition"
                    >
                      <img src={sticker} alt="" className="w-10 h-10 object-contain" draggable={false} />
                      <span className="font-extrabold uppercase text-xs leading-tight">{cat.title}</span>
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          {/* Today's Published Winners */}
          {todayResult && (
            <section className="box shadow-b8 overflow-hidden bg-white">
              <div className="bg-[#FFE999] border-b-[3px] border-ink px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <img src={CUSTOM_STICKERS.dailyWinner} alt="" className="w-7 h-7 object-contain shrink-0" draggable={false} />
                  <h2 className="font-extrabold uppercase text-base sm:text-xl">
                    Winners — {todayResult.day}
                  </h2>
                </div>
                <span className="tag bg-white text-ink !text-[10px]">
                  Anonymous voting · Official tally
                </span>
              </div>
              <div className="p-4 sm:p-6 bg-paper">
                <ResultsDayBlock
                  res={todayResult}
                  usersById={usersById}
                  rewardPointsFallback={dailyVotingConfig?.rewardPoints}
                  highlightUserId={profile?.id}
                />
              </div>
            </section>
          )}

          {/* Past Days Results History */}
          {pastResults.length > 0 && (
            <section className="box shadow-b6 overflow-hidden bg-white">
              <button
                type="button"
                onClick={() => setHistoryOpen((v) => !v)}
                className="w-full bg-ink text-white px-4 sm:px-6 py-3 font-mono text-xs sm:text-sm font-bold uppercase flex items-center justify-between gap-2 cursor-pointer"
              >
                <span>Previous Days Winners ({pastResults.length})</span>
                <span>{historyOpen ? 'Hide ▲' : 'Show ▼'}</span>
              </button>
              {historyOpen && (
                <div className="p-4 sm:p-6 bg-paper flex flex-col gap-6 divide-y-2 divide-ink/15">
                  {pastResults.map((res, idx) => (
                    <div key={res.id} className={idx > 0 ? 'pt-6' : ''}>
                      <div className="font-mono text-xs font-extrabold uppercase text-cobalt mb-3">
                        Day: {res.day} · +{res.rewardPoints || 50} PTS per category
                      </div>
                      <ResultsDayBlock
                        res={res}
                        usersById={usersById}
                        rewardPointsFallback={dailyVotingConfig?.rewardPoints}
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
