import { useEffect, useState } from 'react';
import { useApp } from '../../context/AppContext.jsx';
import { useOscar } from '../../hooks/useOscar.js';
import { saveOscarConfig, removeTeam, clearVotes, returnToEditing } from '../../firebase/oscar.js';
import { tally, TARGETS } from '../../utils/oscar.js';
import { OSCAR_QUESTIONS } from '../../config/settings.js';
import { exportOscarCsv } from '../../utils/csvExport.js';
import ConfirmModal from '../modals/ConfirmModal.jsx';

const STATUS = {
  draft: { label: 'HIDDEN', cls: 'bg-paper text-ink' },
  open: { label: 'OPEN', cls: 'bg-neon text-ink' },
  closed: { label: 'CLOSED', cls: 'bg-hot text-white' },
};

export default function OscarAdminPanel() {
  const { users, setError } = useApp();
  const { teams, config, questions, status, votes, nameOf } = useOscar();
  const [draft, setDraft] = useState(questions);
  const [dirty, setDirty] = useState(false);
  const [confirmState, setConfirmState] = useState(null);
  useEffect(() => { if (!dirty) setDraft(questions); }, [questions, dirty]);

  const run = async (fn) => { try { await fn(); } catch (e) { setError(e.message); } };
  const base = { status, intake: config.intake, expectedTeams: config.expectedTeams, questions };
  const setStatus = (s) => run(() => saveOscarConfig({ ...base, status: s }));
  const setIntake = (v) => run(() => saveOscarConfig({ ...base, intake: v }));
  const setExpected = (n) => run(() => saveOscarConfig({ ...base, expectedTeams: Math.max(0, Number(n) || 0) }));
  const wipeVotes = () => {
    if (!votes.length) return;
    setConfirmState({
      title: 'Clear all ballots',
      message: `Delete all ${votes.length} ballots? Everybody will be able to vote again. This cannot be undone.`,
      confirmLabel: 'Clear votes',
      onConfirm: () => run(() => clearVotes()),
    });
  };
  const saveQuestions = () => run(async () => { await saveOscarConfig({ ...base, questions: draft.filter((q) => q.title.trim()) }); setDirty(false); });
  const edit = (i, patch) => { setDraft((d) => d.map((q, k) => (k === i ? { ...q, ...patch } : q))); setDirty(true); };
  const move = (i, dir) => { setDraft((d) => { const n = [...d]; const j = i + dir; if (j < 0 || j >= n.length) return d; [n[i], n[j]] = [n[j], n[i]]; return n; }); setDirty(true); };
  const add = () => { setDraft((d) => [...d, { id: `q${Date.now().toString(36)}`, title: 'New question', text: '', target: 'film', required: true }]); setDirty(true); };
  const del = (i) => { setDraft((d) => d.filter((_, k) => k !== i)); setDirty(true); };
  const reset = () => {
    setConfirmState({
      title: 'Reset ballot questions',
      message: 'Replace all questions with the default template list?',
      confirmLabel: 'Replace with defaults',
      onConfirm: () => { setDraft(OSCAR_QUESTIONS); setDirty(true); },
    });
  };
  const delTeam = (t) => {
    setConfirmState({
      title: 'Remove film crew',
      message: `Remove the crew “${t.title}”? Its members become free.`,
      confirmLabel: 'Remove crew',
      onConfirm: () => run(() => removeTeam(t.id)),
    });
  };
  const backToEdit = (t) => {
    setConfirmState({
      title: 'Return crew to editing',
      message: `Return “${t.title}” to editing? It is removed from the ballot and the crew can change everything and send again.${status === 'open' ? ' The voting is open right now — existing votes for this crew stay in the results.' : ''}`,
      confirmLabel: 'Return to editing',
      danger: false,
      onConfirm: () => run(() => returnToEditing(t.id)),
    });
  };

  const results = tally(questions, teams, votes, nameOf);
  const st = STATUS[status] || STATUS.draft;
  const nominatedCount = teams.filter((t) => t.nominated).length;

  return (
    <section className="box overflow-hidden">
      <div className="bg-ink text-white border-b-[3px] border-ink px-3 py-2 sm:px-4 sm:py-2.5 font-mono font-bold uppercase flex flex-wrap items-center justify-between gap-2 text-[10.5px] sm:text-xs">
        <span className="truncate min-w-0">🏆 Oscar Night · {teams.length} crews · {nominatedCount} in voting</span>
        <span className={`tag text-ink !px-1.5 !py-0.5 !text-[9.5px] sm:!text-[11px] shrink-0 ${st.cls}`}>VOTING {st.label}</span>
      </div>

      {/* voting switch */}
      <div className="p-2.5 sm:p-4 border-b-[3px] border-ink flex flex-col gap-2">
        <div className="flex flex-wrap items-center justify-between gap-1.5">
          <span className="font-mono text-[10px] sm:text-xs font-extrabold uppercase text-mute">Voting phase</span>
          <span className="font-mono text-[10.5px] sm:text-xs font-bold">{votes.length} / {users.length} voted</span>
        </div>
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={() => setStatus('open')}
            className={`btn !px-2.5 !py-1.5 text-[10px] sm:text-xs transition ${
              status === 'open'
                ? 'bg-neon text-ink ring-2 ring-ink shadow-b4'
                : 'bg-white dark:bg-[#232732] text-ink/70 dark:text-fg/75 hover:bg-neon/30 !shadow-b2'
            }`}
          >
            {status === 'open' ? '✓ Voting Open' : '▶ Open voting'}
          </button>
          <button
            type="button"
            onClick={() => setStatus('closed')}
            className={`btn !px-2.5 !py-1.5 text-[10px] sm:text-xs transition ${
              status === 'closed'
                ? 'bg-hot text-white ring-2 ring-ink shadow-b4'
                : 'bg-white dark:bg-[#232732] text-ink/70 dark:text-fg/75 hover:bg-hot/20 !shadow-b2'
            }`}
          >
            {status === 'closed' ? '✓ Voting Closed' : '■ Close voting'}
          </button>
          <button
            type="button"
            onClick={() => setStatus('draft')}
            className={`btn !px-2.5 !py-1.5 text-[10px] sm:text-xs transition ${
              status === 'draft'
                ? 'bg-ink text-[#FFE200] ring-2 ring-ink shadow-b4'
                : 'bg-white dark:bg-[#232732] text-ink/70 dark:text-fg/75 hover:bg-paper !shadow-b2'
            }`}
          >
            {status === 'draft' ? '✓ Hidden (Prep)' : 'Hide (Prep)'}
          </button>
          <button
            type="button"
            className="btn bg-hot/15 text-hot border-hot !px-2.5 !py-1.5 text-[10px] sm:text-xs ml-auto disabled:opacity-40 !shadow-none"
            disabled={!votes.length}
            onClick={wipeVotes}
          >
            Clear votes
          </button>
        </div>
      </div>

      {/* crew intake */}
      <div className="p-2.5 sm:p-4 border-b-[3px] border-ink bg-paper flex flex-col gap-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="font-mono text-[10px] sm:text-xs font-extrabold uppercase mr-1">Crew intake:</span>
            <button
              type="button"
              onClick={() => setIntake('open')}
              className={`btn !px-2.5 !py-1 text-[10px] sm:text-xs transition ${
                config.intake !== 'closed'
                  ? 'bg-neon text-ink ring-2 ring-ink shadow-b4'
                  : 'bg-white dark:bg-[#232732] text-ink/70 dark:text-fg/75 hover:bg-neon/30 !shadow-b2'
              }`}
            >
              {config.intake !== 'closed' ? '✓ Open' : 'Open intake'}
            </button>
            <button
              type="button"
              onClick={() => setIntake('closed')}
              className={`btn !px-2.5 !py-1 text-[10px] sm:text-xs transition ${
                config.intake === 'closed'
                  ? 'bg-hot text-white ring-2 ring-ink shadow-b4'
                  : 'bg-white dark:bg-[#232732] text-ink/70 dark:text-fg/75 hover:bg-hot/20 !shadow-b2'
              }`}
            >
              {config.intake === 'closed' ? '✓ Closed' : 'Close intake'}
            </button>
          </div>
          <div className="flex items-center gap-2 font-mono text-[10.5px] sm:text-xs font-bold">
            <label className="flex items-center gap-1.5 uppercase">
              <span>Max crews</span>
              <input
                key={config.expectedTeams}
                type="number"
                min="0"
                className="input !py-1 !px-2 !text-xs !shadow-none w-16"
                defaultValue={config.expectedTeams}
                onBlur={(e) => Number(e.target.value) !== config.expectedTeams && setExpected(e.target.value)}
              />
            </label>
            <span className="text-mute">{nominatedCount}/{config.expectedTeams || '∞'}</span>
          </div>
        </div>
        <p className="font-mono text-[10px] sm:text-[11px] text-mute leading-snug">
          While Crew intake is Open (and voting is not Closed), participants can create, edit, and send their film crews. Close intake anytime to lock crew forms.
        </p>
      </div>

      {/* crews */}
      <div className="p-2.5 sm:p-4 border-b-[3px] border-ink">
        <h3 className="font-mono text-[10.5px] sm:text-xs font-extrabold uppercase mb-1.5">Crews</h3>
        <div className="flex flex-col divide-y-2 divide-ink/10 dark:divide-line/20">
          {teams.map((t) => (
            <div key={t.id} className="py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <b className="truncate">{t.title}</b>
                  <span className={`tag !text-[9px] !px-1.5 !py-0.5 ${t.nominated ? 'bg-neon text-ink' : 'bg-paper text-ink dark:text-fg'}`}>{t.nominated ? 'IN VOTING' : 'NOT SENT'}</span>
                </div>
                <div className="font-mono text-[10.5px] text-mute truncate">Dir: {nameOf(t.directorId)} · {(t.memberIds || []).map(nameOf).join(', ')}</div>
              </div>
              <span className="flex gap-1.5 shrink-0">
                {t.nominated && <button type="button" className="tag !text-[9.5px] bg-sun text-ink cursor-pointer" onClick={() => backToEdit(t)} title="Return to editing">↩ EDIT</button>}
                <button type="button" className="tag !text-[9.5px] bg-white dark:bg-[#232732] text-ink dark:text-fg cursor-pointer" onClick={() => delTeam(t)}>REMOVE</button>
              </span>
            </div>
          ))}
          {teams.length === 0 && <p className="font-mono text-xs text-mute">No crews yet.</p>}
        </div>
      </div>

      {/* questions */}
      <div className="p-2.5 sm:p-4 border-b-[3px] border-ink bg-paper flex flex-col gap-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-mono text-[10.5px] sm:text-xs font-extrabold uppercase">Ballot questions</h3>
          <div className="flex gap-1.5">
            <button type="button" className="tag !text-[9.5px] bg-white dark:bg-[#232732] text-ink dark:text-fg cursor-pointer" onClick={reset}>DEFAULTS</button>
            <button type="button" className="tag !text-[9.5px] bg-neon text-ink cursor-pointer" onClick={add}>+ ADD</button>
          </div>
        </div>
        {draft.map((q, i) => (
          <div key={q.id} className="border-2 sm:border-[3px] border-ink rounded-xl bg-white dark:bg-[#1B1E26] p-2 sm:p-2.5 grid grid-cols-1 md:grid-cols-12 gap-1.5 sm:gap-2 items-center">
            <input className="input !py-1.5 !px-2 !shadow-none md:col-span-4 !text-xs font-bold" value={q.title} onChange={(e) => edit(i, { title: e.target.value })} placeholder="Title" />
            <input className="input !py-1.5 !px-2 !shadow-none md:col-span-4 !text-xs" value={q.text || ''} onChange={(e) => edit(i, { text: e.target.value })} placeholder="Description" />
            <select className="input !py-1.5 !px-2 !shadow-none md:col-span-2 !text-[11px]" value={q.target} onChange={(e) => edit(i, { target: e.target.value })}>
              {TARGETS.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
            </select>
            <div className="md:col-span-2 flex items-center justify-between gap-2 font-mono text-[10.5px]">
              <label className="flex items-center gap-1"><input type="checkbox" className="accent-ink" checked={q.required !== false && q.target !== 'text'} disabled={q.target === 'text'} onChange={(e) => edit(i, { required: e.target.checked })} />req.</label>
              <span className="flex gap-1"><button type="button" className="tag !text-[9.5px] !px-1.5 bg-white dark:bg-[#232732] text-ink dark:text-fg" onClick={() => move(i, -1)}>↑</button><button type="button" className="tag !text-[9.5px] !px-1.5 bg-white dark:bg-[#232732] text-ink dark:text-fg" onClick={() => move(i, 1)}>↓</button><button type="button" className="tag !text-[9.5px] !px-1.5 bg-hot text-white" onClick={() => del(i)}>✕</button></span>
            </div>
          </div>
        ))}
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" className="btn bg-neon text-ink !px-3 !py-1.5 text-[11px] disabled:opacity-45" disabled={!dirty} onClick={saveQuestions}>Save questions</button>
          {dirty && <span className="font-mono text-[11px] font-bold text-hot">Unsaved changes</span>}
        </div>
      </div>

      {/* results */}
      <div className="p-2.5 sm:p-4 flex flex-col gap-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-mono text-[10.5px] sm:text-xs font-extrabold uppercase">Results (admin only) · {votes.length} ballots</h3>
          <button
            type="button"
            onClick={() => exportOscarCsv({ questions, teams, votes, users })}
            className="tag bg-sun text-ink !text-[10px] cursor-pointer whitespace-nowrap"
          >
            ⬇ Export Oscar CSV
          </button>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
          {results.map(({ q, total, rows, texts }) => (
            <div key={q.id} className="border-2 sm:border-[3px] border-ink rounded-xl overflow-hidden bg-white dark:bg-[#1B1E26]">
              <div className="bg-sun text-ink border-b-2 border-ink px-2.5 py-1.5 flex justify-between gap-2 font-mono text-[10.5px] sm:text-xs font-extrabold uppercase">
                <span className="truncate">{q.title}</span>
                <span className="shrink-0">{total} {q.target === 'text' ? 'ans' : 'votes'}</span>
              </div>
              <div className="p-2.5 flex flex-col gap-1.5">
                {q.target === 'text'
                  ? (texts.length ? texts.map((t, i) => <p key={i} className="text-[11px] border-l-2 border-ink pl-2">“{t}”</p>) : <p className="font-mono text-[10.5px] text-mute">No answers.</p>)
                  : rows.map((r, i) => (
                    <div key={r.id}>
                      <div className="flex justify-between gap-2 text-[11px] sm:text-xs leading-tight">
                        <span className="min-w-0 truncate">{i === 0 && r.count > 0 ? '🏆 ' : ''}<b>{r.label}</b> <span className="font-mono text-[10px] text-mute">· {r.sub}</span></span>
                        <span className="font-mono text-[10.5px] font-bold shrink-0">{r.pct}% · {r.count}</span>
                      </div>
                      <div className="h-2 border border-ink rounded bg-paper overflow-hidden mt-0.5">
                        <div className={`h-full ${i === 0 && r.count > 0 ? 'bg-neon' : 'bg-cobalt'}`} style={{ width: `${r.pct}%` }} />
                      </div>
                    </div>
                  ))}
                {q.target !== 'text' && rows.length === 0 && <p className="font-mono text-[10.5px] text-mute">Nobody was nominated.</p>}
              </div>
            </div>
          ))}
        </div>
      </div>
      {confirmState && (
        <ConfirmModal
          title={confirmState.title}
          message={confirmState.message}
          confirmLabel={confirmState.confirmLabel}
          danger={confirmState.danger !== false}
          onCancel={() => setConfirmState(null)}
          onConfirm={() => {
            const fn = confirmState.onConfirm;
            setConfirmState(null);
            fn?.();
          }}
        />
      )}
    </section>
  );
}
