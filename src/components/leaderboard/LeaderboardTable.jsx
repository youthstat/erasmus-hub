import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useApp } from '../../context/AppContext.jsx';
import { countryOf } from '../../hooks/useGame.js';
import { formatScore } from '../../utils/format.js';
import PointsDelta from '../ui/PointsDelta.jsx';
import RattieBadge from '../ui/RattieBadge.jsx';
import MouseAvatar from '../ui/MouseAvatar.jsx';
import ModalShell from '../modals/ModalShell.jsx';
import ConfirmModal from '../modals/ConfirmModal.jsx';
import podium7 from '../../assets/podium_mouse/podium_7.webp';
import { MOUSE_STICKERS } from '../../assets/mouse_stickers/index.js';
import { exportLeaderboardCsv } from '../../utils/csvExport.js';

const PRIVACY_OPTIONS = [
  {
    id: 'none',
    title: 'Visible to everyone',
    desc: 'Your name, mouse avatar, and points appear normally in the rankings.',
  },
  {
    id: 'points',
    title: 'Hide points only (XXXXX)',
    desc: 'Other participants see your name, while your point total is shown as XXXXX.',
  },
  {
    id: 'row',
    title: 'Hide entire row (XXXXX)',
    desc: 'Your name and points show as XXXXX with an anonymous mouse avatar while your rank stays active.',
  },
];

