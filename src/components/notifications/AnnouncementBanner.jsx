import { useEffect } from 'react';
import { useApp } from '../../context/AppContext.jsx';
import { ERASMUS_STICKERS } from '../../assets/erasmus/index.js';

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
    liveAnnouncementAlert,
    dismissLiveAnnouncementAlert,
    markOneAnnouncementRead,
    openNotifications,
    wheelPrefs,
  } = useApp();

  const popupsEnabled = wheelPrefs?.livePopups !== false;

  useEffect(() => {
    if (liveAnnouncementAlert && popupsEnabled) {
      playSoftChime();
    }
  }, [liveAnnouncementAlert?.id, popupsEnabled]);

  if (!liveAnnouncementAlert || !popupsEnabled) return null;

  const isUrgent = liveAnnouncementAlert.type === 'urgent';
  const isCeleb = liveAnnouncementAlert.type === 'celebration';
  const boxCls = isUrgent ? 'bg-hot text-white' : isCeleb ? 'bg-neon text-ink' : 'bg-[#FFE200] text-ink';

  return (
    <div className="fixed top-3 left-3 right-3 sm:left-1/2 sm:-translate-x-1/2 sm:w-full sm:max-w-lg z-50 mascot-pop">
      <div className={`border-[3px] border-ink rounded-2xl shadow-b8 p-3.5 sm:p-4 flex items-start gap-3 ${boxCls}`}>
        <div className="w-10 h-10 rounded-xl border-2 border-ink bg-white flex items-center justify-center shrink-0">
          <img src={ERASMUS_STICKERS.megaphone} alt="" className="w-6 h-6 object-contain" draggable={false} />
        </div>
        <div className="min-w-0 flex-1">
          <div className="font-mono text-[10px] font-extrabold uppercase opacity-90">
            📢 Message from organizers
          </div>
          <div className="font-extrabold text-sm sm:text-base uppercase leading-tight mt-0.5 break-words">
            {liveAnnouncementAlert.title}
          </div>
          <p className="text-xs sm:text-sm font-medium mt-1 whitespace-pre-line break-words">
            {liveAnnouncementAlert.message}
          </p>
          <div className="flex flex-wrap gap-2 mt-2.5">
            <button
              type="button"
              onClick={() => {
                markOneAnnouncementRead(liveAnnouncementAlert.id);
                dismissLiveAnnouncementAlert();
                openNotifications();
              }}
              className="btn bg-ink text-white !px-3 !py-1 text-[11px]"
            >
              Open notifications →
            </button>
            <button
              type="button"
              onClick={() => {
                markOneAnnouncementRead(liveAnnouncementAlert.id);
                dismissLiveAnnouncementAlert();
              }}
              className="btn bg-white text-ink !px-3 !py-1 text-[11px]"
            >
              Got it ✓
            </button>
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            markOneAnnouncementRead(liveAnnouncementAlert.id);
            dismissLiveAnnouncementAlert();
          }}
          aria-label="Dismiss announcement"
          className="w-7 h-7 border-2 border-ink rounded-lg bg-white text-ink font-black text-xs flex items-center justify-center shrink-0 cursor-pointer"
        >
          ✕
        </button>
      </div>
    </div>
  );
}
