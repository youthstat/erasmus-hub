import { useState } from 'react';
import { useApp } from '../../context/AppContext.jsx';
import { formatScore } from '../../utils/format.js';
import { MOUSE_CHALLENGE_PTS } from '../../firebase/mouseChallenges.js';

import { HEIST_DAILY_CAP } from '../../firebase/rattie.js';

export default function HeistAdminPanel() {
  const {
    users,
    allHeistTasks,
    stealRequests,
    saveHeistTask,
    deleteHeistTask,
    seedHeistTasks,
    approveStealRequest,
    rejectStealRequest,
    mouseChallengesConfig,
    saveMouseChallengeTask,
    deleteMouseChallengeTask,
    resetMouseChallengesToSeed,
  } = useApp();

  const [title, setTitle] = useState('');
  const [details, setDetails] = useState('');
  const [zoomPhoto, setZoomPhoto] = useState(null);
  const [confirmHeistId, setConfirmHeistId] = useState(null);

  const dailyCap = HEIST_DAILY_CAP;

  // Mouse Challenge box editor state
  const [mcEditId, setMcEditId] = useState(null);
  const [mcTitle, setMcTitle] = useState('');
  const [mcDetails, setMcDetails] = useState('');
  const [mcProofHint, setMcProofHint] = useState('');
  const [mcNeedsDrive, setMcNeedsDrive] = useState(true);
  const [mcActive, setMcActive] = useState(true);
  const [mcBusy, setMcBusy] = useState(false);
  const [mcMsg, setMcMsg] = useState(null);
  const [confirmMcId, setConfirmMcId] = useState(null);
  const [confirmResetMc, setConfirmResetMc] = useState(false);

  const pending = stealRequests.filter((r) => r.status === 'pending');
  const done = stealRequests.filter((r) => r.status !== 'pending').slice(0, 12);
  const scoreOf = (id) => users.find((u) => u.id === id)?.score ?? 0;

  const mcTasks = Array.isArray(mouseChallengesConfig?.tasks) ? mouseChallengesConfig.tasks : [];
  const mcRewardPts = Number(mouseChallengesConfig?.rewardPts) || MOUSE_CHALLENGE_PTS;
  const mcMaxDraws = Number(mouseChallengesConfig?.dailyMaxDraws) || 3;

  const addTask = async (e) => {
    e.preventDefault();
    if (!title.trim()) return;
    await saveHeistTask({
      title: title.trim(),
      details: details.trim(),
      active: true,
    });
    setTitle('');
    setDetails('');
  };

  const resetMcForm = () => {
    setMcEditId(null);
    setMcTitle('');
    setMcDetails('');
    setMcProofHint('');
    setMcNeedsDrive(true);
    setMcActive(true);
  };

  const startEditMc = (t) => {
    setMcEditId(t.id);
    setMcTitle(t.title || '');
    setMcDetails(t.details || '');
    setMcProofHint(t.proofHint || '');
    setMcNeedsDrive(t.needsDrive !== false);
    setMcActive(t.active !== false);
    setMcMsg(null);
  };

  const submitMcTask = async (e) => {
    e.preventDefault();
    setMcMsg(null);
    setMcBusy(true);
    try {
      await saveMouseChallengeTask(
        {
          title: mcTitle,
          details: mcDetails,
          proofHint: mcProofHint || 'Google Drive or social link',
          needsDrive: mcNeedsDrive,
          active: mcActive,
        },
        mcEditId,
      );
      setMcMsg({ kind: 'ok', text: mcEditId ? 'Mouse challenge updated.' : 'Mouse challenge added to the box!' });
      resetMcForm();
    } catch (err) {
      setMcMsg({ kind: 'err', text: err.message || 'Could not save Mouse challenge.' });
    } finally {
      setMcBusy(false);
    }
  };

  const handleResetMc = async () => {
    if (!confirmResetMc) {
      setConfirmResetMc(true);
      return;
    }
    setMcBusy(true);
    setMcMsg(null);
    try {
      await resetMouseChallengesToSeed();
      resetMcForm();
      setConfirmResetMc(false);
      setMcMsg({ kind: 'ok', text: 'Default Mouse Challenge box restored!' });
    } catch (err) {
      setMcMsg({ kind: 'err', text: err.message || 'Could not restore defaults.' });
    } finally {
      setMcBusy(false);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      {/* 0. Heist Stealing Rules */}
      <section className="box overflow-hidden bg-white dark:bg-[#1B1E26]">
        <div className="border-b-[3px] border-ink dark:border-line px-4 py-3 bg-ink dark:bg-[#0D0F14] text-white font-mono font-bold uppercase text-xs sm:text-sm">
          Rattie Heist Cap · Max {dailyCap} PTS/day per participant
        </div>
        <div className="p-3.5 sm:p-4 bg-paper text-xs sm:text-sm">
          Participants complete any heist task below, attach photo proof, and can steal up to <b>{dailyCap} PTS per day total</b> — from one rival or split a little across several participants.
        </div>
      </section>

      {/* 1. Pending steal approvals */}
      <section className="box overflow-hidden">
        <div className="bg-hot text-white border-b-[3px] border-ink px-4 py-3 font-mono font-bold uppercase flex flex-wrap justify-between gap-2">
          <span>Rattie Patty heist requests · {pending.length} waiting</span>
        </div>
        <div className="divide-y-2 divide-ink dark:divide-line/30">
          {pending.map((r) => {
            const targets = Array.isArray(r.targets) && r.targets.length > 0
              ? r.targets
              : [{ victimId: r.victimId, victimName: r.victimName, amount: r.amount }];
            return (
              <div key={r.id} className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="flex flex-col sm:flex-row gap-3 min-w-0 flex-1">
                  {r.photo && (
                    <button type="button" onClick={() => setZoomPhoto(r.photo)}
                      className="shrink-0 border-[3px] border-ink rounded-lg overflow-hidden w-28 h-28 bg-paper hover:shadow-b4">
                      <img src={r.photo} alt="Heist proof" className="w-full h-full object-cover" />
                    </button>
                  )}
                  <div className="min-w-0 flex-1 flex flex-col gap-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <b>{r.thiefName}</b>
                      <span className="font-mono text-xs text-mute">wants to steal</span>
                      <span className="tag bg-hot text-white">{r.amount} PTS</span>
                      {targets.length === 1 ? (
                        <>
                          <span className="font-mono text-xs text-mute">from</span>
                          <b>{targets[0].victimName}</b>
                          <span className="font-mono text-xs text-mute">(has {formatScore(scoreOf(targets[0].victimId))} PTS)</span>
                        </>
                      ) : (
                        <span className="font-mono text-xs text-mute">split across {targets.length} participants:</span>
                      )}
                    </div>
                    {targets.length > 1 && (
                      <div className="flex flex-wrap gap-1.5 my-0.5">
                        {targets.map((t, idx) => (
                          <span key={`${t.victimId}-${idx}`} className="tag bg-paper text-ink dark:text-fg !text-[10px]">
                            {t.victimName}: -{t.amount} PTS (has {formatScore(scoreOf(t.victimId))})
                          </span>
                        ))}
                      </div>
                    )}
                    <div className="font-mono text-xs font-bold text-cobalt dark:text-[#7AA2FF] uppercase">
                      Task: {r.taskTitle}
                    </div>
                    <p className="text-sm bg-paper border-2 border-ink/20 dark:border-line/30 rounded-lg px-3 py-2 whitespace-pre-line break-words">
                      {r.description}
                    </p>
                    {r.comment && (
                      <p className="text-xs font-bold bg-sun/35 dark:bg-sun/20 border-2 border-ink/30 rounded-lg px-3 py-1.5 whitespace-pre-line break-words">
                        💬 Note to target(s): “{r.comment}”
                      </p>
                    )}
                  </div>
                </div>
                <div className="flex gap-2 shrink-0">
                  <button className="btn bg-hot text-white text-xs" onClick={() => rejectStealRequest(r.id)}>✕ Reject</button>
                  <button className="btn bg-neon text-ink text-xs" onClick={() => approveStealRequest(r)}>✓ Approve heist</button>
                </div>
              </div>
            );
          })}
          {pending.length === 0 && <p className="p-4 font-mono text-sm">No heist requests waiting for approval.</p>}
          {done.map((r) => {
            const doneTargets = Array.isArray(r.grantedTargets) && r.grantedTargets.length > 0
              ? r.grantedTargets
              : (Array.isArray(r.targets) && r.targets.length > 0 ? r.targets : null);
            const targetSummary = doneTargets
              ? doneTargets.map((t) => `${t.victimName} (-${t.amount})`).join(', ')
              : r.victimName;
            return (
              <div key={r.id} className="p-3 text-sm flex flex-wrap justify-between gap-3 text-mute">
                <span className="min-w-0">
                  <b>{r.thiefName}</b> {r.status === 'approved' ? 'stole' : 'tried to steal'} <b>{r.grantedAmount ?? r.amount} PTS</b> from <b>{targetSummary}</b> · {r.taskTitle}
                  {r.comment && <span className="ml-2 italic">· “{r.comment}”</span>}
                </span>
                <span className={`font-mono font-bold shrink-0 ${r.status === 'approved' ? 'text-[#007a33] dark:text-[#7CFC00]' : 'text-hot'}`}>
                  {r.status === 'approved' ? '✓ APPROVED' : '✕ REJECTED'}
                </span>
              </div>
            );
          })}
        </div>
      </section>

      {/* 2. Heist tasks written by admin */}
      <section className="box overflow-hidden">
        <div className="bg-sun text-ink border-b-[3px] border-ink px-4 py-3 font-mono font-bold uppercase flex flex-wrap items-center justify-between gap-2">
          <span>Heist tasks (participants complete one to steal points) · {allHeistTasks.length}</span>
          {allHeistTasks.length === 0 && (
            <button className="tag bg-white text-ink" onClick={seedHeistTasks}>+ Load demo heist tasks</button>
          )}
        </div>
        <div className="p-4 flex flex-col gap-4">
          <form onSubmit={addTask} className="grid md:grid-cols-12 gap-3 items-end">
            <div className="md:col-span-4">
              <label className="font-mono text-xs font-bold uppercase block mb-1">Task title *</label>
              <input className="input shadow-none" required maxLength={80} placeholder="e.g. Secret Selfie Challenge"
                value={title} onChange={(e) => setTitle(e.target.value)} />
            </div>
            <div className="md:col-span-6">
              <label className="font-mono text-xs font-bold uppercase block mb-1">Instructions for participant</label>
              <input className="input shadow-none" maxLength={240} placeholder="What exactly must they do and show in the photo?"
                value={details} onChange={(e) => setDetails(e.target.value)} />
            </div>
            <div className="md:col-span-2">
              <button type="submit" className="btn bg-neon text-ink w-full text-xs">+ Add task</button>
            </div>
          </form>

          <div className="divide-y-2 divide-ink/15 dark:divide-line/20 border-t-2 border-ink/15 dark:border-line/20">
            {allHeistTasks.map((t) => (
              <div key={t.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
                <div className={`min-w-0 flex-1 ${t.active === false ? 'opacity-50' : ''}`}>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-bold uppercase">{t.title}</span>
                    {t.active === false && <span className="tag bg-paper text-ink dark:text-fg">HIDDEN</span>}
                  </div>
                  {t.details && <div className="text-sm text-mute mt-0.5">{t.details}</div>}
                </div>
                <div className="flex flex-wrap gap-1.5 shrink-0">
                  <button className="tag bg-white dark:bg-[#232732] text-ink dark:text-fg" onClick={() => saveHeistTask({ active: t.active === false }, t.id)}>
                    {t.active === false ? 'SHOW' : 'HIDE'}
                  </button>
                  <button
                    type="button"
                    className={`tag ${confirmHeistId === t.id ? 'bg-ink text-white' : 'bg-hot text-white'}`}
                    onClick={() => {
                      if (confirmHeistId === t.id) {
                        deleteHeistTask(t.id);
                        setConfirmHeistId(null);
                      } else {
                        setConfirmHeistId(t.id);
                      }
                    }}
                  >
                    {confirmHeistId === t.id ? 'Confirm?' : '✕'}
                  </button>
                </div>
              </div>
            ))}
            {allHeistTasks.length === 0 && (
              <p className="py-3 font-mono text-sm text-mute">No heist tasks yet. Add one above or load demo tasks.</p>
            )}
          </div>
        </div>
      </section>

      {/* 3. Rattie Daily Mouse Challenges Pool */}
      <section className="box overflow-hidden">
        <div className="bg-[#5CE1E6] text-ink border-b-[3px] border-ink px-4 py-3 font-mono font-bold uppercase flex flex-wrap items-center justify-between gap-2">
          <span>🐭 Rattie Daily Mouse Challenges Pool (+{mcRewardPts} PTS · {mcMaxDraws}/day) · {mcTasks.length}</span>
          <div className="flex items-center gap-2">
            {confirmResetMc && (
              <button type="button" className="tag bg-white text-ink" onClick={() => setConfirmResetMc(false)}>
                Cancel
              </button>
            )}
            <button
              type="button"
              disabled={mcBusy}
              className={`tag ${confirmResetMc ? 'bg-hot text-white' : 'bg-white text-ink'}`}
              onClick={handleResetMc}
            >
              {confirmResetMc ? 'Confirm restore defaults?' : '↻ Restore default box tasks'}
            </button>
          </div>
        </div>
        <div className="p-4 flex flex-col gap-4">
          <p className="font-mono text-xs text-mute">
            Participants draw 1 random task per day from this shared box inside Rattie Patty, never repeat challenges they already completed, and send media/Drive proof to <b>Submissions</b>.
          </p>

          <form onSubmit={submitMcTask} className="border-2 border-ink rounded-xl bg-paper p-3.5 grid md:grid-cols-12 gap-3 items-end">
            <div className="md:col-span-4">
              <label className="font-mono text-xs font-bold uppercase block mb-1">
                {mcEditId ? 'Edit challenge title *' : 'Challenge title *'}
              </label>
              <input
                className="input shadow-none"
                required
                maxLength={90}
                placeholder="e.g. Morning Energizer Reel"
                value={mcTitle}
                onChange={(e) => setMcTitle(e.target.value)}
              />
            </div>
            <div className="md:col-span-8">
              <label className="font-mono text-xs font-bold uppercase block mb-1">Instructions *</label>
              <input
                className="input shadow-none"
                required
                maxLength={400}
                placeholder="e.g. Film a 15s Story of the energizer and upload to Google Drive..."
                value={mcDetails}
                onChange={(e) => setMcDetails(e.target.value)}
              />
            </div>
            <div className="md:col-span-5">
              <label className="font-mono text-xs font-bold uppercase block mb-1">Proof hint</label>
              <input
                className="input shadow-none"
                maxLength={140}
                placeholder="Google Drive or social post link"
                value={mcProofHint}
                onChange={(e) => setMcProofHint(e.target.value)}
              />
            </div>
            <div className="md:col-span-4 flex flex-wrap items-center gap-4 pb-1.5">
              <label className="flex items-center gap-1.5 font-mono text-xs font-bold cursor-pointer">
                <input
                  type="checkbox"
                  checked={mcNeedsDrive}
                  onChange={(e) => setMcNeedsDrive(e.target.checked)}
                />
                Show Drive link
              </label>
              <label className="flex items-center gap-1.5 font-mono text-xs font-bold cursor-pointer">
                <input
                  type="checkbox"
                  checked={mcActive}
                  onChange={(e) => setMcActive(e.target.checked)}
                />
                Active
              </label>
            </div>
            <div className="md:col-span-3 flex gap-2">
              {mcEditId && (
                <button type="button" onClick={resetMcForm} className="btn bg-white dark:bg-[#232732] text-ink dark:text-fg text-xs">
                  Cancel
                </button>
              )}
              <button type="submit" disabled={mcBusy} className="btn bg-neon text-ink text-xs flex-1 disabled:opacity-50">
                {mcBusy ? 'Saving…' : mcEditId ? '✓ Save changes' : '+ Add to box'}
              </button>
            </div>
          </form>

          {mcMsg && (
            <p className={`font-mono text-xs font-bold ${mcMsg.kind === 'ok' ? 'text-[#007a33] dark:text-[#7CFC00]' : 'text-hot'}`}>
              {mcMsg.text}
            </p>
          )}

          <div className="divide-y-2 divide-ink/15 dark:divide-line/20 border-t-2 border-ink/15 dark:border-line/20">
            {mcTasks.map((t) => (
              <div key={t.id} className="py-3 flex flex-wrap items-start justify-between gap-3">
                <div className={`min-w-0 flex-1 ${t.active === false ? 'opacity-50' : ''}`}>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-bold uppercase">{t.title}</span>
                    {t.active === false && <span className="tag bg-paper text-ink dark:text-fg text-[10px]">HIDDEN</span>}
                    {t.needsDrive !== false && <span className="tag bg-[#E7FCFD] text-ink text-[10px]">Drive link</span>}
                  </div>
                  {t.details && <div className="text-sm text-mute mt-0.5">{t.details}</div>}
                  {t.proofHint && (
                    <div className="font-mono text-[11px] text-cobalt dark:text-[#7AA2FF] mt-0.5">Proof hint: {t.proofHint}</div>
                  )}
                </div>
                <div className="flex flex-wrap gap-1.5 shrink-0">
                  <button
                    type="button"
                    disabled={mcBusy}
                    className="tag bg-white dark:bg-[#232732] text-ink dark:text-fg"
                    onClick={() => saveMouseChallengeTask({ ...t, active: t.active === false }, t.id)}
                  >
                    {t.active === false ? 'SHOW' : 'HIDE'}
                  </button>
                  <button
                    type="button"
                    disabled={mcBusy}
                    className="tag bg-sun text-ink"
                    onClick={() => startEditMc(t)}
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    disabled={mcBusy}
                    className={`tag ${confirmMcId === t.id ? 'bg-ink text-white' : 'bg-hot text-white'}`}
                    onClick={() => {
                      if (confirmMcId === t.id) {
                        deleteMouseChallengeTask(t.id);
                        setConfirmMcId(null);
                      } else {
                        setConfirmMcId(t.id);
                      }
                    }}
                  >
                    {confirmMcId === t.id ? 'Confirm?' : '✕'}
                  </button>
                </div>
              </div>
            ))}
            {mcTasks.length === 0 && (
              <p className="py-3 font-mono text-sm text-mute">
                No Mouse Challenges in the box yet. Add one above or restore the defaults.
              </p>
            )}
          </div>
        </div>
      </section>

      {zoomPhoto && (
        <div className="fixed inset-0 z-[80] bg-ink/85 flex items-center justify-center p-4" onClick={() => setZoomPhoto(null)}>
          <div className="relative max-w-2xl w-full bg-white dark:bg-[#1B1E26] border-4 border-ink rounded-2xl p-3 shadow-b8" onClick={(e) => e.stopPropagation()}>
            <button onClick={() => setZoomPhoto(null)} className="absolute right-3 top-3 w-8 h-8 border-2 border-ink bg-white dark:bg-[#232732] text-ink dark:text-fg font-bold">✕</button>
            <img src={zoomPhoto} alt="Heist proof full size" className="w-full max-h-[80vh] object-contain rounded-lg" />
          </div>
        </div>
      )}
    </div>
  );
}
