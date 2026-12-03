import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useApp } from '../../context/AppContext.jsx';
import { reflectionLogStatus } from '../../firebase/reflection.js';
import { PADLET_URL, SITE_BRAND } from '../../config/settings.js';
import { SPRITES } from '../mascot/sprites.js';
import SubmissionsPanel from './SubmissionsPanel.jsx';
import HeistAdminPanel from './HeistAdminPanel.jsx';

const TABS = [
  ['all', '📋 Everything'],
  ['missions', '🎯 Missions'],
  ['heists', '🕵️ Heists'],
  ['reflections', '🪞 Reflections'],
  ['passwords', '🔑 Password Help'],
  ['punishments', '📦 Punishments'],
  ['points', '⚡ All Points Activity'],
];

const fmtTime = (ts) => {
  const d = ts?.toDate?.();
  return d ? d.toLocaleString([], { month: 'short', day: '2-digit', hour: '2-digit', minute: '2-digit' }) : 'just now';
};

export default function ActivityCenterPanel() {
  const {
    users,
    submissions,
    stealRequests,
    reflectionConfig,
    reflectionLogs,
    punishments,
    pointsLog,
    passwordResets,
    approveStealRequest,
    rejectStealRequest,
    approveReflectionLog,
    resetReflectionLog,
    allowUserPasswordReset,
  } = useApp();

  const [tab, setTab] = useState('all');
  const [filterName, setFilterName] = useState('');
  const [copiedKey, setCopiedKey] = useState('');

  const copyText = (key, text) => {
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedKey(key);
    setTimeout(() => setCopiedKey((k) => (k === key ? '' : k)), 2200);
  };

  const resetActionUrl = typeof window !== 'undefined'
    ? `${window.location.origin}${window.location.pathname}#/reset-password`
    : 'https://your-site/#/reset-password';

  const rattieImgPublicUrl = typeof window !== 'undefined'
    ? `${window.location.origin}${window.location.pathname.replace(/\/[^/]*$/, '/')}assets/rattie_password_reset.jpg`
    : './assets/rattie_password_reset.jpg';

  const htmlEmailTemplate = `<!DOCTYPE html>
<html>
<body style="margin:0;padding:24px;background:#F7F5EE;font-family:'Space Grotesk',Arial,sans-serif;color:#141414;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:520px;margin:0 auto;background:#FFFFFF;border:3px solid #141414;border-radius:18px;overflow:hidden;">
    <tr>
      <td style="background:#141414;color:#FFFFFF;padding:14px 22px;font-family:monospace;font-size:13px;font-weight:800;letter-spacing:1.5px;text-transform:uppercase;">
        ${SITE_BRAND.name} &nbsp;·&nbsp; <span style="color:#FFE600;">Password Reset</span>
      </td>
    </tr>
    <tr>
      <td style="background:linear-gradient(135deg,#FFF4B8,#FFE2EC);padding:22px;text-align:center;border-bottom:3px solid #141414;">
        <img src="${rattieImgPublicUrl}" alt="Rattie Patty — ${SITE_BRAND.name}" width="112" height="112" style="display:block;margin:0 auto 12px;border:3px solid #141414;border-radius:16px;background:#FFFFFF;" />
        <div style="font-family:monospace;font-size:11px;font-weight:800;text-transform:uppercase;color:#1D4ED8;">From the ${SITE_BRAND.teamSignature}</div>
        <h1 style="margin:6px 0 0;font-size:22px;font-weight:800;text-transform:uppercase;">Reset your password</h1>
      </td>
    </tr>
    <tr>
      <td style="padding:22px;font-size:14px;line-height:1.55;">
        <p style="margin:0 0 14px;">Hi! Rattie Patty received a request to reset the password for your <b>${SITE_BRAND.name}</b> account.</p>
        <p style="margin:0 0 18px;text-align:center;">
          <a href="%LINK%" style="display:inline-block;padding:12px 24px;background:#00FF7F;color:#141414;text-decoration:none;font-weight:800;border:3px solid #141414;border-radius:12px;text-transform:uppercase;">Reset Password →</a>
        </p>
        <p style="margin:0;font-size:12px;color:#555;border-top:2px solid #EAE6DC;padding-top:14px;">
          If you didn&apos;t request this, you can safely ignore this email.<br/>
          For additional details, contact the <b>${SITE_BRAND.teamSignature}</b> / developer:
          <a href="mailto:${SITE_BRAND.developerEmail}" style="color:#1D4ED8;font-weight:700;">${SITE_BRAND.developerEmail}</a>
        </p>
      </td>
    </tr>
  </table>
</body>
</html>`;

  const nameOf = (id) => users.find((u) => u.id === id)?.name || 'Unknown';
  const pendingMissions = submissions.filter((s) => s.status === 'pending');
  const pendingHeists = stealRequests.filter((r) => r.status === 'pending');
  const pendingReflections = reflectionLogs.filter((l) => reflectionLogStatus(l) === 'pending');
  const pendingPwResets = passwordResets.filter((r) => r.status === 'pending');
  const padletUrl = reflectionConfig?.padletUrl || PADLET_URL;

  const q = filterName.trim().toLowerCase();
  const filteredPoints = pointsLog.filter((l) => {
    if (!q) return true;
    const uname = nameOf(l.userId).toLowerCase();
    const rsn = String(l.reason || '').toLowerCase();
    return uname.includes(q) || rsn.includes(q);
  });

  const renderReflectionRow = (l) => {
    const st = reflectionLogStatus(l);
    return (
      <div key={l.id} className="p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="font-extrabold uppercase flex flex-wrap items-center gap-2">
            <span>{l.teamName} · {l.day}</span>
            <span className={`tag !text-[10px] ${st === 'pending' ? 'bg-sun text-ink' : 'bg-neon text-ink'}`}>
              {st === 'pending' ? 'PADLET REVIEW NEEDED' : `+${l.points || 50} PTS AWARDED`}
            </span>
          </div>
          <div className="font-mono text-xs text-mute mt-0.5">
            Submitted by <b>{l.confirmedByName}</b> · {(l.memberIds || []).length} members
          </div>
          <div className="flex flex-wrap gap-1.5 mt-1.5">
            {(l.memberIds || []).map((uid) => (
              <span key={uid} className="tag !text-[10px] bg-paper">{nameOf(uid)}</span>
            ))}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {st === 'pending' && (
            <>
              {padletUrl && (
                <a href={padletUrl} target="_blank" rel="noopener noreferrer" className="tag bg-white text-ink">
                  Open Padlet →
                </a>
              )}
              <button
                type="button"
                className="tag bg-neon text-ink"
                onClick={() => approveReflectionLog(l)}
              >
                ✓ Approve &amp; Award +{l.points || 50} PTS
              </button>
              <button
                type="button"
                className="tag bg-hot text-white"
                onClick={() => confirm(`Return ${l.teamName}'s reflection (${l.day}) so they can finish Padlet and resubmit?`) && resetReflectionLog(l)}
              >
                ✕ Return
              </button>
            </>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="flex flex-col gap-5">
      {/* Tab switcher */}
      <div className="flex flex-wrap gap-2">
        {TABS.map(([id, label]) => {
          const active = tab === id;
          let badge = null;
          if (id === 'missions' && pendingMissions.length > 0) badge = pendingMissions.length;
          if (id === 'heists' && pendingHeists.length > 0) badge = pendingHeists.length;
          if (id === 'reflections' && pendingReflections.length > 0) badge = pendingReflections.length;
          if (id === 'passwords' && pendingPwResets.length > 0) badge = pendingPwResets.length;
          const totalWaiting = pendingMissions.length + pendingHeists.length + pendingReflections.length + pendingPwResets.length;
          if (id === 'all' && totalWaiting > 0) badge = totalWaiting;
          return (
            <button
              type="button"
              key={id}
              onClick={() => setTab(id)}
              className={`btn !px-3 !py-1.5 text-xs ${active ? 'bg-sun text-ink' : 'bg-white text-ink'}`}
            >
              <span>{label}</span>
              {badge !== null && <span className="tag bg-hot text-white !text-[10px] !px-1.5 !py-0">{badge}</span>}
            </button>
          );
        })}
      </div>

      {tab === 'all' && (
        <div className="flex flex-col gap-5">
          {/* Quick stats */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="border-[3px] border-ink rounded-xl bg-sun p-3 shadow-b4">
              <div className="font-mono text-[10px] font-bold uppercase">Missions</div>
              <div className="text-2xl font-extrabold">{submissions.length}</div>
              <div className="font-mono text-xs">{pendingMissions.length} waiting</div>
            </div>
            <div className="border-[3px] border-ink rounded-xl bg-[#FF4B72] text-white p-3 shadow-b4">
              <div className="font-mono text-[10px] font-bold uppercase">Heist requests</div>
              <div className="text-2xl font-extrabold">{stealRequests.length}</div>
              <div className="font-mono text-xs">{pendingHeists.length} waiting</div>
            </div>
            <div className="border-[3px] border-ink rounded-xl bg-cobalt text-white p-3 shadow-b4">
              <div className="font-mono text-[10px] font-bold uppercase">Reflections</div>
              <div className="text-2xl font-extrabold">{reflectionLogs.length}</div>
              <div className="font-mono text-xs">{pendingReflections.length} awaiting review</div>
            </div>
            <div className="border-[3px] border-ink rounded-xl bg-[#FF94B8] p-3 shadow-b4">
              <div className="font-mono text-[10px] font-bold uppercase">Password Help</div>
              <div className="text-2xl font-extrabold">{pendingPwResets.length}</div>
              <div className="font-mono text-xs">waiting approval</div>
            </div>
          </div>

          {/* Pending Password Resets */}
          {pendingPwResets.length > 0 && (
            <section className="box overflow-hidden">
              <div className="bg-hot text-white border-b-[3px] border-ink px-4 py-2.5 font-mono font-bold uppercase flex items-center justify-between gap-2">
                <span>🔑 Password reset requests ({pendingPwResets.length})</span>
              </div>
              <div className="divide-y-2 divide-ink bg-white">
                {pendingPwResets.map((r) => (
                  <div key={r.id} className="p-3 flex flex-wrap items-center justify-between gap-3">
                    <div className="text-sm">
                      <b>{r.userName || nameOf(r.userId)}</b>{r.email ? ` (${r.email})` : ''} needs permission to set a new password.
                      <div className="font-mono text-[10px] text-mute">{fmtTime(r.createdAt)}</div>
                    </div>
                    <button
                      type="button"
                      className="tag bg-neon text-ink"
                      onClick={() => allowUserPasswordReset(r.userId)}
                    >
                      ✓ Allow password change
                    </button>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Pending Team Reflections */}
          {pendingReflections.length > 0 && (
            <section className="box overflow-hidden">
              <div className="bg-cobalt text-white border-b-[3px] border-ink px-4 py-2.5 font-mono font-bold uppercase flex items-center justify-between gap-2">
                <span>🪞 Reflections waiting Padlet review ({pendingReflections.length})</span>
                {padletUrl && (
                  <a href={padletUrl} target="_blank" rel="noopener noreferrer" className="tag bg-sun text-ink">
                    Open Padlet board →
                  </a>
                )}
              </div>
              <div className="divide-y-2 divide-ink bg-white">
                {pendingReflections.map(renderReflectionRow)}
              </div>
            </section>
          )}

          <SubmissionsPanel />

          {/* Pending heists preview */}
          {pendingHeists.length > 0 && (
            <section className="box overflow-hidden">
              <div className="bg-hot text-white border-b-[3px] border-ink px-4 py-2.5 font-mono font-bold uppercase flex items-center justify-between gap-2">
                <span>🕵️ Pending heist requests ({pendingHeists.length})</span>
                <button type="button" className="tag bg-white text-ink" onClick={() => setTab('heists')}>Open Heist details →</button>
              </div>
              <div className="divide-y-2 divide-ink bg-white">
                {pendingHeists.map((r) => (
                  <div key={r.id} className="p-3 flex flex-wrap items-center justify-between gap-3">
                    <div className="text-sm">
                      <b>{r.thiefName}</b> → steals <b>{r.amount} PTS</b> from <b>{r.victimName}</b> ({r.taskTitle})
                      {r.comment && <span className="ml-2 font-mono text-xs text-mute">“{r.comment}”</span>}
                    </div>
                    <div className="flex gap-2">
                      <button type="button" className="tag bg-hot text-white" onClick={() => rejectStealRequest(r.id)}>✕ Reject</button>
                      <button type="button" className="tag bg-neon text-ink" onClick={() => approveStealRequest(r)}>✓ Approve</button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Recent Reflections */}
          <section className="box overflow-hidden">
            <div className="bg-cobalt text-white border-b-[3px] border-ink px-4 py-2.5 font-mono font-bold uppercase">
              🪞 Recent daily reflections ({reflectionLogs.length})
            </div>
            <div className="divide-y-2 divide-ink bg-white">
              {reflectionLogs.slice(0, 15).map(renderReflectionRow)}
              {reflectionLogs.length === 0 && <p className="p-3 font-mono text-xs text-mute">No reflection submissions yet.</p>}
            </div>
          </section>
        </div>
      )}

      {tab === 'missions' && <SubmissionsPanel />}

      {tab === 'heists' && <HeistAdminPanel />}

      {tab === 'reflections' && (
        <section className="box overflow-hidden">
          <div className="bg-cobalt text-white border-b-[3px] border-ink px-4 py-3 font-mono font-bold uppercase flex flex-wrap items-center justify-between gap-2">
            <span>🪞 Daily reflection submissions ({reflectionLogs.length})</span>
            {padletUrl && (
              <a href={padletUrl} target="_blank" rel="noopener noreferrer" className="tag bg-sun text-ink">
                Open Padlet board →
              </a>
            )}
          </div>
          <div className="divide-y-2 divide-ink bg-white">
            {reflectionLogs.map(renderReflectionRow)}
            {reflectionLogs.length === 0 && <p className="p-4 font-mono text-sm text-mute">No daily reflections logged yet.</p>}
          </div>
        </section>
      )}

      {tab === 'passwords' && (
        <div className="flex flex-col gap-5">
          {/* HUB FOR YOUTH Branded Email & Reset Page Setup */}
          <section className="box overflow-hidden bg-white">
            <div className="bg-ink text-white border-b-[3px] border-ink px-4 py-3 font-mono font-bold uppercase flex flex-wrap items-center justify-between gap-2">
              <span>✉️ {SITE_BRAND.name} · Password Reset Email &amp; Branding</span>
              <Link to="/reset-password" className="tag bg-sun text-ink">
                Preview Reset Page →
              </Link>
            </div>
            <div className="p-4 sm:p-5 bg-paper grid lg:grid-cols-2 gap-5 items-start">
              {/* Visual Preview Card */}
              <div className="border-[3px] border-ink rounded-2xl overflow-hidden bg-white shadow-b4">
                <div className="bg-ink text-white px-4 py-2 font-mono text-[11px] font-extrabold uppercase tracking-wider flex justify-between">
                  <span>{SITE_BRAND.name}</span>
                  <span className="text-sun">Email &amp; Reset Preview</span>
                </div>
                <div className="bg-gradient-to-br from-[#FFF4B8] via-[#FFFDF2] to-[#FFE2EC] border-b-[3px] border-ink p-4 flex items-center gap-3.5">
                  <img
                    src={SPRITES.passwordReset.src}
                    alt="Rattie Patty Password Reset"
                    draggable={false}
                    className="w-20 h-20 rounded-xl border-2 border-ink bg-white p-1 object-contain shrink-0"
                  />
                  <div>
                    <div className="font-mono text-[10px] font-extrabold uppercase text-cobalt">
                      From the {SITE_BRAND.teamSignature}
                    </div>
                    <div className="font-extrabold uppercase text-lg leading-tight">Reset your password</div>
                    <div className="text-xs text-[#4b4731] mt-1">
                      Clean branded reset flow with Rattie Patty artwork — no project code shown to participants.
                    </div>
                  </div>
                </div>
                <div className="p-4 flex flex-col gap-3 text-xs">
                  <div className="text-[#3b3728] leading-relaxed">
                    Participants click the link in their inbox, land on the <b>{SITE_BRAND.name}</b> password-reset page featuring Rattie Patty, and set their new password.
                  </div>
                  <div className="border-2 border-ink rounded-lg bg-paper px-3 py-2 font-mono text-[11px] flex flex-wrap justify-between gap-1">
                    <span className="text-mute">For additional details:</span>
                    <b className="text-cobalt">{SITE_BRAND.developerEmail}</b>
                  </div>
                </div>
              </div>

              {/* Firebase Console 1-Click Copy Settings */}
              <div className="border-[3px] border-ink rounded-2xl bg-white p-4 shadow-b4 flex flex-col gap-3">
                <div>
                  <div className="font-mono text-xs font-extrabold uppercase">Replace &ldquo;erasmus-2f278 / project code&rdquo; in Firebase emails</div>
                  <p className="text-xs text-[#4b4731] mt-1 leading-relaxed">
                    Firebase locks raw HTML editing inside its default Password Reset email for anti-phishing safety, so set these 4 fields once in <b>Firebase Console</b>:
                  </p>
                </div>

                {[
                  ['Public-facing name (Project Settings → General)', SITE_BRAND.name, 'pubname'],
                  ['Sender name (Auth → Templates → Password reset)', SITE_BRAND.teamSignature, 'sender'],
                  ['Reply-to email (Auth → Templates → Password reset)', SITE_BRAND.developerEmail, 'replyto'],
                  ['Action URL (Templates → Customize action URL)', resetActionUrl, 'actionurl'],
                ].map(([label, val, k]) => (
                  <div key={k} className="border-2 border-ink rounded-xl bg-paper px-3 py-2 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-mono text-[10px] font-bold uppercase text-mute">{label}</div>
                      <div className="font-mono text-xs font-extrabold text-ink truncate">{val}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => copyText(k, val)}
                      className="tag bg-sun text-ink shrink-0 cursor-pointer"
                    >
                      {copiedKey === k ? '✓ Copied' : 'Copy'}
                    </button>
                  </div>
                ))}

                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => copyText('html', htmlEmailTemplate)}
                    className="btn bg-neon text-ink !px-3 !py-1.5 text-xs"
                  >
                    {copiedKey === 'html' ? '✓ HTML Email Copied!' : '📋 Copy Branded HTML Email'}
                  </button>
                  <Link to="/reset-password" className="btn bg-white text-ink !px-3 !py-1.5 text-xs">
                    Open Reset Page →
                  </Link>
                </div>
              </div>
            </div>
          </section>

          <section className="box overflow-hidden">
            <div className="bg-hot text-white border-b-[3px] border-ink px-4 py-3 font-mono font-bold uppercase">
              🔑 Password recovery requests ({passwordResets.length})
            </div>
            <div className="divide-y-2 divide-ink bg-white">
              {passwordResets.map((r) => (
                <div key={r.id} className="p-3.5 flex flex-wrap items-center justify-between gap-3">
                  <div className="text-sm">
                    <b>{r.userName || nameOf(r.userId)}</b>
                    <div className="font-mono text-xs text-mute">
                      Requested: {fmtTime(r.createdAt)} · Status: <b>{r.status === 'approved' ? 'Unlocked ✓' : 'Waiting admin'}</b>
                    </div>
                  </div>
                  {r.status === 'pending' ? (
                    <button
                      type="button"
                      className="tag bg-neon text-ink"
                      onClick={() => allowUserPasswordReset(r.userId)}
                    >
                      ✓ Allow password change
                    </button>
                  ) : (
                    <span className="tag bg-neon text-ink">UNLOCKED ✓</span>
                  )}
                </div>
              ))}
              {passwordResets.length === 0 && (
                <p className="p-4 font-mono text-sm text-mute">
                  No password recovery requests right now. (You can also unlock password change directly from the Leaderboard table.)
                </p>
              )}
            </div>
          </section>
        </div>
      )}

      {tab === 'punishments' && (
        <section className="box overflow-hidden">
          <div className="bg-[#FF94B8] border-b-[3px] border-ink px-4 py-3 font-mono font-bold uppercase">
            📦 Punishment box activity ({punishments.length})
          </div>
          <div className="divide-y-2 divide-ink bg-white">
            {[...punishments]
              .sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0))
              .map((p) => (
                <div key={p.id} className="p-3.5 flex flex-wrap justify-between gap-2 text-sm">
                  <div className="min-w-0 flex-1">
                    <p className="font-bold">“{p.text}”</p>
                    <div className="font-mono text-xs text-mute mt-0.5">
                      Written by <b className="text-ink">{p.userName}</b>
                      {p.drawn && <> · Drawn by <b className="text-ink">{p.drawnByName}</b></>}
                    </div>
                  </div>
                  <span className={`tag self-start ${p.drawn ? 'bg-sun' : 'bg-neon'}`}>
                    {p.drawn ? 'DRAWN' : 'IN BOX'}
                  </span>
                </div>
              ))}
            {punishments.length === 0 && <p className="p-4 font-mono text-sm text-mute">No punishments yet.</p>}
          </div>
        </section>
      )}

      {tab === 'points' && (
        <section className="box overflow-hidden">
          <div className="bg-ink text-white border-b-[3px] border-ink px-4 py-3 font-mono font-bold uppercase flex flex-wrap justify-between gap-2">
            <span>⚡ Full points &amp; activity log ({filteredPoints.length})</span>
            <input
              type="text"
              value={filterName}
              onChange={(e) => setFilterName(e.target.value)}
              placeholder="Filter by name or activity…"
              className="border-2 border-white rounded-lg px-2.5 py-1 text-xs font-mono text-ink bg-white"
            />
          </div>
          <div className="divide-y-2 divide-ink bg-white">
            {filteredPoints.map((l) => (
              <div key={l.id} className="p-3 flex flex-wrap items-center justify-between gap-2 text-sm">
                <div className="min-w-0">
                  <b>{nameOf(l.userId)}</b> — <span className="text-[#3b3728]">{l.reason}</span>
                  <div className="font-mono text-[10px] text-mute">{fmtTime(l.createdAt)}</div>
                </div>
                <span className={`tag shrink-0 ${l.delta >= 0 ? 'bg-neon text-ink' : 'bg-hot text-white'}`}>
                  {l.delta >= 0 ? `+${l.delta}` : `−${Math.abs(l.delta)}`} PTS
                </span>
              </div>
            ))}
            {filteredPoints.length === 0 && <p className="p-4 font-mono text-sm text-mute">No activity matching filter.</p>}
          </div>
        </section>
      )}
    </div>
  );
}
