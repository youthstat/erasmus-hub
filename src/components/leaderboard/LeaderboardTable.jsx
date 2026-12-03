import { Link } from 'react-router-dom';
import { useApp } from '../../context/AppContext.jsx';
import { countryOf } from '../../hooks/useGame.js';
import { formatScore } from '../../utils/format.js';
import PointsDelta from '../ui/PointsDelta.jsx';
import RattieBadge from '../ui/RattieBadge.jsx';
import MouseAvatar from '../ui/MouseAvatar.jsx';

export default function LeaderboardTable() {
  const { users, accountId, isAdmin, adjustPoints, removeUser, openUserEditor, setUserFromProject, lastChange, resetAccount, allowUserPasswordReset, passwordResets } = useApp();

  const custom = (u) => {
    const v = parseInt(prompt(`Points for ${u.name} (use a minus to subtract, e.g. -50):`, '50'), 10);
    if (!v) return;
    adjustPoints(u.id, v, prompt('Reason (optional):', 'Manual') || 'Manual');
  };

  return (
    <div className="box shadow-b8 overflow-hidden">
      <div className="bg-ink text-white px-6 py-3 font-mono font-bold uppercase flex justify-between">
        <span>Leaderboard</span>
        <span className="flex items-center gap-3">{users.length} participants
          {isAdmin && <button className="tag bg-sun text-ink" onClick={() => openUserEditor(null)}>+ ADD PARTICIPANT</button>}
        </span>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-[#ebe7e7] border-b-[3px] border-ink font-mono text-xs uppercase">
              <th className="p-3 text-center">Rank</th><th className="p-3">Participant / country</th>
              <th className="p-3 text-right">Total</th>{isAdmin && <th className="p-3 text-center">Adjust points</th>}
            </tr>
          </thead>
          <tbody className="divide-y-2 divide-ink">
            {users.map((p, i) => {
              const hasPwReq = isAdmin && passwordResets.some((r) => r.userId === p.id && r.status === 'pending');
              return (
              <tr key={p.id} className={p.id === accountId ? 'bg-sun/25' : 'hover:bg-sun/20'}>
                <td className="p-3 text-center font-bold">{String(i + 1).padStart(2, '0')}</td>
                <td className="p-3">
                  <div className="flex items-center gap-2.5">
                    {p.id === accountId ? (
                      <Link
                        to="/mouse-avatar"
                        title="Customize my mouse"
                        className="shrink-0 rounded-lg hover:scale-105 hover:ring-2 hover:ring-ink transition-transform"
                      >
                        <MouseAvatar user={p} size="w-9 h-9" rounded="rounded-lg" border="border-2 border-ink" />
                      </Link>
                    ) : (
                      <MouseAvatar user={p} size="w-9 h-9" rounded="rounded-lg" border="border-2 border-ink" />
                    )}
                    <div className="min-w-0">
                      <div className="font-bold uppercase flex flex-wrap items-center gap-1.5">
                        <span>{p.name}</span>
                        {p.id === accountId && <span className="tag bg-sun">YOU</span>}
                        {p.isDemo && <span className="tag bg-[#B89CFF] text-ink">DEMO</span>}
                        {!p.isDemo && (
                          isAdmin ? (
                            <button
                              type="button"
                              onClick={() => setUserFromProject(p.id, p.fromProject === false)}
                              title="Click to switch From Project / Not in Project"
                              className={`tag !text-[10px] cursor-pointer hover:opacity-80 ${p.fromProject === false ? 'bg-paper text-mute' : 'bg-neon text-ink'}`}
                            >
                              {p.fromProject === false ? 'NOT IN PROJECT ⇄' : 'FROM PROJECT ⇄'}
                            </button>
                          ) : (
                            <span className={`tag !text-[10px] ${p.fromProject === false ? 'bg-paper text-mute' : 'bg-neon text-ink'}`}>
                              {p.fromProject === false ? 'NOT IN PROJECT' : 'FROM PROJECT'}
                            </span>
                          )
                        )}
                        {hasPwReq && <span className="tag bg-hot text-white">PW HELP REQ</span>}
                        {isAdmin && p.allowPasswordReset && <span className="tag bg-neon text-ink">PW UNLOCKED</span>}
                        <RattieBadge event={p.lastRattieEvent} />
                      </div>
                      <div className="font-mono text-xs text-mute">
                        {countryOf(p)}
                        {isAdmin && <span> · {p.registered ? 'account ✓' : 'no account'}{p.email ? ` · ${p.email}` : ' · no email'}</span>}
                      </div>
                    </div>
                  </div>
                </td>
                <td className="p-3 text-right text-xl font-bold whitespace-nowrap">{formatScore(p.score)}<PointsDelta change={lastChange[p.id]} /></td>
                {isAdmin && (
                  <td className="p-3 text-center whitespace-nowrap space-x-1">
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
            {users.length === 0 && <tr><td colSpan="4" className="p-6 font-mono">No participants yet.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
