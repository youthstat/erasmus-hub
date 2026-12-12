import { useState } from 'react';
import { Link } from 'react-router-dom';
import ModalShell from '../modals/ModalShell.jsx';
import MouseAvatar from '../ui/MouseAvatar.jsx';
import PWAInstallButton from '../ui/PWAInstallButton.jsx';
import { useApp } from '../../context/AppContext.jsx';
import { formatScore } from '../../utils/format.js';
import { ERASMUS_STICKERS } from '../../assets/erasmus/index.js';
import { V2_STICKERS } from '../../assets/v2_stickers/index.js';
import { normalizeUrl, safeHttpUrl } from '../../utils/mission.js';

function normalizeExternalUrl(raw) {
  return safeHttpUrl(raw) || normalizeUrl(raw);
}

const UploadCamera = () => (
  <img src={V2_STICKERS.uiCamera} alt="" className="w-5 h-5 object-contain shrink-0" draggable={false} />
);

export default function Header({ back }) {
  const {
    isAdmin,
    profile,
    openAccount,
    openBroadcast,
    openNotifications,
    totalNotificationCount,
    homeHidden,
    hubSettings,
  } = useApp();
  const [mediaNotice, setMediaNotice] = useState(false);

  const showAsk = isAdmin || !homeHidden?.ask;
  const mediaUrl = normalizeExternalUrl(hubSettings?.mediaUploadUrl);

  const iconChipCls = 'btn !p-1.5 sm:!p-2 w-9 h-9 sm:w-10 sm:h-10 shrink-0';

  const mediaButton = mediaUrl ? (
    <a
      href={mediaUrl}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Photo & Video"
      title="Photo & Video"
      className={`${iconChipCls} bg-neon text-ink`}
    >
      <UploadCamera />
    </a>
  ) : (
    <button
      type="button"
      onClick={() => setMediaNotice(true)}
      aria-label="Photo & Video"
      title="Photo & Video"
      className={`${iconChipCls} bg-neon text-ink`}
    >
      <UploadCamera />
    </button>
  );

  const topNotificationButton = (
    <button
      type="button"
      onClick={openNotifications}
      aria-label={totalNotificationCount > 0
        ? `${totalNotificationCount} new notification${totalNotificationCount === 1 ? '' : 's'}`
        : 'Notifications'}
      title="Notifications"
      className={`${iconChipCls} relative ${
        totalNotificationCount > 1
          ? 'notif-slow-blink'
          : totalNotificationCount === 1
            ? 'bg-sun text-ink ring-2 ring-sun/70'
            : 'bg-white dark:bg-[#1B1E26] text-ink dark:text-fg hover:bg-sun/50 dark:hover:bg-[#2A2F3D]'
      }`}
    >
      <img src={V2_STICKERS.uiBell} alt="" className="w-5 h-5 object-contain shrink-0" draggable={false} />
      {totalNotificationCount > 0 && (
        <span className="absolute -top-1.5 -right-1.5 inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full bg-hot text-white border-2 border-ink font-mono text-[10px] font-extrabold leading-none shadow-[1px_1px_0_#111] pointer-events-none">
          {totalNotificationCount > 99 ? '99+' : totalNotificationCount}
        </span>
      )}
    </button>
  );

  const profileButton = profile ? (
    <button
      onClick={() => openAccount(null)}
      title={`${profile.name} · ${formatScore(profile.score)} PTS`}
      className="btn !px-2 sm:!px-3 !py-1.5 h-9 sm:h-10 bg-white dark:bg-[#1B1E26] text-ink dark:text-fg font-mono flex items-center gap-1.5 max-w-[135px] sm:max-w-[240px] min-w-0 !normal-case"
    >
      <MouseAvatar user={profile} size="w-5 h-5 sm:w-6 sm:h-6" rounded="rounded-md" border="border-[1.5px] border-ink dark:border-line" />
      <span className="truncate text-xs sm:text-sm font-extrabold tracking-tight">{profile.name}</span>
      <span className="hidden sm:inline shrink-0 text-xs font-bold text-mute">· {formatScore(profile.score)}</span>
    </button>
  ) : (
    <button className="btn !px-2.5 sm:!px-3 !py-1.5 h-9 sm:h-10 text-xs bg-sun text-ink shrink-0" onClick={() => openAccount(null)}>
      <span>Sign in</span>
    </button>
  );

  return (
    <>
      <header className="flex flex-nowrap items-center justify-between gap-2 sm:gap-3 mb-5 sm:mb-7 min-w-0">
        {/* Left side: Back to Home on subpages; Home badge ONLY on Home page */}
        <div className="flex items-center gap-2 shrink-0">
          {back ? (
            <Link to="/" aria-label="Back to Home" className="btn !px-2.5 sm:!px-3 !py-1.5 h-9 sm:h-10 text-xs bg-white dark:bg-[#1B1E26] text-ink dark:text-fg shrink-0">
              <span>←</span>
              <span className="hidden sm:inline">Home</span>
            </Link>
          ) : (
            <span className="inline-flex items-center border-[3px] border-ink dark:border-line bg-cobalt text-white rounded-xl px-3 py-1.5 shadow-b4 font-mono font-extrabold uppercase text-xs shrink-0">
              <span>Home</span>
            </span>
          )}
        </div>

        {/* Right side: Help, Photo & Video, Notifications (only if unread > 0), Admin Broadcast, Account */}
        <div className="flex flex-nowrap items-center justify-end gap-1.5 sm:gap-2 min-w-0">
          {isAdmin && (
            <button
              type="button"
              onClick={openBroadcast}
              title="Send message to all participants"
              aria-label="Send message to all participants"
              className={`${iconChipCls} bg-[#FFE200] text-ink`}
            >
              <img src={V2_STICKERS.mouseMegaphone} alt="" className="w-5 h-5 object-contain shrink-0" draggable={false} />
            </button>
          )}
          {showAsk && (
            <Link to="/ask" aria-label="Help" title="Help" className={`${iconChipCls} bg-hot text-white`}>
              <img src={ERASMUS_STICKERS.lifebuoy} alt="" className="w-5 h-5 object-contain shrink-0" draggable={false} />
            </Link>
          )}
          {mediaButton}
          {topNotificationButton}
          <PWAInstallButton />
          {profileButton}
        </div>
      </header>

      {mediaNotice && (
        <ModalShell title="Photo & Video Upload" maxW="max-w-md" onClose={() => setMediaNotice(false)}>
          <div className="flex flex-col gap-3 text-center items-center">
            <div className="w-12 h-12 rounded-xl border-[3px] border-ink bg-neon flex items-center justify-center shadow-b4">
              <UploadCamera />
            </div>
            <h3 className="text-xl font-extrabold uppercase">Shared folder coming soon!</h3>
            <p className="text-sm font-medium">
              The organizers will add the shared folder link here soon so everyone can upload their photos and videos from the exchange.
            </p>
            <button type="button" className="btn bg-sun text-ink text-xs" onClick={() => setMediaNotice(false)}>Got it</button>
          </div>
        </ModalShell>
      )}
    </>
  );
}
