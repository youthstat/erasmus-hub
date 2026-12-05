import { useEffect, useState } from 'react';
import { Navigate, useSearchParams } from 'react-router-dom';
import Header from '../components/layout/Header.jsx';
import MissionsSection from '../components/missions/MissionsSection.jsx';
import GossipsPanel from '../components/admin/GossipsPanel.jsx';
import HelpAdminPanel from '../components/admin/HelpAdminPanel.jsx';
import OscarAdminPanel from '../components/admin/OscarAdminPanel.jsx';
import ManualPoints from '../components/admin/ManualPoints.jsx';
import GamesAdminPanel from '../components/admin/GamesAdminPanel.jsx';
import PunishmentAdminPanel from '../components/admin/PunishmentAdminPanel.jsx';
import HomeControlPanel from '../components/admin/HomeControlPanel.jsx';
import HeistAdminPanel from '../components/admin/HeistAdminPanel.jsx';
import Game2048AdminPanel from '../components/admin/Game2048AdminPanel.jsx';
import ReflectionAdminPanel from '../components/admin/ReflectionAdminPanel.jsx';
import ActivityCenterPanel from '../components/admin/ActivityCenterPanel.jsx';
import MediaLinkAdminPanel from '../components/admin/MediaLinkAdminPanel.jsx';
import ErasmusAdminPanel from '../components/admin/ErasmusAdminPanel.jsx';
import CrocodileAdminPanel from '../components/admin/CrocodileAdminPanel.jsx';
import AnnouncementsAdminPanel from '../components/admin/AnnouncementsAdminPanel.jsx';
import DailyVotingAdminPanel from '../components/admin/DailyVotingAdminPanel.jsx';
import ScheduleAdminPanel from '../components/admin/ScheduleAdminPanel.jsx';
import LeaderboardTable from '../components/leaderboard/LeaderboardTable.jsx';
import { useApp } from '../context/AppContext.jsx';
import { MOUSE_STICKERS } from '../assets/mouse_stickers/index.js';
import { ERASMUS_STICKERS } from '../assets/erasmus/index.js';
import { HUB_STICKERS } from '../assets/stickers/index.js';
import { V2_STICKERS } from '../assets/v2_stickers/index.js';
import kawaiiDragon from '../assets/costumes/kawaii_dragon.png';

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
    allAnnouncements,
    dailyVotes,
    dailySuggestions,
    schedule,
    syncDemoAccounts,
  } = useApp();

  const [searchParams, setSearchParams] = useSearchParams();
  const [syncFlash, setSyncFlash] = useState('');

  const pendingMissions = submissions.filter((s) => s.status === 'pending');
  const pendingSteals = stealRequests.filter((r) => r.status === 'pending');
  const totalPending = pendingMissions.length + pendingSteals.length + (openHelpCount || 0) + (pendingPasswordResetCount || 0) + (pendingReflectionCount || 0);

  const activeId = searchParams.get('w') || null;
  const openWindow = (id) => {
    if (!id) {
      setSearchParams({});
    } else {
      setSearchParams({ w: id });
    }
    window.scrollTo({ top: 0, behavior: 'instant' });
  };

  useEffect(() => {
    if (!activeId) return undefined;
    const esc = (e) => e.key === 'Escape' && openWindow(null);
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [activeId]);

  if (!isAdmin) return <Navigate to="/" replace />;

  const SECTIONS = [
    {
      group: 'Submissions, Points & Management',
      items: [
        { id: 'announcements', icon: V2_STICKERS.mouseMegaphone, label: 'Notifications', labelDesktop: 'Message All Participants', badge: allAnnouncements.length, cls: 'bg-[#FFE200] text-ink', node: <AnnouncementsAdminPanel /> },
        { id: 'schedule', icon: V2_STICKERS.mouseCalendar, label: 'Schedule', labelDesktop: 'Schedule & Timeline', badge: (schedule?.days || []).length, cls: 'bg-sun text-ink', node: <ScheduleAdminPanel /> },
        {
          id: 'daily-voting',
          icon: V2_STICKERS.mouseStarcard,
          label: 'Daily Voting',
          labelDesktop: 'Daily Voting & Results',
          badge: (dailySuggestions || []).filter((s) => s.status === 'pending').length || dailyVotes.length,
          cls: 'bg-[#CBE6FF] text-ink',
          node: <DailyVotingAdminPanel />,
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
                <button className="btn bg-white self-start" onClick={seedMissions}>Load onboarding missions</button>
              )}
            </div>
          ),
        },
        { id: 'leaderboard', icon: V2_STICKERS.mousePodium, label: 'Leaderboard', labelDesktop: 'Participants & Leaderboard', badge: users.length, cls: 'bg-white text-ink', node: <LeaderboardTable /> },
        { id: 'media', icon: V2_STICKERS.uiCamera, label: 'Media Link', labelDesktop: 'Photo & Video Link', cls: 'bg-[#00E676] text-ink', node: <MediaLinkAdminPanel /> },
        { id: 'help', icon: V2_STICKERS.mouseAlert, label: 'Help Desk', labelDesktop: 'Ask the Team & Contacts', badge: openHelpCount, cls: 'bg-hot text-white', node: <HelpAdminPanel /> },
        { id: 'home', icon: V2_STICKERS.uiGear, label: 'Home Screen', labelDesktop: 'Home Screen', cls: 'bg-[#B89CFF] text-ink', node: <HomeControlPanel /> },
      ],
    },
    {
      group: 'Games & Activities (open window)',
      items: [
        { id: 'sf', icon: V2_STICKERS.mouseGift, label: 'Secret Friend', labelDesktop: 'Secret Friend', cls: 'bg-neon text-ink', node: <GamesAdminPanel mode="sf" /> },
        { id: 'kg', icon: MOUSE_STICKERS.mouseSkull, label: 'Killer Game', labelDesktop: 'Killer Game', cls: 'bg-hot text-white', node: <GamesAdminPanel mode="kg" /> },
        { id: 'oscar', icon: V2_STICKERS.mouseClapper, label: 'Oscar Night', labelDesktop: 'Oscar Night', cls: 'bg-ink text-white', node: <OscarAdminPanel /> },
        { id: 'punishment', icon: V2_STICKERS.mouseBox, label: 'Punish Box', labelDesktop: 'Punishment Box', cls: 'bg-[#FF94B8] text-ink', node: <PunishmentAdminPanel /> },
        { id: 'game2048', icon: V2_STICKERS.mouseGamepad, label: 'Rattie 2048', labelDesktop: 'Rattie 2048', cls: 'bg-[#B89CFF] text-ink', node: <Game2048AdminPanel /> },
        { id: 'heists', icon: MOUSE_STICKERS.mouseThief, label: 'Heists', labelDesktop: 'Rattie Heists', badge: pendingSteals.length, cls: 'bg-[#FF4B72] text-white', node: <HeistAdminPanel /> },
        { id: 'reflection', icon: V2_STICKERS.mouseHeart, label: 'Reflection', labelDesktop: 'Daily Reflection', badge: pendingReflectionCount > 0 ? pendingReflectionCount : reflectionLogs.length, cls: 'bg-cobalt text-white', node: <ReflectionAdminPanel /> },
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
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col gap-5">
      <Header back />

      {/* Top Bar */}
      <div className="box shadow-b8 p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold uppercase">Admin panel</h1>
          <p className="font-mono text-xs text-mute mt-0.5">
            {current
              ? `Open window: ${current.labelDesktop || current.label}`
              : 'Click any colored button below to open its own full window.'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 font-mono text-xs sm:text-sm font-bold">
          <span className="tag bg-sun">{users.length} participants</span>
          <span className="tag bg-neon">{allMissions.length} missions</span>
          {totalPending > 0 && <span className="tag bg-hot text-white">{totalPending} waiting</span>}
          <button type="button" className="tag bg-sun text-ink cursor-pointer inline-flex items-center gap-1" onClick={() => openWindow('announcements')}>
            <img src={V2_STICKERS.mouseMegaphone} alt="" className="w-4 h-4 object-contain shrink-0" draggable={false} />
            <span className="hidden sm:inline">Message everyone</span>
          </button>
          <button type="button" className="tag bg-[#B89CFF] text-ink inline-flex items-center gap-1 cursor-pointer" onClick={handleSyncDemo}>
            <img src={V2_STICKERS.mouseCool} alt="" className="w-4 h-4 object-contain shrink-0" draggable={false} />
            <span className="hidden sm:inline">Sync Demo</span>
          </button>
          <button type="button" className="tag bg-hot text-white cursor-pointer" onClick={logoutAdmin}>Exit admin</button>
        </div>
      </div>

      {syncFlash && (
        <div className="border-[3px] border-ink rounded-xl bg-neon px-4 py-2.5 font-mono text-xs font-bold shadow-b4">
          ✓ {syncFlash}
        </div>
      )}

      {/* Dedicated Full-Page Window View */}
      {current ? (
        <div className="flex flex-col gap-4">
          {/* Window Switcher Bar */}
          <div className="box p-2.5 sm:p-3 bg-white flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => openWindow(null)}
              className="btn bg-ink text-white !px-3 !py-1.5 text-xs shrink-0"
            >
              ← All windows
            </button>
            <div className="flex flex-wrap gap-2 min-w-0">
              {allItems.map((item) => {
                const isActive = item.id === current.id;
                const isUrgent = ['activity', 'help', 'heists', 'reflection'].includes(item.id);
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
                    className={`relative border-2 border-ink rounded-lg px-2.5 py-1 font-mono text-[11px] font-extrabold uppercase flex items-center gap-1.5 transition cursor-pointer ${
                      isActive ? `${item.cls} shadow-b2 ring-2 ring-ink ring-offset-1` : 'bg-paper text-ink hover:bg-sun/35'
                    }`}
                  >
                    <img src={item.icon || ERASMUS_STICKERS.coin} alt="" className="w-4 h-4 object-contain shrink-0" draggable={false} />
                    <span className="hidden sm:inline">{item.labelDesktop || item.label}</span>
                    <span className="sm:hidden">{item.label}</span>
                    {typeof item.badge === 'number' && item.badge > 0 && (
                      <span className={`absolute -top-2 -right-2 min-w-[18px] h-[18px] px-1 rounded-full border-2 border-ink font-mono text-[9px] font-extrabold inline-flex items-center justify-center leading-none shadow-[1px_1px_0_#111] pointer-events-none ${badgeCls}`}>
                        {item.badge > 99 ? '99+' : item.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Open Window Container */}
          <section className="box shadow-b8 overflow-hidden bg-white">
            <div className="bg-[#FFE200] px-4 sm:px-6 py-3 border-b-[3px] border-ink flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <img src={current.icon} alt="" className="w-6 h-6 object-contain shrink-0" draggable={false} />
                <h2 className="font-mono font-extrabold text-sm sm:text-base tracking-wider uppercase truncate">
                  {current.labelDesktop || current.label}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => openWindow(null)}
                aria-label="Close window"
                className="w-8 h-8 shrink-0 bg-[#FF4766] border-2 border-ink rounded-md text-white font-black text-sm flex items-center justify-center shadow-b2 cursor-pointer"
              >
                ✕
              </button>
            </div>
            <div className="p-4 sm:p-6 bg-paper">
              {current.node}
            </div>
          </section>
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
              <div className="bg-ink text-white px-4 py-2.5 font-mono text-xs font-bold uppercase">
                {section.group}
              </div>
              <div className="p-3 sm:p-5 bg-paper grid grid-cols-3 sm:grid-cols-3 lg:grid-cols-4 gap-2.5 sm:gap-4">
                {section.items.map((item) => {
                  const isUrgent = ['activity', 'help', 'heists', 'reflection'].includes(item.id);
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
                      className={`relative border-[2.5px] sm:border-[3px] border-ink rounded-2xl px-2 py-2.5 sm:px-4 sm:py-3.5 shadow-b4 hover:-translate-y-0.5 hover:shadow-b6 active:translate-y-0 active:shadow-b2 transition-all flex flex-col sm:flex-row items-center sm:justify-start justify-center gap-1.5 sm:gap-2.5 text-center sm:text-left cursor-pointer ${item.cls}`}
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
    </div>
  );
}