export default function LeaderboardTable() {
  const {
    users,
    accountId,
    profile,
    isAdmin,
    adjustPoints,
    removeUser,
    openUserEditor,
    setUserFromProject,
    lastChange,
    resetAccount,
    allowUserPasswordReset,
    passwordResets,
    setLeaderboardBlur,
    submissions,
    openParticipant360,
  } = useApp();

  const [privacyOpen, setPrivacyOpen] = useState(false);
  const [privacyBusy, setPrivacyBusy] = useState(false);
  const [customModal, setCustomModal] = useState(null); // { user, amount, reason }
  const [confirmState, setConfirmState] = useState(null); // { title, message, confirmLabel, onConfirm }

  const currentBlur = profile?.leaderboardBlur === 'row' || profile?.leaderboardBlur === 'points'
    ? profile.leaderboardBlur
    : 'none';

  const choosePrivacy = async (mode) => {
    if (!profile) return;
    setPrivacyBusy(true);
    try {
      await setLeaderboardBlur(mode);
      setPrivacyOpen(false);
    } finally {
      setPrivacyBusy(false);
    }
  };

  const openCustomPoints = (u) => {
    setCustomModal({ user: u, amount: '50', reason: 'Manual' });
  };

  const submitCustomPoints = async (e) => {
    e.preventDefault();
    if (!customModal) return;
    const v = parseInt(customModal.amount, 10);
    if (!v || Number.isNaN(v)) return;
    const reason = String(customModal.reason || '').trim() || 'Manual';
    const targetId = customModal.user.id;
    setCustomModal(null);
    await adjustPoints(targetId, v, reason);
  };

  return (
    <>
      <div className="box shadow-b8 overflow-hidden">
        <div className="bg-cobalt text-white px-4 sm:px-6 py-3 border-b-[3px] border-ink dark:border-line flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base sm:text-xl font-extrabold uppercase flex items-center gap-2.5">
            <img src={podium7} alt="" className="w-7 h-7 sm:w-8 sm:h-8 object-contain shrink-0" draggable={false} />
            <span>Leaderboard</span>
          </h2>
          <span className="font-mono text-xs sm:text-sm font-bold uppercase flex items-center gap-2 sm:gap-2.5">
            <span>{users.length} participants</span>
            {isAdmin && (
              <button
                type="button"
                className="tag bg-white text-ink !text-[10px] cursor-pointer whitespace-nowrap"
                onClick={() => exportLeaderboardCsv(users, submissions)}
              >
                ⬇ CSV
              </button>
            )}
            {isAdmin && <button type="button" className="tag bg-sun text-ink !text-[10px] cursor-pointer whitespace-nowrap" onClick={() => openUserEditor(null)}>+ ADD</button>}
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#ebe7e7] dark:bg-[#232732] border-b-[3px] border-ink dark:border-line font-mono text-[10px] sm:text-xs uppercase">
                <th className="p-2 sm:p-2.5 text-center w-10">#</th>
                <th className="p-2 sm:p-2.5">Participant</th>
                <th className="p-2 sm:p-2.5 text-right">Points</th>
                {isAdmin && <th className="p-2 sm:p-2.5 text-center">Adjust points</th>}
              </tr>
            </thead>
            <tbody className="divide-y-2 divide-ink dark:divide-line/40">
              {users.map((p, i) => {
                const hasPwReq = isAdmin && passwordResets.some((r) => r.userId === p.id && r.status === 'pending');
                const blurMode = p.leaderboardBlur === 'row' || p.leaderboardBlur === 'points' ? p.leaderboardBlur : 'none';
                const isSelf = p.id === accountId;
                const hideRow = !isAdmin && !isSelf && blurMode === 'row';
                const hidePoints = !isAdmin && !isSelf && (blurMode === 'row' || blurMode === 'points');

                return (
                  <tr key={p.id} className={isSelf ? 'bg-sun/25 dark:bg-sun/15' : 'hover:bg-sun/20 dark:hover:bg-sun/10'}>
                    <td className="p-2 sm:p-2.5 text-center font-mono text-xs sm:text-sm font-extrabold">{String(i + 1).padStart(2, '0')}</td>
                    <td className="p-2 sm:p-2.5">
                      {hideRow ? (
                        <div className="flex items-center gap-2" aria-label="Hidden participant">
                          <img
                            src={MOUSE_STICKERS.anonSunglasses}
                            alt="Anonymous mouse"
                            className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg border-2 border-ink dark:border-line bg-paper object-contain p-0.5 shrink-0"
                            draggable={false}
                          />
                          <div className="min-w-0">
                            <div className="font-mono text-xs sm:text-sm font-extrabold uppercase tracking-wider text-ink dark:text-fg">
                              XXXXX
                            </div>
                            <div className="font-mono text-[10px] sm:text-xs text-mute">
                              Hidden
                            </div>
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-center gap-2">
                          {isSelf ? (
                            <Link
                              to="/mouse-avatar"
                              title="Customize my mouse"
                              className="shrink-0 rounded-lg hover:scale-105 hover:ring-2 hover:ring-ink transition-transform"
                            >
                              <MouseAvatar user={p} size="w-7 h-7 sm:w-8 sm:h-8" rounded="rounded-lg" border="border-2 border-ink" />
                            </Link>
                          ) : (
                            <MouseAvatar user={p} size="w-7 h-7 sm:w-8 sm:h-8" rounded="rounded-lg" border="border-2 border-ink" />
                          )}
                          <div className="min-w-0">
                            <div className="font-bold uppercase text-xs sm:text-sm flex flex-wrap items-center gap-1.5">
                              {(isAdmin || isSelf) ? (
                                <button
                                  type="button"
                                  onClick={() => openParticipant360(p.id)}
                                  title="Open 360° participant card"
                                  className="truncate uppercase font-bold text-left hover:underline cursor-pointer"
                                >
                                  {p.name}
                                </button>
                              ) : (
                                <span className="truncate">{p.name}</span>
                              )}
                              {isSelf && <span className="tag bg-sun text-ink !text-[9px] !px-1 !py-0">YOU</span>}
                              {isSelf && (
                                <button
                                  type="button"
                                  onClick={() => setPrivacyOpen(true)}
                                  title="Ranking privacy settings"
                                  className={`border-[1.5px] border-ink rounded-md px-1.5 py-0.5 font-mono text-[9px] sm:text-[10px] font-extrabold uppercase leading-none cursor-pointer transition inline-flex items-center gap-1 ${
                                    blurMode !== 'none' ? 'bg-neon text-ink shadow-b2' : 'bg-white dark:bg-[#232732] hover:bg-sun hover:text-ink text-ink dark:text-fg'
                                  }`}
                                >
                                  <span>🔒</span>
                                  <span>{blurMode === 'row' ? 'Row hidden' : blurMode === 'points' ? 'PTS hidden' : 'Privacy'}</span>
                                </button>
                              )}
                              {!isSelf && isAdmin && blurMode !== 'none' && (
                                <span className="font-mono text-[9px] font-bold uppercase text-cobalt dark:text-[#7AA2FF]">
                                  · 🔒 {blurMode === 'row' ? 'Row hidden' : 'PTS hidden'}
                                </span>
                              )}
                              {isAdmin && p.isDemo && <span className="tag bg-[#B89CFF] text-ink !text-[9px]">DEMO</span>}
                              {isAdmin && !p.isDemo && (
                                <button
                                  type="button"
                                  onClick={() => setUserFromProject(p.id, p.fromProject === false)}
                                  title="Click to switch From Project / Not in Project"
                                  className={`tag !text-[9px] cursor-pointer hover:opacity-80 ${p.fromProject === false ? 'bg-paper text-mute' : 'bg-neon text-ink'}`}
                                >
                                  {p.fromProject === false ? 'NOT IN PROJECT ⇄' : 'FROM PROJECT ⇄'}
                                </button>
                              )}
                              {hasPwReq && <span className="tag bg-hot text-white !text-[9px]">PW HELP REQ</span>}
                              {isAdmin && p.allowPasswordReset && <span className="tag bg-neon text-ink !text-[9px]">PW UNLOCKED</span>}
                              <RattieBadge event={p.lastRattieEvent} />
                            </div>
                            <div className="font-mono text-[10px] sm:text-xs text-mute">
                              {countryOf(p)}
                              {isAdmin && <span> · {p.registered ? 'account ✓' : 'no account'}{p.email ? ` · ${p.email}` : ' · no email'}</span>}
                            </div>
                          </div>
                        </div>
                      )}
                    </td>
                    <td className="p-2 sm:p-2.5 text-right font-mono text-sm sm:text-base font-extrabold tabular-nums whitespace-nowrap">
                      {hidePoints ? (
                        <span className="font-mono text-sm sm:text-base font-extrabold tracking-wider text-ink dark:text-fg" aria-label="Hidden points">
                          XXXXX
                        </span>
                      ) : (
                        <>{formatScore(p.score)}<PointsDelta change={lastChange[p.id]} /></>
                      )}
                    </td>
                    {isAdmin && (
                      <td className="p-2 sm:p-2.5 text-center whitespace-nowrap space-x-1">
                        <button className="tag bg-white dark:bg-[#232732] dark:text-fg" onClick={() => adjustPoints(p.id, -10, 'Manual')}>-10</button>
                        <button className="tag bg-sun text-ink" onClick={() => adjustPoints(p.id, 10, 'Manual')}>+10</button>
                        <button className="tag bg-neon text-ink" onClick={() => openCustomPoints(p)}>CUSTOM</button>
                        <button className="tag bg-cobalt text-white" title="Rename or edit participant" onClick={() => openUserEditor(p)}>RENAME / EDIT</button>
                        {p.registered && !p.allowPasswordReset && (
                          <button
                            className={`tag ${hasPwReq ? 'bg-hot text-white' : 'bg-[#FFE600] text-ink'}`}
                            title="Allow this participant to set a new password in Forgot password?"
                            onClick={() => allowUserPasswordReset(p.id)}
                          >
                            ✓ ALLOW PW CHANGE
                          </button>
                        )}
                        {p.registered && (
                          <button
                            className="tag bg-white dark:bg-[#232732] dark:text-fg"
                            title="Full reset: frees the name so the person can register again"
                            onClick={() => setConfirmState({
                              title: 'Full account reset',
                              message: `Full reset of ${p.name}? They will register again from scratch. Points are kept.`,
                              confirmLabel: 'Reset account',
                              onConfirm: () => resetAccount(p.id),
                            })}
                          >
                            RESET
                          </button>
                        )}
                        <button
                          className="tag bg-hot text-white"
                          title="Delete participant"
                          onClick={() => setConfirmState({
                            title: 'Delete participant',
                            message: `Delete ${p.name}? This removes them from the leaderboard.`,
                            confirmLabel: 'Delete',
                            onConfirm: () => removeUser(p.id),
                          })}
                        >
                          ✕ DEL
                        </button>
                      </td>
                    )}
                  </tr>
                );
              })}
              {users.length === 0 && <tr><td colSpan="4" className="p-6 font-mono text-xs">No participants yet.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>

      {privacyOpen && (
        <ModalShell title="Ranking Privacy" onClose={() => setPrivacyOpen(false)} maxW="max-w-lg">
          <p className="text-xs sm:text-sm font-medium text-ink/90 dark:text-mute leading-relaxed">
            If you prefer that other participants do not see how many points you have or identify your name in the live rankings, you can hide either your <b>points only (XXXXX)</b> or your <b>entire row (XXXXX + anonymous mouse)</b>. Your real score stays safely recorded for final project prizes, and only you and the organizers can still view your details.
          </p>

          <div className="flex flex-col gap-2">
            {PRIVACY_OPTIONS.map((opt) => {
              const active = currentBlur === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  disabled={privacyBusy}
                  onClick={() => choosePrivacy(opt.id)}
                  className={`border-[2.5px] border-ink dark:border-line rounded-xl p-3 text-left transition-all cursor-pointer flex flex-col gap-1 disabled:opacity-50 ${
                    active ? 'bg-sun text-ink shadow-b4' : 'bg-paper text-ink dark:text-fg hover:bg-white dark:hover:bg-[#2A2F3D]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-extrabold text-xs sm:text-sm uppercase">{opt.title}</span>
                    {active && <span className="font-mono text-[10px] font-extrabold uppercase text-ink">✓ Active</span>}
                  </div>
                  <p className={`text-[11px] sm:text-xs font-medium leading-snug ${active ? 'text-ink/80' : 'text-ink/80 dark:text-mute'}`}>{opt.desc}</p>
                </button>
              );
            })}
          </div>
        </ModalShell>
      )}
      {customModal && (
        <ModalShell title={`Adjust points · ${customModal.user.name}`} onClose={() => setCustomModal(null)} maxW="max-w-sm">
          <form onSubmit={submitCustomPoints} className="flex flex-col gap-3">
            <label className="flex flex-col gap-1 font-mono text-xs font-bold uppercase">
              Points (use minus to subtract, e.g. -50)
              <input
                type="number"
                required
                autoFocus
                className="input"
                value={customModal.amount}
                onChange={(e) => setCustomModal((m) => ({ ...m, amount: e.target.value }))}
              />
            </label>
            <label className="flex flex-col gap-1 font-mono text-xs font-bold uppercase">
              Reason (optional)
              <input
                type="text"
                maxLength={120}
                className="input"
                value={customModal.reason}
                onChange={(e) => setCustomModal((m) => ({ ...m, reason: e.target.value }))}
              />
            </label>
            <div className="flex justify-end gap-2 pt-2 border-t-2 border-ink/15 dark:border-line/35">
              <button type="button" onClick={() => setCustomModal(null)} className="btn bg-white dark:bg-[#232732] text-ink dark:text-fg !px-3 !py-1.5 text-xs">
                Cancel
              </button>
              <button type="submit" className="btn bg-neon text-ink !px-3.5 !py-1.5 text-xs">
                Apply points
              </button>
            </div>
          </form>
        </ModalShell>
      )}

      {confirmState && (
        <ConfirmModal
          title={confirmState.title}
          message={confirmState.message}
          confirmLabel={confirmState.confirmLabel}
          onCancel={() => setConfirmState(null)}
          onConfirm={() => {
            const fn = confirmState.onConfirm;
            setConfirmState(null);
            fn?.();
          }}
        />
      )}
    </>
  );
}
