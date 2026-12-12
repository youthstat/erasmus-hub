import { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { Routes, Route, Link } from 'react-router-dom';
import HomePage from './pages/HomePage.jsx';
import Footer from './components/layout/Footer.jsx';
import Gate from './components/layout/Gate.jsx';
import Mascot from './components/mascot/Mascot.jsx';
import PointNoticePopup from './components/mascot/PointNoticePopup.jsx';
import AnnouncementBanner from './components/notifications/AnnouncementBanner.jsx';
import BottomBar from './components/layout/BottomBar.jsx';
import ModalHost from './components/modals/ModalHost.jsx';
import { useApp } from './context/AppContext.jsx';
import { SPRITES } from './components/mascot/sprites.js';

const LeaderboardPage = lazy(() => import('./pages/LeaderboardPage.jsx'));
const AdminPage = lazy(() => import('./pages/AdminPage.jsx'));
const SchedulePage = lazy(() => import('./pages/SchedulePage.jsx'));
const SecretFriendPage = lazy(() => import('./pages/SecretFriendPage.jsx'));
const KillerGamePage = lazy(() => import('./pages/KillerGamePage.jsx'));
const ReflectionPage = lazy(() => import('./pages/ReflectionPage.jsx'));
const OscarPage = lazy(() => import('./pages/OscarPage.jsx'));
const OscarVotePage = lazy(() => import('./pages/OscarVotePage.jsx'));
const HelpPage = lazy(() => import('./pages/HelpPage.jsx'));
const GossipBoardPage = lazy(() => import('./pages/GossipBoardPage.jsx'));
const PunishmentPage = lazy(() => import('./pages/PunishmentPage.jsx'));
const MouseRunPage = lazy(() => import('./pages/MouseRunPage.jsx'));
const MouseAvatarPage = lazy(() => import('./pages/MouseAvatarPage.jsx'));
const SfBuddyPage = lazy(() => import('./pages/SfBuddyPage.jsx'));
const SfProfilePage = lazy(() => import('./pages/SfProfilePage.jsx'));
const ErasmusPlusPage = lazy(() => import('./pages/ErasmusPlusPage.jsx'));
const CrocodilePage = lazy(() => import('./pages/CrocodilePage.jsx'));
const DailyVotingPage = lazy(() => import('./pages/DailyVotingPage.jsx'));
const CopyrightPage = lazy(() => import('./pages/CopyrightPage.jsx'));
const ResetPasswordPage = lazy(() => import('./pages/ResetPasswordPage.jsx'));
const GamesPage = lazy(() => import('./pages/GamesPage.jsx'));
const ActivitiesPage = lazy(() => import('./pages/ActivitiesPage.jsx'));
const SecretDealPage = lazy(() => import('./pages/SecretDealPage.jsx'));

function RouteLoader() {
  return (
    <div className="max-w-md mx-auto my-10 px-4">
      <div className="box p-5 text-center flex flex-col items-center gap-2.5 shadow-b6">
        <img src={SPRITES.watch1.src} alt="" draggable={false} className="w-14 h-14 object-contain mascot-breathe" />
        <p className="font-mono text-xs font-extrabold uppercase text-fg">Loading page…</p>
      </div>
    </div>
  );
}

export default function App() {
  const {
    firebaseConfigured, uid, error, setError, isAdmin,
    helpTicketAlert, dismissHelpAlert,
    missionAlert, dismissMissionAlert,
    passwordResetAlert, dismissPasswordResetAlert,
    reflectionAlert, dismissReflectionAlert,
    secretDealAlert, dismissSecretDealAlert,
  } = useApp();

  const [isOnline, setIsOnline] = useState(() => (typeof navigator === 'undefined' ? true : navigator.onLine));
  const [reconnectedBanner, setReconnectedBanner] = useState(false);
  const wasOfflineRef = useRef(typeof navigator !== 'undefined' && !navigator.onLine);

  useEffect(() => {
    let timer = null;
    const onOffline = () => {
      wasOfflineRef.current = true;
      setIsOnline(false);
      setReconnectedBanner(false);
      if (timer) clearTimeout(timer);
    };
    const onOnline = () => {
      setIsOnline(true);
      if (wasOfflineRef.current) {
        wasOfflineRef.current = false;
        setReconnectedBanner(true);
        if (timer) clearTimeout(timer);
        timer = setTimeout(() => setReconnectedBanner(false), 3500);
      }
    };
    window.addEventListener('offline', onOffline);
    window.addEventListener('online', onOnline);
    return () => {
      if (timer) clearTimeout(timer);
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('online', onOnline);
    };
  }, []);

  // Prevent mobile browsers (especially iOS Safari) from auto-zooming when tapping small inputs,
  // while leaving manual pinch-to-zoom available whenever the user wants to zoom the page.
  useEffect(() => {
    const meta = document.querySelector('meta[name="viewport"]');
    if (!meta) return undefined;
    const BASE_VP = 'width=device-width, initial-scale=1.0';
    const LOCKED_VP = 'width=device-width, initial-scale=1.0, maximum-scale=1.0';
    let restoreTimer = null;

    const isZoomableField = (el) => {
      if (!el || typeof el.tagName !== 'string') return false;
      const tag = el.tagName.toLowerCase();
      if (tag === 'textarea' || tag === 'select') return true;
      if (tag !== 'input') return false;
      const type = (el.getAttribute('type') || 'text').toLowerCase();
      return !['checkbox', 'radio', 'range', 'file', 'button', 'submit', 'reset', 'hidden'].includes(type);
    };

    const lock = () => {
      if (restoreTimer) {
        clearTimeout(restoreTimer);
        restoreTimer = null;
      }
      if (meta.getAttribute('content') !== LOCKED_VP) {
        meta.setAttribute('content', LOCKED_VP);
      }
    };

    const unlockSoon = () => {
      if (restoreTimer) clearTimeout(restoreTimer);
      restoreTimer = setTimeout(() => {
        if (!isZoomableField(document.activeElement)) {
          meta.setAttribute('content', BASE_VP);
        }
      }, 150);
    };

    const onTouchStart = (e) => {
      if (isZoomableField(e.target)) lock();
    };
    const onFocusIn = (e) => {
      if (isZoomableField(e.target)) lock();
    };
    const onFocusOut = () => {
      unlockSoon();
    };

    document.addEventListener('touchstart', onTouchStart, { capture: true, passive: true });
    document.addEventListener('focusin', onFocusIn, true);
    document.addEventListener('focusout', onFocusOut, true);
    return () => {
      if (restoreTimer) clearTimeout(restoreTimer);
      document.removeEventListener('touchstart', onTouchStart, { capture: true });
      document.removeEventListener('focusin', onFocusIn, true);
      document.removeEventListener('focusout', onFocusOut, true);
      meta.setAttribute('content', BASE_VP);
    };
  }, []);

  if (!firebaseConfigured) {
    return (
      <div className="max-w-xl mx-auto p-6 mt-10 box">
        <h1 className="text-2xl font-extrabold uppercase">Firebase is not configured</h1>
        <p className="mt-2">Copy <code>.env.example</code> to <code>.env</code>, fill in your Firebase keys and restart <code>npm run dev</code>. See README.</p>
      </div>
    );
  }
  if (!uid) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <div className="max-w-md w-full p-6 box shadow-b8 text-center flex flex-col items-center gap-3">
          <img src={SPRITES.watch1.src} alt="" draggable={false} className="w-20 h-20 object-contain mascot-breathe" />
          <h1 className="text-2xl font-extrabold uppercase">{error ? 'Cannot connect to database' : 'Connecting…'}</h1>
          {!error && <p className="font-mono text-xs text-mute">Waking up Rattie Patty &amp; loading Hub for Youth…</p>}
          {error && (
            <>
              <p className="mt-1 font-mono text-sm text-hot break-words">{error}</p>
              <p className="mt-1 text-sm text-left">
                Check that: (1) <b>Authentication → Sign-in method → Anonymous</b> is enabled in the Firebase Console;
                (2) you are online; (3) the site domain is listed in <b>Authentication → Settings → Authorized domains</b>.
              </p>
            </>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col overflow-x-clip">
      {!isOnline && (
        <div role="status" className="sticky top-0 z-50 bg-[#FFE600] text-ink border-b-[3px] border-ink px-3 py-2 font-mono text-[11px] sm:text-xs font-extrabold uppercase text-center">
          ⚠ Offline mode — waiting for Wi-Fi. Changes will sync when reconnected.
        </div>
      )}
      {isOnline && reconnectedBanner && (
        <div role="status" className="sticky top-0 z-50 bg-neon text-ink border-b-[3px] border-ink px-3 py-1.5 font-mono text-[11px] sm:text-xs font-extrabold uppercase text-center">
          ✓ Back online — syncing!
        </div>
      )}
      {error && (
        <div className="bg-hot text-white font-mono text-sm p-3 flex justify-between gap-4">
          <span>Database error: {error}</span><button onClick={() => setError('')}>✕</button>
        </div>
      )}
      {isAdmin && (helpTicketAlert || missionAlert || passwordResetAlert || reflectionAlert || secretDealAlert) && (
        <div className="fixed top-3 right-3 left-3 sm:left-auto sm:w-96 z-50 flex flex-col gap-2">
          {helpTicketAlert && (
            <div className="border-[3px] border-ink rounded-2xl bg-[#FFE600] text-ink shadow-b8 p-3.5 flex items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <div className="font-mono text-[11px] font-extrabold uppercase text-hot">
                  {helpTicketAlert.category === 'facilitator'
                    ? `🙋 Facilitator Needed · Case #${helpTicketAlert.caseNo}`
                    : `🆘 New Ask the Team · Case #${helpTicketAlert.caseNo}`}
                </div>
                <div className="font-extrabold text-sm uppercase leading-tight mt-0.5 truncate">
                  {helpTicketAlert.category === 'facilitator' && helpTicketAlert.location
                    ? `📍 ${helpTicketAlert.location}`
                    : (helpTicketAlert.categoryTitle || 'Help Request')}
                </div>
                <p className="font-mono text-xs text-ink/85 mt-0.5 truncate">
                  From: {helpTicketAlert.anonymous ? 'Anonymous 🔒' : (helpTicketAlert.userName || 'Participant')}
                  {helpTicketAlert.category !== 'facilitator' && helpTicketAlert.location ? ` · 📍 ${helpTicketAlert.location}` : ''}
                </p>
                <Link
                  to="/admin?w=help"
                  onClick={dismissHelpAlert}
                  className="btn bg-ink text-[#FFE600] !px-2.5 !py-1 text-[11px] mt-2 inline-flex"
                >
                  Open Ask the Team →
                </Link>
              </div>
              <button
                type="button"
                onClick={dismissHelpAlert}
                aria-label="Dismiss alert"
                className="w-7 h-7 border-2 border-ink rounded-lg bg-white text-ink font-black flex items-center justify-center shrink-0 cursor-pointer"
              >
                ✕
              </button>
            </div>
          )}
          {missionAlert && (
            <div className="border-[3px] border-ink rounded-2xl bg-neon text-ink shadow-b8 p-3.5 flex items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <div className="font-mono text-[11px] font-extrabold uppercase text-ink">
                  🎯 New Mission Submission · +{missionAlert.points} PTS
                </div>
                <div className="font-extrabold text-sm uppercase leading-tight mt-0.5 truncate">
                  {missionAlert.missionTitle}
                </div>
                <p className="font-mono text-xs text-ink/85 mt-0.5 truncate">
                  From: {missionAlert.userName || 'Participant'}
                  {missionAlert.proofType === 'comment' && missionAlert.proofValue ? ` · "${missionAlert.proofValue}"` : ''}
                </p>
                <Link
                  to="/admin?w=activity"
                  onClick={dismissMissionAlert}
                  className="btn bg-ink text-neon !px-2.5 !py-1 text-[11px] mt-2 inline-flex"
                >
                  Review Mission →
                </Link>
              </div>
              <button
                type="button"
                onClick={dismissMissionAlert}
                aria-label="Dismiss alert"
                className="w-7 h-7 border-2 border-ink rounded-lg bg-white text-ink font-black flex items-center justify-center shrink-0 cursor-pointer"
              >
                ✕
              </button>
            </div>
          )}
          {passwordResetAlert && (
            <div className="border-[3px] border-ink rounded-2xl bg-[#FF94B8] text-ink shadow-b8 p-3.5 flex items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <div className="font-mono text-[11px] font-extrabold uppercase text-ink">
                  🔑 Password Reset Help Needed
                </div>
                <div className="font-extrabold text-sm uppercase leading-tight mt-0.5 truncate">
                  {passwordResetAlert.userName || 'Participant'}
                </div>
                <p className="font-mono text-xs text-ink/85 mt-0.5">
                  {passwordResetAlert.email ? `${passwordResetAlert.email} · ` : ''}Needs permission to set a new password.
                </p>
                <Link
                  to="/admin?w=activity"
                  onClick={dismissPasswordResetAlert}
                  className="btn bg-ink text-[#FF94B8] !px-2.5 !py-1 text-[11px] mt-2 inline-flex"
                >
                  Review Request →
                </Link>
              </div>
              <button
                type="button"
                onClick={dismissPasswordResetAlert}
                aria-label="Dismiss alert"
                className="w-7 h-7 border-2 border-ink rounded-lg bg-white text-ink font-black flex items-center justify-center shrink-0 cursor-pointer"
              >
                ✕
              </button>
            </div>
          )}
          {reflectionAlert && (
            <div className="border-[3px] border-ink rounded-2xl bg-[#5CE1E6] text-ink shadow-b8 p-3.5 flex items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <div className="font-mono text-[11px] font-extrabold uppercase text-ink">
                  🪞 Group Reflection Submitted
                </div>
                <div className="font-extrabold text-sm uppercase leading-tight mt-0.5 truncate">
                  {reflectionAlert.teamName} ({reflectionAlert.day})
                </div>
                <p className="font-mono text-xs text-ink/85 mt-0.5 truncate">
                  Confirmed by {reflectionAlert.confirmedByName}. Check Padlet &amp; award PTS!
                </p>
                <Link
                  to="/admin?w=reflection"
                  onClick={dismissReflectionAlert}
                  className="btn bg-ink text-[#5CE1E6] !px-2.5 !py-1 text-[11px] mt-2 inline-flex"
                >
                  Review Reflection →
                </Link>
              </div>
              <button
                type="button"
                onClick={dismissReflectionAlert}
                aria-label="Dismiss alert"
                className="w-7 h-7 border-2 border-ink rounded-lg bg-white text-ink font-black flex items-center justify-center shrink-0 cursor-pointer"
              >
                ✕
              </button>
            </div>
          )}
          {secretDealAlert && (
            <div className={`border-[3px] border-ink rounded-2xl shadow-b8 p-3.5 flex items-start justify-between gap-3 ${
              secretDealAlert.status === 'reported' ? 'bg-hot text-white' : 'bg-[#FFB703] text-ink'
            }`}>
              <div className="min-w-0 flex-1">
                <div className={`font-mono text-[11px] font-extrabold uppercase ${
                  secretDealAlert.status === 'reported' ? 'text-white' : 'text-ink'
                }`}>
                  {secretDealAlert.status === 'reported'
                    ? '⚑ Respect Concern Reported'
                    : secretDealAlert.status === 'proof_pending'
                      ? '📝 Secret Deal Proof Notes'
                      : "🃏 New Rattie's Secret"}
                </div>
                <div className="font-extrabold text-sm uppercase leading-tight mt-0.5 truncate">
                  {secretDealAlert.status === 'reported'
                    ? `${secretDealAlert.reportedByName || 'Recipient'} reported ${secretDealAlert.mode === 'secret_message' ? 'a Secret Message' : `${secretDealAlert.userName || 'Sender'} (${secretDealAlert.price || 0} PTS)`}`
                    : `${secretDealAlert.userName || 'Participant'} · ${secretDealAlert.price || 0} PTS`}
                </div>
                <p className={`font-mono text-xs mt-0.5 truncate ${
                  secretDealAlert.status === 'reported' ? 'text-white/90' : 'text-ink/85'
                }`}>
                  {secretDealAlert.status === 'reported'
                    ? (secretDealAlert.reportReason || "See Rattie's Secret Inbox")
                    : (secretDealAlert.taskTitle || secretDealAlert.give || 'Proposal')}
                </p>
                <Link
                  to="/admin?w=secret-deal"
                  onClick={dismissSecretDealAlert}
                  className={`btn !px-2.5 !py-1 text-[11px] mt-2 inline-flex ${
                    secretDealAlert.status === 'reported' ? 'bg-white text-ink' : 'bg-ink text-[#FFB703]'
                  }`}
                >
                  Open Rattie&apos;s Secret Inbox →
                </Link>
              </div>
              <button
                type="button"
                onClick={dismissSecretDealAlert}
                aria-label="Dismiss alert"
                className="w-7 h-7 border-2 border-ink rounded-lg bg-white text-ink font-black flex items-center justify-center shrink-0 cursor-pointer"
              >
                ✕
              </button>
            </div>
          )}
        </div>
      )}
      <main className="flex-1">
        <Suspense fallback={<RouteLoader />}>
          <Routes>
            <Route
              path="/"
              element={
                typeof window !== 'undefined' &&
                (
                  new URLSearchParams(window.location.search).get('token') ||
                  (
                    new URLSearchParams(window.location.search).get('mode') === 'resetPassword' &&
                    new URLSearchParams(window.location.search).get('oobCode')
                  )
                )
                  ? <ResetPasswordPage />
                  : <HomePage />
              }
            />
            <Route path="/reset-password" element={<ResetPasswordPage />} />
            <Route path="/leaderboard" element={<LeaderboardPage />} />
            <Route path="/admin" element={<AdminPage />} />
            <Route path="/copyright" element={<CopyrightPage />} />
            <Route path="/schedule" element={<Gate id="schedule"><SchedulePage /></Gate>} />
            <Route path="/secret-friend" element={<Gate id="secret-friend"><SecretFriendPage /></Gate>} />
            <Route path="/secret-friend/buddy" element={<Gate id="secret-friend"><SfBuddyPage /></Gate>} />
            <Route path="/secret-friend/my-profile" element={<Gate id="secret-friend"><SfProfilePage /></Gate>} />
            <Route path="/killer-game" element={<Gate id="killer-game"><KillerGamePage /></Gate>} />
            <Route path="/reflection" element={<Gate id="reflection"><ReflectionPage /></Gate>} />
            <Route path="/reflection/diary" element={<Gate id="reflection"><ReflectionPage initialTab="diary" /></Gate>} />
            <Route path="/oscar" element={<Gate id="oscar"><OscarPage /></Gate>} />
            <Route path="/oscar/vote" element={<Gate id="oscar"><OscarVotePage /></Gate>} />
            <Route path="/ask" element={<Gate id="ask"><HelpPage /></Gate>} />
            <Route path="/punishment" element={<Gate id="punishment"><PunishmentPage /></Gate>} />
            <Route path="/mouse-run" element={<Gate id="mouse-run"><MouseRunPage /></Gate>} />
            <Route path="/mouse-avatar" element={<MouseAvatarPage />} />
            <Route path="/gossips" element={<Gate id="gossips"><GossipBoardPage /></Gate>} />
            <Route path="/crocodile" element={<Gate id="crocodile"><CrocodilePage /></Gate>} />
            <Route path="/erasmus-plus" element={<Gate id="erasmus-plus"><ErasmusPlusPage /></Gate>} />
            <Route path="/games" element={<GamesPage />} />
            <Route path="/activities" element={<ActivitiesPage />} />
            <Route path="/daily-voting" element={<Gate id="daily-voting"><DailyVotingPage /></Gate>} />
            <Route path="/secret-deal" element={<SecretDealPage />} />
          </Routes>
        </Suspense>
      </main>
      <Footer />
      <BottomBar />
      <ModalHost />
      <AnnouncementBanner />
      <PointNoticePopup />
      <Mascot />
    </div>
  );
}
