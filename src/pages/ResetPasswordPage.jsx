import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import Header from '../components/layout/Header.jsx';
import { useApp } from '../context/AppContext.jsx';
import { SPRITES } from '../components/mascot/sprites.js';
import { SITE_BRAND } from '../config/settings.js';

function getResetParams(searchParams) {
  const winParams = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
  const mode = searchParams.get('mode') || winParams?.get('mode') || '';
  const oobCode = searchParams.get('oobCode') || winParams?.get('oobCode') || '';
  const token = searchParams.get('token') || winParams?.get('token') || '';
  return { mode, oobCode, token };
}

export default function ResetPasswordPage() {
  const { verifyResetToken, confirmResetToken, verifyResetOobCode, confirmResetOobCode, sendEmailPasswordReset, openAccount } = useApp();
  const [searchParams, setSearchParams] = useSearchParams();
  const { mode, oobCode, token } = getResetParams(searchParams);

  const hasToken = Boolean(token);
  const hasCode = Boolean(!hasToken && oobCode && (!mode || mode === 'resetPassword'));
  const activeKey = hasToken ? `tok:${token}` : hasCode ? `oob:${oobCode}` : '';

  const [stage, setStage] = useState(activeKey ? 'verifying' : 'request'); // 'verifying' | 'form' | 'done' | 'invalid' | 'request' | 'sent'
  const [accountEmail, setAccountEmail] = useState('');
  const [identifier, setIdentifier] = useState('');
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const verifiedKeyRef = useRef('');
  const verifyFnsRef = useRef({ verifyResetToken, verifyResetOobCode });
  verifyFnsRef.current = { verifyResetToken, verifyResetOobCode };

  useEffect(() => {
    if (!activeKey) {
      if (verifiedKeyRef.current === '' && stage !== 'sent' && stage !== 'done') {
        setStage('request');
      }
      return;
    }
    if (verifiedKeyRef.current === activeKey) return;
    verifiedKeyRef.current = activeKey;

    let active = true;
    setStage('verifying');
    setErr('');
    const checkPromise = hasToken
      ? verifyFnsRef.current.verifyResetToken(token)
      : verifyFnsRef.current.verifyResetOobCode(oobCode);
    checkPromise
      .then((email) => {
        if (!active) return;
        setAccountEmail(email || '');
        setStage('form');
      })
      .catch((e) => {
        if (!active) return;
        setErr(e?.message || 'This password reset link is invalid or has already expired.');
        setStage('invalid');
      });
    return () => { active = false; };
  }, [activeKey, hasToken, token, oobCode, stage]);

  const handleSavePassword = async (e) => {
    e.preventDefault();
    if (pw.length < 6) return setErr('Password must have at least 6 characters.');
    if (pw !== pw2) return setErr('The two passwords do not match.');
    setBusy(true);
    setErr('');
    try {
      const res = hasToken ? await confirmResetToken(token, pw) : await confirmResetOobCode(oobCode, pw);
      setAccountEmail(res.email || accountEmail);
      setStage('done');
      if (typeof window !== 'undefined' && window.location.search) {
        window.history.replaceState({}, '', `${window.location.pathname}#/reset-password`);
      }
      setSearchParams({}, { replace: true });
    } catch (e2) {
      setErr(e2?.message || 'Could not update password. Please request a fresh link.');
    } finally {
      setBusy(false);
    }
  };

  const handleRequestLink = async (e) => {
    e.preventDefault();
    if (!identifier.trim()) return setErr('Enter your email or name first.');
    setBusy(true);
    setErr('');
    try {
      const res = await sendEmailPasswordReset(identifier.trim());
      if (res.status === 'email_sent') {
        setAccountEmail(res.email || '');
        setStage('sent');
      } else if (res.status === 'unlocked') {
        openAccount(null);
      } else {
        setErr('Automatic email recovery is not active for this account yet. Open Sign in → Forgot password? to request 1-click unlock.');
      }
    } catch (e2) {
      setErr(e2?.message || 'Could not send reset email.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-6 flex flex-col gap-6">
      <Header back />

      <div className="box shadow-b8 overflow-hidden bg-white dark:bg-[#1B1E26]">
        {/* Brand Top Bar */}
        <div className="bg-ink dark:bg-[#0D0F14] text-white px-5 sm:px-7 py-3.5 border-b-[3px] border-ink dark:border-line flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="inline-block w-3 h-3 bg-sun border border-white/40" />
            <span className="font-mono text-xs sm:text-sm font-extrabold tracking-widest uppercase">
              {SITE_BRAND.name}
            </span>
          </div>
          <span className="tag bg-sun text-ink !text-[10px]">From the {SITE_BRAND.teamSignature}</span>
        </div>

        {/* Hero Strip with Rattie Patty Password Reset Art */}
        <div className="bg-gradient-to-br from-[#FFF4B8] via-[#FFFDF2] to-[#FFE2EC] text-ink border-b-[3px] border-ink px-5 sm:px-8 py-6 flex flex-col sm:flex-row items-center gap-5">
          <div className="w-28 h-28 sm:w-32 sm:h-32 shrink-0 rounded-2xl border-[3px] border-ink bg-white shadow-b4 p-2 flex items-center justify-center overflow-hidden">
            <img
              src={SPRITES.passwordReset.src}
              alt="Rattie Patty — HUB FOR YOUTH Password Reset"
              draggable={false}
              className="w-full h-full object-contain"
            />
          </div>
          <div className="text-center sm:text-left min-w-0 flex-1">
            <div className="font-mono text-[11px] font-extrabold uppercase tracking-wider text-cobalt">
              Account Security · Password Recovery
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold uppercase leading-tight mt-1">
              {stage === 'done'
                ? 'Password updated!'
                : stage === 'sent'
                  ? 'Check your inbox'
                  : 'Reset your password'}
            </h1>
            <p className="text-sm text-[#4b4731] mt-1.5 leading-relaxed">
              {stage === 'done'
                ? `Your ${SITE_BRAND.name} password has been changed safely by Rattie Patty. You can sign in right away.`
                : stage === 'sent'
                  ? `We sent a secure password reset email from the ${SITE_BRAND.teamSignature} to ${accountEmail}.`
                  : `Fast and secure password recovery for your ${SITE_BRAND.name} participant account.`}
            </p>
          </div>
        </div>

        {/* Main Body */}
        <div className="p-5 sm:p-8 flex flex-col gap-5 bg-white dark:bg-[#1B1E26]">
          {stage === 'verifying' && (
            <div className="py-8 text-center font-mono text-sm font-bold text-mute">
              Verifying your reset link…
            </div>
          )}

          {stage === 'form' && (
            <form onSubmit={handleSavePassword} className="flex flex-col gap-4 max-w-md mx-auto w-full">
              {accountEmail && (
                <div className="border-2 border-ink rounded-xl bg-paper px-4 py-2.5 font-mono text-xs flex flex-wrap items-center justify-between gap-2">
                  <span className="text-mute uppercase">Account:</span>
                  <b className="text-ink dark:text-fg break-all">{accountEmail}</b>
                </div>
              )}

              <label className="flex flex-col gap-1 font-mono text-xs font-bold uppercase">
                New password (min 6 characters)
                <div className="relative">
                  <input
                    className="input pr-20"
                    type={showPw ? 'text' : 'password'}
                    required
                    minLength={6}
                    autoComplete="new-password"
                    placeholder="Enter new password"
                    value={pw}
                    onChange={(e) => { setPw(e.target.value); setErr(''); }}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPw((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 font-mono text-[11px] font-bold underline text-cobalt dark:text-[#7AA2FF] cursor-pointer"
                  >
                    {showPw ? 'Hide' : 'Show'}
                  </button>
                </div>
              </label>

              <label className="flex flex-col gap-1 font-mono text-xs font-bold uppercase">
                Confirm new password
                <input
                  className="input"
                  type={showPw ? 'text' : 'password'}
                  required
                  minLength={6}
                  autoComplete="new-password"
                  placeholder="Repeat new password"
                  value={pw2}
                  onChange={(e) => { setPw2(e.target.value); setErr(''); }}
                />
              </label>

              {err && (
                <div className="border-2 border-ink rounded-xl bg-hot/10 px-3.5 py-2.5 font-mono text-xs font-bold text-hot">
                  {err}
                </div>
              )}

              <button type="submit" disabled={busy} className="btn bg-neon text-ink w-full disabled:opacity-50">
                {busy ? 'Updating password…' : '🔑 Save new password'}
              </button>
            </form>
          )}

          {stage === 'done' && (
            <div className="flex flex-col gap-4 max-w-md mx-auto w-full text-center">
              <div className="border-[3px] border-ink rounded-xl bg-neon p-4 font-mono text-sm font-bold text-ink">
                ✓ New password saved{accountEmail ? ` for ${accountEmail}` : ''}!
              </div>
              <div className="flex flex-wrap justify-center gap-3">
                <Link to="/" onClick={() => openAccount(null)} className="btn bg-sun text-ink">
                  Sign in to {SITE_BRAND.name} →
                </Link>
              </div>
            </div>
          )}

          {stage === 'invalid' && (
            <div className="flex flex-col gap-4 max-w-md mx-auto w-full text-center">
              <div className="border-[3px] border-ink rounded-xl bg-hot/15 p-4 font-mono text-sm font-bold text-hot">
                {err || 'This reset link has expired or was already used.'}
              </div>
              <button
                type="button"
                onClick={() => {
                  verifiedKeyRef.current = '';
                  if (typeof window !== 'undefined' && window.location.search) {
                    window.history.replaceState({}, '', `${window.location.pathname}#/reset-password`);
                  }
                  setSearchParams({}, { replace: true });
                  setStage('request');
                  setErr('');
                }}
                className="btn bg-sun text-ink mx-auto"
              >
                Request a new reset email →
              </button>
            </div>
          )}

          {stage === 'request' && (
            <form onSubmit={handleRequestLink} className="flex flex-col gap-4 max-w-md mx-auto w-full">
              <label className="flex flex-col gap-1 font-mono text-xs font-bold uppercase">
                Your email or name
                <input
                  className="input"
                  required
                  autoComplete="email"
                  placeholder="you@example.com or your name"
                  value={identifier}
                  onChange={(e) => { setIdentifier(e.target.value); setErr(''); }}
                />
              </label>
              {err && (
                <div className="border-2 border-ink rounded-xl bg-hot/10 px-3.5 py-2.5 font-mono text-xs font-bold text-hot">
                  {err}
                </div>
              )}
              <button type="submit" disabled={busy} className="btn bg-sun text-ink w-full disabled:opacity-50">
                {busy ? 'Sending…' : '📨 Send password reset email →'}
              </button>
            </form>
          )}

          {stage === 'sent' && (
            <div className="flex flex-col gap-4 max-w-md mx-auto w-full text-center">
              <div className="border-[3px] border-ink rounded-xl bg-neon p-4 text-sm font-bold text-ink">
                ✓ Password reset email sent to {accountEmail}!
              </div>
              <p className="text-sm text-[#4b4731] dark:text-mute">
                The email from <b>{SITE_BRAND.teamSignature}</b> may land in your Spam folder — don&apos;t forget to check Spam/Promotions! Open it and click the reset link inside.
              </p>
              <Link to="/" className="btn bg-white dark:bg-[#232732] text-ink dark:text-fg mx-auto">← Back to {SITE_BRAND.name}</Link>
            </div>
          )}

          {/* Developer / Support Contact Strip */}
          <div className="mt-2 border-2 border-ink rounded-xl bg-paper px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="text-xs text-[#4b4731] dark:text-mute">
              <span className="font-mono font-extrabold uppercase text-ink dark:text-fg block sm:inline">
                From the {SITE_BRAND.teamSignature}
              </span>
              <span className="hidden sm:inline"> · </span>
              <span>For additional details or assistance, please contact the developer:</span>
            </div>
            <a
              href={`mailto:${SITE_BRAND.developerEmail}?subject=${encodeURIComponent(`${SITE_BRAND.name} — Password Help`)}`}
              className="font-mono text-xs font-extrabold text-cobalt dark:text-[#7AA2FF] underline break-all shrink-0"
            >
              {SITE_BRAND.developerEmail}
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
