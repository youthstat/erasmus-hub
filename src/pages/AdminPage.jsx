import { Suspense, lazy, useEffect, useState } from 'react';
import { Navigate, useSearchParams } from 'react-router-dom';
import Header from '../components/layout/Header.jsx';
import { useApp } from '../context/AppContext.jsx';
import { MOUSE_STICKERS } from '../assets/mouse_stickers/index.js';
import { HUB_STICKERS } from '../assets/stickers/index.js';
import { V2_STICKERS } from '../assets/v2_stickers/index.js';
import { DEAL_STICKERS } from '../assets/deal_stickers/index.js';
import kawaiiDragon from '../assets/costumes/kawaii_dragon.webp';

const MissionsSection = lazy(() => import('../components/missions/MissionsSection.jsx'));
const GossipsPanel = lazy(() => import('../components/admin/GossipsPanel.jsx'));
const HelpAdminPanel = lazy(() => import('../components/admin/HelpAdminPanel.jsx'));
const OscarAdminPanel = lazy(() => import('../components/admin/OscarAdminPanel.jsx'));
const ManualPoints = lazy(() => import('../components/admin/ManualPoints.jsx'));
const GamesAdminPanel = lazy(() => import('../components/admin/GamesAdminPanel.jsx'));
const PunishmentAdminPanel = lazy(() => import('../components/admin/PunishmentAdminPanel.jsx'));
const HomeControlPanel = lazy(() => import('../components/admin/HomeControlPanel.jsx'));
const HeistAdminPanel = lazy(() => import('../components/admin/HeistAdminPanel.jsx'));
const Game2048AdminPanel = lazy(() => import('../components/admin/Game2048AdminPanel.jsx'));
const ReflectionAdminPanel = lazy(() => import('../components/admin/ReflectionAdminPanel.jsx'));
const ActivityCenterPanel = lazy(() => import('../components/admin/ActivityCenterPanel.jsx'));
const MediaLinkAdminPanel = lazy(() => import('../components/admin/MediaLinkAdminPanel.jsx'));
const ErasmusAdminPanel = lazy(() => import('../components/admin/ErasmusAdminPanel.jsx'));
const CrocodileAdminPanel = lazy(() => import('../components/admin/CrocodileAdminPanel.jsx'));
const AnnouncementsAdminPanel = lazy(() => import('../components/admin/AnnouncementsAdminPanel.jsx'));
const DailyVotingAdminPanel = lazy(() => import('../components/admin/DailyVotingAdminPanel.jsx'));
const ScheduleAdminPanel = lazy(() => import('../components/admin/ScheduleAdminPanel.jsx'));
const SecretDealAdminPanel = lazy(() => import('../components/admin/SecretDealAdminPanel.jsx'));
const TelegramAdminPanel = lazy(() => import('../components/admin/TelegramAdminPanel.jsx'));
const LeaderboardTable = lazy(() => import('../components/leaderboard/LeaderboardTable.jsx'));

function AdminPanelLoader() {
  return (
    <div className="p-8 text-center font-mono text-xs font-bold uppercase text-mute">
      Loading admin tool…
    </div>
  );
}

