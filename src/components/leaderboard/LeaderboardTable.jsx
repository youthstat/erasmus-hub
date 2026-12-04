import { Link } from 'react-router-dom';
import { useApp } from '../../context/AppContext.jsx';
import { countryOf } from '../../hooks/useGame.js';
import { formatScore } from '../../utils/format.js';
import PointsDelta from '../ui/PointsDelta.jsx';
import RattieBadge from '../ui/RattieBadge.jsx';
import MouseAvatar from '../ui/MouseAvatar.jsx';
import { MOUSE_STICKERS } from '../../assets/mouse_stickers/index.js';

export default function LeaderboardTable() {
  const { users, accountId, isAdmin, adjustPoints, removeUser, openUserEditor, setUserFromProject, lastChange, resetAccount, allowUserPasswordReset, passwordResets } = useApp();

  const custom = (u) => {
    const v = parseInt(prompt(`Points for ${u.name} (use a minus to subtract, e.g. -50):`, '50'), 10);
    if (!v) return;
    adjustPoints(u.id, v, prompt('Reason (optional):', 'Manual') || 'Manual');
  };

  return (
    <div className="box shadow-b8 overflow-hidden">
      <div className="bg-ink text-white px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base sm:text-xl font-extrabold uppercase flex items-center gap-2.5">
          <img src={MOUSE_STICKERS.awardTrophy} alt="" className="w-7 h-7 sm:w-8 sm:h-8 object-contain shrink-0" draggable={false} />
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
              return (
                <tr key={p.id} className={p.id === accountId ? 'bg-sun/25' : 'hover:bg-sun/20'}>
                  <td className="p-2 sm:p-2.5 text-center font-mono text-xs sm:text-sm font-extrabold">{String(i + 1).padStart(2, '0')}</td>
                  <td className="p-2 sm:p-2.5">
                    <div className="flex items-center gap-2">
                      {p.id === accountId ? (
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
                        <div className="font-bold uppercase text-xs sm:text-sm flex flex-wrap items-center gap-1">
                          <span className="truncate">{p.name}</span>
                          {p.id === accountId && <span className="tag bg-sun !text-[9px] !px-1 !py-0">YOU</span>}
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
                  </td>
                  <td className="p-2 sm:p-2.5 text-right font-mono text-sm sm:text-base font-extrabold tabular-nums whitespace-nowrap">
                    {formatScore(p.score)}<PointsDelta change={lastChange[p.id]} />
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
  );
}
