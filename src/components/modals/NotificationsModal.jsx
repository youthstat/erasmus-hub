import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import ModalShell from './ModalShell.jsx';
import { useApp } from '../../context/AppContext.jsx';
import { ERASMUS_STICKERS } from '../../assets/erasmus/index.js';
import { HUB_STICKERS } from '../../assets/stickers/index.js';
import { WheelGearIcon } from '../ui/WheelIcons.jsx';

const fmtTime = (ts) => {
  const d = ts?.toDate?.();
  return d ? d.toLocaleString([], { month: 'short', day: '2-digit', hour: '2-digit', minute: '2-digit' }) : 'just now';
};

export default function NotificationsModal() {
  const {
    isAdmin,
    announcements,
    unreadAnnouncements,
    unreadSfMessages,
    myNotices,
    dismissNotice,
    markAnnouncementsRead,
    openBroadcast,
    openWheelSettings,
    deleteAnnouncement,
    closeModal,
  } = useApp();
  const navigate = useNavigate();

  const [notifPerm, setNotifPerm] = useState(() => (
    typeof window !== 'undefined' && 'Notification' in window ? window.Notification.permission : 'unsupported'
  ));

  const unreadIds = new Set(unreadAnnouncements.map((a) => a.id));

  useEffect(() => {
    if (unreadAnnouncements.length > 0) {
      const t = setTimeout(() => {
        markAnnouncementsRead();
      }, 900);
      return () => clearTimeout(t);
    }
    return undefined;
  }, [unreadAnnouncements.length]); // eslint-disable-line react-hooks/exhaustive-deps

  const requestPushPerm = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    try {
      const res = await window.Notification.requestPermission();
      setNotifPerm(res);
    } catch {
      /* ignore */
    }
  };

  return (
    <ModalShell title="Notifications & Messages" onClose={closeModal} maxW="max-w-xl">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b-2 border-ink">
        <div className="flex items-center gap-2">
          <img src={HUB_STICKERS.iconAlarm} alt="" className="w-5 h-5 object-contain shrink-0" draggable={false} />
          <span className="font-mono text-xs font-extrabold uppercase text-ink">
            All alerts ({announcements.length + unreadSfMessages.length + myNotices.length})
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {notifPerm === 'default' && (
            <button
              type="button"
              onClick={requestPushPerm}
              className="tag bg-white text-ink hover:bg-sun cursor-pointer"
            >
              🔔 Enable device alerts
            </button>
          )}
          {unreadAnnouncements.length > 0 && (
            <button
              type="button"
              onClick={markAnnouncementsRead}
              className="tag bg-neon text-ink cursor-pointer"
            >
              ✓ Mark read
            </button>
          )}
          <button
            type="button"
            onClick={openWheelSettings}
            className="tag bg-white text-ink hover:bg-sun cursor-pointer inline-flex items-center gap-1"
          >
            <WheelGearIcon className="w-3.5 h-3.5" />
            <span>Settings</span>
          </button>
          {isAdmin && (
            <button
              type="button"
              onClick={openBroadcast}
              className="btn bg-sun text-ink !px-3 !py-1.5 text-xs"
            >
              📢 Send message to all
            </button>
          )}
        </div>
      </div>

      {/* Section 1: Secret Friend & Personal Rattie Notices */}
      {(unreadSfMessages.length > 0 || myNotices.length > 0) && (
        <div className="flex flex-col gap-2.5">
          <h3 className="font-mono text-xs font-extrabold uppercase text-cobalt">
            Personal messages &amp; surprises
          </h3>
          {unreadSfMessages.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => {
                closeModal();
                navigate(m.to);
              }}
              className="w-full text-left border-[3px] border-ink rounded-xl p-3 bg-sun/25 hover:bg-sun/50 shadow-b2 flex items-start justify-between gap-3 cursor-pointer transition"
            >
              <div className="min-w-0 flex-1">
                <div className="font-mono text-[11px] font-extrabold uppercase flex items-center gap-1.5">
                  <span aria-hidden="true">{m.icon}</span>
                  <span>{m.from}</span>
                </div>
                <p className="text-sm font-medium mt-0.5 break-words">“{m.text}”</p>
              </div>
              <span className="tag bg-white text-cobalt shrink-0">Open →</span>
            </button>
          ))}
          {myNotices.map((n) => (
            <div
              key={n.id}
              className={`border-[3px] border-ink rounded-xl p-3 shadow-b2 flex items-center justify-between gap-3 ${
                n.kind === 'gift' ? 'bg-neon/35 text-ink' : 'bg-hot/15 text-ink'
              }`}
            >
              <div className="min-w-0 flex-1 text-sm">
                <div className="font-extrabold uppercase">
                  {n.kind === 'gift' ? `🎁 Secret gift +${n.amount} PTS` : `🕵️ Rattie heist −${n.amount} PTS`}
                </div>
                {n.comment && <p className="text-xs mt-0.5 break-words">“{n.comment}”</p>}
              </div>
              <button
                type="button"
                onClick={() => dismissNotice(n.id)}
                className="tag bg-white text-ink cursor-pointer shrink-0"
              >
                Dismiss
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Section 2: Admin Broadcasts to All Participants */}
      <div className="flex flex-col gap-2.5">
        <div className="flex items-center gap-2">
          <img src={ERASMUS_STICKERS.megaphone} alt="" className="w-5 h-5 object-contain shrink-0" draggable={false} />
          <h3 className="font-mono text-xs font-extrabold uppercase text-ink">
            Messages from organizers
          </h3>
        </div>

        {announcements.length > 0 ? (
          <div className="flex flex-col gap-2.5">
            {announcements.map((a) => {
              const isNew = unreadIds.has(a.id);
              const hdrCls =
                a.type === 'urgent'
                  ? 'bg-hot text-white'
                  : a.type === 'celebration'
                    ? 'bg-neon text-ink'
                    : 'bg-sun text-ink';
              return (
                <div key={a.id} className="border-[3px] border-ink rounded-xl overflow-hidden bg-white shadow-b4">
                  <div className={`${hdrCls} border-b-2 border-ink px-3.5 py-2 flex items-center justify-between gap-2`}>
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="font-mono text-xs font-extrabold uppercase truncate">{a.title}</span>
                      {isNew && <span className="tag bg-white text-ink !text-[9px] shrink-0">NEW</span>}
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-mono text-[10px] font-bold opacity-85">{fmtTime(a.createdAt)}</span>
                      {isAdmin && (
                        <button
                          type="button"
                          onClick={() => deleteAnnouncement(a.id)}
                          aria-label="Delete message"
                          className="tag bg-white text-ink !px-1.5 !py-0 !text-[10px] cursor-pointer"
                        >
                          ✕
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="p-3.5 text-sm leading-relaxed whitespace-pre-line break-words text-ink">
                    {a.message}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="border-[3px] border-ink rounded-xl bg-paper p-5 text-center flex flex-col items-center gap-2">
            <img src={ERASMUS_STICKERS.megaphone} alt="" className="w-10 h-10 object-contain opacity-80" draggable={false} />
            <p className="font-bold text-sm">No organizer messages yet</p>
            <p className="font-mono text-xs text-mute">
              When an organizer posts an update for everyone, it will appear right here.
            </p>
          </div>
        )}
      </div>

      <div className="flex justify-end pt-2 border-t-2 border-ink">
        <button type="button" className="btn bg-white text-ink text-xs" onClick={closeModal}>
          Close
        </button>
      </div>
    </ModalShell>
  );
}
