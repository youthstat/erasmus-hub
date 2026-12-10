import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../../context/AppContext.jsx';
import { categoryColor, pointsBadgeColor } from '../../utils/categoryColor.js';
import { PROOF_TYPES } from '../../data/categories.js';
import { proofTypeOf, proofHintOf, normalizeUrl, deadlineText, isExpired } from '../../utils/mission.js';
import { coinsForPoints } from '../../firebase/wallet.js';
import ModalShell from './ModalShell.jsx';
import ConfirmModal from './ConfirmModal.jsx';

export default function MissionModal({ mission, returnToList = false }) {
  const {
    closeModal,
    openMissions,
    openThanks,
    openAccount,
    openEditor,
    deleteMission,
    submitMission,
    isAdmin,
    profile,
    statusFor,
    submissions,
    clearSubmissions,
  } = useApp();
  const navigate = useNavigate();
  const doneCount = isAdmin ? submissions.filter((s) => s.missionId === mission.id).length : 0;
  const status = profile ? statusFor(mission) : null;
  const expired = isExpired(mission);
  const blocked = status === 'pending' || status === 'approved' || expired;
  const type = proofTypeOf(mission);
  const hint = proofHintOf(mission);
  const coinReward = coinsForPoints(mission.points, mission.coins);

  const [link, setLink] = useState('');
  const [comment, setComment] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirmState, setConfirmState] = useState(null);

  const handleBack = () => {
    if (returnToList) openMissions();
    else closeModal();
  };

  const confirmMission = async () => {
    if (!profile) return openAccount(mission);
    let value = 'confirmed';
    if (type === 'link') {
      value = normalizeUrl(link);
      if (!value) return setErr('Paste a valid link, e.g. https://instagram.com/…');
    } else if (type === 'comment') {
      value = comment.trim();
      if (value.length < 3) return setErr('Write a short comment or proof.');
    }
    setBusy(true);
    setErr('');
    try {
      const res = await submitMission(mission, { type, value });
      if (res) {
        openThanks({
          instant: Boolean(mission.autoClaim || res.autoClaim),
          points: Number(mission.points) || 0,
          coins: Number(res.coins ?? coinReward) || 0,
          title: mission.title,
        });
      } else {
        setErr('Could not submit mission. Please try again.');
      }
    } finally {
      setBusy(false);
    }
  };

  const doneBtnLabel = (() => {
    if (busy) return 'Sending…';
    if (status === 'approved') return '✓ Done';
    if (status === 'pending') return '⏳ Under review';
    if (expired) return 'Closed';
    if (type === 'confirm') return '✓ Done';
    return '✓ Send proof & Done';
  })();

  return (
    <ModalShell title="Mission briefing" onClose={closeModal} maxW="max-w-3xl">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b-2 border-ink dark:border-line">
        <div className="flex flex-wrap items-center gap-1.5 min-w-0">
          <span className={`tag shadow-b2 !px-2 !py-0.5 !text-[10px] sm:!text-xs ${categoryColor(mission.category)}`}>{mission.category}</span>
          <span className={`tag shadow-b2 !px-2 !py-0.5 !text-[10px] sm:!text-xs whitespace-nowrap ${pointsBadgeColor(mission.category, 'bg-sun')}`}>+{mission.points} PTS</span>
          {coinReward > 0 && (
            <span className="tag shadow-b2 !px-2 !py-0.5 !text-[10px] sm:!text-xs whitespace-nowrap bg-[#DCD0FF] text-ink">
              +{coinReward} Coins
            </span>
          )}
        </div>
        <span className={`font-mono text-xs font-bold ${expired ? 'text-hot' : 'text-[#4b4731] dark:text-mute'}`}>
          {mission.recurrence}{deadlineText(mission) && ` // ${expired ? 'CLOSED' : 'UNTIL'} ${deadlineText(mission)}`}
        </span>
      </div>

      <h2 className="text-lg sm:text-xl font-bold uppercase leading-tight">{mission.title}</h2>

      <div className="p-3.5 sm:p-4 bg-[#f6f3f2] dark:bg-[#232732] border-[3px] border-ink dark:border-line rounded-xl shadow-b4 flex flex-col gap-2.5">
        <div>
          <div className="font-mono text-[11px] font-bold uppercase mb-1">What to do</div>
          <p className="text-xs sm:text-sm leading-relaxed whitespace-pre-line">{mission.details}</p>
        </div>
        {mission.tabPath && (
          <button
            type="button"
            onClick={() => {
              closeModal();
              navigate(mission.tabPath);
            }}
            className="btn bg-neon text-ink self-start !px-3 !py-1.5 text-xs"
          >
            Open {mission.tabLabel || 'tab'} →
          </button>
        )}
      </div>

      <div className="p-3 sm:p-3.5 bg-sun text-ink border-[3px] border-ink rounded-xl shadow-b4 flex flex-col gap-2">
        <div>
          <div className="font-mono text-xs font-extrabold uppercase">Required proof: {PROOF_TYPES[type].short}</div>
          {hint && <p className="text-xs font-medium mt-0.5">{hint}</p>}
          <p className="font-mono text-[11px] font-bold text-[#4b4731] mt-0.5">
            {mission.autoClaim
              ? `Instant reward: tap Done to collect +${mission.points} PTS${coinReward > 0 ? ` and +${coinReward} Outfit Coins for mouse costumes in the Wardrobe` : ''}.`
              : `Submit your proof below — moderators review it and credit +${mission.points} PTS${coinReward > 0 ? ` and +${coinReward} Outfit Coins` : ''}.`}
          </p>
        </div>

        {!blocked && type === 'link' && (
          <input
            className="input !py-2 text-xs sm:text-sm bg-white dark:bg-[#14171F] dark:text-fg"
            placeholder="Paste proof link (https://…)"
            value={link}
            onChange={(e) => { setLink(e.target.value); setErr(''); }}
          />
        )}
        {!blocked && type === 'comment' && (
          <textarea
            className="input !py-2 text-xs sm:text-sm bg-white dark:bg-[#14171F] dark:text-fg"
            rows={3}
            placeholder="Write your short proof or answer…"
            value={comment}
            onChange={(e) => { setComment(e.target.value); setErr(''); }}
          />
        )}
        {err && <p className="font-mono text-xs font-bold text-hot">{err}</p>}
        {!profile && <p className="font-mono text-[11px] text-ink/75">Sign in first when you tap Done.</p>}
      </div>

      {status && (
        <p className="font-mono text-xs font-bold">
          {status === 'pending' && '⏳ Proof submitted — waiting for moderator review.'}
          {status === 'approved' && '✓ Mission done! Points credited.'}
          {status === 'rejected' && '✕ Rejected by moderator. You can update proof and submit again.'}
        </p>
      )}
      {expired && <p className="font-mono text-xs font-bold text-hot">The deadline has passed.</p>}

      {isAdmin && (
        <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl border-2 border-ink dark:border-line bg-paper">
          <span className="font-mono text-[10px] font-extrabold uppercase text-mute">Organizer controls</span>
          <div className="flex flex-wrap gap-2">
            {doneCount > 0 && (
              <button
                type="button"
                className="btn bg-white dark:bg-[#232732] dark:text-fg !px-2.5 !py-1 text-[11px]"
                onClick={() => setConfirmState({
                  title: 'Clear completions',
                  message: `Clear everyone who completed this mission (${doneCount})? Points already paid stay.`,
                  confirmLabel: 'Clear done',
                  onConfirm: () => clearSubmissions(mission.id),
                })}
              >
                Clear done ({doneCount})
              </button>
            )}
            <button
              type="button"
              className="btn bg-hot text-white !px-2.5 !py-1 text-[11px]"
              onClick={() => setConfirmState({
                title: 'Delete mission',
                message: `Delete "${mission.title}"?`,
                confirmLabel: 'Delete',
                onConfirm: () => {
                  deleteMission(mission.id);
                  closeModal();
                },
              })}
            >
              Delete
            </button>
            <button
              type="button"
              className="btn bg-sun text-ink !px-2.5 !py-1 text-[11px]"
              onClick={() => openEditor(mission)}
            >
              Edit
            </button>
          </div>
        </div>
      )}

      <div className="grid grid-cols-2 gap-2.5 pt-2 border-t-2 border-ink dark:border-line">
        <button type="button" className="btn bg-white dark:bg-[#232732] text-ink dark:text-fg !py-2 text-xs sm:text-sm" onClick={handleBack}>
          ← Back
        </button>
        <button
          type="button"
          className="btn bg-neon text-ink !py-2 text-xs sm:text-sm disabled:opacity-45"
          disabled={blocked || busy}
          onClick={confirmMission}
        >
          {doneBtnLabel}
        </button>
      </div>
      {confirmState && (
        <ConfirmModal
          title={confirmState.title}
          message={confirmState.message}
          confirmLabel={confirmState.confirmLabel}
          zClass="z-[70]"
          onCancel={() => setConfirmState(null)}
          onConfirm={() => {
            const fn = confirmState.onConfirm;
            setConfirmState(null);
            fn?.();
          }}
        />
      )}
    </ModalShell>
  );
}