export default function AdminPage() {
  const {
    isAdmin,
    logoutAdmin,
    allMissions,
    seedMissions,
    users,
    submissions,
    stealRequests,
    reflectionLogs,
    openHelpCount,
    pendingPasswordResetCount,
    pendingReflectionCount,
    pendingSecretDealsCount,
    allAnnouncements,
    dailyVotes,
    dailySuggestions,
    schedule,
    syncDemoAccounts,
  } = useApp();

  const [searchParams, setSearchParams] = useSearchParams();
  const [syncFlash, setSyncFlash] = useState('');
  const [windowDirty, setWindowDirty] = useState(false);
  const [pendingLeaveTarget, setPendingLeaveTarget] = useState(undefined); // undefined = none, null = list, string = window id

  const pendingMissions = submissions.filter((s) => s.status === 'pending');
  const pendingSteals = stealRequests.filter((r) => r.status === 'pending');
  const totalPending = pendingMissions.length + pendingSteals.length + (openHelpCount || 0) + (pendingPasswordResetCount || 0) + (pendingReflectionCount || 0) + (pendingSecretDealsCount || 0);

  const activeId = searchParams.get('w') || null;
  const applyWindow = (id) => {
    setWindowDirty(false);
    setPendingLeaveTarget(undefined);
    if (!id) {
      setSearchParams({});
    } else {
      setSearchParams({ w: id });
    }
    window.scrollTo({ top: 0, behavior: 'instant' });
  };

  const openWindow = (id) => {
    if (activeId && id !== activeId && windowDirty) {
      setPendingLeaveTarget(id ?? null);
      return;
    }
    applyWindow(id);
  };

  useEffect(() => {
    setWindowDirty(false);
    setPendingLeaveTarget(undefined);
  }, [activeId]);

  useEffect(() => {
    if (!activeId || !windowDirty) return undefined;
    const onBeforeUnload = (e) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [activeId, windowDirty]);

  useEffect(() => {
    if (!activeId) return undefined;
    const esc = (e) => {
      if (e.key === 'Escape') openWindow(null);
    };
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [activeId, windowDirty]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!isAdmin) return <Navigate to="/" replace />;

  const SECTIONS = [
    {
      group: 'Submissions, Points & Management',
      items: [
        { id: 'announcements', icon: V2_STICKERS.mouseMegaphone, label: 'Notifications', labelDesktop: 'Message All Participants', badge: allAnnouncements.length, cls: 'bg-[#FFE200] text-ink', node: <AnnouncementsAdminPanel /> },
        { id: 'schedule', icon: V2_STICKERS.mouseCalendar, label: 'Schedule', labelDesktop: 'Schedule & Timeline', badge: (schedule?.days || []).length, cls: 'bg-sun text-ink', node: <ScheduleAdminPanel onDirtyChange={setWindowDirty} /> },
        {
          id: 'daily-voting',
          icon: V2_STICKERS.mouseStarcard,
          label: 'Daily Voting',
          labelDesktop: 'Daily Voting & Results',
          badge: (dailySuggestions || []).filter((s) => s.status === 'pending').length || dailyVotes.length,
          cls: 'bg-[#CBE6FF] text-ink',
          node: <DailyVotingAdminPanel onDirtyChange={setWindowDirty} />,
        },
        { id: 'activity', icon: V2_STICKERS.mouseChecklist, label: 'Activity', labelDesktop: 'Submissions & All Activity', badge: totalPending, cls: 'bg-sun text-ink', node: <ActivityCenterPanel /> },
        { id: 'points', icon: V2_STICKERS.mousePlus, label: 'Points', labelDesktop: 'Batch & Manual Points', cls: 'bg-neon text-ink', node: <ManualPoints /> },
        {
          id: 'missions',
          icon: V2_STICKERS.mouseTarget,
          label: 'Missions',
          labelDesktop: 'Missions',
          badge: allMissions.length,
          cls: 'bg-[#FFE200] text-ink',
          node: (
            <div className="flex flex-col gap-4">
              <MissionsSection />
              {allMissions.length === 0 && (
                <button className="btn bg-white dark:bg-[#232732] text-ink dark:text-fg self-start" onClick={seedMissions}>Load onboarding missions</button>
              )}
            </div>
          ),
        },
        { id: 'leaderboard', icon: V2_STICKERS.mousePodium, label: 'Leaderboard', labelDesktop: 'Participants & Leaderboard', badge: users.length, cls: 'bg-white text-ink', node: <LeaderboardTable /> },
        { id: 'media', icon: V2_STICKERS.uiCamera, label: 'Media Link', labelDesktop: 'Photo & Video Link', cls: 'bg-[#00E676] text-ink', node: <MediaLinkAdminPanel /> },
        { id: 'telegram', icon: V2_STICKERS.uiPlane, label: 'Telegram', labelDesktop: 'Telegram Alerts', cls: 'bg-[#38BDF8] text-ink', node: <TelegramAdminPanel /> },
        { id: 'help', icon: V2_STICKERS.mouseAlert, label: 'Help Desk', labelDesktop: 'Ask the Team & Contacts', badge: openHelpCount, cls: 'bg-hot text-white', node: <HelpAdminPanel /> },
        { id: 'home', icon: V2_STICKERS.uiGear, label: 'Home Screen', labelDesktop: 'Home Screen', cls: 'bg-[#B89CFF] text-ink', node: <HomeControlPanel /> },
      ],
    },
    {
      group: 'Games & Activities (open window)',
      items: [
        { id: 'sf', icon: V2_STICKERS.mouseGift, label: 'Secret Friend', labelDesktop: 'Secret Friend', cls: 'bg-neon text-ink', node: <GamesAdminPanel mode="sf" /> },
        { id: 'kg', icon: MOUSE_STICKERS.mouseSkull, label: 'Killer Game', labelDesktop: 'Killer Game', cls: 'bg-hot text-white', node: <GamesAdminPanel mode="kg" /> },
        { id: 'oscar', icon: V2_STICKERS.mouseClapper, label: 'Oscar Night', labelDesktop: 'Oscar Night', cls: 'bg-ink dark:bg-[#232732] text-white', node: <OscarAdminPanel /> },
        { id: 'punishment', icon: V2_STICKERS.mouseBox, label: 'Punish Box', labelDesktop: 'Punishment Box', cls: 'bg-[#FF94B8] text-ink', node: <PunishmentAdminPanel /> },
        { id: 'game2048', icon: V2_STICKERS.mouseGamepad, label: 'Rattie 2048', labelDesktop: 'Rattie 2048', cls: 'bg-[#B89CFF] text-ink', node: <Game2048AdminPanel /> },
        { id: 'heists', icon: MOUSE_STICKERS.mouseThief, label: 'Heists', labelDesktop: 'Rattie Heists', badge: pendingSteals.length, cls: 'bg-[#FF4B72] text-white', node: <HeistAdminPanel /> },
        { id: 'secret-deal', icon: DEAL_STICKERS.ask, label: 'Secret Deal', labelDesktop: "Rattie's Secret Deal", badge: pendingSecretDealsCount, cls: 'bg-[#1F172E] text-[#FFB703]', node: <SecretDealAdminPanel /> },
        { id: 'reflection', icon: V2_STICKERS.mouseHeart, label: 'Reflection', labelDesktop: 'Daily Reflection', badge: pendingReflectionCount > 0 ? pendingReflectionCount : reflectionLogs.length, cls: 'bg-cobalt text-white', node: <ReflectionAdminPanel onDirtyChange={setWindowDirty} /> },
        { id: 'crocodile', icon: kawaiiDragon, label: 'Crocodile', labelDesktop: 'Crocodile Phrases', cls: 'bg-[#00E676] text-ink', node: <CrocodileAdminPanel /> },
        { id: 'erasmus', icon: HUB_STICKERS.erasmusBadge, label: 'Erasmus+', labelDesktop: 'Erasmus+ Claims', cls: 'bg-[#FFE200] text-ink', node: <ErasmusAdminPanel /> },
        { id: 'gossips', icon: V2_STICKERS.mouseChat, label: 'Gossips', labelDesktop: 'Gossips & Board', cls: 'bg-[#FF6E2D] text-ink', node: <GossipsPanel /> },
      ],
    },
  ];

  const allItems = SECTIONS.flatMap((g) => g.items);
  const current = allItems.find((i) => i.id === activeId) || null;

  const handleSyncDemo = async () => {
    await syncDemoAccounts();
    setSyncFlash('Rattie Patty & Admin demo accounts synced (pw: 1234)!');
    setTimeout(() => setSyncFlash(''), 4000);
  };

  return (
    <div className="max-w-7xl mx-auto px-2.5 sm:px-6 lg:px-8 py-3 sm:py-6 flex flex-col gap-3 sm:gap-5">
      <Header back />

      {/* Top Bar */}
      <div className="box shadow-b8 p-3 sm:p-5 flex flex-wrap items-center justify-between gap-2 sm:gap-3">
        <div>
          <h1 className="text-xl sm:text-3xl font-extrabold uppercase">Admin panel</h1>
          <p className="font-mono text-[11px] sm:text-xs text-mute mt-0.5">
            {current
              ? `Open window: ${current.labelDesktop || current.label}`
              : 'Click any colored button below to open its own full window.'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 font-mono text-[10px] sm:text-sm font-bold">
          <span className="tag bg-sun text-ink">{users.length} participants</span>
          <span className="tag bg-neon text-ink">{allMissions.length} missions</span>
          {totalPending > 0 && <span className="tag bg-hot text-white">{totalPending} waiting</span>}
          <button type="button" className="tag bg-sun text-ink cursor-pointer inline-flex items-center gap-1" onClick={() => openWindow('announcements')}>
            <img src={V2_STICKERS.mouseMegaphone} alt="" className="w-3.5 h-3.5 sm:w-4 sm:h-4 object-contain shrink-0" draggable={false} />
            <span className="hidden sm:inline">Message everyone</span>
          </button>
          <button type="button" className="tag bg-[#B89CFF] text-ink inline-flex items-center gap-1 cursor-pointer" onClick={handleSyncDemo}>
            <img src={V2_STICKERS.mouseCool} alt="" className="w-3.5 h-3.5 sm:w-4 sm:h-4 object-contain shrink-0" draggable={false} />
            <span className="hidden sm:inline">Sync Demo</span>
          </button>
          <button type="button" className="tag bg-hot text-white cursor-pointer" onClick={logoutAdmin}>Exit admin</button>
        </div>
      </div>

      {syncFlash && (
        <div className="border-[2.5px] sm:border-[3px] border-ink rounded-xl bg-neon text-ink px-3 py-2 font-mono text-[11px] sm:text-xs font-bold shadow-b4">
          ✓ {syncFlash}
        </div>
      )}

      {/* Dedicated Full-Page Window View */}
      {current ? (
        <div className="flex flex-col gap-2.5 sm:gap-3">
          {/* Back to Windows Bar */}
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => openWindow(null)}
              className="btn bg-ink dark:bg-[#232732] text-white !px-3 !py-1 sm:!px-3.5 sm:!py-1.5 text-[11px] sm:text-xs shrink-0"
            >
              ← All windows
            </button>
          </div>

      <div className="admin-window">
        {/* Open Window Container */}
        <section className="box shadow-b8 overflow-hidden bg-white dark:bg-[#1B1E26]">
          <div className="bg-[#FFE200] text-ink px-2.5 sm:px-6 py-2 sm:py-3 border-b-[2.5px] sm:border-b-[3px] border-ink flex items-center justify-between gap-2 sm:gap-3">
            <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
              <img src={current.icon} alt="" className="w-4 h-4 sm:w-6 sm:h-6 object-contain shrink-0" draggable={false} />
              <h2 className="font-mono font-extrabold text-xs sm:text-base tracking-wider uppercase truncate">
                {current.labelDesktop || current.label}
              </h2>
              {windowDirty && (
                <span className="tag bg-hot text-white !text-[9px] shrink-0">Unsaved</span>
              )}
            </div>
            <button
              type="button"
              onClick={() => openWindow(null)}
              aria-label="Close window"
              className="w-6 h-6 sm:w-8 sm:h-8 shrink-0 bg-[#FF4766] border-2 border-ink rounded-md text-white font-black text-xs sm:text-sm flex items-center justify-center shadow-b2 cursor-pointer"
            >
              ✕
            </button>
          </div>
          <div className="p-2 sm:p-5 bg-paper">
            <Suspense fallback={<AdminPanelLoader />}>
              {current.node}
            </Suspense>
          </div>
        </section>
      </div>
    </div>
      ) : (
        <>
          {/* Pending Action Alert */}
          {totalPending > 0 && (
            <div className="border-[3px] border-ink rounded-2xl bg-hot text-white shadow-b6 p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="font-mono text-xs sm:text-sm font-bold uppercase">
                ⚠ Waiting review: {pendingMissions.length} mission(s) · {pendingSteals.length} heist(s) · {pendingReflectionCount} reflection(s) · {pendingPasswordResetCount} password help
              </div>
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={() => openWindow('activity')} className="btn bg-sun text-ink !py-1.5 !px-3 text-xs">
                  Open Submissions &amp; Activity →
                </button>
                {pendingSteals.length > 0 && (
                  <button type="button" onClick={() => openWindow('heists')} className="btn bg-white text-ink !py-1.5 !px-3 text-xs">
                    Review Heists →
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Colored Window Launcher Buttons: sticker-first compact tiles on mobile, full sticker + title on desktop */}
          {SECTIONS.map((section) => (
            <section key={section.group} className="box shadow-b6 overflow-hidden">
              <div className="bg-ink dark:bg-[#0D0F14] text-white border-b-[3px] border-ink dark:border-line px-4 py-2.5 font-mono text-xs font-bold uppercase">
                {section.group}
              </div>
              <div className="p-3 sm:p-5 bg-paper grid grid-cols-3 sm:grid-cols-3 lg:grid-cols-4 gap-2.5 sm:gap-4">
                {section.items.map((item) => {
                  const isUrgent = ['activity', 'help', 'heists', 'secret-deal', 'reflection'].includes(item.id);
                  const badgeCls = isUrgent && !item.cls.includes('bg-hot') && !item.cls.includes('bg-[#FF4B72]')
                    ? 'bg-hot text-white'
                    : isUrgent
                      ? 'bg-sun text-ink'
                      : 'bg-white text-ink';
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => openWindow(item.id)}
                      className={`relative border-[2.5px] sm:border-[3px] border-ink rounded-2xl px-2 py-2 sm:px-4 sm:py-3.5 shadow-b4 hover:-translate-y-0.5 hover:brightness-105 hover:ring-2 hover:ring-ink dark:hover:ring-sun hover:shadow-b6 active:translate-y-0 active:scale-[0.97] active:ring-[3px] active:ring-sun active:brightness-115 active:shadow-b2 transition-all flex flex-col sm:flex-row items-center sm:justify-start justify-center gap-1 sm:gap-2.5 text-center sm:text-left cursor-pointer ${item.cls}`}
                    >
                      {item.icon && (
                        <img
                          src={item.icon}
                          alt=""
                          className="w-10 h-10 sm:w-9 sm:h-9 object-contain shrink-0 drop-shadow-[0_1px_0_rgba(17,17,17,0.2)]"
                          draggable={false}
                        />
                      )}
                      <span className="sm:hidden font-extrabold uppercase text-[10px] leading-tight line-clamp-1">
                        {item.label}
                      </span>
                      <span className="hidden sm:inline font-extrabold uppercase text-xs sm:text-sm leading-tight break-words">
                        {item.labelDesktop || item.label}
                      </span>
                      {typeof item.badge === 'number' && item.badge > 0 && (
                        <span className={`absolute -top-2 -right-2 min-w-[22px] sm:min-w-[24px] h-[22px] sm:h-[24px] px-1 sm:px-1.5 rounded-full border-[2px] sm:border-[2.5px] border-ink font-mono text-[10px] sm:text-[11px] font-extrabold inline-flex items-center justify-center leading-none shadow-b2 pointer-events-none ${badgeCls}`}>
                          {item.badge > 99 ? '99+' : item.badge}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </section>
          ))}
        </>
      )}

      {pendingLeaveTarget !== undefined && (
        <div
          className="fixed inset-0 z-50 bg-ink/60 backdrop-blur-[1px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Unsaved changes warning"
          onClick={() => setPendingLeaveTarget(undefined)}
        >
          <div
            className="w-full max-w-sm border-[3px] border-ink rounded-2xl bg-white dark:bg-[#1B1E26] shadow-b8 overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-[#FFE600] border-b-[3px] border-ink px-4 py-2.5 flex items-center justify-between gap-2">
              <span className="font-mono text-xs font-extrabold uppercase text-ink">
                ⚠ Unsaved changes
              </span>
              <button
                type="button"
                onClick={() => setPendingLeaveTarget(undefined)}
                aria-label="Stay"
                className="w-7 h-7 border-2 border-ink rounded-md bg-white text-ink font-black text-xs flex items-center justify-center cursor-pointer"
              >
                ✕
              </button>
            </div>
            <div className="p-4 flex flex-col gap-3">
              <p className="text-xs sm:text-sm font-medium text-ink dark:text-fg leading-snug">
                You have unsaved edits in <b>{current?.labelDesktop || current?.label || 'this window'}</b>. If you leave now, your changes will be lost.
              </p>
              <div className="flex flex-wrap items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setPendingLeaveTarget(undefined)}
                  className="btn bg-neon text-ink !px-3 !py-1.5 text-xs"
                >
                  Stay &amp; save
                </button>
                <button
                  type="button"
                  onClick={() => applyWindow(pendingLeaveTarget)}
                  className="btn bg-hot text-white !px-3 !py-1.5 text-xs"
                >
                  Discard &amp; leave
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
