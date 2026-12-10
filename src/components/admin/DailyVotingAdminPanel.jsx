import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useApp } from '../../context/AppContext.jsx';
import { CUSTOM_STICKERS } from '../../assets/custom_stickers/index.js';
import {
  createDefaultVotingDraft,
  validateVotingConfig,
} from '../../firebase/dailyVoting.js';
import {
  computeDailyWindowState,
  getKyivParts,
} from '../../utils/kyivTime.js';

const CATEGORY_STICKER_CHOICES = [
  ['catOnFire', 'Fire'],
  ['catGotYourBack', 'Support'],
  ['catSpaceHero', 'Space'],
  ['catLolLegend', 'LOL'],
  ['catPlotTwist', 'Rocket'],
  ['catMainCharacter', 'Crown'],
  ['catCustom', 'Custom'],
  ['badgeStar', 'Star'],
  ['dailyWinner', 'Trophy'],
];

export default function DailyVotingAdminPanel({ onDirtyChange = null }) {
  const {
    users,
    dailyVotingConfig,
    dailyVotes,
    dailyResults,
    dailySuggestions,
    saveDailyVotingConfig,
    launchDailyVoting,
    stopDailyVoting,
    reopenDailyVoting,
    endDailyVotingEarly,
    setDailyVotingVisibility,
    sendDailyVotingReminder,
    updateSuggestionStatus,
    publishManualDailyResults,
  } = useApp();

  const todayKyiv = getKyivParts().dateKey;
  const [form, setForm] = useState(() => createDefaultVotingDraft());
  const [newCatTitle, setNewCatTitle] = useState('');
  const [newCatRole, setNewCatRole] = useState('');
  const [newCatDesc, setNewCatDesc] = useState('');
  const [newCatSticker, setNewCatSticker] = useState('catCustom');

  const [reviewLaunch, setReviewLaunch] = useState(false);
  const [confirmEndEarly, setConfirmEndEarly] = useState(false);
  const [busy, setBusy] = useState(false);
  const [flash, setFlash] = useState('');
  const [err, setErr] = useState('');

  // Winner review + custom points state per category
  const [auditDay, setAuditDay] = useState(() => dailyVotingConfig?.activeDay || todayKyiv);
  const [winnerEdits, setWinnerEdits] = useState({});
  const [confirmSendWinners, setConfirmSendWinners] = useState(false);
  const [formDirty, setFormDirty] = useState(false);
  const [syncedCampaignId, setSyncedCampaignId] = useState(dailyVotingConfig?.campaignId || '');

  useEffect(() => {
    if (!dailyVotingConfig) return;
    const nextCampaignId = dailyVotingConfig.campaignId || '';
    const campaignChanged = nextCampaignId !== syncedCampaignId;
    if (!formDirty || campaignChanged) {
      setForm({
        ...createDefaultVotingDraft(),
        ...dailyVotingConfig,
        activeDay: dailyVotingConfig.activeDay || todayKyiv,
        categories: Array.isArray(dailyVotingConfig.categories) && dailyVotingConfig.categories.length > 0
          ? dailyVotingConfig.categories.map((c) => ({ ...c }))
          : createDefaultVotingDraft().categories,
      });
      if (dailyVotingConfig.activeDay) {
        setAuditDay(dailyVotingConfig.activeDay);
      }
      setSyncedCampaignId(nextCampaignId);
      setFormDirty(false);
    }
  }, [dailyVotingConfig?.campaignId, dailyVotingConfig?.updatedAt?.seconds, dailyVotingConfig?.activeDay, todayKyiv, formDirty, syncedCampaignId]);

  useEffect(() => {
    onDirtyChange?.(formDirty);
  }, [formDirty, onDirtyChange]);

  const savedStatus = dailyVotingConfig?.status || 'draft';
  const isOpen = savedStatus === 'active';
  const isStopped = savedStatus === 'paused';
  const isVisible = (dailyVotingConfig?.visibleToParticipants ?? form.visibleToParticipants) !== false;
  const winState = useMemo(() => computeDailyWindowState(dailyVotingConfig), [dailyVotingConfig]);

  const usersById = useMemo(() => new Map(users.map((u) => [u.id, u])), [users]);
  const participantUsers = useMemo(
    () => users.filter((u) => !u.isDemo).sort((a, b) => (a.name || '').localeCompare(b.name || '')),
    [users],
  );
  const nameOf = (uid, fallback) => usersById.get(uid)?.name || fallback || 'Unknown';

  const setField = (k, val) => {
    setForm((prev) => ({ ...prev, [k]: val }));
    setFormDirty(true);
    setErr('');
  };

  const updateCat = (idx, patch) => {
    setForm((prev) => {
      const next = [...prev.categories];
      next[idx] = { ...next[idx], ...patch };
      return { ...prev, categories: next };
    });
    setFormDirty(true);
    setErr('');
  };

  const addCustomCategory = (titleText = newCatTitle, roleText = newCatRole, descText = newCatDesc, stickerKey = newCatSticker) => {
    const clean = String(titleText || '').trim();
    if (!clean) return setErr('Enter a category title first.');
    const id = `custom_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    setForm((prev) => ({
      ...prev,
      categories: [
        ...prev.categories,
        {
          id,
          title: clean.slice(0, 40),
          role: String(roleText || 'Community Pick').trim().slice(0, 40),
          description: String(descText || `Vote for today's standout in ${clean}.`).trim().slice(0, 320),
          stickerKey: stickerKey || 'catCustom',
          active: true,
        },
      ],
    }));
    setFormDirty(true);
    setNewCatTitle('');
    setNewCatRole('');
    setNewCatDesc('');
    setNewCatSticker('catCustom');
    setFlash(`Added category "${clean}". Save or open voting when ready.`);
    setTimeout(() => setFlash(''), 3500);
  };

  const handleAcceptSuggestion = async (s) => {
    addCustomCategory(s.text, 'Participant Idea', `Suggested category: ${s.text}`, 'catCustom');
    try {
      await updateSuggestionStatus(s.id, 'added');
    } catch { /* ignore */ }
  };

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    setBusy(true);
    setErr('');
    setFlash('');
    try {
      await saveDailyVotingConfig(form);
      setFormDirty(false);
      setFlash('Settings & points saved!');
      setTimeout(() => setFlash(''), 4000);
    } catch (e2) {
      setErr(e2?.message || 'Could not save configuration.');
    } finally {
      setBusy(false);
    }
  };

  const openLaunchSummary = () => {
    setErr('');
    try {
      validateVotingConfig(form);
      setReviewLaunch(true);
    } catch (e2) {
      setErr(e2?.message || 'Fix settings before opening voting.');
    }
  };

  const confirmLaunch = async () => {
    setBusy(true);
    setErr('');
    try {
      await launchDailyVoting(form);
      setFormDirty(false);
      setReviewLaunch(false);
      setAuditDay(form.activeDay || todayKyiv);
      setFlash('Voting is now OPEN! Click Stop Voting whenever you want to close ballots.');
      setTimeout(() => setFlash(''), 5000);
    } catch (e2) {
      setErr(e2?.message || 'Could not start Daily Voting.');
    } finally {
      setBusy(false);
    }
  };

  const handleStopVoting = async () => {
    setBusy(true);
    setErr('');
    try {
      await stopDailyVoting();
      setFlash('Voting is now CLOSED. Review winners, adjust points below, and send to all winners.');
      setTimeout(() => setFlash(''), 5000);
    } catch (e2) {
      setErr(e2?.message || 'Could not stop voting.');
    } finally {
      setBusy(false);
    }
  };

  const handleReopenVoting = async () => {
    setBusy(true);
    setErr('');
    try {
      await reopenDailyVoting();
      setFlash('Voting is OPEN again!');
      setTimeout(() => setFlash(''), 4000);
    } catch (e2) {
      setErr(e2?.message || 'Could not reopen voting.');
    } finally {
      setBusy(false);
    }
  };

  const handleToggleVisibility = async () => {
    if (!dailyVotingConfig) return;
    setBusy(true);
    try {
      await setDailyVotingVisibility(!isVisible);
      setFlash(!isVisible ? 'Voting is now visible to participants.' : 'Voting is now hidden from participants.');
      setTimeout(() => setFlash(''), 3500);
    } catch (e2) {
      setErr(e2?.message || 'Could not update visibility.');
    } finally {
      setBusy(false);
    }
  };

  const handleSendReminder = async () => {
    setBusy(true);
    setErr('');
    try {
      await sendDailyVotingReminder({
        isOpen: isOpen && isVisible,
        title: form.title || dailyVotingConfig?.title || 'Daily Voting',
      });
      setFlash('🔔 Reminder notification sent to all participants!');
      setTimeout(() => setFlash(''), 4500);
    } catch (e2) {
      setErr(e2?.message || 'Could not send voting reminder.');
    } finally {
      setBusy(false);
    }
  };

  const handleEndEarly = async () => {
    setBusy(true);
    setErr('');
    try {
      await endDailyVotingEarly();
      setConfirmEndEarly(false);
      setFlash('Campaign ended.');
      setTimeout(() => setFlash(''), 4000);
    } catch (e2) {
      setErr(e2?.message || 'Could not end campaign.');
    } finally {
      setBusy(false);
    }
  };

  const startFreshCampaign = () => {
    setForm(createDefaultVotingDraft());
    setFormDirty(true);
    setAuditDay(todayKyiv);
    setWinnerEdits({});
    setConfirmSendWinners(false);
    setReviewLaunch(false);
    setFlash('Loaded a fresh draft. Set your points and click Start / Open Voting when ready.');
    setTimeout(() => setFlash(''), 4000);
  };

  // Audit votes & tallies for selected day (strictly private to admin)
  const campaignId = dailyVotingConfig?.campaignId;
  const availableAuditDays = useMemo(() => {
    const set = new Set([todayKyiv, dailyVotingConfig?.activeDay, form.activeDay].filter(Boolean));
    (dailyVotes || []).forEach((v) => {
      if (!campaignId || v.campaignId === campaignId) set.add(v.day);
    });
    (dailyResults || []).forEach((r) => {
      if (!campaignId || r.campaignId === campaignId) set.add(r.day);
    });
    return [...set].filter(Boolean).sort((a, b) => b.localeCompare(a));
  }, [dailyVotes, dailyResults, campaignId, todayKyiv, dailyVotingConfig?.activeDay, form.activeDay]);

  const votesForAuditDay = useMemo(() => (
    (dailyVotes || [])
      .filter((v) => (!campaignId || v.campaignId === campaignId) && v.day === auditDay)
      .sort((a, b) => (b.updatedAt?.seconds || 0) - (a.updatedAt?.seconds || 0))
  ), [dailyVotes, campaignId, auditDay]);

  const activeCategories = useMemo(
    () => (dailyVotingConfig?.categories || form.categories || []).filter((c) => c.active !== false),
    [dailyVotingConfig?.categories, form.categories],
  );

  const defaultPts = Math.max(1, Math.min(500, Math.round(Number(form.rewardPoints ?? dailyVotingConfig?.rewardPoints) || 50)));

  const categoryLeaderPreview = useMemo(() => {
    return activeCategories.map((cat) => {
      const catVotes = votesForAuditDay.filter((v) => v.categoryId === cat.id && v.candidateId && v.candidateId !== v.voterId);
      const tally = new Map();
      catVotes.forEach((v) => {
        tally.set(v.candidateId, (tally.get(v.candidateId) || 0) + 1);
      });
      const ranked = [...tally.entries()]
        .map(([uid, count]) => ({ uid, name: nameOf(uid, catVotes.find((v) => v.candidateId === uid)?.candidateName), count }))
        .sort((a, b) => b.count - a.count);
      const topCount = ranked[0]?.count || 0;
      const autoWinners = topCount > 0
        ? ranked.filter((r) => r.count === topCount).map((r) => ({ userId: r.uid, name: r.name, points: defaultPts }))
        : [];
      return { cat, totalVotes: catVotes.length, ranked, autoWinners };
    });
  }, [activeCategories, votesForAuditDay, usersById, defaultPts]);

  // Reset manual edits when switching audit day or campaign
  useEffect(() => {
    setWinnerEdits({});
    setConfirmSendWinners(false);
  }, [auditDay, campaignId]);

  const resolvedCategoryDrafts = useMemo(() => (
    categoryLeaderPreview.map(({ cat, totalVotes, ranked, autoWinners }) => {
      const hasOverride = Object.prototype.hasOwnProperty.call(winnerEdits, cat.id);
      const winners = hasOverride ? winnerEdits[cat.id] : autoWinners;
      return { cat, totalVotes, ranked, winners };
    })
  ), [categoryLeaderPreview, winnerEdits]);

  const setCategoryWinners = (catId, nextWinners) => {
    setWinnerEdits((prev) => ({ ...prev, [catId]: nextWinners }));
    setConfirmSendWinners(false);
    setErr('');
  };

  const addWinnerToCategory = (catId, currentWinners, uid) => {
    if (!uid) return;
    if (currentWinners.some((w) => w.userId === uid)) return;
    setCategoryWinners(catId, [
      ...currentWinners,
      { userId: uid, name: nameOf(uid), points: defaultPts },
    ]);
  };

  const removeWinnerFromCategory = (catId, currentWinners, uid) => {
    setCategoryWinners(catId, currentWinners.filter((w) => w.userId !== uid));
  };

  const updateWinnerPoints = (catId, currentWinners, uid, rawPts) => {
    const clean = rawPts === '' ? '' : Math.max(0, Math.min(500, Math.round(Number(rawPts) || 0)));
    setCategoryWinners(
      catId,
      currentWinners.map((w) => (w.userId === uid ? { ...w, points: clean } : w)),
    );
  };

  const applyDefaultPointsToAll = () => {
    const next = {};
    resolvedCategoryDrafts.forEach(({ cat, winners }) => {
      next[cat.id] = winners.map((w) => ({ ...w, points: defaultPts }));
    });
    setWinnerEdits(next);
    setConfirmSendWinners(false);
  };

  const uniqueParticipantsVoted = useMemo(() => (
    new Set(votesForAuditDay.map((v) => v.voterId).filter(Boolean)).size
  ), [votesForAuditDay]);

  const publishedDayResult = useMemo(() => (
    campaignId ? (dailyResults || []).find((r) => r.campaignId === campaignId && r.day === auditDay) || null : null
  ), [dailyResults, campaignId, auditDay]);

  const totalPendingWinners = useMemo(
    () => resolvedCategoryDrafts.reduce((sum, item) => sum + item.winners.length, 0),
    [resolvedCategoryDrafts],
  );
  const totalPendingPoints = useMemo(
    () => resolvedCategoryDrafts.reduce(
      (sum, item) => sum + item.winners.reduce((s, w) => s + (Math.max(0, Number(w.points) || 0)), 0),
      0,
    ),
    [resolvedCategoryDrafts],
  );

  const openConfirmSendWinners = () => {
    setErr('');
    if (!dailyVotingConfig) return setErr('Start or save the voting campaign first.');
    if (totalPendingWinners === 0) return setErr('Select at least one winner in any category before sending.');
    setConfirmSendWinners(true);
  };

  const handleConfirmSendWinners = async () => {
    if (!dailyVotingConfig) return;
    setBusy(true);
    setErr('');
    try {
      const entries = resolvedCategoryDrafts.map(({ cat, winners }) => ({
        categoryId: cat.id,
        categoryTitle: cat.title,
        stickerKey: cat.stickerKey || 'catCustom',
        winners: winners.map((w) => ({
          userId: w.userId,
          name: w.name,
          points: Math.max(0, Math.min(500, Math.round(Number(w.points) || 0))),
        })),
      }));
      await publishManualDailyResults({
        config: dailyVotingConfig,
        day: auditDay,
        entries,
      });
      setConfirmSendWinners(false);
      setFlash(`Sent points to all winners & published "Our Winners" for ${auditDay}!`);
      setTimeout(() => setFlash(''), 6000);
    } catch (e2) {
      setErr(e2?.message || 'Could not publish winners.');
    } finally {
      setBusy(false);
    }
  };

  const pendingSuggestions = (dailySuggestions || []).filter((s) => s.status !== 'dismissed');

  return (
    <div className="flex flex-col gap-5">
      {/* Status & Manual Controls Header */}
      <section className="box p-4 sm:p-5 bg-white dark:bg-[#1B1E26] flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-ink pb-3">
          <div className="flex items-center gap-3 min-w-0">
            <img src={CUSTOM_STICKERS.dailyVoting} alt="" className="w-10 h-10 object-contain shrink-0" draggable={false} />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-extrabold uppercase text-base sm:text-lg leading-tight">
                  Daily Voting Controls
                </h3>
                <span className={`tag !text-[10px] ${
                  isOpen
                    ? 'bg-neon text-ink'
                    : isStopped
                      ? 'bg-sun text-ink'
                      : savedStatus === 'ended'
                        ? 'bg-ink text-sun'
                        : 'bg-paper text-ink dark:text-fg'
                }`}>
                  {isOpen ? 'OPEN (LIVE)' : isStopped ? 'STOPPED' : savedStatus.toUpperCase()}
                </span>
                <span className={`tag !text-[10px] ${isVisible ? 'bg-cobalt text-white' : 'bg-hot text-white'}`}>
                  {isVisible ? 'VISIBLE' : 'HIDDEN'}
                </span>
              </div>
              <p className="font-mono text-[11px] text-mute mt-0.5">
                Manual organizer control · Active round: <b>{winState.activeDay}</b> (no fixed timer — you open, stop &amp; send winners when ready)
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <Link to="/daily-voting" className="btn bg-white dark:bg-[#232732] text-ink dark:text-fg !px-2.5 !py-1.5 text-[11px]">
              Participant View →
            </Link>
            <button
              type="button"
              disabled={busy}
              onClick={handleSendReminder}
              className="btn bg-[#FFE200] text-ink !px-2.5 !py-1.5 text-[11px]"
              title="Send an urgent notification reminding everyone that it’s time to vote"
            >
              🔔 Remind to Vote
            </button>
            {dailyVotingConfig && (
              <button
                type="button"
                disabled={busy}
                onClick={handleToggleVisibility}
                className={`btn !px-2.5 !py-1.5 text-[11px] ${isVisible ? 'bg-paper text-ink dark:text-fg' : 'bg-cobalt text-white'}`}
              >
                {isVisible ? 'Hide' : 'Show'}
              </button>
            )}
            {!isOpen && (
              <button
                type="button"
                disabled={busy}
                onClick={isStopped ? handleReopenVoting : openLaunchSummary}
                className="btn bg-neon text-ink !px-2.5 !py-1.5 text-[11px]"
              >
                {isStopped ? 'Reopen Voting' : 'Start / Open Voting →'}
              </button>
            )}
            {isOpen && (
              <button
                type="button"
                disabled={busy}
                onClick={handleStopVoting}
                className="btn bg-hot text-white !px-2.5 !py-1.5 text-[11px]"
              >
                Stop Voting
              </button>
            )}
            {(isOpen || isStopped) && (
              confirmEndEarly ? (
                <div className="inline-flex items-center gap-1 border-2 border-ink rounded-lg bg-hot/15 px-2 py-1">
                  <span className="font-mono text-[10px] font-bold text-hot">End campaign?</span>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleEndEarly}
                    className="tag bg-hot text-white !text-[10px] cursor-pointer disabled:opacity-50"
                  >
                    Yes
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmEndEarly(false)}
                    className="tag bg-white text-ink !text-[10px] cursor-pointer"
                  >
                    No
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setConfirmEndEarly(true)}
                  className="btn bg-white dark:bg-[#232732] text-ink dark:text-fg !px-2.5 !py-1.5 text-[11px]"
                >
                  End campaign
                </button>
              )
            )}
            {savedStatus === 'ended' && (
              <button
                type="button"
                onClick={startFreshCampaign}
                className="btn bg-sun text-ink !px-2.5 !py-1.5 text-[11px]"
              >
                + New campaign
              </button>
            )}
          </div>
        </div>
        {err && <p className="font-mono text-xs font-bold text-hot">{err}</p>}
        {flash && (
          <div className="border-2 border-ink rounded-xl bg-neon px-3.5 py-2 font-mono text-xs font-bold text-ink">
            {flash}
          </div>
        )}
      </section>

      {/* Configuration Form */}
      <form onSubmit={handleSaveSettings} className="box p-4 sm:p-5 bg-white dark:bg-[#1B1E26] flex flex-col gap-4">
        <div className="font-mono text-xs font-extrabold uppercase border-b-2 border-ink/15 pb-2">
          Voting Setup &amp; Default Winner Points
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <label className="md:col-span-5 flex flex-col gap-1 font-mono text-xs font-bold uppercase">
            Title *
            <input
              className="input !py-1.5 text-xs sm:text-sm"
              required
              maxLength={80}
              value={form.title}
              onChange={(e) => setField('title', e.target.value)}
            />
          </label>
          <label className="md:col-span-3 flex flex-col gap-1 font-mono text-xs font-bold uppercase">
            Default Winner Points
            <input
              type="number"
              min={1}
              max={500}
              className="input !py-1.5 text-xs sm:text-sm"
              value={form.rewardPoints}
              onChange={(e) => setField('rewardPoints', e.target.value)}
            />
          </label>
          <label className="md:col-span-2 flex flex-col gap-1 font-mono text-xs font-bold uppercase">
            Round Date
            <input
              type="date"
              className="input !py-1.5 text-xs"
              value={form.activeDay || todayKyiv}
              onChange={(e) => setField('activeDay', e.target.value)}
            />
          </label>
          <div className="md:col-span-2 flex flex-col gap-1 font-mono text-xs font-bold uppercase">
            <span>Visibility</span>
            <button
              type="button"
              onClick={() => setField('visibleToParticipants', !form.visibleToParticipants)}
              className={`border-[2.5px] border-ink rounded-xl px-2.5 py-1.5 font-mono text-xs font-extrabold uppercase cursor-pointer ${
                form.visibleToParticipants !== false ? 'bg-neon text-ink' : 'bg-paper text-mute'
              }`}
            >
              {form.visibleToParticipants !== false ? 'Visible' : 'Hidden'}
            </button>
          </div>
        </div>

        {/* Categories Editor */}
        <div className="flex flex-col gap-3 pt-2 border-t-2 border-ink/15">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-xs font-extrabold uppercase">
              Categories ({form.categories.filter((c) => c.active !== false).length} active)
            </span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {form.categories.map((cat, idx) => {
              const stSrc = CUSTOM_STICKERS[cat.stickerKey] || CUSTOM_STICKERS.catCustom;
              const active = cat.active !== false;
              return (
                <div
                  key={cat.id}
                  className={`border-2 border-ink rounded-xl p-3 flex flex-col gap-2 ${active ? 'bg-white dark:bg-[#1B1E26]' : 'bg-paper opacity-65'}`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0 flex-1">
                      <img src={stSrc} alt="" className="w-8 h-8 object-contain shrink-0" draggable={false} />
                      <input
                        className="input !py-1 !px-2 text-xs font-extrabold uppercase flex-1 min-w-0"
                        value={cat.title}
                        onChange={(e) => updateCat(idx, { title: e.target.value })}
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => updateCat(idx, { active: !active })}
                      className={`border-2 border-ink rounded-lg px-2 py-1 font-mono text-[10px] font-extrabold uppercase cursor-pointer shrink-0 ${
                        active ? 'bg-neon text-ink' : 'bg-white dark:bg-[#232732] text-mute'
                      }`}
                    >
                      {active ? 'Enabled' : 'Disabled'}
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <input
                      className="input !py-1 !px-2 text-[11px]"
                      placeholder="Short role subtitle…"
                      value={cat.role || ''}
                      onChange={(e) => updateCat(idx, { role: e.target.value })}
                    />
                    <select
                      className="input !py-1 !px-2 text-[11px] font-mono"
                      value={cat.stickerKey || 'catCustom'}
                      onChange={(e) => updateCat(idx, { stickerKey: e.target.value })}
                    >
                      {CATEGORY_STICKER_CHOICES.map(([k, lbl]) => (
                        <option key={k} value={k}>Sticker: {lbl}</option>
                      ))}
                    </select>
                  </div>

                  <textarea
                    rows={2}
                    maxLength={320}
                    className="input !py-1.5 !px-2 text-xs resize-y"
                    placeholder="Explanation shown when participants tap category name…"
                    value={cat.description || ''}
                    onChange={(e) => updateCat(idx, { description: e.target.value })}
                  />
                </div>
              );
            })}
          </div>

          {/* Add Custom Category Box */}
          <div className="border-2 border-dashed border-ink/50 rounded-xl bg-paper p-2.5 sm:p-3 flex flex-col gap-1.5">
            <span className="font-mono text-[11px] font-extrabold uppercase">+ Add Custom Category</span>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-1.5">
              <input
                className="input !py-1 !px-2 text-[11px]"
                placeholder="Category name *"
                value={newCatTitle}
                onChange={(e) => setNewCatTitle(e.target.value)}
              />
              <input
                className="input !py-1 !px-2 text-[11px]"
                placeholder="Role (e.g. Best Helper)"
                value={newCatRole}
                onChange={(e) => setNewCatRole(e.target.value)}
              />
              <select
                className="input !py-1 !px-2 text-[11px] font-mono"
                value={newCatSticker}
                onChange={(e) => setNewCatSticker(e.target.value)}
              >
                {CATEGORY_STICKER_CHOICES.map(([k, lbl]) => (
                  <option key={k} value={k}>Sticker: {lbl}</option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => addCustomCategory()}
                className="btn bg-sun text-ink !py-1 !px-2.5 text-[11px]"
              >
                + Add category
              </button>
            </div>
            <input
              className="input !py-1 !px-2 text-[11px]"
              placeholder="Explanation shown in info modal…"
              value={newCatDesc}
              onChange={(e) => setNewCatDesc(e.target.value)}
            />
          </div>
        </div>

        {err && <p className="font-mono text-xs font-bold text-hot">{err}</p>}
        {flash && (
          <div className="border-2 border-ink rounded-xl bg-neon px-3.5 py-2 font-mono text-xs font-bold text-ink">
            {flash}
          </div>
        )}

        {/* Pre-Launch Summary Review */}
        {reviewLaunch && (
          <div className="border-[3px] border-ink rounded-2xl bg-[#FFF6B8] text-ink p-4 shadow-b6 flex flex-col gap-3">
            <div className="font-extrabold uppercase text-sm sm:text-base">
              Confirm Opening Daily Voting
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 font-mono text-xs">
              <div><b>Title:</b> {form.title}</div>
              <div><b>Round Date:</b> {form.activeDay || todayKyiv}</div>
              <div><b>Default Points:</b> +{form.rewardPoints} PTS per winner (editable before sending)</div>
              <div>
                <b>Active categories ({form.categories.filter((c) => c.active !== false).length}):</b>{' '}
                {form.categories.filter((c) => c.active !== false).map((c) => c.title).join(', ')}
              </div>
            </div>
            <div className="flex flex-wrap gap-2 pt-1">
              <button type="button" disabled={busy} onClick={confirmLaunch} className="btn bg-neon text-ink text-xs">
                {busy ? 'Opening…' : '✓ Confirm & Open Voting Now'}
              </button>
              <button type="button" onClick={() => setReviewLaunch(false)} className="btn bg-white text-ink text-xs">
                Cancel
              </button>
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t-2 border-ink/15 dark:border-line/20">
          <button type="submit" disabled={busy} className="btn bg-white dark:bg-[#232732] text-ink dark:text-fg text-xs">
            Save settings
          </button>
          {!isOpen && !reviewLaunch && (
            <button type="button" disabled={busy} onClick={openLaunchSummary} className="btn bg-neon text-ink text-xs sm:text-sm">
              Start / Open Voting →
            </button>
          )}
        </div>
      </form>

      {/* WINNER REVIEW, CUSTOM POINTS EDITOR & SEND WITH CONFIRMATION */}
      <section className="box overflow-hidden bg-white dark:bg-[#1B1E26]">
        <div className="bg-ink dark:bg-[#0D0F14] text-white border-b-[3px] border-ink dark:border-line px-4 sm:px-5 py-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-extrabold uppercase text-sm sm:text-base">
              Our Winners &amp; Points — {auditDay}
            </h3>
            <p className="font-mono text-[11px] text-sun">
              Organizer-only vote tally ({uniqueParticipantsVoted} voted · {votesForAuditDay.length} votes). Edit winners/points below, confirm &amp; send when ready.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              className="input !py-1 !px-2 text-xs text-ink dark:text-fg font-mono w-auto"
              value={auditDay}
              onChange={(e) => setAuditDay(e.target.value)}
            >
              {availableAuditDays.map((d) => (
                <option key={d} value={d}>{d}</option>
              ))}
            </select>
            {publishedDayResult ? (
              <span className="tag bg-neon text-ink !text-[10px]">Winners Sent &amp; Published ✓</span>
            ) : (
              <button
                type="button"
                onClick={applyDefaultPointsToAll}
                className="btn bg-white text-ink !px-2.5 !py-1 text-[11px]"
              >
                Set all to +{defaultPts} PTS
              </button>
            )}
          </div>
        </div>

        <div className="p-4 sm:p-5 bg-paper flex flex-col gap-4">
          {publishedDayResult ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {(publishedDayResult.categories || []).map((c) => (
                <div key={c.categoryId} className="border-2 border-ink rounded-xl bg-white dark:bg-[#1B1E26] p-3 flex flex-col gap-1.5">
                  <div className="flex items-center gap-2 border-b border-ink/15 pb-1.5">
                    <img
                      src={CUSTOM_STICKERS[c.stickerKey] || CUSTOM_STICKERS.catCustom}
                      alt=""
                      className="w-5 h-5 object-contain shrink-0"
                      draggable={false}
                    />
                    <span className="font-extrabold uppercase text-xs truncate">{c.categoryTitle}</span>
                  </div>
                  {(c.winners || []).length > 0 ? (
                    <ul className="flex flex-col gap-1 text-xs">
                      {c.winners.map((w) => (
                        <li key={w.userId} className="flex items-center justify-between gap-2">
                          <span className="font-extrabold">{nameOf(w.userId, w.name)}</span>
                          <span className="tag bg-neon text-ink !text-[9px]">+{w.pointsAwarded ?? publishedDayResult.rewardPoints ?? 50} PTS</span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <span className="font-mono text-[11px] text-mute">No winner selected</span>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {resolvedCategoryDrafts.map(({ cat, totalVotes, ranked, winners }) => (
                  <div key={cat.id} className="border-2 border-ink rounded-xl bg-white dark:bg-[#1B1E26] p-3 flex flex-col gap-2">
                    <div className="flex items-center justify-between gap-2 border-b border-ink/15 dark:border-line/20 pb-1.5">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <img
                          src={CUSTOM_STICKERS[cat.stickerKey] || CUSTOM_STICKERS.catCustom}
                          alt=""
                          className="w-5 h-5 object-contain shrink-0"
                          draggable={false}
                        />
                        <span className="font-extrabold uppercase text-xs truncate">{cat.title}</span>
                      </div>
                      <span className="tag bg-paper text-ink dark:text-fg !text-[9px] shrink-0">{totalVotes} votes</span>
                    </div>

                    {/* Private organizer vote leaders */}
                    {ranked.length > 0 ? (
                      <div className="bg-paper/80 rounded-lg px-2 py-1.5 flex flex-col gap-0.5 text-[11px]">
                        <div className="font-mono text-[9px] font-bold uppercase text-mute">Vote tally (private):</div>
                        {ranked.slice(0, 3).map((r, i) => (
                          <div key={r.uid} className="flex items-center justify-between gap-2">
                            <span className={i === 0 ? 'font-extrabold text-ink dark:text-fg truncate' : 'text-mute truncate'}>
                              {i + 1}. {r.name}
                            </span>
                            <span className="font-mono font-bold text-cobalt dark:text-[#7AA2FF] shrink-0">{r.count}</span>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <span className="font-mono text-[10px] text-mute">No votes cast yet</span>
                    )}

                    {/* Editable winners & custom points */}
                    <div className="flex flex-col gap-1.5 pt-1 border-t border-ink/15 dark:border-line/20">
                      <div className="font-mono text-[9px] font-extrabold uppercase text-ink dark:text-fg">
                        Selected Winner(s) &amp; Points:
                      </div>
                      {winners.map((w) => (
                        <div key={w.userId} className="flex items-center gap-1.5 bg-[#FFF9D6] text-ink border border-ink rounded-lg px-2 py-1">
                          <span className="font-bold text-xs flex-1 min-w-0 truncate">{w.name}</span>
                          <input
                            type="number"
                            min={0}
                            max={500}
                            aria-label={`Points for ${w.name}`}
                            className="input !py-0.5 !px-1.5 text-xs w-16 text-right font-mono font-bold"
                            value={w.points}
                            onChange={(e) => updateWinnerPoints(cat.id, winners, w.userId, e.target.value)}
                          />
                          <span className="font-mono text-[9px] font-bold text-ink/60">PTS</span>
                          <button
                            type="button"
                            onClick={() => removeWinnerFromCategory(cat.id, winners, w.userId)}
                            className="text-hot font-black text-xs px-1 cursor-pointer"
                            aria-label={`Remove ${w.name}`}
                          >
                            ✕
                          </button>
                        </div>
                      ))}

                      <select
                        className="input !py-1 !px-2 text-[11px] font-mono"
                        value=""
                        onChange={(e) => {
                          addWinnerToCategory(cat.id, winners, e.target.value);
                        }}
                      >
                        <option value="">+ Add / pick winner…</option>
                        {participantUsers.map((u) => (
                          <option key={u.id} value={u.id}>{u.name}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                ))}
              </div>

              {/* Confirmation Panel or Action Button */}
              {confirmSendWinners ? (
                <div className="border-[3px] border-ink rounded-2xl bg-[#FFF6B8] text-ink p-4 shadow-b6 flex flex-col gap-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="font-extrabold uppercase text-sm sm:text-base">
                      Confirm Sending Points to All Winners ({auditDay})
                    </div>
                    <span className="tag bg-ink text-sun !text-[10px]">
                      {totalPendingWinners} awards · {totalPendingPoints} PTS total
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                    {resolvedCategoryDrafts.map(({ cat, winners }) => (
                      <div key={cat.id} className="border-2 border-ink rounded-xl bg-white dark:bg-[#1B1E26] text-ink dark:text-fg p-2.5 text-xs">
                        <div className="font-extrabold uppercase text-[11px] text-cobalt dark:text-[#7AA2FF] mb-1">{cat.title}</div>
                        {winners.length > 0 ? (
                          winners.map((w) => (
                            <div key={w.userId} className="flex items-center justify-between gap-2 font-bold">
                              <span className="truncate">{w.name}</span>
                              <span className="font-mono text-ink dark:text-fg shrink-0">+{Number(w.points) || 0} PTS</span>
                            </div>
                          ))
                        ) : (
                          <span className="font-mono text-[10px] text-mute">Skipped (no winner)</span>
                        )}
                      </div>
                    ))}
                  </div>
                  <p className="font-mono text-[11px] text-ink/80">
                    Points will be credited immediately and &ldquo;Our Winners&rdquo; (names &amp; categories only, no vote counts) will be shown to participants.
                  </p>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={handleConfirmSendWinners}
                      className="btn bg-neon text-ink text-xs sm:text-sm"
                    >
                      {busy ? 'Sending…' : '✓ Confirm & Send to All Winners'}
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => setConfirmSendWinners(false)}
                      className="btn bg-white text-ink text-xs"
                    >
                      Back / Edit points
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t-2 border-ink/15 dark:border-line/20">
                  <span className="font-mono text-xs font-bold text-ink dark:text-fg">
                    Ready: <b>{totalPendingWinners}</b> winner(s) · <b>{totalPendingPoints} PTS</b> total
                  </span>
                  <button
                    type="button"
                    disabled={busy || totalPendingWinners === 0}
                    onClick={openConfirmSendWinners}
                    className="btn bg-sun text-ink text-xs sm:text-sm disabled:opacity-50"
                  >
                    Send to all winners →
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </section>

      {/* Participant Category Suggestions */}
      <section className="box overflow-hidden bg-white dark:bg-[#1B1E26]">
        <div className="bg-sun text-ink border-b-[3px] border-ink px-4 py-2.5 font-mono text-xs font-extrabold uppercase flex items-center justify-between">
          <span>Participant Category Ideas ({pendingSuggestions.length})</span>
        </div>
        <div className="divide-y-2 divide-ink/10 dark:divide-line/20">
          {pendingSuggestions.map((s) => (
            <div key={s.id} className="p-3.5 flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0 flex-1">
                <div className="font-bold text-sm">“{s.text}”</div>
                <div className="font-mono text-[11px] text-mute">
                  Suggested by {s.userName} · {s.day} · status: {s.status || 'pending'}
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {s.status !== 'added' && (
                  <button
                    type="button"
                    onClick={() => handleAcceptSuggestion(s)}
                    className="btn bg-neon text-ink !px-2.5 !py-1 text-xs"
                  >
                    + Add as category
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => updateSuggestionStatus(s.id, 'dismissed')}
                  className="tag bg-white dark:bg-[#232732] text-mute hover:text-hot cursor-pointer"
                >
                  Dismiss
                </button>
              </div>
            </div>
          ))}
          {pendingSuggestions.length === 0 && (
            <p className="p-4 font-mono text-xs text-mute">No participant category suggestions yet.</p>
          )}
        </div>
      </section>
    </div>
  );
}
