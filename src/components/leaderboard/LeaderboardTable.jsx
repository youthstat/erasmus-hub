import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useApp } from '../../context/AppContext.jsx';
import { countryOf } from '../../hooks/useGame.js';
import { formatScore } from '../../utils/format.js';
import PointsDelta from '../ui/PointsDelta.jsx';
import RattieBadge from '../ui/RattieBadge.jsx';
import MouseAvatar from '../ui/MouseAvatar.jsx';
import ModalShell from '../modals/ModalShell.jsx';
import { V2_STICKERS } from '../../assets/v2_stickers/index.js';
import { MOUSE_STICKERS } from '../../assets/mouse_stickers/index.js';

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
  } = useApp();

  const [privacyOpen, setPrivacyOpen] = useState(false);
  const [privacyBusy, setPrivacyBusy] = useState(false);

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

  const custom = (u) => {
    const v = parseInt(prompt(`Points for ${u.name} (use a minus to subtract, e.g. -50):`, '50'), 10);
    if (!v) return;
    adjustPoints(u.id, v, prompt('Reason (optional):', 'Manual') || 'Manual');
  };

  return (
    <>
      <div className="box shadow-b8 overflow-hidden">
        <div className="bg-ink text-white px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base sm:text-xl font-extrabold uppercase flex items-center gap-2.5">
            <img src={V2_STICKERS.mousePodium} alt="" className="w-7 h-7 sm:w-8 sm:h-8 object-contain shrink-0" draggable={false} />
            <span>Leaderboard</span>
          </h2>
          <span className="font-mono text-xs sm:text-sm font-bold uppercase flex items-center gap-2 sm:gap-3">
            <span>{users.length} participants</span>
            {isAdmin && <button className="tag bg-sun text-ink !text-[10px]" onClick={() => openUserEditor(null)}>+ ADD</button>}
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#ebe7e7] border-b-[3px] border-ink font-mono text-[10px] sm:text-xs uppercase">
                <th className="p-2 sm:p-2.5 text-center w-10">#</th>
                <th className="p-2 sm:p-2.5">Participant</th>
                <th className="p-2 sm:p-2.5 text-right">Points</th>
                {isAdmin && <th className="p-2 sm:p-2.5 text-center">Adjust points</th>}
              </tr>
            </thead>
            <tbody className="divide-y-2 divide-ink">
              {users.map((p, i) => {
                const hasPwReq = isAdmin && passwordResets.some((r) => r.userId === p.id && r.status === 'pending');
                const blurMode = p.leaderboardBlur === 'row' || p.leaderboardBlur === 'points' ? p.leaderboardBlur : 'none';
                const isSelf = p.id === accountId;
                const hideRow = !isAdmin && !isSelf && blurMode === 'row';
                const hidePoints = !isAdmin && !isSelf && (blurMode === 'row' || blurMode === 'points');

                return (
                  <tr key={p.id} className={isSelf ? 'bg-sun/25' : 'hover:bg-sun/20'}>
                    <td className="p-2 sm:p-2.5 text-center font-mono text-xs sm:text-sm font-extrabold">{String(i + 1).padStart(2, '0')}</td>
                    <td className="p-2 sm:p-2.5">
                      {hideRow ? (
                        <div className="flex items-center gap-2" aria-label="Hidden participant">
                          <img
                            src={MOUSE_STICKERS.anonSunglasses}
                            alt="Anonymous mouse"
                            className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg border-2 border-ink bg-paper object-contain p-0.5 shrink-0"
                            draggable={false}
                          />
                          <div className="min-w-0">
                            <div className="font-mono text-xs sm:text-sm font-extrabold uppercase tracking-wider text-ink">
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
                              <span className="truncate">{p.name}</span>
                              {isSelf && <span className="tag bg-sun !text-[9px] !px-1 !py-0">YOU</span>}
                              {isSelf && (
                                <button
                                  type="button"
                                  onClick={() => setPrivacyOpen(true)}
                                  title="Ranking privacy settings"
                                  className={`border-[1.5px] border-ink rounded-md px-1.5 py-0.5 font-mono text-[9px] sm:text-[10px] font-extrabold uppercase leading-none cursor-pointer transition inline-flex items-center gap-1 ${
                                    blurMode !== 'none' ? 'bg-neon text-ink shadow-b2' : 'bg-white hover:bg-sun text-ink'
                                  }`}
                                >
                                  <span>🔒</span>
                                  <span>{blurMode === 'row' ? 'Row hidden' : blurMode === 'points' ? 'PTS hidden' : 'Privacy'}</span>
                                </button>
                              )}
                              {!isSelf && isAdmin && blurMode !== 'none' && (
                                <span className="font-mono text-[9px] font-bold uppercase text-cobalt">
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
                        <span className="font-mono text-sm sm:text-base font-extrabold tracking-wider text-ink" aria-label="Hidden points">
                          XXXXX
                        </span>
                      ) : (
                        <>{formatScore(p.score)}<PointsDelta change={lastChange[p.id]} /></>
                      )}
                    </td>
                    {isAdmin && (
                      <td className="p-2 sm:p-2.5 text-center whitespace-nowrap space-x-1">
                        <button className="tag bg-white" onClick={() => adjustPoints(p.id, -10, 'Manual')}>-10</button>
                        <button className="tag bg-sun" onClick={() => adjustPoints(p.id, 10, 'Manual')}>+10</button>
                        <button className="tag bg-neon" onClick={() => custom(p)}>CUSTOM</button>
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
                        {p.registered && <button className="tag bg-white" title="Full reset: frees the name so the person can register again" onClick={() => confirm(`Full reset of ${p.name}? They will register again from scratch. Points are kept.`) && resetAccount(p.id)}>RESET</button>}
                        <button className="tag bg-hot text-white" title="Delete participant" onClick={() => confirm(`Delete ${p.name}?`) && removeUser(p.id)}>✕ DEL</button>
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
          <p className="text-xs sm:text-sm font-medium text-ink/90 leading-relaxed">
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
                  className={`border-[2.5px] border-ink rounded-xl p-3 text-left transition-all cursor-pointer flex flex-col gap-1 disabled:opacity-50 ${
                    active ? 'bg-sun shadow-b4' : 'bg-paper hover:bg-white'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-extrabold text-xs sm:text-sm uppercase">{opt.title}</span>
                    {active && <span className="font-mono text-[10px] font-extrabold uppercase text-ink">✓ Active</span>}
                  </div>
                  <p className="text-[11px] sm:text-xs font-medium text-ink/80 leading-snug">{opt.desc}</p>
                </button>
              );
            })}
          </div>
        </ModalShell>
      )}
    </>
  );
}
