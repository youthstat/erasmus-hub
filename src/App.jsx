import { useEffect } from 'react';
import { Routes, Route, Link } from 'react-router-dom';
import HomePage from './pages/HomePage.jsx';
import LeaderboardPage from './pages/LeaderboardPage.jsx';
import AdminPage from './pages/AdminPage.jsx';
import SchedulePage from './pages/SchedulePage.jsx';
import SecretFriendPage from './pages/SecretFriendPage.jsx';
import KillerGamePage from './pages/KillerGamePage.jsx';
import ReflectionPage from './pages/ReflectionPage.jsx';
import OscarPage from './pages/OscarPage.jsx';
import OscarVotePage from './pages/OscarVotePage.jsx';
import HelpPage from './pages/HelpPage.jsx';
import GossipBoardPage from './pages/GossipBoardPage.jsx';
import PunishmentPage from './pages/PunishmentPage.jsx';
import MouseRunPage from './pages/MouseRunPage.jsx';
import MouseAvatarPage from './pages/MouseAvatarPage.jsx';
import SfBuddyPage from './pages/SfBuddyPage.jsx';
import SfProfilePage from './pages/SfProfilePage.jsx';
import ErasmusPlusPage from './pages/ErasmusPlusPage.jsx';
import CrocodilePage from './pages/CrocodilePage.jsx';
import DailyVotingPage from './pages/DailyVotingPage.jsx';
import Footer from './components/layout/Footer.jsx';
import CopyrightPage from './pages/CopyrightPage.jsx';
import ResetPasswordPage from './pages/ResetPasswordPage.jsx';
import Gate from './components/layout/Gate.jsx';
import Mascot from './components/mascot/Mascot.jsx';
import PointNoticePopup from './components/mascot/PointNoticePopup.jsx';
import AnnouncementBanner from './components/notifications/AnnouncementBanner.jsx';
import BottomBar from './components/layout/BottomBar.jsx';
import ModalHost from './components/modals/ModalHost.jsx';
import { useApp } from './context/AppContext.jsx';
import { SPRITES } from './components/mascot/sprites.js';

export default function App() {
  const {
    firebaseConfigured, uid, error, setError, isAdmin,
    helpTicketAlert, dismissHelpAlert,
    missionAlert, dismissMissionAlert,
    passwordResetAlert, dismissPasswordResetAlert,
    reflectionAlert, dismissReflectionAlert,
  } = useApp();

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
      {error && (
        <div className="bg-hot text-white font-mono text-sm p-3 flex justify-between gap-4">
          <span>Database error: {error}</span><button onClick={() => setError('')}>✕</button>
        </div>
      )}
      {isAdmin && (helpTicketAlert || missionAlert || passwordResetAlert || reflectionAlert) && (
        <div className="fixed top-3 right-3 left-3 sm:left-auto sm:w-96 z-50 flex flex-col gap-2">
          {helpTicketAlert && (
            <div className="border-[3px] border-ink rounded-2xl bg-[#FFE600] shadow-b8 p-3.5 flex items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <div className="font-mono text-[11px] font-extrabold uppercase text-hot">
                  🆘 New Ask the Team · Case #{helpTicketAlert.caseNo}
                </div>
                <div className="font-extrabold text-sm uppercase leading-tight mt-0.5 truncate">
                  {helpTicketAlert.categoryTitle || 'Help Request'}
                </div>
                <p className="font-mono text-xs text-ink/85 mt-0.5 truncate">
                  From: {helpTicketAlert.anonymous ? 'Anonymous 🔒' : (helpTicketAlert.userName || 'Participant')}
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
            <div className="border-[3px] border-ink rounded-2xl bg-neon shadow-b8 p-3.5 flex items-start justify-between gap-3">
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
            <div className="border-[3px] border-ink rounded-2xl bg-[#FF94B8] shadow-b8 p-3.5 flex items-start justify-between gap-3">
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
            <div className="border-[3px] border-ink rounded-2xl bg-[#5CE1E6] shadow-b8 p-3.5 flex items-start justify-between gap-3">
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
        </div>
      )}
      <main className="flex-1">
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
          <Route path="/daily-voting" element={<Gate id="daily-voting"><DailyVotingPage /></Gate>} />
        </Routes>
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
