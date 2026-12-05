import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../../context/AppContext.jsx';
import { CUSTOM_STICKERS } from '../../assets/custom_stickers/index.js';
import NotificationTemplateCard from './NotificationTemplateCard.jsx';

function playSoftChime() {
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    const now = ctx.currentTime;
    [523.25, 659.25].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.11);
      gain.gain.setValueAtTime(0.06, now + idx * 0.11);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.11 + 0.25);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.11);
      osc.stop(now + idx * 0.11 + 0.26);
    });
  } catch {
    /* ignore audio restrictions */
  }
}

export default function AnnouncementBanner() {
  const {
    profile,
    liveAnnouncementAlert,
    dismissLiveAnnouncementAlert,
    markOneAnnouncementRead,
    openNotifications,
    wheelPrefs,
  } = useApp();
  const navigate = useNavigate();

  const popupsEnabled = wheelPrefs?.livePopups !== false;
  const isUrgent = Boolean(liveAnnouncementAlert && (liveAnnouncementAlert.urgent === true || liveAnnouncementAlert.type === 'urgent'));

  useEffect(() => {
    if (isUrgent && popupsEnabled) {
      playSoftChime();
    }
  }, [liveAnnouncementAlert?.id, isUrgent, popupsEnabled]);

  if (!liveAnnouncementAlert || !popupsEnabled || !isUrgent) return null;

  const isWinner = Boolean(
    profile?.id &&
    Array.isArray(liveAnnouncementAlert.winnerUserIds) &&
    liveAnnouncementAlert.winnerUserIds.includes(profile.id),
  );

  const isCeleb = liveAnnouncementAlert.type === 'celebration' || isWinner;
  const boxCls = isWinner
    ? 'bg-gradient-to-br from-[#FFE200] via-[#FFF6B8] to-[#D6FF6B] text-ink'
    : isUrgent
      ? 'bg-hot text-white'
      : isCeleb
        ? 'bg-neon text-ink'
        : 'bg-[#FFE200] text-ink';

  return (
    <div className="fixed top-2 inset-x-0 px-3 flex justify-center z-50 pointer-events-none">
      <div className={`pointer-events-auto w-full max-w-[330px] sm:max-w-sm border-[2.5px] border-ink rounded-xl shadow-b4 p-2.5 flex flex-col gap-1.5 mascot-pop ${boxCls}`}>
        <div className="flex items-center justify-between gap-1.5">
          <div className="flex items-center gap-1 min-w-0">
            {isWinner && (
              <img src={CUSTOM_STICKERS.partyPopper} alt="" className="w-4 h-4 object-contain shrink-0" draggable={false} />
            )}
            <span className="font-mono text-[9px] font-extrabold uppercase tracking-wide opacity-90 truncate">
              {isWinner ? 'You won in Daily Voting!' : 'Organizer Alert'}
            </span>
          </div>
          <button
            type="button"
            onClick={() => {
              markOneAnnouncementRead(liveAnnouncementAlert.id);
              dismissLiveAnnouncementAlert();
            }}
            aria-label="Dismiss announcement"
            className="w-5 h-5 border-2 border-ink rounded bg-white text-ink font-black text-[10px] leading-none flex items-center justify-center shrink-0 cursor-pointer"
          >
            ✕
          </button>
        </div>

        <NotificationTemplateCard
          item={liveAnnouncementAlert}
          compact
          onOpenRoute={(route) => {
            markOneAnnouncementRead(liveAnnouncementAlert.id);
            dismissLiveAnnouncementAlert();
            navigate(route);
          }}
        />

        <div className="flex flex-wrap gap-1">
          <button
            type="button"
            onClick={() => {
              markOneAnnouncementRead(liveAnnouncementAlert.id);
              dismissLiveAnnouncementAlert();
              openNotifications();
            }}
            className="btn bg-ink text-white !px-2 !py-0.5 text-[9px]"
          >
            Open alerts →
          </button>
          <button
            type="button"
            onClick={() => {
              markOneAnnouncementRead(liveAnnouncementAlert.id);
              dismissLiveAnnouncementAlert();
            }}
            className="btn bg-white text-ink !px-2 !py-0.5 text-[9px]"
          >
            Got it
          </button>
        </div>
      </div>
    </div>
  );
}
