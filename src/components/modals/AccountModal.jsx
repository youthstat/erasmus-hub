import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useApp } from '../../context/AppContext.jsx';
import { countryOf } from '../../hooks/useGame.js';
import PointsDelta from '../ui/PointsDelta.jsx';
import RattieBadge from '../ui/RattieBadge.jsx';
import { useOscar } from '../../hooks/useOscar.js';
import MouseAvatar from '../ui/MouseAvatar.jsx';
import { formatScore } from '../../utils/format.js';
import { todayKey } from '../../firebase/punishment.js';
import { reflectionLogStatus } from '../../firebase/reflection.js';
import { SPRITES } from '../mascot/sprites.js';
import { SITE_BRAND } from '../../config/settings.js';
import { HUB_STICKERS } from '../../assets/stickers/index.js';
import { V2_STICKERS } from '../../assets/v2_stickers/index.js';
import ModalShell from './ModalShell.jsx';

const L = ({ t, children }) => <label className="flex flex-col gap-1 font-mono text-xs font-bold uppercase">{t}{children}</label>;

function ForgotPasswordForm({ onBack, next }) {
  const { sendEmailPasswordReset, completePasswordReset, requestPasswordReset, closeModal, openMission } = useApp();
  const [identifier, setIdentifier] = useState('');
  const [targetUser, setTargetUser] = useState(null);
  const [stage, setStage] = useState('lookup'); // 'lookup' | 'email_sent' | 'fallback_admin' | 'admin_notified' | 'change_pw'
  const [sentEmail, setSentEmail] = useState('');
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  const handleLookup = async (e) => {
    e.preventDefault();
    if (!identifier.trim()) return setMsg('Enter your email or name first.');
    setBusy(true);
    setMsg('');
    try {
      const res = await sendEmailPasswordReset(identifier.trim());
      setTargetUser(res.user);
      if (res.status === 'unlocked') {
        setStage('change_pw');
      } else if (res.status === 'email_sent') {
        setSentEmail(res.email);
        setStage('email_sent');
      } else if (res.status === 'provider_disabled') {
        setSentEmail(res.email || '');
        setStage('provider_disabled');
      } else {
        setSentEmail(res.email || '');
        setStage('fallback_admin');
      }
    } catch (err) {
      setMsg(err.message || 'Could not find your account.');
    } finally {
      setBusy(false);
    }
  };

  const handleReportAdmin = async () => {
    if (!targetUser) return;
    setBusy(true);
    setMsg('');
    try {
      await requestPasswordReset({
        userId: targetUser.id,
        userName: targetUser.name,
        email: targetUser.email || sentEmail || '',
      });
      setStage('admin_notified');
    } catch (err) {
      setMsg(err.message || 'Could not notify the organizer.');
    } finally {
      setBusy(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    if (!targetUser) return setMsg('Account not found.');
    if (pw.length < 6) return setMsg('New password must have at least 6 characters.');
    if (pw !== pw2) return setMsg('The two passwords do not match.');
    setBusy(true);
    setMsg('');
    try {
      await completePasswordReset({ userId: targetUser.id, newPassword: pw });
      next ? openMission(next) : closeModal();
    } catch (err) {
      setMsg(err.message || 'Could not change password.');
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-2">
        <span className="tag bg-ink text-white !text-[10px] tracking-wider">{SITE_BRAND.name}</span>
        <button type="button" onClick={onBack} className="font-mono text-xs font-bold underline cursor-pointer">
          ← Back to Sign in
        </button>
      </div>

      {/* Professional HUB FOR YOUTH + Rattie Patty header card */}
      <div className="border-[3px] border-ink rounded-2xl bg-gradient-to-br from-[#FFF4B8] via-[#FFFDF2] to-[#FFE2EC] text-ink p-3.5 shadow-b4 flex items-center gap-3.5">
        <div className="w-16 h-16 shrink-0 rounded-xl border-2 border-ink bg-white p-1 flex items-center justify-center overflow-hidden">
          <img
            src={SPRITES.passwordReset.src}
            alt="Rattie Patty — Password Recovery"
            draggable={false}
            className="w-full h-full object-contain"
          />
        </div>
        <div className="min-w-0">
          <div className="font-mono text-[10px] font-extrabold uppercase text-cobalt">
            From the {SITE_BRAND.teamSignature}
          </div>
          <h3 className="font-extrabold uppercase text-base leading-tight text-ink">Password Recovery</h3>
          <p className="text-[11px] text-[#4b4731] mt-0.5 leading-snug">
            Quick reset via email — no waiting required.
          </p>
        </div>
      </div>

      {stage === 'lookup' && (
        <form onSubmit={handleLookup} className="flex flex-col gap-3">
          <p className="text-sm text-[#4b4731] dark:text-[#C7CBD6]">
            Enter the email (or name) you registered with. We will send a password-reset link from <b>{SITE_BRAND.teamSignature}</b>.
          </p>
          <L t="Email or name">
            <input
              className="input"
              required
              autoComplete="email"
              placeholder="you@example.com or your name"
              value={identifier}
              onChange={(e) => { setIdentifier(e.target.value); setMsg(''); }}
            />
          </L>
          {msg && <p className="font-mono text-sm font-bold text-hot">{msg}</p>}
          <button type="submit" disabled={busy} className="btn bg-sun text-ink w-full disabled:opacity-50">
            {busy ? 'Sending…' : 'Send reset email →'}
          </button>
        </form>
      )}

      {stage === 'email_sent' && (
        <div className="flex flex-col gap-3">
          <div className="border-[3px] border-ink rounded-xl bg-neon p-4 text-sm font-bold text-ink">
            ✓ Reset email sent to {sentEmail}!
          </div>
          <p className="text-sm text-[#4b4731] dark:text-[#C7CBD6]">
            Open the link in your inbox (check spam too), choose a new password, and sign back in to <b>{SITE_BRAND.name}</b>.
          </p>
          <button type="button" onClick={onBack} className="btn bg-sun text-ink w-full">
            Return to Sign in
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={handleReportAdmin}
            className="font-mono text-xs font-bold underline text-center text-mute hover:text-ink cursor-pointer disabled:opacity-50"
          >
            Didn&apos;t receive the email? Notify organizer
          </button>
        </div>
      )}

      {(stage === 'fallback_admin' || stage === 'provider_disabled') && (
        <div className="flex flex-col gap-3">
          <div className="border-[3px] border-ink rounded-xl bg-sun/40 p-3.5 text-sm font-bold text-ink">
            {stage === 'provider_disabled' ? (
              <>Automatic email reset requires Email/Password sign-in to be enabled in Firebase Authentication. Meanwhile, an organizer can unlock password change for <b>{targetUser?.name}</b> in 1 click.</>
            ) : (
              <>Automatic reset emails are not active for <b>{targetUser?.name}</b> yet, so an organizer can unlock password change for you in 1 click.</>
            )}
          </div>
          {msg && <p className="font-mono text-sm font-bold text-hot">{msg}</p>}
          <button
            type="button"
            disabled={busy}
            onClick={handleReportAdmin}
            className="btn bg-hot text-white w-full disabled:opacity-50"
          >
            {busy ? 'Sending…' : '🆘 Ask organizer to unlock password change'}
          </button>
          <button
            type="button"
            onClick={() => { setStage('lookup'); setMsg(''); }}
            className="font-mono text-xs font-bold underline text-center cursor-pointer"
          >
            Try a different email
          </button>
        </div>
      )}

      {stage === 'admin_notified' && (
        <div className="flex flex-col gap-3">
          <div className="border-[3px] border-ink rounded-xl bg-neon p-4 text-sm font-bold text-ink">
            ✓ Organizer notified! Once they approve your reset, enter your email or name here in “Forgot password?” to set your new password.
          </div>
          <button type="button" onClick={onBack} className="btn bg-white text-ink w-full">
            Return to Sign in
          </button>
        </div>
      )}

      {stage === 'change_pw' && (
        <form onSubmit={handleChangePassword} className="flex flex-col gap-3">
          <div className="border-2 border-ink rounded-xl bg-neon/40 px-3 py-2 font-mono text-xs font-bold">
            ✓ Organizer unlocked password change for {targetUser?.name}! Enter your new password below.
          </div>
          <L t="New password (min 6 characters)">
            <input
              className="input"
              type="password"
              required
              minLength={6}
              autoComplete="new-password"
              value={pw}
              onChange={(e) => setPw(e.target.value)}
            />
          </L>
          <L t="Repeat new password">
            <input
              className="input"
              type="password"
              required
              minLength={6}
              autoComplete="new-password"
              value={pw2}
              onChange={(e) => setPw2(e.target.value)}
            />
          </L>
          {msg && <p className="font-mono text-sm font-bold text-hot">{msg}</p>}
          <button type="submit" disabled={busy} className="btn bg-neon text-ink w-full disabled:opacity-50">
            {busy ? 'Saving…' : '🔑 Save new password & sign in'}
          </button>
        </form>
      )}

      <div className="border-2 border-ink dark:border-line rounded-xl bg-paper px-3 py-2 font-mono text-[11px] text-[#4b4731] dark:text-[#C7CBD6] flex flex-wrap items-center justify-between gap-1">
        <span>For additional details:</span>
        <a
          href={`mailto:${SITE_BRAND.developerEmail}?subject=${encodeURIComponent(`${SITE_BRAND.name} — Password Help`)}`}
          className="font-bold text-cobalt dark:text-[#7AA2FF] underline break-all"
        >
          {SITE_BRAND.developerEmail}
        </a>
      </div>
    </div>
  );
}

function AuthForm({ next }) {
  const { users, registerSelfAccount, loginByIdentifier, closeModal, openMission, theme, toggleTheme } = useApp();
  const [tab, setTab] = useState('register'); // 'register' | 'login' | 'forgot'
  const [selectedUserId, setSelectedUserId] = useState(null);
  const [name, setName] = useState('');
  const [listOpen, setListOpen] = useState(false);
  const [email, setEmail] = useState('');
  const [identifier, setIdentifier] = useState('');
  const [country, setCountry] = useState('');
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  const unregisteredList = users
    .filter((u) => !u.isDemo && !u.registered)
    .sort((a, b) => (a.name || '').localeCompare(b.name || ''));

  const q = name.trim().toLowerCase();
  const filteredMatches = unregisteredList
    .filter((u) => !q || (u.name || '').toLowerCase().includes(q))
    .slice(0, 40);

  const registeredExactMatch = q
    ? users.find((u) => !u.isDemo && u.registered && (u.name || '').trim().toLowerCase() === q)
    : null;

  const selectedUser = selectedUserId ? unregisteredList.find((u) => u.id === selectedUserId) : null;

  if (tab === 'forgot') {
    return <ForgotPasswordForm onBack={() => { setTab('login'); setMsg(''); }} next={next} />;
  }

  const switchTab = (k) => {
    setTab(k);
    setPw('');
    setPw2('');
    setMsg('');
    setListOpen(false);
  };

  const pickListedUser = (u) => {
    setSelectedUserId(u.id);
    setName(u.name || '');
    const c = countryOf(u);
    if (c) setCountry(c);
    setListOpen(false);
    setMsg('');
  };

  const submit = async (e) => {
    e.preventDefault();
    if (tab === 'register') {
      if (pw.length < 6) return setMsg('Password must have at least 6 characters.');
      if (pw !== pw2) return setMsg('The two passwords are different.');
    }
    setBusy(true);
    setMsg('');
    try {
      if (tab === 'register') {
        await registerSelfAccount({
          selectedUserId,
          name: name.trim(),
          email: email.trim(),
          country: country.trim(),
          password: pw,
        });
      } else {
        await loginByIdentifier({ identifier: identifier.trim(), password: pw });
      }
      next ? openMission(next) : closeModal();
    } catch (err) {
      setMsg(err.message);
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <div className="flex gap-2">
        {[['register', 'Register'], ['login', 'Sign in']].map(([k, label]) => (
          <button
            type="button"
            key={k}
            onClick={() => switchTab(k)}
            className={`flex-1 border-[3px] border-ink dark:border-line rounded-xl px-3 py-2 font-mono text-sm font-bold uppercase ${
              tab === k ? 'bg-sun text-ink shadow-b4' : 'bg-white dark:bg-[#232732] text-ink dark:text-fg'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <p className="text-sm text-[#4b4731] dark:text-[#C7CBD6]">
        {tab === 'register'
          ? 'Find your name in the participant list below — or if it is not listed, simply type your name to register yourself.'
          : 'Enter your email (or name) and password.'}
      </p>

      {tab === 'register' ? (
        <>
          <div className="flex flex-col gap-1">
            <span className="font-mono text-xs font-bold uppercase">Your name (pick from list or type new)</span>
            <div className="relative">
              <input
                className="input pr-16"
                required
                maxLength={40}
                autoComplete="off"
                placeholder="Search your name or type a new one…"
                value={name}
                onFocus={() => setListOpen(true)}
                onBlur={() => setTimeout(() => setListOpen(false), 120)}
                onChange={(e) => {
                  setName(e.target.value);
                  setSelectedUserId(null);
                  setListOpen(true);
                  setMsg('');
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') setListOpen(false);
                }}
              />
              {selectedUser ? (
                <button
                  type="button"
                  onClick={() => { setSelectedUserId(null); setName(''); setListOpen(true); }}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 tag bg-neon text-ink cursor-pointer"
                  title="Clear selection"
                >
                  ✓ Listed
                </button>
              ) : unregisteredList.length > 0 && (
                <button
                  type="button"
                  onMouseDown={(e) => { e.preventDefault(); setListOpen((v) => !v); }}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 font-mono text-[11px] font-bold underline text-cobalt dark:text-[#7AA2FF] cursor-pointer"
                >
                  {listOpen ? 'Hide' : `List (${unregisteredList.length})`}
                </button>
              )}

              {listOpen && !selectedUser && (
                <ul className="absolute z-20 left-0 right-0 mt-1 max-h-52 overflow-y-auto bg-white dark:bg-[#1B1E26] border-[3px] border-ink dark:border-line rounded-xl shadow-b4 divide-y-2 divide-ink/10 dark:divide-white/10">
                  {filteredMatches.map((u) => (
                    <li key={u.id}>
                      <button
                        type="button"
                        onMouseDown={(e) => { e.preventDefault(); pickListedUser(u); }}
                        className="w-full text-left px-3.5 py-2 hover:bg-sun/40 dark:hover:bg-[#2A2F3D] font-mono text-sm flex items-center justify-between gap-2 cursor-pointer"
                      >
                        <span className="truncate">
                          <b>{u.name}</b>
                          {countryOf(u) && <span className="text-mute"> — {countryOf(u)}</span>}
                        </span>
                        <span className={`tag !text-[9px] shrink-0 ${u.fromProject === false ? 'bg-paper text-mute' : 'bg-neon text-ink'}`}>
                          {u.fromProject === false ? 'OUTSIDE' : 'IN PROJECT'}
                        </span>
                      </button>
                    </li>
                  ))}
                  {registeredExactMatch && (
                    <li className="px-3.5 py-2 bg-hot/10 font-mono text-xs font-bold text-hot">
                      &ldquo;{registeredExactMatch.name}&rdquo; already has an account — switch to Sign in!
                    </li>
                  )}
                  {name.trim().length >= 2 && !registeredExactMatch && (
                    <li>
                      <button
                        type="button"
                        onMouseDown={(e) => { e.preventDefault(); setSelectedUserId(null); setListOpen(false); }}
                        className="w-full text-left px-3.5 py-2.5 bg-paper hover:bg-sun/35 font-mono text-xs font-bold text-ink cursor-pointer"
                      >
                        + Not on the list? Register as &ldquo;{name.trim()}&rdquo;
                      </button>
                    </li>
                  )}
                  {filteredMatches.length === 0 && name.trim().length < 2 && (
                    <li className="px-3.5 py-2.5 font-mono text-xs text-mute">
                      No pre-added names waiting. Type your own name to register!
                    </li>
                  )}
                </ul>
              )}
            </div>
            {selectedUser && (
              <span className="font-mono text-[11px] font-bold text-[#146534]">
                ✓ Selected from participant list ({selectedUser.fromProject === false ? 'Outside project' : 'From project'})
              </span>
            )}
          </div>

          <L t="Your email">
            <input
              className="input"
              type="email"
              required
              autoComplete="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => {
                const val = e.target.value;
                setEmail(val);
                setMsg('');
                const lower = val.trim().toLowerCase();
                const emailSlot = lower ? unregisteredList.find((u) => (u.emailLower || u.email || '').trim().toLowerCase() === lower) : null;
                if (emailSlot) {
                  setSelectedUserId(emailSlot.id);
                  if (!country && countryOf(emailSlot)) setCountry(countryOf(emailSlot));
                }
              }}
            />
            {email.trim() && unregisteredList.some((u) => (u.emailLower || u.email || '').trim().toLowerCase() === email.trim().toLowerCase()) && (
              <span className="font-mono text-[11px] font-bold text-[#146534] normal-case">
                ✓ Email matched pre-registered participant slot — your profile &amp; name will attach automatically!
              </span>
            )}
          </L>
          <L t="Country">
            <input
              className="input"
              required
              maxLength={30}
              placeholder="e.g. Ukraine"
              value={country}
              onChange={(e) => { setCountry(e.target.value); setMsg(''); }}
            />
          </L>
          <L t="Create password (min 6 characters)">
            <input
              className="input"
              type="password"
              required
              minLength={6}
              autoComplete="new-password"
              value={pw}
              onChange={(e) => { setPw(e.target.value); setMsg(''); }}
            />
          </L>
          <L t="Repeat password">
            <input
              className="input"
              type="password"
              required
              minLength={6}
              autoComplete="new-password"
              value={pw2}
              onChange={(e) => { setPw2(e.target.value); setMsg(''); }}
            />
          </L>
        </>
      ) : (
        <>
          <L t="Email or name">
            <input
              className="input"
              required
              autoComplete="username"
              placeholder="you@example.com or your name"
              value={identifier}
              onChange={(e) => { setIdentifier(e.target.value); setMsg(''); }}
            />
          </L>
          <L t="Password">
            <input
              className="input"
              type="password"
              required
              autoComplete="current-password"
              value={pw}
              onChange={(e) => { setPw(e.target.value); setMsg(''); }}
            />
          </L>
        </>
      )}

      {msg && <p className="font-mono text-sm font-bold text-hot">{msg}</p>}
      <button type="submit" disabled={busy} className="btn bg-neon text-ink w-full disabled:opacity-50">
        {busy ? '…' : tab === 'register' ? 'Create account & join' : 'Sign in'}
      </button>
      {tab === 'login' && (
        <div className="text-center pt-1">
          <button
            type="button"
            onClick={() => { setTab('forgot'); setMsg(''); }}
            className="font-mono text-xs text-cobalt dark:text-[#7AA2FF] hover:underline font-bold cursor-pointer"
          >
            Forgot password? Reset via email →
          </button>
        </div>
      )}
      <div className="border-t-2 border-ink/15 dark:border-line pt-3 flex items-center justify-between gap-2">
        <span className="font-mono text-[11px] font-bold uppercase text-mute">Appearance</span>
        <button
          type="button"
          onClick={toggleTheme}
          aria-pressed={theme === 'dark'}
          className={`btn !px-3 !py-1 text-[11px] ${
            theme === 'dark' ? 'bg-sun text-ink' : 'bg-white dark:bg-[#232732] text-ink dark:text-fg'
          }`}
        >
          <span aria-hidden="true">{theme === 'dark' ? '☀️' : '🌙'}</span>
          <span>{theme === 'dark' ? 'Light mode' : 'Dark mode'}</span>
        </button>
      </div>
    </form>
  );
}

function Account() {
  const { profile, isAdmin, rank, wallet2048, users, myHistory, reflectionConfig, reflectionLogs, logoutAccount, closeModal, theme, toggleTheme } = useApp();
  const { myTeam, nameOf } = useOscar();
  const myReflectionTeam = (reflectionConfig?.teams || []).find((t) => Array.isArray(t.memberIds) && t.memberIds.includes(profile.id));
  const today = todayKey();
  const todayLog = myReflectionTeam ? reflectionLogs.find((l) => l.teamId === myReflectionTeam.id && l.day === today) : null;
  const todayStatus = todayLog ? reflectionLogStatus(todayLog) : null;

  return (
    <div className="flex flex-col gap-3 sm:gap-5">
      <div className="border-[2.5px] sm:border-[3px] border-ink dark:border-line rounded-xl bg-paper p-2.5 sm:p-3.5 flex flex-col gap-2.5">
        <div className="flex items-stretch gap-2.5 sm:gap-3.5">
          <Link
            to="/mouse-avatar"
            onClick={closeModal}
            title="Wardrobe"
            className="shrink-0 w-24 sm:w-32 self-stretch min-h-[106px] sm:min-h-[136px] hover:scale-[1.02] transition-transform flex"
          >
            <MouseAvatar
              user={profile}
              size="w-full h-full"
              rounded="rounded-xl"
              border="border-[2.5px] sm:border-[3px] border-ink dark:border-line"
            />
          </Link>

          <div className="flex-1 min-w-0 flex flex-col justify-between gap-2">
            <div className="min-w-0">
              <div className="text-base sm:text-xl font-extrabold uppercase break-words leading-tight">
                {profile.name}<RattieBadge event={profile.lastRattieEvent} />
              </div>
              <div className="font-mono text-[10px] sm:text-xs text-mute mt-0.5">{countryOf(profile) || '—'}</div>
              {profile.email && <div className="font-mono text-[10px] sm:text-xs text-mute truncate">{profile.email}</div>}
              {isAdmin && !profile.isDemo && (
                <span className={`tag !text-[9px] sm:!text-[10px] mt-1 inline-block ${profile.fromProject === false ? 'bg-paper text-mute' : 'bg-neon text-ink'}`}>
                  {profile.fromProject === false ? 'NOT IN PROJECT' : 'FROM PROJECT'}
                </span>
              )}
            </div>

            <div className="border-2 border-ink dark:border-line rounded-lg bg-white dark:bg-[#1B1E26] px-2 py-1.5 sm:px-2.5 sm:py-2">
              <div className="text-base sm:text-2xl font-extrabold leading-none">
                {formatScore(profile.score)} <span className="text-[10px] sm:text-xs">PTS</span>
              </div>
              <div className="font-mono text-[10px] sm:text-xs font-bold text-mute mt-0.5">
                Rank #{rank} of {users.length} · {wallet2048.toLocaleString('en-US')} Coins
              </div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-1.5 sm:gap-2">
          <Link
            to="/mouse-avatar"
            onClick={closeModal}
            className="btn bg-[#DCD0FF] hover:bg-[#CEC0FF] text-ink !px-2 !py-1 sm:!px-3 sm:!py-1.5 text-[10px] sm:text-xs inline-flex items-center justify-center gap-1 sm:gap-1.5 border-2 rounded-lg shadow-b2"
          >
            <img src={HUB_STICKERS.wardrobeBanner} alt="" className="w-3.5 h-3.5 sm:w-4 sm:h-4 object-contain shrink-0" draggable={false} />
            <span>Wardrobe</span>
          </Link>
          <Link
            to="/reflection?tab=diary"
            onClick={closeModal}
            className="btn bg-[#FFF4B8] hover:bg-[#FFE875] text-ink !px-2 !py-1 sm:!px-3 sm:!py-1.5 text-[10px] sm:text-xs inline-flex items-center justify-center gap-1 sm:gap-1.5 border-2 rounded-lg shadow-b2"
          >
            <img src={V2_STICKERS.mouseHeart} alt="" className="w-3.5 h-3.5 sm:w-4 sm:h-4 object-contain shrink-0" draggable={false} />
            <span>Diary</span>
          </Link>
        </div>

        {/* Light / Dark theme switcher inside Account */}
        <div className="border-2 border-ink dark:border-line rounded-lg bg-white dark:bg-[#1B1E26] px-2.5 py-2 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="font-mono text-[10px] sm:text-xs font-extrabold uppercase leading-tight">
              Theme
            </div>
            <div className="font-mono text-[10px] text-mute leading-tight mt-0.5">
              {theme === 'dark' ? 'Dark version active' : 'Light version (default)'}
            </div>
          </div>
          <button
            type="button"
            onClick={toggleTheme}
            aria-pressed={theme === 'dark'}
            className={`btn !px-3 !py-1.5 min-h-[38px] text-[11px] sm:text-xs shrink-0 ${
              theme === 'dark'
                ? 'bg-sun text-ink'
                : 'bg-ink text-white'
            }`}
          >
            <span aria-hidden="true">{theme === 'dark' ? '☀️' : '🌙'}</span>
            <span>{theme === 'dark' ? 'Light version' : 'Dark version'}</span>
          </button>
        </div>
      </div>
      {myReflectionTeam && (
        <div className="border-[2.5px] sm:border-[3px] border-ink dark:border-line rounded-xl overflow-hidden">
          <div className="bg-cobalt text-white border-b-[2.5px] sm:border-b-[3px] border-ink dark:border-line px-2.5 py-1.5 sm:px-4 sm:py-2 font-mono text-[10px] sm:text-xs font-bold uppercase flex items-center justify-between gap-2">
            <span>🪞 My reflection team</span>
            {todayStatus === 'approved' ? (
              <span className="tag bg-neon text-ink !text-[9px] sm:!text-[11px]">DONE TODAY ✓</span>
            ) : todayStatus === 'pending' ? (
              <span className="tag bg-sun text-ink !text-[9px] sm:!text-[11px]">PADLET PENDING</span>
            ) : (
              <span className="tag bg-white text-ink !text-[9px] sm:!text-[11px]">NOT SENT TODAY</span>
            )}
          </div>
          <div className="p-2.5 sm:p-4 flex flex-col gap-1.5 sm:gap-2 bg-white dark:bg-[#1B1E26]">
            <div className="flex flex-wrap items-center justify-between gap-1.5 sm:gap-2">
              <div className="text-sm sm:text-lg font-extrabold uppercase break-words">{myReflectionTeam.name}</div>
              <Link to="/reflection" onClick={closeModal} className="tag bg-sun text-ink !text-[9px] sm:!text-[11px]">Open reflection →</Link>
            </div>
            <div className="flex flex-wrap gap-1.5 sm:gap-2">
              {(myReflectionTeam.memberIds || []).map((u) => (
                <span key={u} className={`tag !text-[9px] sm:!text-[11px] ${u === profile.id ? 'bg-sun text-ink' : 'bg-white dark:bg-[#232732] text-ink dark:text-fg'}`}>
                  {nameOf(u)}{u === profile.id ? ' (you)' : ''}
                </span>
              ))}
            </div>
          </div>
        </div>
      )}
      {myTeam && (
        <div className="border-[2.5px] sm:border-[3px] border-ink dark:border-line rounded-xl overflow-hidden">
          <div className="bg-sun text-ink border-b-[2.5px] sm:border-b-[3px] border-ink dark:border-line px-2.5 py-1.5 sm:px-4 sm:py-2 font-mono text-[10px] sm:text-xs font-bold uppercase">🎬 My film crew</div>
          <div className="p-2.5 sm:p-4 flex flex-col gap-1.5 sm:gap-2 bg-white dark:bg-[#1B1E26]">
            <div className="text-sm sm:text-lg font-extrabold uppercase break-words">{myTeam.title}</div>
            <div className="font-mono text-[11px] sm:text-xs"><b>Director:</b> {nameOf(myTeam.directorId)}</div>
            <div className="flex flex-wrap gap-1.5 sm:gap-2">
              {(myTeam.memberIds || []).map((u) => <span key={u} className={`tag !text-[9px] sm:!text-[11px] ${u === myTeam.directorId ? 'bg-sun text-ink' : 'bg-white dark:bg-[#232732] text-ink dark:text-fg'}`}>{nameOf(u)}{u === profile.id ? ' (you)' : ''}</span>)}
            </div>
          </div>
        </div>
      )}
      <div className="border-[2.5px] sm:border-[3px] border-ink dark:border-line rounded-xl overflow-hidden bg-white dark:bg-[#1B1E26]">
        <div className="bg-paper border-b-[2.5px] sm:border-b-[3px] border-ink dark:border-line px-2.5 py-1.5 sm:px-4 sm:py-2 font-mono text-[10px] sm:text-xs font-bold uppercase">Latest point changes</div>
        <ul className="divide-y-2 divide-ink/10 dark:divide-white/10 max-h-40 sm:max-h-56 overflow-y-auto">
          {myHistory.map((l) => (
            <li key={l.id} className="px-2.5 py-1.5 sm:px-4 sm:py-2 flex items-center justify-between gap-2 text-[11px] sm:text-sm leading-snug">
              <span className="min-w-0 break-words">{String(l.reason || '').replace(/^(?:🕵️|🎁)\s*/u, '')}</span><PointsDelta change={l} />
            </li>
          ))}
          {myHistory.length === 0 && <li className="px-2.5 py-2 sm:px-4 sm:py-3 font-mono text-[11px] sm:text-sm text-mute">No points yet. Complete a mission!</li>}
        </ul>
      </div>
      <div className="flex justify-between gap-2 pt-2.5 sm:pt-3 border-t-2 border-ink dark:border-line">
        <button className="btn bg-white dark:bg-[#232732] text-ink dark:text-fg !px-2.5 !py-1 sm:!px-3 sm:!py-1.5 text-[11px] sm:text-xs" onClick={closeModal}>Close</button>
        <button className="btn bg-hot text-white !px-2.5 !py-1 sm:!px-3 sm:!py-1.5 text-[11px] sm:text-xs" onClick={logoutAccount}>Log out</button>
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
