import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import ModalShell from './ModalShell.jsx';
import { useApp } from '../../context/AppContext.jsx';
import { CUSTOM_STICKERS } from '../../assets/custom_stickers/index.js';
import { MOUSE_STICKERS } from '../../assets/mouse_stickers/index.js';
import { V2_STICKERS } from '../../assets/v2_stickers/index.js';
import { SPRITES } from '../mascot/sprites.js';
import { WheelGearIcon } from '../ui/WheelIcons.jsx';
import NotificationTemplateCard from '../notifications/NotificationTemplateCard.jsx';

const fmtTime = (ts) => {
  const d = ts?.toDate?.();
  return d ? d.toLocaleString([], { month: 'short', day: '2-digit', hour: '2-digit', minute: '2-digit' }) : 'just now';
};

export default function NotificationsModal() {
  const {
    profile,
    isAdmin,
    announcements,
    unreadAnnouncements,
    unreadSfMessages,
    myNotices,
    incomingSecretDeals,
    dailyResults,
    dismissNotice,
    markAnnouncementsRead,
    clearMyNotificationsHistory,
    clearAllAnnouncementsHistory,
    openBroadcast,
    openWheelSettings,
    deleteAnnouncement,
    setError,
    closeModal,
  } = useApp();
  const navigate = useNavigate();

  const [tab, setTab] = useState('all'); // 'all' | 'secret' | 'organizers'
  const [confirmClear, setConfirmClear] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [notifPerm, setNotifPerm] = useState(() => (
    typeof window !== 'undefined' && 'Notification' in window ? window.Notification.permission : 'unsupported'
  ));

  const unreadIds = new Set(unreadAnnouncements.map((a) => a.id));

  const myWins = profile?.id
    ? (dailyResults || []).filter((r) => Array.isArray(r.winnerUserIds) && r.winnerUserIds.includes(profile.id))
    : [];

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

  const personalNotices = (myNotices || []).filter((n) => n.kind !== 'admin');
  const adminNotices = (myNotices || []).filter((n) => n.kind === 'admin');
  const pendingIncomingDeals = (incomingSecretDeals || []).filter(
    (d) => d.status === 'wait' || d.status === 'unread' || (d.issuedByAdmin && d.status === 'deal'),
  );
  const noticeDealIds = new Set(personalNotices.filter((n) => n.dealId).map((n) => n.dealId));
  const extraIncomingDeals = pendingIncomingDeals.filter((d) => !noticeDealIds.has(d.id));
  const secretCount = unreadSfMessages.length + personalNotices.length + extraIncomingDeals.length;
  const orgCount = announcements.length + adminNotices.length;
  const totalCount = secretCount + orgCount;

  const showSecret = tab === 'all' || tab === 'secret';
  const showOrg = tab === 'all' || tab === 'organizers';

  return (
    <ModalShell title="Notifications" onClose={closeModal} maxW="max-w-sm sm:max-w-md">
      {/* Compact top actions */}
      <div className="flex flex-wrap items-center justify-between gap-1.5 pb-2 border-b-2 border-ink dark:border-line">
        <div className="flex items-center gap-1.5">
          <img src={V2_STICKERS.uiBell} alt="" className="w-5 h-5 object-contain shrink-0" draggable={false} />
          <span className="font-mono text-[11px] font-extrabold uppercase text-ink dark:text-fg">
            Alerts ({totalCount})
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {notifPerm === 'default' && (
            <button
              type="button"
              onClick={requestPushPerm}
              className="tag bg-white dark:bg-[#232732] text-ink dark:text-fg hover:bg-sun hover:text-ink !text-[10px] cursor-pointer"
            >
              Push on
            </button>
          )}
          {unreadAnnouncements.length > 0 && (
            <button
              type="button"
              onClick={markAnnouncementsRead}
              className="tag bg-neon text-ink !text-[10px] cursor-pointer"
            >
              Mark read
            </button>
          )}
          {(orgCount > 0 || myNotices.length > 0) && (
            confirmClear ? (
              <div className="inline-flex items-center gap-1">
                <button
                  type="button"
                  disabled={clearing}
                    onClick={async () => {
                      setClearing(true);
                      try {
                        await clearMyNotificationsHistory();
                        setConfirmClear(false);
                      } catch (e) {
                        setError(e?.message || 'Could not clear notification history.');
                      } finally {
                        setClearing(false);
                      }
                    }}
                    className="tag bg-hot text-white !text-[10px] cursor-pointer disabled:opacity-50"
                  >
                    {clearing ? '…' : isAdmin ? 'Clear mine' : 'Confirm clear'}
                  </button>
                  {isAdmin && orgCount > 0 && (
                    <button
                      type="button"
                      disabled={clearing}
                      onClick={async () => {
                        setClearing(true);
                        try {
                          await clearAllAnnouncementsHistory();
                          setConfirmClear(false);
                        } catch (e) {
                          setError(e?.message || 'Could not delete announcements.');
                        } finally {
                          setClearing(false);
                        }
                      }}
                      className="tag bg-ink text-white !text-[10px] cursor-pointer disabled:opacity-50"
                    >
                    Delete all
                  </button>
                )}
                <button
                  type="button"
                  disabled={clearing}
                  onClick={() => setConfirmClear(false)}
                  className="tag bg-white dark:bg-[#232732] text-ink dark:text-fg !text-[10px] cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                className="tag bg-white dark:bg-[#232732] text-ink dark:text-fg hover:bg-hot hover:text-white !text-[10px] cursor-pointer inline-flex items-center gap-1"
                title="Clear notification history"
              >
                <img src={V2_STICKERS.uiTrashOpen} alt="" className="w-3 h-3 object-contain shrink-0" draggable={false} />
                <span>Clear history</span>
              </button>
            )
          )}
          <button
            type="button"
            onClick={openWheelSettings}
            className="tag bg-white dark:bg-[#232732] text-ink dark:text-fg hover:bg-sun hover:text-ink !text-[10px] cursor-pointer inline-flex items-center gap-1"
            title="Wheel & alert settings"
          >
            <WheelGearIcon className="w-3 h-3" />
            <span className="hidden sm:inline">Settings</span>
          </button>
          {isAdmin && (
            <button
              type="button"
              onClick={openBroadcast}
              className="btn bg-sun text-ink !px-2.5 !py-1 text-[10px] inline-flex items-center gap-1"
            >
              <img src={CUSTOM_STICKERS.announceMegaphone} alt="" className="w-3.5 h-3.5 object-contain" draggable={false} />
              <span>Send</span>
            </button>
          )}
        </div>
      </div>

      {/* Filter choices: Secret Friend vs Organizers */}
      <div className="grid grid-cols-3 gap-1.5">
        <button
          type="button"
          onClick={() => setTab('all')}
          className={`border-2 border-ink rounded-lg px-2 py-1.5 font-mono text-[10px] font-extrabold uppercase cursor-pointer transition text-center ${
            tab === 'all' ? 'bg-ink text-sun shadow-b2' : 'bg-white dark:bg-[#232732] text-ink dark:text-fg hover:bg-paper'
          }`}
        >
          All ({totalCount})
        </button>
        <button
          type="button"
          onClick={() => setTab('secret')}
          className={`border-2 border-ink rounded-lg px-2 py-1.5 font-mono text-[10px] font-extrabold uppercase cursor-pointer transition flex items-center justify-center gap-1 ${
            tab === 'secret' ? 'bg-neon text-ink shadow-b2' : 'bg-white dark:bg-[#232732] text-ink dark:text-fg hover:bg-paper'
          }`}
        >
          <img src={V2_STICKERS.mouseLovechat} alt="" className="w-4 h-4 object-contain shrink-0" draggable={false} />
          <span className="truncate">Secret ({secretCount})</span>
        </button>
        <button
          type="button"
          onClick={() => setTab('organizers')}
          className={`border-2 border-ink rounded-lg px-2 py-1.5 font-mono text-[10px] font-extrabold uppercase cursor-pointer transition flex items-center justify-center gap-1 ${
            tab === 'organizers' ? 'bg-sun text-ink shadow-b2' : 'bg-white dark:bg-[#232732] text-ink dark:text-fg hover:bg-paper'
          }`}
        >
          <img src={V2_STICKERS.mouseMegaphone} alt="" className="w-4 h-4 object-contain shrink-0" draggable={false} />
          <span className="truncate">Organizers ({orgCount})</span>
        </button>
      </div>

      {/* Personalized Daily Voting Winner Celebration */}
      {showOrg && myWins.length > 0 && (
        <div className="border-2 border-ink rounded-xl bg-cobalt text-white p-2.5 shadow-b2 flex items-center gap-2">
          <img src={CUSTOM_STICKERS.dailyWinner} alt="" className="w-8 h-8 object-contain shrink-0" draggable={false} />
          <div className="min-w-0 flex-1">
            <div className="font-extrabold uppercase text-xs text-white">
              Our Winners!
            </div>
            <p className="text-[11px] font-medium text-white/90 truncate">
              {myWins.slice(0, 2).map((w) => {
                const wonCats = (w.categories || [])
                  .filter((c) => (c.winners || []).some((u) => u.userId === profile.id))
                  .map((c) => c.categoryTitle);
                return `${w.day}: ${wonCats.join(', ')}`;
              }).join(' · ')}
            </p>
          </div>
        </div>
      )}

      {/* Secret Friend & Personal Rattie Notices */}
      {showSecret && (
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-mono text-[11px] font-extrabold uppercase text-cobalt dark:text-[#7AA2FF] flex items-center gap-1.5">
              <img src={MOUSE_STICKERS.mouseLoveNote} alt="" className="w-4 h-4 object-contain shrink-0" draggable={false} />
              <span>Secret Friend &amp; Personal</span>
            </h3>
            {profile && (
              <button
                type="button"
                onClick={() => { closeModal(); navigate('/secret-friend'); }}
                className="font-mono text-[10px] font-bold text-cobalt dark:text-[#7AA2FF] underline cursor-pointer"
              >
                Open Secret Friend →
              </button>
            )}
          </div>

          {unreadSfMessages.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => {
                closeModal();
                navigate(m.to);
              }}
              className="w-full text-left border-2 border-ink dark:border-line rounded-xl p-2.5 bg-sun/25 dark:bg-sun/15 text-ink dark:text-fg hover:bg-sun/50 shadow-b2 flex items-start justify-between gap-2 cursor-pointer transition"
            >
              <div className="flex items-start gap-2 min-w-0 flex-1">
                <img src={MOUSE_STICKERS.mouseGift} alt="" className="w-6 h-6 object-contain shrink-0" draggable={false} />
                <div className="min-w-0 flex-1">
                  <div className="font-mono text-[10px] font-extrabold uppercase">{m.from}</div>
                  <p className="text-xs font-medium mt-0.5 break-words">“{m.text}”</p>
                </div>
              </div>
              <span className="tag bg-white dark:bg-[#232732] text-cobalt dark:text-[#7AA2FF] !text-[9px] shrink-0">Chat →</span>
            </button>
          ))}

          {extraIncomingDeals.map((d) => {
            if (d.mode === 'secret_message') {
              return (
                <button
                  key={`sd-${d.id}`}
                  type="button"
                  onClick={() => {
                    closeModal();
                    navigate('/secret-deal?tab=incoming');
                  }}
                  className="w-full text-left border-2 border-ink rounded-xl p-2.5 bg-[#FFE8F3] text-ink hover:bg-[#FFD6EA] shadow-b2 flex items-start justify-between gap-2 cursor-pointer transition"
                >
                  <div className="min-w-0 flex-1">
                    <div className="font-mono text-[10px] font-extrabold uppercase text-ink">
                      💌 New Secret Message
                    </div>
                    <div className="font-bold text-xs truncate mt-0.5">
                      From Anonymous Participant
                    </div>
                    <p className="text-[11px] text-ink/80 truncate">{d.give || d.taskTitle}</p>
                  </div>
                  <span className="tag bg-ink text-white !text-[9px] shrink-0">
                    Read →
                  </span>
                </button>
              );
            }
            const needsProof = d.status === 'deal';
            return (
              <button
                key={`sd-${d.id}`}
                type="button"
                onClick={() => {
                  closeModal();
                  navigate('/secret-deal?tab=incoming');
                }}
                className="w-full text-left border-2 border-ink rounded-xl p-2.5 bg-[#FFF3B0] text-ink hover:bg-sun/65 shadow-b2 flex items-start justify-between gap-2 cursor-pointer transition"
              >
                <div className="min-w-0 flex-1">
                  <div className="font-mono text-[10px] font-extrabold uppercase text-ink">
                    {needsProof ? `🃏 Accepted Deal · Proof Needed (+${d.price} PTS)` : `🃏 Secret Deal Offer (+${d.price} PTS)`}
                  </div>
                  <div className="font-bold text-xs truncate mt-0.5">
                    {d.issuedByAdmin
                      ? 'From Organizers'
                      : d.anonymous
                        ? 'From Anonymous Participant'
                        : `From ${d.userName || 'Participant'}`}
                  </div>
                  <p className="text-[11px] text-ink/80 truncate">{d.taskTitle || d.give || d.notes}</p>
                </div>
                <span className="tag bg-ink text-[#FFB703] !text-[9px] shrink-0">
                  {needsProof ? 'Submit →' : 'Reply →'}
                </span>
              </button>
            );
          })}

          {personalNotices.map((n) => {
            if (n.kind === 'secret_message') {
              return (
                <div
                  key={n.id}
                  className="border-2 border-ink rounded-lg p-2.5 shadow-b2 flex items-center justify-between gap-2 bg-[#FFE8F3] text-ink"
                >
                  <button
                    type="button"
                    onClick={() => {
                      dismissNotice(n.id);
                      closeModal();
                      navigate(`/secret-deal?tab=${n.tab || 'incoming'}`);
                    }}
                    className="flex items-center gap-2 min-w-0 flex-1 text-left cursor-pointer"
                  >
                    <img
                      src={MOUSE_STICKERS.mouseLoveNote}
                      alt=""
                      className="w-6 h-6 object-contain shrink-0"
                      draggable={false}
                    />
                    <div className="min-w-0 flex-1 text-[11px]">
                      <div className="font-extrabold uppercase leading-tight">
                        {n.title || '💌 New Secret Message'}
                      </div>
                      {n.comment && <p className="text-[10px] mt-0.5 break-words leading-snug">{n.comment}</p>}
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      dismissNotice(n.id);
                      closeModal();
                      navigate(`/secret-deal?tab=${n.tab || 'incoming'}`);
                    }}
                    className="tag bg-ink text-white !text-[9px] cursor-pointer shrink-0"
                  >
                    Read →
                  </button>
                </div>
              );
            }
            if (n.kind === 'secret_deal') {
              return (
                <div
                  key={n.id}
                  className="border-2 border-ink rounded-lg p-2.5 shadow-b2 flex items-center justify-between gap-2 bg-[#FFF3B0] text-ink"
                >
                  <button
                    type="button"
                    onClick={() => {
                      dismissNotice(n.id);
                      closeModal();
                      navigate(`/secret-deal?tab=${n.tab || 'incoming'}`);
                    }}
                    className="flex items-center gap-2 min-w-0 flex-1 text-left cursor-pointer"
                  >
                    <img
                      src={V2_STICKERS.mouseStarcard}
                      alt=""
                      className="w-6 h-6 object-contain shrink-0"
                      draggable={false}
                    />
                    <div className="min-w-0 flex-1 text-[11px]">
                      <div className="font-extrabold uppercase leading-tight">
                        {n.title || `New Secret Deal (+${n.amount} PTS)`}
                      </div>
                      {n.comment && <p className="text-[10px] mt-0.5 break-words leading-snug">{n.comment}</p>}
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      dismissNotice(n.id);
                      closeModal();
                      navigate(`/secret-deal?tab=${n.tab || 'incoming'}`);
                    }}
                    className="tag bg-ink text-[#FFB703] !text-[9px] cursor-pointer shrink-0"
                  >
                    Open →
                  </button>
                </div>
              );
            }
            return (
              <div
                key={n.id}
                className={`border-2 border-ink rounded-lg p-2 shadow-b2 flex items-center justify-between gap-2 ${
                  n.kind === 'gift' ? 'bg-neon/35 text-ink' : 'bg-hot/15 text-ink'
                }`}
              >
                <div className="flex items-center gap-1.5 min-w-0 flex-1 text-[11px]">
                  <img
                    src={n.kind === 'gift' ? SPRITES.gift3.src : SPRITES.thief2.src}
                    alt=""
                    className="w-5 h-5 object-contain shrink-0"
                    draggable={false}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="font-extrabold uppercase leading-tight">
                      {n.kind === 'gift' ? `Secret gift +${n.amount} PTS` : `You were robbed −${n.amount} PTS`}
                    </div>
                    {n.comment && <p className="text-[10px] mt-0.5 break-words leading-snug">“{n.comment}”</p>}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => dismissNotice(n.id)}
                  className="tag bg-white text-ink !text-[9px] !px-1.5 !py-0.5 cursor-pointer shrink-0"
                >
                  OK
                </button>
              </div>
            );
          })}

          {secretCount === 0 && (
            <div className="border-2 border-ink/40 rounded-xl bg-paper px-3 py-2.5 flex items-center justify-between gap-2 text-xs">
              <span className="font-mono text-mute">No new Secret Friend messages.</span>
              <button
                type="button"
                onClick={() => { closeModal(); navigate('/secret-friend'); }}
                className="tag bg-neon text-ink !text-[10px] cursor-pointer shrink-0"
              >
                Go to chat →
              </button>
            </div>
          )}
        </div>
      )}

      {/* Organizer Announcements & Voting Results */}
      {showOrg && (
        <div className="flex flex-col gap-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <img src={CUSTOM_STICKERS.announceMegaphone} alt="" className="w-4 h-4 object-contain shrink-0" draggable={false} />
              <h3 className="font-mono text-[11px] font-extrabold uppercase text-ink dark:text-fg">
                From organizers
              </h3>
            </div>
            <button
              type="button"
              onClick={() => {
                closeModal();
                navigate('/ask?topic=facilitator');
              }}
              className="tag bg-hot text-white hover:opacity-90 !text-[10px] cursor-pointer shrink-0 inline-flex items-center gap-1"
            >
              <span>🙋</span>
              <span>Facilitator Help</span>
            </button>
          </div>

          {adminNotices.length > 0 && (
            <div className="flex flex-col gap-2">
              {adminNotices.map((n) => {
                const amt = Number(n.amount) || 0;
                return (
                  <div
                    key={n.id}
                    className={`border-2 border-ink rounded-xl p-2.5 shadow-b2 flex items-center justify-between gap-2 ${
                      amt > 0 ? 'bg-neon/35 text-ink' : amt < 0 ? 'bg-[#FFE4EC] text-ink' : 'bg-[#FFF4B8] text-ink'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0 flex-1 text-xs">
                      <img
                        src={amt > 0 ? V2_STICKERS.mouseStarcard : V2_STICKERS.uiBell}
                        alt=""
                        className="w-6 h-6 object-contain shrink-0"
                        draggable={false}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="font-extrabold uppercase flex flex-wrap items-center gap-1.5">
                          <span>{n.title || (amt >= 0 ? `Organizers gave you +${amt} PTS` : `Points update ${amt} PTS`)}</span>
                          <span className="tag bg-white text-ink !text-[8px] !px-1 !py-0">NEW</span>
                        </div>
                        {n.comment && <p className="text-[11px] mt-0.5 break-words font-medium">{n.comment}</p>}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => dismissNotice(n.id)}
                      className="tag bg-white text-ink !text-[9px] cursor-pointer shrink-0"
                    >
                      OK
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {announcements.length > 0 ? (
            <div className="flex flex-col gap-2">
              {announcements.map((a) => {
                const isNew = unreadIds.has(a.id);
                const hdrCls =
                  a.type === 'urgent'
                    ? 'bg-hot text-white'
                    : a.type === 'celebration'
                      ? 'bg-neon text-ink'
                      : 'bg-sun text-ink';
                return (
                  <div key={a.id} className="border-2 border-ink dark:border-line rounded-xl overflow-hidden bg-white dark:bg-[#232732] shadow-b2">
                    <div className={`${hdrCls} border-b-2 border-ink px-2.5 py-1.5 flex items-center justify-between gap-1.5`}>
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="font-mono text-[11px] font-extrabold uppercase truncate">{a.authorName || 'Organizers'}</span>
                        {isNew && <span className="tag bg-white text-ink !text-[8px] !px-1 !py-0 shrink-0">NEW</span>}
                        {a.targetType && a.targetType !== 'all' && (
                          <span className="tag bg-white/90 text-ink !text-[8px] !px-1 !py-0 shrink-0">DIRECT</span>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className="font-mono text-[9px] font-bold opacity-85">{fmtTime(a.createdAt)}</span>
                        {isAdmin && (
                          <button
                            type="button"
                            onClick={() => deleteAnnouncement(a.id)}
                            aria-label="Delete message"
                            className="tag bg-white text-ink !px-1 !py-0 !text-[9px] cursor-pointer"
                          >
                            ✕
                          </button>
                        )}
                      </div>
                    </div>
                    <div className="p-2.5 text-ink dark:text-fg text-xs sm:text-sm">
                      <NotificationTemplateCard
                        item={a}
                        compact
                        onOpenRoute={(route) => {
                          closeModal();
                          navigate(route);
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          ) : adminNotices.length === 0 ? (
            <div className="border-2 border-ink/40 dark:border-line/60 rounded-xl bg-paper p-3 text-center flex flex-col items-center gap-1">
              <img src={CUSTOM_STICKERS.announceMegaphone} alt="" className="w-8 h-8 object-contain opacity-85" draggable={false} />
              <p className="font-bold text-xs">No organizer messages yet</p>
            </div>
          ) : null}
        </div>
      )}

      <div className="flex justify-end pt-2 border-t-2 border-ink dark:border-line">
        <button type="button" className="btn bg-white dark:bg-[#232732] text-ink dark:text-fg !py-1.5 !px-3 text-xs" onClick={closeModal}>
          Close
        </button>
      </div>
    </ModalShell>
  );
}
