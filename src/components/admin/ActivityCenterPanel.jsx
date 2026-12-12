import { useEffect, useState } from 'react';
import { useApp } from '../../context/AppContext.jsx';
import { reflectionLogStatus } from '../../firebase/reflection.js';
import { PADLET_URL, REFLECTION_POINTS_PER_DAY, RESET_EMAIL_WEBHOOK_URL, SITE_BRAND } from '../../config/settings.js';
import { sendBrandedEmail } from '../../firebase/notify.js';
import { buildPasswordResetHtmlEmail, buildRattieResetImageUrl, buildResetActionUrl, getRattieEmailBase64 } from '../../utils/passwordResetEmail.js';
import { normalizeUrl, safeHttpUrl } from '../../utils/mission.js';
import SubmissionsPanel from './SubmissionsPanel.jsx';
import HeistAdminPanel from './HeistAdminPanel.jsx';
import SecretDealAdminPanel from './SecretDealAdminPanel.jsx';
import ConfirmModal from '../modals/ConfirmModal.jsx';

const TABS = [
  ['all', '📋 Everything'],
  ['missions', '🎯 Missions'],
  ['heists', '🕵️ Heists'],
  ['secret-deal', "🃏 Rattie's Secret"],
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
    pendingSecretDealsCount,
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
    hubSettings,
    saveHubSettings,
    openParticipant360,
  } = useApp();

  const [tab, setTab] = useState('all');
  const [filterName, setFilterName] = useState('');
  const [mailUrl, setMailUrl] = useState(() => hubSettings?.resetEmailWebhookUrl || RESET_EMAIL_WEBHOOK_URL || '');
  const [mailBusy, setMailBusy] = useState(false);
  const [mailMsg, setMailMsg] = useState('');
  const [reflBusyId, setReflBusyId] = useState(null);
  const [reflMsg, setReflMsg] = useState('');
  const [confirmResetLog, setConfirmResetLog] = useState(null);

  useEffect(() => {
    if (typeof hubSettings?.resetEmailWebhookUrl === 'string' && hubSettings.resetEmailWebhookUrl.trim()) {
      setMailUrl(hubSettings.resetEmailWebhookUrl);
    }
  }, [hubSettings?.resetEmailWebhookUrl]);

  const saveMailerUrl = async (e) => {
    e.preventDefault();
    setMailBusy(true);
    setMailMsg('');
    try {
      const clean = String(mailUrl || '').trim();
      if (clean && !/^https:\/\//i.test(clean)) throw new Error('URL must start with https://');
      await saveHubSettings({ resetEmailWebhookUrl: clean });
      setMailMsg('✓ Saved');
    } catch (err) {
      setMailMsg(err?.message || 'Error');
    } finally {
      setMailBusy(false);
    }
  };

  const sendTestMail = async () => {
    const clean = String(mailUrl || '').trim();
    if (!/^https:\/\//i.test(clean)) return setMailMsg('URL must start with https://');
    setMailBusy(true);
    setMailMsg('');
    try {
      const resetUrl = buildResetActionUrl();
      const rattieImageUrl = buildRattieResetImageUrl();
      const rattieBase64 = await getRattieEmailBase64();
      const res = await sendBrandedEmail(
        {
          event: 'password_reset_email',
          to: SITE_BRAND.developerEmail,
          userName: 'Test Participant',
          subject: `${SITE_BRAND.name} — Password Reset (Test)`,
          siteName: SITE_BRAND.name,
          teamSignature: SITE_BRAND.teamSignature,
          developerEmail: SITE_BRAND.developerEmail,
          resetUrl,
          rattieImageUrl,
          rattieBase64,
          htmlBody: buildPasswordResetHtmlEmail({ userName: 'Test Participant', resetUrl, rattieImageUrl }),
        },
        clean,
      );
      if (!res.ok) {
        setMailMsg('✕ Script blocked (401): set Apps Script access to "Anyone"');
      } else {
        setMailMsg(`✓ Test sent to ${SITE_BRAND.developerEmail}`);
      }
    } catch (err) {
      setMailMsg(err?.message || 'Error');
    } finally {
      setMailBusy(false);
    }
  };

  const nameOf = (id) => users.find((u) => u.id === id)?.name || 'Unknown';
  const pendingMissions = submissions.filter((s) => s.status === 'pending');
  const pendingHeists = stealRequests.filter((r) => r.status === 'pending');
  const pendingReflections = reflectionLogs.filter((l) => reflectionLogStatus(l) === 'pending');
  const pendingPwResets = passwordResets.filter((r) => r.status === 'pending');
  const rawPadletUrl = reflectionConfig?.padletUrl || PADLET_URL;
  const padletUrl = safeHttpUrl(rawPadletUrl) || normalizeUrl(rawPadletUrl);

  const q = filterName.trim().toLowerCase();
  const filteredPoints = pointsLog.filter((l) => {
    if (!q) return true;
    const uname = nameOf(l.userId).toLowerCase();
    const rsn = String(l.reason || '').toLowerCase();
    return uname.includes(q) || rsn.includes(q);
  });

  const handleApproveReflection = async (l) => {
    setReflBusyId(l.id);
    setReflMsg('');
    try {
      const res = await approveReflectionLog(l);
      setReflMsg(`✓ Approved ${res.teamName} (+${res.points} PTS to ${res.creditedCount} members).`);
    } catch (err) {
      setReflMsg(err?.message || 'Could not approve reflection.');
    } finally {
      setReflBusyId(null);
    }
  };

  const handleResetReflection = (l) => {
    setConfirmResetLog(l);
  };

  const confirmResetReflectionAction = async () => {
    const l = confirmResetLog;
    if (!l) return;
    setConfirmResetLog(null);
    setReflBusyId(l.id);
    setReflMsg('');
    try {
      await resetReflectionLog(l);
      setReflMsg(`Returned ${l.teamName}'s reflection (${l.day}) so they can resubmit.`);
    } catch (err) {
      setReflMsg(err?.message || 'Could not return reflection.');
    } finally {
      setReflBusyId(null);
    }
  };

  const renderReflectionRow = (l) => {
    const st = reflectionLogStatus(l);
    const pts = l.points || REFLECTION_POINTS_PER_DAY;
    const rowBusy = reflBusyId === l.id;
    return (
      <div key={l.id} className="p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="font-extrabold uppercase flex flex-wrap items-center gap-2">
            <span>{l.teamName} · {l.day}</span>
            <span className={`tag !text-[10px] ${st === 'pending' ? 'bg-sun text-ink' : 'bg-neon text-ink'}`}>
              {st === 'pending' ? 'PADLET REVIEW NEEDED' : `+${pts} PTS AWARDED`}
            </span>
          </div>
          <div className="font-mono text-xs text-mute mt-0.5">
            Submitted by <b>{l.confirmedByName}</b> · {(l.memberIds || []).length} members
          </div>
          <div className="flex flex-wrap gap-1.5 mt-1.5">
            {(l.memberIds || []).map((uid) => (
              <button
                key={uid}
                type="button"
                onClick={() => openParticipant360(uid)}
                className="tag !text-[10px] bg-paper text-ink dark:text-fg hover:bg-sun hover:text-ink cursor-pointer"
                title="Open 360° card"
              >
                {nameOf(uid)}
              </button>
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
                disabled={rowBusy}
                className="tag bg-neon text-ink disabled:opacity-50"
                onClick={() => handleApproveReflection(l)}
              >
                {rowBusy ? '…' : `✓ Approve & Award +${pts} PTS`}
              </button>
              <button
                type="button"
                disabled={rowBusy}
                className="tag bg-hot text-white disabled:opacity-50"
                onClick={() => handleResetReflection(l)}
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
      <div className="flex flex-wrap gap-2.5">
        {TABS.map(([id, label]) => {
          const active = tab === id;
          let badge = null;
          if (id === 'missions' && pendingMissions.length > 0) badge = pendingMissions.length;
          if (id === 'heists' && pendingHeists.length > 0) badge = pendingHeists.length;
          if (id === 'secret-deal' && pendingSecretDealsCount > 0) badge = pendingSecretDealsCount;
          if (id === 'reflections' && pendingReflections.length > 0) badge = pendingReflections.length;
          if (id === 'passwords' && pendingPwResets.length > 0) badge = pendingPwResets.length;
          const totalWaiting = pendingMissions.length + pendingHeists.length + (pendingSecretDealsCount || 0) + pendingReflections.length + pendingPwResets.length;
          if (id === 'all' && totalWaiting > 0) badge = totalWaiting;
          return (
            <button
              type="button"
              key={id}
              onClick={() => setTab(id)}
              className={`relative btn !px-3 !py-1.5 text-xs ${active ? 'bg-sun text-ink' : 'bg-white dark:bg-[#232732] text-ink dark:text-fg'}`}
            >
              <span>{label}</span>
              {badge !== null && (
                <span className="absolute -top-2 -right-2 min-w-[18px] h-[18px] px-1 rounded-full bg-hot text-white border-2 border-ink font-mono text-[9px] font-extrabold inline-flex items-center justify-center leading-none shadow-[1px_1px_0_#111] pointer-events-none">
                  {badge > 99 ? '99+' : badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {reflMsg && (
        <div className="border-[2.5px] border-ink rounded-xl bg-sun/80 text-ink px-3.5 py-2 font-mono text-xs font-bold flex items-center justify-between gap-2">
          <span>{reflMsg}</span>
          <button type="button" onClick={() => setReflMsg('')} className="tag bg-white text-ink !text-[10px]">✕</button>
        </div>
      )}

      {tab === 'all' && (
        <div className="flex flex-col gap-5">
          {/* Quick stats */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="border-[3px] border-ink rounded-xl bg-sun text-ink p-3 shadow-b4">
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
            <div className="border-[3px] border-ink rounded-xl bg-[#FF94B8] text-ink p-3 shadow-b4">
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
              <div className="divide-y-2 divide-ink dark:divide-line/30 bg-white dark:bg-[#1B1E26]">
                {pendingPwResets.map((r) => (
                  <div key={r.id} className="p-3 flex flex-wrap items-center justify-between gap-3">
                    <div className="text-sm">
                      <button
                        type="button"
                        onClick={() => openParticipant360(r.userId)}
                        className="font-bold hover:underline cursor-pointer text-left"
                      >
                        {r.userName || nameOf(r.userId)}
                      </button>
                      {r.email ? ` (${r.email})` : ''} needs permission to set a new password.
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
              <div className="divide-y-2 divide-ink dark:divide-line/30 bg-white dark:bg-[#1B1E26]">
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
              <div className="divide-y-2 divide-ink dark:divide-line/30 bg-white dark:bg-[#1B1E26]">
                {pendingHeists.map((r) => {
                  const targetsSummary = Array.isArray(r.targets) && r.targets.length > 1
                    ? r.targets.map((t) => `${t.victimName} (-${t.amount})`).join(', ')
                    : r.victimName;
                  return (
                    <div key={r.id} className="p-3 flex flex-wrap items-center justify-between gap-3">
                      <div className="text-sm">
                        <button type="button" onClick={() => openParticipant360(r.thiefId)} className="font-bold hover:underline cursor-pointer">{r.thiefName}</button> → steals <b>{r.amount} PTS</b> from <b>{targetsSummary}</b> ({r.taskTitle})
                        {r.comment && <span className="ml-2 font-mono text-xs text-mute">“{r.comment}”</span>}
                      </div>
                      <div className="flex gap-2">
                        <button type="button" className="tag bg-hot text-white" onClick={() => rejectStealRequest(r.id)}>✕ Reject</button>
                        <button type="button" className="tag bg-neon text-ink" onClick={() => approveStealRequest(r)}>✓ Approve</button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* Recent Reflections */}
          <section className="box overflow-hidden">
            <div className="bg-cobalt text-white border-b-[3px] border-ink px-4 py-2.5 font-mono font-bold uppercase">
              🪞 Recent daily reflections ({reflectionLogs.length})
            </div>
            <div className="divide-y-2 divide-ink dark:divide-line/30 bg-white dark:bg-[#1B1E26]">
              {reflectionLogs.slice(0, 15).map(renderReflectionRow)}
              {reflectionLogs.length === 0 && <p className="p-3 font-mono text-xs text-mute">No reflection submissions yet.</p>}
            </div>
          </section>
        </div>
      )}

      {tab === 'missions' && <SubmissionsPanel />}

      {tab === 'heists' && <HeistAdminPanel />}

      {tab === 'secret-deal' && <SecretDealAdminPanel />}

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
          <div className="divide-y-2 divide-ink dark:divide-line/30 bg-white dark:bg-[#1B1E26]">
            {reflectionLogs.map(renderReflectionRow)}
            {reflectionLogs.length === 0 && <p className="p-4 font-mono text-sm text-mute">No daily reflections logged yet.</p>}
          </div>
        </section>
      )}

      {tab === 'passwords' && (
        <div className="flex flex-col gap-5">
          <section className="box overflow-hidden bg-white dark:bg-[#1B1E26]">
            <div className="bg-ink dark:bg-[#0D0F14] text-white border-b-[3px] border-ink dark:border-line px-4 py-2.5 font-mono text-xs font-bold uppercase">
              ✉️ Password reset email script URL
            </div>
            <form onSubmit={saveMailerUrl} className="p-4 bg-paper flex flex-col sm:flex-row gap-2 items-stretch sm:items-center">
              <input
                type="url"
                className="input flex-1 !shadow-none !py-2 text-xs font-mono"
                placeholder="https://script.google.com/macros/s/.../exec"
                value={mailUrl}
                onChange={(e) => { setMailUrl(e.target.value); setMailMsg(''); }}
              />
              <button type="submit" disabled={mailBusy} className="btn bg-neon text-ink text-xs whitespace-nowrap disabled:opacity-50">
                {mailBusy ? 'Saving…' : 'Save URL'}
              </button>
              <button
                type="button"
                disabled={mailBusy || !String(mailUrl || '').trim()}
                onClick={sendTestMail}
                className="btn bg-sun text-ink text-xs whitespace-nowrap disabled:opacity-40"
              >
                Send test email
              </button>
              {mailMsg && <span className="font-mono text-xs font-bold px-2">{mailMsg}</span>}
            </form>
          </section>

          <section className="box overflow-hidden">
            <div className="bg-hot text-white border-b-[3px] border-ink px-4 py-3 font-mono font-bold uppercase">
              🔑 Password recovery requests ({passwordResets.length})
            </div>
            <div className="divide-y-2 divide-ink dark:divide-line/30 bg-white dark:bg-[#1B1E26]">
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
          <div className="bg-[#FF94B8] text-ink border-b-[3px] border-ink px-4 py-3 font-mono font-bold uppercase">
            📦 Punishment box activity ({punishments.length})
          </div>
          <div className="divide-y-2 divide-ink dark:divide-line/30 bg-white dark:bg-[#1B1E26]">
            {[...punishments]
              .sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0))
              .map((p) => (
                <div key={p.id} className="p-3.5 flex flex-wrap justify-between gap-2 text-sm">
                  <div className="min-w-0 flex-1">
                    <p className="font-bold">“{p.text}”</p>
                    <div className="font-mono text-xs text-mute mt-0.5">
                      Written by <b className="text-ink dark:text-fg">{p.userName}</b>
                      {p.drawn && <> · Drawn by <b className="text-ink dark:text-fg">{p.drawnByName}</b></>}
                    </div>
                  </div>
                  <span className={`tag text-ink self-start ${p.drawn ? 'bg-sun' : 'bg-neon'}`}>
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
          <div className="bg-ink dark:bg-[#0D0F14] text-white border-b-[3px] border-ink dark:border-line px-4 py-3 font-mono font-bold uppercase flex flex-wrap justify-between gap-2">
            <span>⚡ Full points &amp; activity log ({filteredPoints.length})</span>
            <input
              type="text"
              value={filterName}
              onChange={(e) => setFilterName(e.target.value)}
              placeholder="Filter by name or activity…"
              className="border-2 border-white rounded-lg px-2.5 py-1 text-xs font-mono text-ink dark:text-fg bg-white dark:bg-[#14171F]"
            />
          </div>
          <div className="divide-y-2 divide-ink dark:divide-line/30 bg-white dark:bg-[#1B1E26]">
            {filteredPoints.map((l) => (
              <div key={l.id} className="p-3 flex flex-wrap items-center justify-between gap-2 text-sm">
                <div className="min-w-0">
                  <button
                    type="button"
                    onClick={() => openParticipant360(l.userId)}
                    className="font-bold hover:underline cursor-pointer text-left"
                    title="Open 360° card"
                  >
                    {nameOf(l.userId)}
                  </button> — <span className="text-[#3b3728] dark:text-fg/80">{l.reason}</span>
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

      {confirmResetLog && (
        <ConfirmModal
          title="Return reflection?"
          message={`Return ${confirmResetLog.teamName}'s reflection (${confirmResetLog.day}) so they can finish Padlet and resubmit?`}
          confirmLabel="Return"
          danger
          zClass="z-[70]"
          onConfirm={confirmResetReflectionAction}
          onCancel={() => setConfirmResetLog(null)}
        />
      )}
    </div>
  );
}
