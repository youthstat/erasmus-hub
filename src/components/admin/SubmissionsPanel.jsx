import { useState } from 'react';
import { useApp } from '../../context/AppContext.jsx';
import { isHttp } from '../../utils/mission.js';
import ConfirmModal from '../modals/ConfirmModal.jsx';

function Proof({ s, onZoom }) {
  const hasPhoto = typeof s.proofPhoto === 'string' && s.proofPhoto.startsWith('data:image/');
  const hasLink = s.proofType === 'link' && isHttp(s.proofValue);
  const linkVal = hasLink ? s.proofValue : (isHttp(s.proofLink) ? s.proofLink : '');
  const noteVal = s.proofNote || (s.proofType === 'comment' ? s.proofValue : '');

  return (
    <div className="flex flex-col gap-1.5 mt-1">
      {linkVal && (
        <a href={linkVal} target="_blank" rel="noopener noreferrer" className="font-mono text-xs text-cobalt dark:text-[#7AA2FF] underline break-all">
          🔗 {linkVal}
        </a>
      )}
      {noteVal && (
        <p className="text-sm bg-paper border-2 border-ink/20 dark:border-line/20 rounded-lg px-3 py-2 whitespace-pre-line break-words">
          💬 {noteVal}
        </p>
      )}
      {hasPhoto && (
        <button
          type="button"
          onClick={() => onZoom?.(s.proofPhoto)}
          className="self-start border-2 border-ink rounded-lg overflow-hidden bg-paper hover:opacity-90 cursor-pointer"
          title="Zoom screenshot proof"
        >
          <img src={s.proofPhoto} alt="Proof screenshot" className="max-h-28 w-auto object-contain" />
        </button>
      )}
      {!linkVal && !noteVal && !hasPhoto && (
        <span className="font-mono text-xs text-mute">✔ confirmed by participant (no link or comment)</span>
      )}
    </div>
  );
}

export default function SubmissionsPanel() {
  const { submissions, approve, reject, clearSubmissions, openParticipant360 } = useApp();
  const [zoomPhoto, setZoomPhoto] = useState(null);
  const [confirmClearAll, setConfirmClearAll] = useState(false);
  const pending = submissions.filter((s) => s.status === 'pending');
  const done = submissions.filter((s) => s.status !== 'pending').slice(0, 10);
  return (
    <section className="box overflow-hidden">
      <div className="bg-sun text-ink border-b-[3px] border-ink px-4 py-3 font-mono font-bold uppercase flex flex-wrap items-center justify-between gap-2">
        <span>Mission &amp; Challenge submissions · {pending.length} waiting</span>
        <button className="tag bg-hot text-white disabled:opacity-40" disabled={!submissions.length}
          onClick={() => setConfirmClearAll(true)}>🗑 Clear all completions</button>
      </div>
      <div className="divide-y-2 divide-ink dark:divide-line/30">
        {pending.map((s) => (
          <div key={s.id} className="p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-1.5">
                {s.kind === 'mouse_challenge' && <span className="tag bg-[#5CE1E6] text-ink !text-[10px]">🐭 MOUSE CHALLENGE</span>}
                {s.kind === 'activity_challenge' && <span className="tag bg-[#DCD0FF] text-ink !text-[10px]">📅 ACTIVITY BONUS</span>}
                <span>
                  <button
                    type="button"
                    onClick={() => openParticipant360(s.userId)}
                    className="font-bold hover:underline cursor-pointer text-left"
                    title="Open 360° card"
                  >
                    {s.userName}
                  </button> completed <b>{s.missionTitle}</b>
                </span>
              </div>
              <div className="font-mono text-xs text-mute mt-0.5">
                +{s.points} PTS
              </div>
              <Proof s={s} onZoom={setZoomPhoto} />
            </div>
            <div className="flex gap-2">
              <button className="btn bg-hot text-white text-xs" onClick={() => reject(s.id)}>✕ Reject</button>
              <button className="btn bg-neon text-ink text-xs" onClick={() => approve(s)}>✓ Approve +{s.points}</button>
            </div>
          </div>
        ))}
        {pending.length === 0 && <p className="p-4 font-mono text-sm">Nothing to review.</p>}
        {done.map((s) => (
          <div key={s.id} className="p-3 text-sm flex justify-between gap-3 text-mute">
            <span className="min-w-0">
              <span>
                <button type="button" onClick={() => openParticipant360(s.userId)} className="font-bold hover:underline cursor-pointer">
                  {s.userName}
                </button> — {s.missionTitle}
              </span>
              <Proof s={s} onZoom={setZoomPhoto} />
            </span>
            <span className={`font-mono font-bold shrink-0 ${s.status === 'approved' ? 'text-[#007a33] dark:text-[#00E676]' : 'text-hot'}`}>{s.status === 'approved' ? '✓ APPROVED' : '✕ REJECTED'}</span>
          </div>
        ))}
      </div>

      {zoomPhoto && (
        <div
          className="fixed inset-0 z-50 bg-ink/80 flex items-center justify-center p-4"
          onClick={() => setZoomPhoto(null)}
        >
          <div className="max-w-2xl w-full bg-white dark:bg-[#1B1E26] border-[3px] border-ink rounded-2xl p-3 flex flex-col gap-2" onClick={(e) => e.stopPropagation()}>
            <img src={zoomPhoto} alt="Zoomed proof" className="w-full max-h-[75vh] object-contain rounded-xl" />
            <button type="button" className="btn bg-sun text-ink self-end text-xs" onClick={() => setZoomPhoto(null)}>Close</button>
          </div>
        </div>
      )}
      {confirmClearAll && (
        <ConfirmModal
          title="Clear all completions"
          message={`Clear ALL ${submissions.length} mission completions of everybody? Points already paid stay, and every mission can be done again.`}
          confirmLabel="Clear all"
          onCancel={() => setConfirmClearAll(false)}
          onConfirm={() => {
            setConfirmClearAll(false);
            clearSubmissions(null);
          }}
        />
      )}
    </section>
  );
}
