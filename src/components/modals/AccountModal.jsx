import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useApp } from '../../context/AppContext.jsx';
import { countryOf } from '../../hooks/useGame.js';
import NamePicker from '../ui/NamePicker.jsx';
import PointsDelta from '../ui/PointsDelta.jsx';
import RattieBadge from '../ui/RattieBadge.jsx';
import { useOscar } from '../../hooks/useOscar.js';
import MouseAvatar from '../ui/MouseAvatar.jsx';
import { formatScore } from '../../utils/format.js';
import { todayKey } from '../../firebase/punishment.js';
import { reflectionLogStatus } from '../../firebase/reflection.js';
import ModalShell from './ModalShell.jsx';

const L = ({ t, children }) => <label className="flex flex-col gap-1 font-mono text-xs font-bold uppercase">{t}{children}</label>;

function ForgotPasswordForm({ onBack, next }) {
  const { users, verifySecretWord, completePasswordReset, requestPasswordReset, closeModal, openMission } = useApp();
  const [user, setUser] = useState(null);
  const [secretWord, setSecretWord] = useState('');
  const [newSecretWord, setNewSecretWord] = useState('');
  const [stage, setStage] = useState('verify'); // 'verify' | 'secret_failed' | 'admin_notified' | 'change_pw'
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  const registeredUsers = users.filter((u) => u.registered);
  const adminUnlocked = user?.allowPasswordReset === true;

  const pickUser = (o) => {
    setUser(o);
    setMsg('');
    if (o?.allowPasswordReset) {
      setStage('change_pw');
    } else {
      setStage('verify');
    }
  };

  const handleVerifySecret = async (e) => {
    e.preventDefault();
    if (!user) return setMsg('Choose your name from the list first.');
    if (!secretWord.trim() && !adminUnlocked) return setMsg('Enter your secret word.');
    setBusy(true);
    setMsg('');
    try {
      const res = await verifySecretWord(user.id, secretWord);
      if (res.allowedByAdmin || res.matchedSecret) {
        setStage('change_pw');
      } else {
        setStage('secret_failed');
      }
    } catch (err) {
      setMsg(err.message || 'Could not verify secret word.');
    } finally {
      setBusy(false);
    }
  };

  const handleReportAdmin = async () => {
    if (!user) return;
    setBusy(true);
    setMsg('');
    try {
      await requestPasswordReset({ userId: user.id, userName: user.name });
      setStage('admin_notified');
    } catch (err) {
      setMsg(err.message || 'Could not send request to the administrator.');
    } finally {
      setBusy(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    if (!user) return setMsg('Choose your name first.');
    if (pw.length < 4) return setMsg('New password must have at least 4 characters.');
    if (pw !== pw2) return setMsg('The two passwords do not match.');
    setBusy(true);
    setMsg('');
    try {
      await completePasswordReset({
        userId: user.id,
        newPassword: pw,
        secretWord,
        newSecretWord: newSecretWord.trim(),
      });
      next ? openMission(next) : closeModal();
    } catch (err) {
      setMsg(err.message || 'Could not change password.');
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-extrabold uppercase text-base">Reset your password</h3>
        <button type="button" onClick={onBack} className="font-mono text-xs font-bold underline cursor-pointer">
          ← Back to Sign in
        </button>
      </div>

      <L t="Your name *">
        <NamePicker options={registeredUsers} value={user?.id} onChange={pickUser} />
      </L>

      {stage === 'verify' && (
        <form onSubmit={handleVerifySecret} className="flex flex-col gap-3">
          <p className="text-xs text-[#4b4731]">
            Enter the secret word you created when registering to unlock the password change form.
          </p>
          <L t="Secret word *">
            <input
              className="input"
              required
              placeholder="Your secret word…"
              value={secretWord}
              onChange={(e) => { setSecretWord(e.target.value); setMsg(''); }}
            />
          </L>
          {msg && <p className="font-mono text-sm font-bold text-hot">{msg}</p>}
          <button type="submit" disabled={busy} className="btn bg-sun text-ink w-full disabled:opacity-50">
            {busy ? 'Checking…' : 'Verify secret word & change password'}
          </button>
        </form>
      )}

      {stage === 'secret_failed' && (
        <div className="flex flex-col gap-3">
          <div className="border-[3px] border-ink rounded-xl bg-hot/10 p-3.5 text-sm font-bold text-ink">
            Unfortunately, your secret word is incorrect. Please contact the administrator for help.
          </div>
          {msg && <p className="font-mono text-sm font-bold text-hot">{msg}</p>}
          <button
            type="button"
            disabled={busy}
            onClick={handleReportAdmin}
            className="btn bg-hot text-white w-full disabled:opacity-50"
          >
            {busy ? 'Sending…' : '🆘 Report problem to Admin'}
          </button>
          <button
            type="button"
            onClick={() => { setStage('verify'); setMsg(''); }}
            className="font-mono text-xs font-bold underline text-center cursor-pointer"
          >
            Try another secret word
          </button>
        </div>
      )}

      {stage === 'admin_notified' && (
        <div className="flex flex-col gap-3">
          <div className="border-[3px] border-ink rounded-xl bg-neon p-4 text-sm font-bold text-ink">
            Please wait a few minutes — the administrator will fix your issue, and you will be able to log in to your page again.
          </div>
          <p className="font-mono text-xs text-mute">
            As soon as the administrator approves your reset, open “Forgot password?” and pick your name to set your new password!
          </p>
          <button type="button" onClick={onBack} className="btn bg-white text-ink w-full">
            Return to Sign in
          </button>
        </div>
      )}

      {stage === 'change_pw' && (
        <form onSubmit={handleChangePassword} className="flex flex-col gap-3">
          <div className="border-2 border-ink rounded-xl bg-neon/40 px-3 py-2 font-mono text-xs font-bold">
            {adminUnlocked
              ? '✓ Administrator unlocked password change for your account!'
              : '✓ Secret word verified! Enter your new password below.'}
          </div>
          <L t="New password *">
            <input
              className="input"
              type="password"
              required
              autoComplete="new-password"
              value={pw}
              onChange={(e) => setPw(e.target.value)}
            />
          </L>
          <L t="Repeat new password *">
            <input
              className="input"
              type="password"
              required
              autoComplete="new-password"
              value={pw2}
              onChange={(e) => setPw2(e.target.value)}
            />
          </L>
          {adminUnlocked && (
            <L t="New secret word (optional)">
              <input
                className="input"
                maxLength={50}
                placeholder="Save a new secret word for future recovery"
                value={newSecretWord}
                onChange={(e) => setNewSecretWord(e.target.value)}
              />
            </L>
          )}
          {msg && <p className="font-mono text-sm font-bold text-hot">{msg}</p>}
          <button type="submit" disabled={busy} className="btn bg-neon text-ink w-full disabled:opacity-50">
            {busy ? 'Saving…' : '🔑 Change password & sign in'}
          </button>
        </form>
      )}
    </div>
  );
}

function AuthForm({ next }) {
  const { users, registerAccount, loginAccount, closeModal, openMission } = useApp();
  const [tab, setTab] = useState('register'); // 'register' | 'login' | 'forgot'
  const [user, setUser] = useState(null);
  const [country, setCountry] = useState('');
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [secretWord, setSecretWord] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  if (tab === 'forgot') {
    return <ForgotPasswordForm onBack={() => { setTab('login'); setMsg(''); }} next={next} />;
  }

  const options = users.filter((u) => (tab === 'register' ? !u.registered : u.registered));
  const switchTab = (k) => { setTab(k); setUser(null); setPw(''); setPw2(''); setSecretWord(''); setMsg(''); };
  const pick = (o) => { setUser(o); setMsg(''); if (o && tab === 'register' && !country) setCountry(countryOf(o)); };

  const submit = async (e) => {
    e.preventDefault();
    if (!user) return setMsg('Choose your name from the list first.');
    if (tab === 'register') {
      if (pw.length < 4) return setMsg('Password must have at least 4 characters.');
      if (pw !== pw2) return setMsg('The two passwords are different.');
      if (secretWord.trim().length < 2) return setMsg('Write a secret word (at least 2 characters) in case you forget your password.');
    }
    setBusy(true); setMsg('');
    try {
      if (tab === 'register') await registerAccount({ userId: user.id, country: country.trim(), password: pw, secretWord });
      else await loginAccount({ userId: user.id, password: pw });
      next ? openMission(next) : closeModal();
    } catch (err) { setMsg(err.message); setBusy(false); }
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <div className="flex gap-2">
        {[['register', 'Register'], ['login', 'Sign in']].map(([k, label]) => (
          <button type="button" key={k} onClick={() => switchTab(k)}
            className={`flex-1 border-[3px] border-ink rounded-xl px-3 py-2 font-mono text-sm font-bold uppercase ${tab === k ? 'bg-sun shadow-b4' : 'bg-white'}`}>{label}</button>
        ))}
      </div>
      <p className="text-sm text-[#4b4731]">
        {tab === 'register'
          ? 'First time here? Find your name in the list, add your country, create a password, and set a secret word.'
          : 'Choose your name and enter the password you created.'}
      </p>
      <L t="Your name *"><NamePicker key={tab} options={options} value={user?.id} onChange={pick} /></L>
      {tab === 'register' && <L t="Country *"><input className="input" required maxLength={30} placeholder="e.g. Ukraine" value={country} onChange={(e) => setCountry(e.target.value)} /></L>}
      <L t={tab === 'register' ? 'Create password *' : 'Password *'}>
        <input className="input" type="password" required autoComplete={tab === 'register' ? 'new-password' : 'current-password'} value={pw} onChange={(e) => setPw(e.target.value)} />
      </L>
      {tab === 'register' && <L t="Repeat password *"><input className="input" type="password" required autoComplete="new-password" value={pw2} onChange={(e) => setPw2(e.target.value)} /></L>}
      {tab === 'register' && (
        <L t="Secret word *">
          <input
            className="input"
            required
            maxLength={50}
            placeholder="Write a secret word in case you forget your password"
            value={secretWord}
            onChange={(e) => setSecretWord(e.target.value)}
          />
          <span className="font-mono text-[10px] font-medium normal-case text-mute">
            Write a secret word in case you forget your password.
          </span>
        </L>
      )}
      {msg && <p className="font-mono text-sm font-bold text-hot">{msg}</p>}
      <button type="submit" disabled={busy} className="btn bg-neon w-full disabled:opacity-50">{busy ? '…' : tab === 'register' ? 'Register' : 'Sign in'}</button>
      {tab === 'login' && (
        <div className="text-center pt-1">
          <button
            type="button"
            onClick={() => { setTab('forgot'); setMsg(''); }}
            className="font-mono text-xs text-mute hover:text-ink underline cursor-pointer"
          >
            Forgot password?
          </button>
        </div>
      )}
    </form>
  );
}

function Account() {
  const { profile, rank, wallet2048, users, myHistory, reflectionConfig, reflectionLogs, logoutAccount, closeModal } = useApp();
  const { myTeam, nameOf } = useOscar();
  const myReflectionTeam = (reflectionConfig?.teams || []).find((t) => Array.isArray(t.memberIds) && t.memberIds.includes(profile.id));
  const today = todayKey();
  const todayLog = myReflectionTeam ? reflectionLogs.find((l) => l.teamId === myReflectionTeam.id && l.day === today) : null;
  const todayStatus = todayLog ? reflectionLogStatus(todayLog) : null;

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3.5 min-w-0">
          <Link to="/mouse-avatar" onClick={closeModal} title="Customize my mouse" className="shrink-0 hover:scale-105 transition-transform">
            <MouseAvatar user={profile} size="w-16 h-16 sm:w-20 sm:h-20" />
          </Link>
          <div className="min-w-0">
            <div className="text-xl sm:text-2xl md:text-3xl font-extrabold uppercase break-words">{profile.name}<RattieBadge event={profile.lastRattieEvent} /></div>
            <div className="font-mono text-sm text-mute">{countryOf(profile) || '—'}</div>
            <Link
              to="/mouse-avatar"
              onClick={closeModal}
              className="btn bg-[#FDB5D0] text-ink !px-3 !py-1 text-[11px] mt-2 inline-flex"
            >
              🐭 Customize mouse →
            </Link>
          </div>
        </div>
        <div className="text-right">
          <div className="text-2xl sm:text-3xl font-extrabold">{formatScore(profile.score)} <span className="text-base">PTS</span></div>
          <div className="font-mono text-xs font-bold text-mute">Rank #{rank} of {users.length}</div>
          <div className="font-mono text-[11px] font-bold text-mute mt-0.5">{wallet2048.toLocaleString('en-US')} 2048 PTS</div>
        </div>
      </div>
      {myReflectionTeam && (
        <div className="border-[3px] border-ink rounded-xl overflow-hidden">
          <div className="bg-cobalt text-white border-b-[3px] border-ink px-4 py-2 font-mono text-xs font-bold uppercase flex items-center justify-between gap-2">
            <span>🪞 My reflection team</span>
            {todayStatus === 'approved' ? (
              <span className="tag bg-neon text-ink">DONE TODAY ✓</span>
            ) : todayStatus === 'pending' ? (
              <span className="tag bg-sun text-ink">PADLET REVIEW PENDING</span>
            ) : (
              <span className="tag bg-white text-ink">NOT SENT TODAY</span>
            )}
          </div>
          <div className="p-4 flex flex-col gap-2 bg-white">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-lg font-extrabold uppercase break-words">{myReflectionTeam.name}</div>
              <Link to="/reflection" onClick={closeModal} className="tag bg-sun text-ink">Open reflection →</Link>
            </div>
            <div className="flex flex-wrap gap-2">
              {(myReflectionTeam.memberIds || []).map((u) => (
                <span key={u} className={`tag ${u === profile.id ? 'bg-sun' : 'bg-white'}`}>
                  {nameOf(u)}{u === profile.id ? ' (you)' : ''}
                </span>
              ))}
            </div>
          </div>
        </div>
      )}
      {myTeam && (
        <div className="border-[3px] border-ink rounded-xl overflow-hidden">
          <div className="bg-sun border-b-[3px] border-ink px-4 py-2 font-mono text-xs font-bold uppercase">🎬 My film crew</div>
          <div className="p-4 flex flex-col gap-2">
            <div className="text-lg font-extrabold uppercase break-words">{myTeam.title}</div>
            <div className="font-mono text-xs"><b>Director:</b> {nameOf(myTeam.directorId)}</div>
            <div className="flex flex-wrap gap-2">
              {(myTeam.memberIds || []).map((u) => <span key={u} className={`tag ${u === myTeam.directorId ? 'bg-sun' : 'bg-white'}`}>{nameOf(u)}{u === profile.id ? ' (you)' : ''}</span>)}
            </div>
          </div>
        </div>
      )}
      <div className="border-[3px] border-ink rounded-xl overflow-hidden">
        <div className="bg-paper border-b-[3px] border-ink px-4 py-2 font-mono text-xs font-bold uppercase">Latest point changes</div>
        <ul className="divide-y-2 divide-ink/10 max-h-56 overflow-y-auto">
          {myHistory.map((l) => (
            <li key={l.id} className="px-4 py-2 flex justify-between gap-3 text-sm">
              <span>{l.reason}</span><PointsDelta change={l} />
            </li>
          ))}
          {myHistory.length === 0 && <li className="px-4 py-3 font-mono text-sm text-mute">No points yet. Complete a mission!</li>}
        </ul>
      </div>
      <div className="flex justify-between gap-3 pt-3 border-t-2 border-ink">
        <button className="btn bg-white" onClick={closeModal}>Close</button>
        <button className="btn bg-hot text-white" onClick={logoutAccount}>Log out</button>
      </div>
    </div>
  );
}

export default function AccountModal({ next }) {
  const { profile, closeModal } = useApp();
  return (
    <ModalShell title={profile ? 'My account' : 'Join the game'} onClose={closeModal} maxW="max-w-md">
      {profile ? <Account /> : <AuthForm next={next} />}
    </ModalShell>
  );
}
