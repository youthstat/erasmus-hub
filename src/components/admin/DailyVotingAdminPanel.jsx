import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useApp } from '../../context/AppContext.jsx';
import { CUSTOM_STICKERS } from '../../assets/custom_stickers/index.js';
import {
  createDefaultVotingDraft,
  validateVotingConfig,
} from '../../firebase/dailyVoting.js';
import {
  addDaysToDateKey,
  computeDailyWindowState,
  diffDaysInclusive,
  getKyivParts,
} from '../../utils/kyivTime.js';

const WEEKDAYS = [
  { idx: 1, label: 'Mon' },
  { idx: 2, label: 'Tue' },
  { idx: 3, label: 'Wed' },
  { idx: 4, label: 'Thu' },
  { idx: 5, label: 'Fri' },
  { idx: 6, label: 'Sat' },
  { idx: 0, label: 'Sun' },
];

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

const fmtVoteTime = (ts) => {
  const d = ts?.toDate?.();
  return d ? d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '—';
};

export default function DailyVotingAdminPanel() {
  const {
    users,
    dailyVotingConfig,
    dailyVotes,
    dailyResults,
    dailySuggestions,
    saveDailyVotingConfig,
    launchDailyVoting,
    pauseDailyVoting,
    resumeDailyVoting,
    endDailyVotingEarly,
    setDailyVotingVisibility,
    updateSuggestionStatus,
    tallySingleVotingDay,
  } = useApp();

  const [form, setForm] = useState(() => createDefaultVotingDraft());
  const [inactiveDateInput, setInactiveDateInput] = useState('');
  const [newCatTitle, setNewCatTitle] = useState('');
  const [newCatRole, setNewCatRole] = useState('');
  const [newCatDesc, setNewCatDesc] = useState('');
  const [newCatSticker, setNewCatSticker] = useState('catCustom');

  const [reviewLaunch, setReviewLaunch] = useState(false);
  const [confirmEndEarly, setConfirmEndEarly] = useState(false);
  const [busy, setBusy] = useState(false);
  const [flash, setFlash] = useState('');
  const [err, setErr] = useState('');

  // Audit filters
  const todayKyiv = getKyivParts().dateKey;
  const [auditDay, setAuditDay] = useState(todayKyiv);
  const [auditCatFilter, setAuditCatFilter] = useState('all');
  const [auditSearch, setAuditSearch] = useState('');

  useEffect(() => {
    if (dailyVotingConfig) {
      setForm({
        ...createDefaultVotingDraft(),
        ...dailyVotingConfig,
        categories: Array.isArray(dailyVotingConfig.categories) && dailyVotingConfig.categories.length > 0
          ? dailyVotingConfig.categories.map((c) => ({ ...c }))
          : createDefaultVotingDraft().categories,
        inactiveWeekdays: Array.isArray(dailyVotingConfig.inactiveWeekdays) ? dailyVotingConfig.inactiveWeekdays : [],
        inactiveDates: Array.isArray(dailyVotingConfig.inactiveDates) ? dailyVotingConfig.inactiveDates : [],
      });
    }
  }, [dailyVotingConfig?.campaignId, dailyVotingConfig?.updatedAt?.seconds]);

  const savedStatus = dailyVotingConfig?.status || 'draft';
  const isRunning = savedStatus === 'active' || savedStatus === 'paused';
  const isVisible = (dailyVotingConfig?.visibleToParticipants ?? form.visibleToParticipants) !== false;
  const winState = useMemo(() => computeDailyWindowState(dailyVotingConfig), [dailyVotingConfig]);

  const usersById = useMemo(() => new Map(users.map((u) => [u.id, u])), [users]);
  const nameOf = (uid, fallback) => usersById.get(uid)?.name || fallback || 'Unknown';

  const setField = (k, val) => {
    setForm((prev) => ({ ...prev, [k]: val }));
    setErr('');
  };

  const handleStartDateChange = (nextStart) => {
    setForm((prev) => {
      const endDate = prev.endDate < nextStart ? nextStart : prev.endDate;
      return {
        ...prev,
        startDate: nextStart,
        endDate,
        daysCount: diffDaysInclusive(nextStart, endDate),
      };
    });
    setErr('');
  };

  const handleEndDateChange = (nextEnd) => {
    setForm((prev) => {
      const safeEnd = nextEnd < prev.startDate ? prev.startDate : nextEnd;
      return {
        ...prev,
        endDate: safeEnd,
        daysCount: diffDaysInclusive(prev.startDate, safeEnd),
      };
    });
    setErr('');
  };

  const handleDaysCountChange = (rawDays) => {
    const n = Math.max(1, Math.min(60, Number(rawDays) || 1));
    setForm((prev) => ({
      ...prev,
      daysCount: n,
      endDate: addDaysToDateKey(prev.startDate || todayKyiv, n - 1),
    }));
    setErr('');
  };

  const toggleWeekday = (wd) => {
    setForm((prev) => {
      const has = prev.inactiveWeekdays.includes(wd);
      return {
        ...prev,
        inactiveWeekdays: has
          ? prev.inactiveWeekdays.filter((x) => x !== wd)
          : [...prev.inactiveWeekdays, wd],
      };
    });
  };

  const addInactiveDate = () => {
    const d = inactiveDateInput.trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return;
    setForm((prev) => ({
      ...prev,
      inactiveDates: [...new Set([...(prev.inactiveDates || []), d])].sort(),
    }));
    setInactiveDateInput('');
  };

  const removeInactiveDate = (d) => {
    setForm((prev) => ({
      ...prev,
      inactiveDates: (prev.inactiveDates || []).filter((x) => x !== d),
    }));
  };

  const updateCat = (idx, patch) => {
    setForm((prev) => {
      const next = [...prev.categories];
      next[idx] = { ...next[idx], ...patch };
      return { ...prev, categories: next };
    });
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
    setNewCatTitle('');
    setNewCatRole('');
    setNewCatDesc('');
    setNewCatSticker('catCustom');
    setFlash(`Added category "${clean}". Remember to save or launch!`);
    setTimeout(() => setFlash(''), 3500);
  };

  const handleAcceptSuggestion = async (s) => {
    addCustomCategory(s.text, 'Participant Idea', `Suggested category: ${s.text}`, 'catCustom');
    try {
      await updateSuggestionStatus(s.id, 'added');
    } catch { /* ignore */ }
  };

  const handleSaveDraftOrSchedule = async (e) => {
    e.preventDefault();
    setBusy(true);
    setErr('');
    setFlash('');
    try {
      const res = await saveDailyVotingConfig(form, { applyNextDayIfRunning: isRunning });
      setFlash(
        res.scheduledForNextDay
          ? `Changes saved and scheduled to take effect tomorrow (${res.scheduledForNextDay} Europe/Kyiv).`
          : 'Voting configuration saved as draft!',
      );
      setTimeout(() => setFlash(''), 5000);
    } catch (e2) {
      setErr(e2?.message || 'Could not save configuration.');
    } finally {
      setBusy(false);
    }
  };

  const openLaunchSummary = () => {
    setErr('');
    try {
      validateVotingConfig(form, { isLaunching: true });
      setReviewLaunch(true);
    } catch (e2) {
      setErr(e2?.message || 'Fix settings before launching.');
    }
  };

  const confirmLaunch = async () => {
    setBusy(true);
    setErr('');
    try {
      await launchDailyVoting(form);
      setReviewLaunch(false);
      setFlash('Daily Voting is now LIVE!');
      setTimeout(() => setFlash(''), 5000);
    } catch (e2) {
      setErr(e2?.message || 'Could not launch Daily Voting.');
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

  const startFreshCampaign = () => {
    setForm(createDefaultVotingDraft());
    setReviewLaunch(false);
    setFlash('Loaded a fresh draft campaign. Review settings and click Launch when ready.');
    setTimeout(() => setFlash(''), 4000);
  };

  // Audit votes & tallies for selected day
  const campaignId = dailyVotingConfig?.campaignId;
  const availableAuditDays = useMemo(() => {
    const set = new Set([todayKyiv]);
    (dailyVotes || []).forEach((v) => {
      if (!campaignId || v.campaignId === campaignId) set.add(v.day);
    });
    (dailyResults || []).forEach((r) => {
      if (!campaignId || r.campaignId === campaignId) set.add(r.day);
    });
    return [...set].filter(Boolean).sort((a, b) => b.localeCompare(a));
  }, [dailyVotes, dailyResults, campaignId, todayKyiv]);

  const votesForAuditDay = useMemo(() => (
    (dailyVotes || [])
      .filter((v) => (!campaignId || v.campaignId === campaignId) && v.day === auditDay)
      .sort((a, b) => (b.updatedAt?.seconds || 0) - (a.updatedAt?.seconds || 0))
  ), [dailyVotes, campaignId, auditDay]);

  const categoryLeaderPreview = useMemo(() => {
    const activeCats = (dailyVotingConfig?.categories || form.categories || []).filter((c) => c.active !== false);
    return activeCats.map((cat) => {
      const catVotes = votesForAuditDay.filter((v) => v.categoryId === cat.id);
      const tally = new Map();
      catVotes.forEach((v) => {
        tally.set(v.candidateId, (tally.get(v.candidateId) || 0) + 1);
      });
      const ranked = [...tally.entries()]
        .map(([uid, count]) => ({ uid, name: nameOf(uid, catVotes.find((v) => v.candidateId === uid)?.candidateName), count }))
        .sort((a, b) => b.count - a.count);
      return { cat, totalVotes: catVotes.length, ranked };
    });
  }, [dailyVotingConfig, form.categories, votesForAuditDay, usersById]);

  const filteredAuditVotes = useMemo(() => {
    const q = auditSearch.trim().toLowerCase();
    return votesForAuditDay.filter((v) => {
      if (auditCatFilter !== 'all' && v.categoryId !== auditCatFilter) return false;
      if (!q) return true;
      const vn = nameOf(v.voterId, v.voterName).toLowerCase();
      const cn = nameOf(v.candidateId, v.candidateName).toLowerCase();
      const ct = (v.categoryTitle || '').toLowerCase();
      return vn.includes(q) || cn.includes(q) || ct.includes(q);
    });
  }, [votesForAuditDay, auditCatFilter, auditSearch, usersById]);

  const dayAlreadyTallied = Boolean(
    campaignId && (dailyResults || []).some((r) => r.campaignId === campaignId && r.day === auditDay),
  );

  const handleManualTally = async () => {
    if (!dailyVotingConfig) return;
    setBusy(true);
    setErr('');
    try {
      await tallySingleVotingDay(dailyVotingConfig, auditDay, dailyVotes);
      setFlash(`Tallied ${auditDay} and awarded +${dailyVotingConfig.rewardPoints || 50} PTS to winners!`);
      setTimeout(() => setFlash(''), 5000);
    } catch (e2) {
      setErr(e2?.message || 'Could not tally this day.');
    } finally {
      setBusy(false);
    }
  };

  const pendingSuggestions = (dailySuggestions || []).filter((s) => s.status !== 'dismissed');

  return (
    <div className="flex flex-col gap-5">
      {/* Status & Lifecycle Controls Header */}
      <section className="box p-4 sm:p-5 bg-white flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-ink pb-3">
          <div className="flex items-center gap-3 min-w-0">
            <img src={CUSTOM_STICKERS.dailyVoting} alt="" className="w-10 h-10 object-contain shrink-0" draggable={false} />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-extrabold uppercase text-base sm:text-lg leading-tight">
                  Daily Voting Controls
                </h3>
                <span className={`tag !text-[10px] ${
                  savedStatus === 'active'
                    ? 'bg-neon text-ink'
                    : savedStatus === 'paused'
                      ? 'bg-sun text-ink'
                      : savedStatus === 'ended'
                        ? 'bg-ink text-sun'
                        : 'bg-paper text-ink'
                }`}>
                  {savedStatus.toUpperCase()}
                </span>
                <span className={`tag !text-[10px] ${isVisible ? 'bg-cobalt text-white' : 'bg-hot text-white'}`}>
                  {isVisible ? 'VISIBLE TO PARTICIPANTS' : 'HIDDEN FROM PARTICIPANTS'}
                </span>
              </div>
              <p className="font-mono text-[11px] text-mute mt-0.5">
                Current Kyiv phase: <b>{winState.phase}</b> · {winState.kyiv.dateKey} {winState.kyiv.timeStr} (Europe/Kyiv)
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link to="/daily-voting" className="btn bg-white text-ink !px-3 !py-1.5 text-xs">
              Open Participant View →
            </Link>
            {dailyVotingConfig && (
              <button
                type="button"
                disabled={busy}
                onClick={handleToggleVisibility}
                className={`btn !px-3 !py-1.5 text-xs ${isVisible ? 'bg-paper text-ink' : 'bg-cobalt text-white'}`}
              >
                {isVisible ? 'Hide from participants' : 'Make visible for everyone'}
              </button>
            )}
          </div>
        </div>

        {/* Running Action Buttons */}
        <div className="flex flex-wrap items-center gap-2">
          {savedStatus === 'active' && (
            <button
              type="button"
              disabled={busy}
              onClick={() => pauseDailyVoting()}
              className="btn bg-sun text-ink !px-3 !py-1.5 text-xs"
            >
              Pause voting
            </button>
          )}
          {savedStatus === 'paused' && (
            <button
              type="button"
              disabled={busy}
              onClick={() => resumeDailyVoting()}
              className="btn bg-neon text-ink !px-3 !py-1.5 text-xs"
            >
              Resume voting
            </button>
          )}
          {(savedStatus === 'active' || savedStatus === 'paused') && (
            confirmEndEarly ? (
              <div className="inline-flex items-center gap-1.5 border-2 border-ink rounded-xl bg-hot/15 px-2.5 py-1">
                <span className="font-mono text-[11px] font-bold text-hot">End campaign early?</span>
                <button
                  type="button"
                  disabled={busy}
                  onClick={async () => {
                    await endDailyVotingEarly();
                    setConfirmEndEarly(false);
                  }}
                  className="tag bg-hot text-white cursor-pointer"
                >
                  Yes, end
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmEndEarly(false)}
                  className="tag bg-white text-ink cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                disabled={busy}
                onClick={() => setConfirmEndEarly(true)}
                className="btn bg-hot text-white !px-3 !py-1.5 text-xs"
              >
                End early
              </button>
            )
          )}
          {savedStatus === 'ended' && (
            <button
              type="button"
              onClick={startFreshCampaign}
              className="btn bg-neon text-ink !px-3 !py-1.5 text-xs"
            >
              + Create new voting campaign
            </button>
          )}
        </div>

        {dailyVotingConfig?.pendingNextDayPatch?.effectiveFromDay && (
          <div className="border-2 border-ink rounded-xl bg-sun/45 px-3.5 py-2 font-mono text-xs font-bold">
            Pending settings update scheduled to take effect on {dailyVotingConfig.pendingNextDayPatch.effectiveFromDay} (next Kyiv day).
          </div>
        )}
      </section>

      {/* Configuration Form */}
      <form onSubmit={handleSaveDraftOrSchedule} className="box p-4 sm:p-5 bg-white flex flex-col gap-4">
        <div className="font-mono text-xs font-extrabold uppercase border-b-2 border-ink/15 pb-2">
          Campaign Settings {isRunning && '— edits while running apply starting tomorrow'}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <label className="md:col-span-6 flex flex-col gap-1 font-mono text-xs font-bold uppercase">
            Title *
            <input
              className="input !py-2 text-sm"
              required
              maxLength={80}
              value={form.title}
              onChange={(e) => setField('title', e.target.value)}
            />
          </label>
          <label className="md:col-span-3 flex flex-col gap-1 font-mono text-xs font-bold uppercase">
            Points per Category Win
            <input
              type="number"
              min={1}
              max={500}
              className="input !py-2 text-sm"
              value={form.rewardPoints}
              onChange={(e) => setField('rewardPoints', e.target.value)}
            />
          </label>
          <div className="md:col-span-3 flex flex-col gap-1 font-mono text-xs font-bold uppercase">
            <span>Participant Visibility</span>
            <button
              type="button"
              onClick={() => setField('visibleToParticipants', !form.visibleToParticipants)}
              className={`border-[3px] border-ink rounded-xl px-3 py-2 font-mono text-xs font-extrabold uppercase cursor-pointer ${
                form.visibleToParticipants !== false ? 'bg-neon text-ink' : 'bg-paper text-mute'
              }`}
            >
              {form.visibleToParticipants !== false ? 'Visible to all' : 'Hidden'}
            </button>
          </div>
        </div>

        {/* Linked Dates & Days Count */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <label className="flex flex-col gap-1 font-mono text-xs font-bold uppercase">
            Start Date *
            <input
              type="date"
              className="input !py-2 text-sm"
              value={form.startDate}
              onChange={(e) => handleStartDateChange(e.target.value)}
            />
          </label>
          <label className="flex flex-col gap-1 font-mono text-xs font-bold uppercase">
            End Date (inclusive) *
            <input
              type="date"
              min={form.startDate}
              className="input !py-2 text-sm"
              value={form.endDate}
              onChange={(e) => handleEndDateChange(e.target.value)}
            />
          </label>
          <label className="flex flex-col gap-1 font-mono text-xs font-bold uppercase">
            Number of Days (synced)
            <input
              type="number"
              min={1}
              max={60}
              className="input !py-2 text-sm"
              value={form.daysCount}
              onChange={(e) => handleDaysCountChange(e.target.value)}
            />
          </label>
        </div>

        {/* Daily Kyiv Hours */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <label className="flex flex-col gap-1 font-mono text-xs font-bold uppercase">
            Opens Daily (Kyiv) *
            <input
              type="time"
              className="input !py-2 text-sm"
              value={form.openTime}
              onChange={(e) => setField('openTime', e.target.value)}
            />
          </label>
          <label className="flex flex-col gap-1 font-mono text-xs font-bold uppercase">
            Closes Daily (Kyiv) *
            <input
              type="time"
              className="input !py-2 text-sm"
              value={form.closeTime}
              onChange={(e) => setField('closeTime', e.target.value)}
            />
          </label>
          <label className="flex flex-col gap-1 font-mono text-xs font-bold uppercase">
            Results Shown (Kyiv) *
            <input
              type="time"
              className="input !py-2 text-sm"
              value={form.resultsTime}
              onChange={(e) => setField('resultsTime', e.target.value)}
            />
          </label>
        </div>

        {/* Inactive Days */}
        <div className="border-2 border-ink/20 rounded-xl bg-paper p-3.5 flex flex-col gap-3">
          <span className="font-mono text-xs font-extrabold uppercase">Inactive Days (Optional)</span>
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="font-mono text-[11px] font-bold text-mute mr-1">Skip weekdays:</span>
            {WEEKDAYS.map((w) => {
              const active = (form.inactiveWeekdays || []).includes(w.idx);
              return (
                <button
                  key={w.idx}
                  type="button"
                  onClick={() => toggleWeekday(w.idx)}
                  className={`border-2 border-ink rounded-lg px-2.5 py-1 font-mono text-[11px] font-extrabold uppercase cursor-pointer ${
                    active ? 'bg-hot text-white' : 'bg-white text-ink'
                  }`}
                >
                  {w.label}
                </button>
              );
            })}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="date"
              className="input !py-1.5 text-xs w-44"
              value={inactiveDateInput}
              onChange={(e) => setInactiveDateInput(e.target.value)}
            />
            <button type="button" onClick={addInactiveDate} className="btn bg-white text-ink !px-3 !py-1.5 text-xs">
              + Skip specific date
            </button>
            {(form.inactiveDates || []).map((d) => (
              <span key={d} className="tag bg-hot text-white inline-flex items-center gap-1.5">
                <span>{d}</span>
                <button type="button" onClick={() => removeInactiveDate(d)} className="font-black cursor-pointer">✕</button>
              </span>
            ))}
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
                  className={`border-2 border-ink rounded-xl p-3 flex flex-col gap-2 ${active ? 'bg-white' : 'bg-paper opacity-65'}`}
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
                        active ? 'bg-neon text-ink' : 'bg-white text-mute'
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
          <div className="border-2 border-dashed border-ink/50 rounded-xl bg-paper p-3.5 flex flex-col gap-2">
            <span className="font-mono text-xs font-extrabold uppercase">+ Add Custom Category</span>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
              <input
                className="input !py-1.5 text-xs"
                placeholder="Category name *"
                value={newCatTitle}
                onChange={(e) => setNewCatTitle(e.target.value)}
              />
              <input
                className="input !py-1.5 text-xs"
                placeholder="Role (e.g. Best Helper)"
                value={newCatRole}
                onChange={(e) => setNewCatRole(e.target.value)}
              />
              <select
                className="input !py-1.5 text-xs font-mono"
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
                className="btn bg-sun text-ink !py-1.5 text-xs"
              >
                + Add category
              </button>
            </div>
            <input
              className="input !py-1.5 text-xs"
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
          <div className="border-[3px] border-ink rounded-2xl bg-[#FFF6B8] p-4 shadow-b6 flex flex-col gap-3">
            <div className="font-extrabold uppercase text-sm sm:text-base">
              Pre-Launch Summary — Confirm All Settings
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 font-mono text-xs">
              <div><b>Title:</b> {form.title}</div>
              <div><b>Reward:</b> +{form.rewardPoints} PTS per category winner</div>
              <div><b>Dates:</b> {form.startDate} to {form.endDate} ({form.daysCount} days)</div>
              <div><b>Daily Kyiv window:</b> Open {form.openTime} · Close {form.closeTime} · Results {form.resultsTime}</div>
              <div>
                <b>Inactive days:</b>{' '}
                {[
                  ...(form.inactiveWeekdays || []).map((wd) => WEEKDAYS.find((x) => x.idx === wd)?.label),
                  ...(form.inactiveDates || []),
                ].filter(Boolean).join(', ') || 'None'}
              </div>
              <div>
                <b>Active categories ({form.categories.filter((c) => c.active !== false).length}):</b>{' '}
                {form.categories.filter((c) => c.active !== false).map((c) => c.title).join(', ')}
              </div>
            </div>
            <div className="flex flex-wrap gap-2 pt-1">
              <button type="button" disabled={busy} onClick={confirmLaunch} className="btn bg-neon text-ink text-xs">
                {busy ? 'Launching…' : 'Confirm & Launch Voting →'}
              </button>
              <button type="button" onClick={() => setReviewLaunch(false)} className="btn bg-white text-ink text-xs">
                Back to edit
              </button>
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t-2 border-ink/15">
          <button type="submit" disabled={busy} className="btn bg-white text-ink text-xs">
            {isRunning ? 'Save settings for tomorrow' : 'Save as draft'}
          </button>
          {(!isRunning || savedStatus === 'draft') && !reviewLaunch && (
            <button type="button" disabled={busy} onClick={openLaunchSummary} className="btn bg-neon text-ink text-xs sm:text-sm">
              Review summary &amp; launch →
            </button>
          )}
        </div>
      </form>

      {/* Participant Category Suggestions */}
      <section className="box overflow-hidden bg-white">
        <div className="bg-sun border-b-[3px] border-ink px-4 py-2.5 font-mono text-xs font-extrabold uppercase flex items-center justify-between">
          <span>Participant Category Ideas ({pendingSuggestions.length})</span>
        </div>
        <div className="divide-y-2 divide-ink/10">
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
                  className="tag bg-white text-mute hover:text-hot cursor-pointer"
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

      {/* ADMIN AUDIT: Category Tally + Named Vote Log ("who voted for whom") */}
      <section className="box overflow-hidden bg-white">
        <div className="bg-ink text-white px-4 sm:px-5 py-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-extrabold uppercase text-sm sm:text-base">
              Admin Audit — Votes by Name &amp; Tally
            </h3>
            <p className="font-mono text-[11px] text-sun">
              Only organizers can see individual voter names. Participants only see anonymous final winners.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              className="input !py-1 !px-2 text-xs text-ink font-mono w-auto"
              value={auditDay}
              onChange={(e) => setAuditDay(e.target.value)}
            >
              {availableAuditDays.map((d) => (
                <option key={d} value={d}>{d}</option>
              ))}
            </select>
            {dailyVotingConfig && !dayAlreadyTallied && (
              <button
                type="button"
                disabled={busy}
                onClick={handleManualTally}
                className="btn bg-sun text-ink !px-3 !py-1 text-xs"
              >
                Tally &amp; award points now
              </button>
            )}
            {dayAlreadyTallied && (
              <span className="tag bg-neon text-ink !text-[10px]">Tallied &amp; Paid ✓</span>
            )}
          </div>
        </div>

        <div className="p-4 sm:p-5 bg-paper flex flex-col gap-5">
          {/* Live Category Leaders Summary for Admin */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {categoryLeaderPreview.map(({ cat, totalVotes, ranked }) => (
              <div key={cat.id} className="border-2 border-ink rounded-xl bg-white p-3 flex flex-col gap-1.5">
                <div className="flex items-center justify-between gap-2 border-b border-ink/15 pb-1.5">
                  <span className="font-extrabold uppercase text-xs truncate">{cat.title}</span>
                  <span className="tag bg-paper text-ink !text-[9px]">{totalVotes} votes</span>
                </div>
                {ranked.length > 0 ? (
                  <ul className="flex flex-col gap-1 text-xs">
                    {ranked.slice(0, 4).map((r, i) => (
                      <li key={r.uid} className="flex items-center justify-between gap-2">
                        <span className={i === 0 ? 'font-extrabold text-ink' : 'text-mute'}>
                          {i + 1}. {r.name}
                        </span>
                        <span className="font-mono font-bold text-cobalt">{r.count}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <span className="font-mono text-[11px] text-mute">No votes yet</span>
                )}
              </div>
            ))}
          </div>

          {/* Full Who-Voted-For-Whom Named Table */}
          <div className="border-[3px] border-ink rounded-xl bg-white overflow-hidden">
            <div className="bg-paper border-b-2 border-ink px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-xs font-extrabold uppercase">
                Individual Ballots with Names ({filteredAuditVotes.length})
              </span>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  className="input !py-1 !px-2 text-xs font-mono w-auto"
                  value={auditCatFilter}
                  onChange={(e) => setAuditCatFilter(e.target.value)}
                >
                  <option value="all">All categories</option>
                  {form.categories.map((c) => (
                    <option key={c.id} value={c.id}>{c.title}</option>
                  ))}
                </select>
                <input
                  className="input !py-1 !px-2 text-xs w-44"
                  placeholder="Filter voter or nominee…"
                  value={auditSearch}
                  onChange={(e) => setAuditSearch(e.target.value)}
                />
              </div>
            </div>

            <div className="overflow-x-auto max-h-96 overflow-y-auto">
              <table className="w-full text-left border-collapse text-xs sm:text-sm">
                <thead className="bg-sun/50 font-mono text-[11px] uppercase border-b-2 border-ink sticky top-0">
                  <tr>
                    <th className="px-3.5 py-2">Voter (Who voted)</th>
                    <th className="px-3.5 py-2">Category</th>
                    <th className="px-3.5 py-2">Voted For (Winner Pick)</th>
                    <th className="px-3.5 py-2">Time</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-ink/10">
                  {filteredAuditVotes.map((v) => (
                    <tr key={v.id} className="hover:bg-paper/70">
                      <td className="px-3.5 py-2 font-bold">{nameOf(v.voterId, v.voterName)}</td>
                      <td className="px-3.5 py-2 font-mono text-xs">{v.categoryTitle || v.categoryId}</td>
                      <td className="px-3.5 py-2 font-extrabold text-cobalt">{nameOf(v.candidateId, v.candidateName)}</td>
                      <td className="px-3.5 py-2 font-mono text-[11px] text-mute">{fmtVoteTime(v.updatedAt)}</td>
                    </tr>
                  ))}
                  {filteredAuditVotes.length === 0 && (
                    <tr>
                      <td colSpan={4} className="px-4 py-6 text-center font-mono text-xs text-mute">
                        No individual votes recorded for {auditDay} matching current filters.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
