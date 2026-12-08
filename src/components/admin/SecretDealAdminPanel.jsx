import { useState } from 'react';
import { useApp } from '../../context/AppContext.jsx';
import { DEAL_STICKERS } from '../../assets/deal_stickers/index.js';
import {
  SECRET_DEAL_MODES,
  SECRET_DEAL_STATUS,
  SECRET_DEAL_TIERS,
} from '../../firebase/secretDeal.js';

export default function SecretDealAdminPanel() {
  const {
    secretDeals,
    allSecretDealTasks,
    respondSecretDeal,
    reviewSecretDealProof,
    resolveSecretDealChallenge,
    saveSecretDealTask,
    deleteSecretDealTask,
    resetSecretDealTasksToSeed,
  } = useApp();

  // Per-deal draft inputs for organizer reply notes / price / settlement
  const [dealDrafts, setDealDrafts] = useState({});
  const [proofNotes, setProofNotes] = useState({});
  const [zoomPhoto, setZoomPhoto] = useState('');
  const [busyId, setBusyId] = useState('');
  const [msg, setMsg] = useState(null);

  // Task catalog editor state
  const [editId, setEditId] = useState(null);
  const [tier, setTier] = useState('creator');
  const [title, setTitle] = useState('');
  const [details, setDetails] = useState('');
  const [suggestedPts, setSuggestedPts] = useState(50);
  const [proofHint, setProofHint] = useState('');
  const [active, setActive] = useState(true);
  const [taskBusy, setTaskBusy] = useState(false);
  const [confirmDelId, setConfirmDelId] = useState(null);
  const [confirmReset, setConfirmReset] = useState(false);

  const pendingProposals = secretDeals.filter((d) => d.status === 'wait');
  const pendingProofs = secretDeals.filter((d) => d.status === 'proof_pending');
  const activeDares = secretDeals.filter((d) => d.mode === 'challenge' && d.status === 'deal');
  const activeDeals = secretDeals.filter((d) => d.mode !== 'challenge' && d.status === 'deal');
  const finishedDeals = secretDeals.filter((d) => ['done', 'no', 'fold', 'raised'].includes(d.status)).slice(0, 25);

  const getDraft = (d) => dealDrafts[d.id] || { reply: '', price: String(d.price ?? 50) };
  const setDraft = (id, patch) =>
    setDealDrafts((prev) => ({
      ...prev,
      [id]: { ...(prev[id] || {}), ...patch },
    }));

  const handleRespond = async (d, decision) => {
    setBusyId(d.id);
    setMsg(null);
    const draft = getDraft(d);
    try {
      await respondSecretDeal(d.id, {
        decision,
        reply: draft.reply || '',
        price: draft.price === '' ? d.price : Number(draft.price),
      });
      setMsg({
        kind: 'ok',
        text: decision === 'deal'
          ? `Approved ${d.userName}’s deal.`
          : decision === 'raised'
            ? `Sent counteroffer (${draft.price} PTS) to ${d.userName}.`
            : `Declined ${d.userName}’s deal.`,
      });
    } catch (err) {
      setMsg({ kind: 'err', text: err.message || 'Could not update deal.' });
    } finally {
      setBusyId('');
    }
  };

  const handleResolveDare = async (d, completedByOrganizer) => {
    setBusyId(d.id);
    setMsg(null);
    const note = proofNotes[d.id] ?? getDraft(d).reply ?? '';
    try {
      await resolveSecretDealChallenge(d.id, {
        completedByOrganizer,
        adminNote: note,
      });
      setMsg({
        kind: 'ok',
        text: completedByOrganizer
          ? `${d.targetOrganizer || 'Organizer'} completed dare — deducted −${(Number(d.price) || 0) * 3} PTS from ${d.userName}.`
          : `Dare not completed — awarded +${d.cardPts || 25} PTS to ${d.userName}!`,
      });
    } catch (err) {
      setMsg({ kind: 'err', text: err.message || 'Could not resolve dare.' });
    } finally {
      setBusyId('');
    }
  };

  const handleReviewProof = async (d, approved) => {
    setBusyId(d.id);
    setMsg(null);
    try {
      await reviewSecretDealProof(d.id, {
        approved,
        adminNote: proofNotes[d.id] || '',
      });
      setMsg({
        kind: 'ok',
        text: approved
          ? `Settled ${d.userName}’s deal & delivered your note!`
          : `Sent feedback note back to ${d.userName} for more details.`,
      });
    } catch (err) {
      setMsg({ kind: 'err', text: err.message || 'Could not review proof notes.' });
    } finally {
      setBusyId('');
    }
  };

  const resetTaskForm = () => {
    setEditId(null);
    setTier('creator');
    setTitle('');
    setDetails('');
    setSuggestedPts(50);
    setProofHint('');
    setActive(true);
  };

  const startEditTask = (t) => {
    setEditId(t.id);
    setTier(t.tier || 'creator');
    setTitle(t.title || '');
    setDetails(t.details || '');
    setSuggestedPts(Number(t.suggestedPts) || 50);
    setProofHint(t.proofHint || '');
    setActive(t.active !== false);
  };

  const submitTask = async (e) => {
    e.preventDefault();
    if (taskBusy) return;
    setTaskBusy(true);
    setMsg(null);
    try {
      await saveSecretDealTask(
        {
          tier,
          title,
          details,
          suggestedPts,
          proofHint,
          active,
        },
        editId,
      );
      setMsg({ kind: 'ok', text: editId ? 'Deal template updated!' : 'Deal template added!' });
      resetTaskForm();
    } catch (err) {
      setMsg({ kind: 'err', text: err.message || 'Could not save template.' });
    } finally {
      setTaskBusy(false);
    }
  };

  const handleResetDefaults = async () => {
    if (!confirmReset) {
      setConfirmReset(true);
      return;
    }
    setTaskBusy(true);
    setMsg(null);
    try {
      await resetSecretDealTasksToSeed();
      setConfirmReset(false);
      resetTaskForm();
      setMsg({ kind: 'ok', text: 'Default deal templates restored!' });
    } catch (err) {
      setMsg({ kind: 'err', text: err.message || 'Could not restore defaults.' });
    } finally {
      setTaskBusy(false);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      {/* Intro Banner */}
      <section className="box bg-[#1F172E] text-white p-4 flex flex-wrap items-center gap-3.5">
        <img src={DEAL_STICKERS.look} alt="" className="w-14 h-14 object-contain shrink-0" draggable={false} />
        <div className="flex-1 min-w-[200px]">
          <h3 className="font-extrabold uppercase text-base text-[#FFB703]">
            Rattie&apos;s Secret Deal · Admin Inbox
          </h3>
          <p className="text-xs text-white/85 mt-0.5">
            All participant deals, custom proposals, organizer dares (3× deduction vs card win), and completion proof notes arrive directly here in real time.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <span className="tag bg-sun text-ink">{pendingProposals.length} new proposals</span>
          <span className="tag bg-[#B89CFF] text-ink">{pendingProofs.length} proof notes</span>
          {activeDares.length > 0 && (
            <span className="tag bg-[#FF4B72] text-white">{activeDares.length} active dares</span>
          )}
        </div>
      </section>

      {msg && (
        <div className={`border-2 border-ink rounded-xl px-3.5 py-2 font-mono text-xs font-bold flex items-center justify-between gap-2 ${
          msg.kind === 'ok' ? 'bg-neon text-ink' : 'bg-hot text-white'
        }`}>
          <span>{msg.text}</span>
          <button type="button" onClick={() => setMsg(null)} className="tag bg-white text-ink !text-[10px]">✕</button>
        </div>
      )}

      {/* 1. NEW PROPOSALS & CUSTOM DEALS INBOX */}
      <section className="box overflow-hidden">
        <div className="bg-sun border-b-[3px] border-ink px-4 py-3 font-mono font-extrabold uppercase text-ink">
          Incoming Deal Proposals · {pendingProposals.length} waiting
        </div>
        <div className="divide-y-2 divide-ink bg-white">
          {pendingProposals.map((d) => {
            const draft = getDraft(d);
            const modeMeta = SECRET_DEAL_MODES[d.mode] || SECRET_DEAL_MODES.custom;
            const isDare = d.mode === 'challenge';
            return (
              <div key={d.id} className="p-4 flex flex-col gap-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <b className="text-sm">{d.userName}</b>
                    <span className={`tag !text-[10px] ${modeMeta.badgeCls}`}>{modeMeta.shortLabel}</span>
                    <span className="tag bg-[#1F172E] text-[#FFB703] !text-[10px]">
                      {d.cardName} {d.cardPts ? `(+${d.cardPts} PTS)` : ''}
                    </span>
                    {isDare && d.targetOrganizer && (
                      <span className="tag bg-white text-ink !text-[10px]">
                        Target: {d.targetOrganizer}
                      </span>
                    )}
                  </div>
                  <span className="tag bg-neon text-ink tabular-nums">
                    {isDare
                      ? `Offers ${d.price} PTS (3× = ${d.price * 3})`
                      : d.price > 0
                        ? `${d.pointsDirection === 'spend' ? '−' : '+'}${d.price} PTS`
                        : 'Barter / 0 PTS'}
                  </span>
                </div>

                <div className="grid sm:grid-cols-2 gap-2.5 text-xs">
                  {d.give && (
                    <div className="bg-paper border border-ink/25 rounded-lg p-2.5">
                      <div className="font-mono text-[10px] font-bold uppercase text-mute">
                        {isDare ? 'Participant offers' : 'Participant commits'}
                      </div>
                      <p className="mt-0.5 whitespace-pre-line break-words">{d.give}</p>
                    </div>
                  )}
                  {d.want && (
                    <div className="bg-paper border border-ink/25 rounded-lg p-2.5">
                      <div className="font-mono text-[10px] font-bold uppercase text-mute">
                        {isDare ? `Dare for ${d.targetOrganizer || 'Organizer'}` : 'Asked in return'}
                      </div>
                      <p className="mt-0.5 whitespace-pre-line break-words">{d.want}</p>
                    </div>
                  )}
                </div>

                {d.notes && (
                  <div className="bg-[#FFFBE6] border border-ink/30 rounded-lg p-2.5 text-xs">
                    <div className="font-mono text-[10px] font-bold uppercase text-mute">Participant Notes</div>
                    <p className="mt-0.5 whitespace-pre-line break-words">{d.notes}</p>
                  </div>
                )}

                <div className="grid sm:grid-cols-12 gap-2 items-end">
                  <div className="sm:col-span-6">
                    <label className="font-mono text-[10px] font-bold uppercase block mb-1">
                      Organizer Reply / Note to Participant
                    </label>
                    <input
                      type="text"
                      maxLength={500}
                      value={draft.reply}
                      onChange={(e) => setDraft(d.id, { reply: e.target.value })}
                      placeholder="Write a note or counter-terms for the participant..."
                      className="input shadow-none"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="font-mono text-[10px] font-bold uppercase block mb-1">Price PTS</label>
                    <input
                      type="number"
                      min={0}
                      max={500}
                      value={draft.price}
                      onChange={(e) => setDraft(d.id, { price: e.target.value })}
                      className="input shadow-none text-right tabular-nums"
                    />
                  </div>
                  <div className="sm:col-span-4 flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      disabled={busyId === d.id}
                      onClick={() => handleRespond(d, 'deal')}
                      className="btn bg-neon text-ink text-xs flex-1"
                    >
                      ✓ Approve
                    </button>
                    <button
                      type="button"
                      disabled={busyId === d.id}
                      onClick={() => handleRespond(d, 'raised')}
                      className="btn bg-[#FFB703] text-ink text-xs flex-1"
                    >
                      Counter
                    </button>
                    <button
                      type="button"
                      disabled={busyId === d.id}
                      onClick={() => handleRespond(d, 'no')}
                      className="btn bg-hot text-white text-xs"
                    >
                      ✕
                    </button>
                  </div>
                </div>

                {isDare && (
                  <div className="flex flex-wrap gap-2 pt-1 border-t border-ink/15">
                    <button
                      type="button"
                      disabled={busyId === d.id}
                      onClick={() => handleResolveDare(d, true)}
                      className="tag bg-ink text-white cursor-pointer"
                    >
                      ✓ {d.targetOrganizer || 'Organizer'} Did It Immediately (−{d.price * 3} PTS)
                    </button>
                    <button
                      type="button"
                      disabled={busyId === d.id}
                      onClick={() => handleResolveDare(d, false)}
                      className="tag bg-neon text-ink cursor-pointer"
                    >
                      ★ Organizer Refuses Dare (+{d.cardPts || 25} PTS to {d.userName})
                    </button>
                  </div>
                )}
              </div>
            );
          })}
          {pendingProposals.length === 0 && (
            <p className="p-4 font-mono text-xs text-mute">No new proposals waiting right now.</p>
          )}
        </div>
      </section>

      {/* 2. ACTIVE ORGANIZER DARES (3x vs CARD WIN) */}
      {activeDares.length > 0 && (
        <section className="box overflow-hidden">
          <div className="bg-[#FF4B72] text-white border-b-[3px] border-ink px-4 py-3 font-mono font-extrabold uppercase">
            Active Organizer Dares · {activeDares.length} in progress
          </div>
          <div className="divide-y-2 divide-ink bg-white">
            {activeDares.map((d) => (
              <div key={d.id} className="p-4 flex flex-col gap-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <b className="text-sm">{d.userName}</b>
                    <span className="tag bg-ink text-white !text-[10px]">
                      Target: {d.targetOrganizer || 'Organizer'}
                    </span>
                    <span className="tag bg-sun text-ink !text-[10px]">
                      Card: {d.cardName} (+{d.cardPts || 25} PTS)
                    </span>
                  </div>
                  <span className="font-mono text-xs font-extrabold tabular-nums">
                    Offer {d.price} PTS → 3× = −{d.price * 3} PTS
                  </span>
                </div>
                <p className="text-xs bg-paper border border-ink/25 rounded-lg p-2.5">
                  <b>Dare:</b> {d.want || d.notes}
                </p>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    maxLength={500}
                    value={proofNotes[d.id] || ''}
                    onChange={(e) => setProofNotes((prev) => ({ ...prev, [d.id]: e.target.value }))}
                    placeholder="Organizer note to participant..."
                    className="input shadow-none flex-1 text-xs"
                  />
                  <button
                    type="button"
                    disabled={busyId === d.id}
                    onClick={() => handleResolveDare(d, true)}
                    className="btn bg-hot text-white text-xs"
                  >
                    ✓ Completed (−{d.price * 3} PTS)
                  </button>
                  <button
                    type="button"
                    disabled={busyId === d.id}
                    onClick={() => handleResolveDare(d, false)}
                    className="btn bg-neon text-ink text-xs"
                  >
                    ★ Failed (+{d.cardPts || 25} PTS)
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 3. COMPLETION PROOF NOTES WAITING CONFIRMATION */}
      <section className="box overflow-hidden">
        <div className="bg-[#B89CFF] border-b-[3px] border-ink px-4 py-3 font-mono font-extrabold uppercase text-ink flex items-center justify-between">
          <span>Proof Notes Waiting Review · {pendingProofs.length}</span>
        </div>
        <div className="divide-y-2 divide-ink bg-white">
          {[...pendingProofs, ...activeDeals].map((d) => {
            const isSubmitted = d.status === 'proof_pending';
            return (
              <div key={d.id} className="p-4 flex flex-col md:flex-row gap-4 justify-between">
                <div className="flex flex-col sm:flex-row gap-3 min-w-0 flex-1">
                  {d.proofPhoto && (
                    <button
                      type="button"
                      onClick={() => setZoomPhoto(d.proofPhoto)}
                      className="shrink-0 border-[3px] border-ink rounded-xl overflow-hidden w-24 h-24 bg-paper hover:shadow-b4 cursor-pointer"
                    >
                      <img src={d.proofPhoto} alt="Attached proof" className="w-full h-full object-cover" />
                    </button>
                  )}
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <b className="text-sm">{d.userName}</b>
                      <span className={`tag !text-[10px] ${isSubmitted ? 'bg-[#B89CFF] text-ink' : 'bg-cobalt text-white'}`}>
                        {isSubmitted ? 'Proof Notes Ready' : 'Approved · In Progress'}
                      </span>
                      <span className="tag bg-[#FFB703] text-ink !text-[10px]">
                        {d.price > 0 ? `${d.pointsDirection === 'spend' ? '−' : '+'}${d.price} PTS` : 'Barter / 0 PTS'}
                      </span>
                    </div>
                    <div className="font-mono text-xs font-extrabold uppercase text-cobalt">
                      {d.taskTitle || 'Custom Deal'}
                    </div>
                    {d.give && (
                      <p className="text-xs bg-paper border border-ink/25 rounded-lg p-2 break-words">
                        <b>Terms:</b> {d.give}
                      </p>
                    )}
                    {d.proofNote && (
                      <p className="text-xs bg-[#FFFBE6] border border-ink/30 rounded-lg p-2.5 whitespace-pre-line break-words">
                        <b>Participant Proof Notes:</b> {d.proofNote}
                      </p>
                    )}
                    {d.proofLink && (
                      <a href={d.proofLink} target="_blank" rel="noopener noreferrer" className="block font-mono text-xs text-cobalt underline break-all">
                        {d.proofLink}
                      </a>
                    )}
                  </div>
                </div>

                <div className="flex flex-col gap-2 md:w-72 shrink-0">
                  <textarea
                    rows={2}
                    maxLength={500}
                    value={proofNotes[d.id] || ''}
                    onChange={(e) => setProofNotes((prev) => ({ ...prev, [d.id]: e.target.value }))}
                    placeholder="Organizer note to participant (optional)..."
                    className="input shadow-none text-xs font-sans"
                  />
                  <div className="flex gap-2">
                    {isSubmitted && (
                      <button
                        type="button"
                        disabled={busyId === d.id}
                        onClick={() => handleReviewProof(d, false)}
                        className="btn bg-hot text-white text-xs flex-1 disabled:opacity-50"
                      >
                        ↺ Ask Details
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={busyId === d.id}
                      onClick={() => handleReviewProof(d, true)}
                      className="btn bg-neon text-ink text-xs flex-1 disabled:opacity-50"
                    >
                      {d.price > 0
                        ? `✓ Confirm (${d.pointsDirection === 'spend' ? '−' : '+'}${d.price})`
                        : '✓ Mark Done'}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
          {pendingProofs.length === 0 && activeDeals.length === 0 && (
            <p className="p-4 font-mono text-xs text-mute">No proof notes or active agreements waiting right now.</p>
          )}
        </div>
      </section>

      {/* 4. QUICK-FILL DEAL TEMPLATES CATALOG */}
      <section className="box overflow-hidden">
        <div className="bg-[#1F172E] text-white border-b-[3px] border-ink px-4 py-3 font-mono font-extrabold uppercase flex flex-wrap items-center justify-between gap-2">
          <span>Optional Deal Idea Templates ({allSecretDealTasks.length})</span>
          <div className="flex items-center gap-2">
            {confirmReset && (
              <button type="button" onClick={() => setConfirmReset(false)} className="tag bg-white text-ink">
                Cancel
              </button>
            )}
            <button
              type="button"
              disabled={taskBusy}
              onClick={handleResetDefaults}
              className={`tag ${confirmReset ? 'bg-hot text-white' : 'bg-sun text-ink'}`}
            >
              {confirmReset ? 'Confirm restore defaults?' : '↻ Restore defaults'}
            </button>
          </div>
        </div>

        <div className="p-4 flex flex-col gap-4 bg-white">
          <form onSubmit={submitTask} className="border-2 border-ink rounded-xl bg-paper p-3.5 grid md:grid-cols-12 gap-3 items-end">
            <div className="md:col-span-3">
              <label className="font-mono text-xs font-bold uppercase block mb-1">Tier *</label>
              <select
                value={tier}
                onChange={(e) => setTier(e.target.value)}
                className="input shadow-none"
              >
                <option value="starter">Starter (15–35 PTS)</option>
                <option value="creator">Creator (40–75 PTS)</option>
                <option value="high">High Stakes (80–150 PTS)</option>
              </select>
            </div>
            <div className="md:col-span-5">
              <label className="font-mono text-xs font-bold uppercase block mb-1">
                {editId ? 'Edit Idea Title *' : 'Idea Title *'}
              </label>
              <input
                className="input shadow-none"
                required
                maxLength={90}
                placeholder="e.g. Film & Publish a Project Reel"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </div>
            <div className="md:col-span-2">
              <label className="font-mono text-xs font-bold uppercase block mb-1">Suggested PTS *</label>
              <input
                type="number"
                min={5}
                max={300}
                step={5}
                required
                className="input shadow-none tabular-nums"
                value={suggestedPts}
                onChange={(e) => setSuggestedPts(e.target.value)}
              />
            </div>
            <div className="md:col-span-2 flex items-center gap-2 pb-2">
              <label className="flex items-center gap-1.5 font-mono text-xs font-bold cursor-pointer">
                <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} />
                Active
              </label>
            </div>
            <div className="md:col-span-10">
              <label className="font-mono text-xs font-bold uppercase block mb-1">Description *</label>
              <input
                className="input shadow-none"
                required
                maxLength={360}
                placeholder="Suggested task or barter idea..."
                value={details}
                onChange={(e) => setDetails(e.target.value)}
              />
            </div>
            <div className="md:col-span-2 flex gap-1.5">
              {editId && (
                <button type="button" onClick={resetTaskForm} className="btn bg-white text-ink text-xs">
                  Cancel
                </button>
              )}
              <button type="submit" disabled={taskBusy} className="btn bg-neon text-ink text-xs flex-1 disabled:opacity-50">
                {taskBusy ? 'Saving…' : editId ? 'Save' : '+ Add'}
              </button>
            </div>
          </form>

          <div className="divide-y-2 divide-ink/15 border-t-2 border-ink/15">
            {allSecretDealTasks.map((t) => {
              const tierMeta = SECRET_DEAL_TIERS[t.tier] || SECRET_DEAL_TIERS.creator;
              return (
                <div key={t.id} className="py-3 flex flex-wrap items-start justify-between gap-3">
                  <div className={`min-w-0 flex-1 ${t.active === false ? 'opacity-50' : ''}`}>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className={`tag !text-[9px] ${tierMeta.badgeCls}`}>{t.tier}</span>
                      <span className="font-extrabold uppercase text-xs sm:text-sm">{t.title}</span>
                      <span className="tag bg-white text-ink !text-[10px] tabular-nums">{t.suggestedPts} PTS</span>
                      {t.active === false && <span className="tag bg-paper !text-[9px]">HIDDEN</span>}
                    </div>
                    <p className="text-xs text-mute mt-0.5">{t.details}</p>
                  </div>
                  <div className="flex flex-wrap gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => saveSecretDealTask({ ...t, active: t.active === false }, t.id)}
                      className="tag bg-white"
                    >
                      {t.active === false ? 'SHOW' : 'HIDE'}
                    </button>
                    <button type="button" onClick={() => startEditTask(t)} className="tag bg-sun">
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (confirmDelId === t.id) {
                          deleteSecretDealTask(t.id);
                          setConfirmDelId(null);
                        } else {
                          setConfirmDelId(t.id);
                        }
                      }}
                      className={`tag ${confirmDelId === t.id ? 'bg-ink text-white' : 'bg-hot text-white'}`}
                    >
                      {confirmDelId === t.id ? 'Confirm?' : '✕'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 5. RECENT DEALS LOG */}
      <section className="box overflow-hidden">
        <div className="bg-ink text-white border-b-[3px] border-ink px-4 py-2.5 font-mono text-xs font-extrabold uppercase">
          Recent Secret Deals ({finishedDeals.length})
        </div>
        <div className="divide-y-2 divide-ink/15 bg-white">
          {finishedDeals.map((d) => (
            <div key={d.id} className="p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="min-w-0 flex-1">
                <b>{d.userName}</b> · {d.mode === 'challenge' ? `Dare for ${d.targetOrganizer || 'Organizer'}` : (d.taskTitle || d.cardName)}
                {d.result && <div className="text-[11px] text-mute">{d.result}</div>}
                {d.adminNote && <div className="text-[11px] text-cobalt">Note: “{d.adminNote}”</div>}
              </div>
              <span className={`tag !text-[9px] shrink-0 ${
                d.lost ? 'bg-hot text-white' : d.status === 'done' ? 'bg-neon text-ink' : 'bg-paper text-ink'
              }`}>
                {d.status === 'done'
                  ? (d.finalDelta > 0 ? `+${d.finalDelta} PTS` : d.finalDelta < 0 ? `${d.finalDelta} PTS` : 'Done')
                  : (SECRET_DEAL_STATUS[d.status] || d.status)}
              </span>
            </div>
          ))}
          {finishedDeals.length === 0 && (
            <p className="p-4 font-mono text-xs text-mute">No finished deals yet.</p>
          )}
        </div>
      </section>

      {zoomPhoto && (
        <div className="fixed inset-0 z-[80] bg-ink/85 flex items-center justify-center p-4" onClick={() => setZoomPhoto('')}>
          <div className="relative max-w-2xl w-full bg-white border-4 border-ink rounded-2xl p-3 shadow-b8" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => setZoomPhoto('')}
              className="absolute right-3 top-3 w-8 h-8 border-2 border-ink bg-white font-bold cursor-pointer"
            >
              ✕
            </button>
            <img src={zoomPhoto} alt="Attached proof" className="w-full max-h-[80vh] object-contain rounded-lg" />
          </div>
        </div>
      )}
    </div>
  );
}
