import { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import ModalShell from '../modals/ModalShell.jsx';
import MouseAvatar from '../ui/MouseAvatar.jsx';
import { WheelGearIcon, WheelItemVisual } from '../ui/WheelIcons.jsx';
import { useApp } from '../../context/AppContext.jsx';
import { formatScore } from '../../utils/format.js';
import { ERASMUS_STICKERS } from '../../assets/erasmus/index.js';
import { SPRITES } from '../mascot/sprites.js';
import { buildOrderedWheelCatalog } from '../../utils/wheelItems.js';
import { todayKey } from '../../firebase/punishment.js';
import { reflectionLogStatus } from '../../firebase/reflection.js';
import { computeDailyWindowState } from '../../utils/kyivTime.js';

function normalizeExternalUrl(raw) {
  const s = String(raw || '').trim();
  if (!s) return '';
  return /^https?:\/\//i.test(s) ? s : `https://${s}`;
}

export default function BottomBar() {
  const {
    profile,
    isAdmin,
    homeHidden,
    homeReady,
    hubSettings,
    missions,
    statusFor,
    totalNotificationCount,
    unreadSfMessages,
    reflectionConfig,
    reflectionLogs,
    dailyVotingConfig,
    myDailyVotes,
    wheelPrefs,
    openAccount,
    openMissions,
    openNotifications,
    openWheelSettings,
    modal,
  } = useApp();

  const { pathname } = useLocation();
  const navigate = useNavigate();

  const containerRef = useRef(null);
  const [wheelW, setWheelW] = useState(360);
  const [mediaNotice, setMediaNotice] = useState(false);

  const isWide = wheelW >= 500;
  const halfVisible = isWide ? 3 : 2;

  const mediaUrl = normalizeExternalUrl(hubSettings?.mediaUploadUrl);
  const openMissionCount = !isAdmin && profile
    ? missions.filter((m) => statusFor(m) !== 'approved').length
    : missions.length;

  const today = todayKey();
  const myReflectionTeam = profile
    ? (reflectionConfig?.teams || []).find((t) => Array.isArray(t.memberIds) && t.memberIds.includes(profile.id))
    : null;
  const myTodayReflLog = myReflectionTeam
    ? reflectionLogs.find((l) => l.teamId === myReflectionTeam.id && l.day === today)
    : null;
  const reflectionNeedsAction = Boolean(
    !isAdmin &&
    myReflectionTeam &&
    (!myTodayReflLog || reflectionLogStatus(myTodayReflLog) !== 'approved'),
  );

  const dailyWin = useMemo(() => computeDailyWindowState(dailyVotingConfig), [dailyVotingConfig]);
  const dailyVotingOpenVisible = Boolean(
    dailyVotingConfig?.visibleToParticipants !== false &&
    dailyWin.phase === 'open' &&
    !homeHidden?.['daily-voting'],
  );
  const activeVotingCatCount = (dailyVotingConfig?.categories || []).filter((c) => c.active !== false).length;
  const myTodayVotesCount = useMemo(() => {
    if (!dailyVotingConfig?.campaignId) return 0;
    return (myDailyVotes || []).filter(
      (v) => v.campaignId === dailyVotingConfig.campaignId && v.day === dailyWin.kyiv.dateKey,
    ).length;
  }, [myDailyVotes, dailyVotingConfig?.campaignId, dailyWin.kyiv.dateKey]);
  const dailyVotingNeedsAction = Boolean(
    !isAdmin &&
    dailyVotingOpenVisible &&
    activeVotingCatCount > 0 &&
    myTodayVotesCount < activeVotingCatCount,
  );

  // Build user-filtered and task-prioritized items
  const items = useMemo(() => {
    const ordered = buildOrderedWheelCatalog({ isAdmin, homeReady, homeHidden, wheelPrefs });
    const hiddenSet = new Set(wheelPrefs?.hiddenIds || []);

    const visible = ordered.filter((item) => {
      if (item.id === 'alerts') return wheelPrefs?.showAlertsButton !== false && !hiddenSet.has('alerts');
      if (item.id === 'daily-voting') {
        if (!isAdmin && !dailyVotingOpenVisible) return false;
        if (dailyVotingNeedsAction) return true;
      }
      return !hiddenSet.has(item.id);
    });

    const list = visible.length >= 2 ? visible : ordered.slice(0, 4);

    const enriched = list.map((item) => {
      let badge = 0;
      let hasTask = false;
      if (item.id === 'missions') {
        badge = openMissionCount;
        hasTask = openMissionCount > 0;
      } else if (item.id === 'alerts') {
        badge = totalNotificationCount;
        hasTask = totalNotificationCount > 0;
      } else if (item.id === 'reflection') {
        hasTask = reflectionNeedsAction;
      } else if (item.id === 'daily-voting') {
        hasTask = dailyVotingNeedsAction;
      } else if (item.id === 'secret-friend') {
        badge = unreadSfMessages.length;
        hasTask = unreadSfMessages.length > 0;
      }
      return { ...item, badge, hasTask };
    });

    if (wheelPrefs?.prioritizeTasks === false) return enriched;

    return [...enriched].sort((a, b) => Number(b.hasTask) - Number(a.hasTask));
  }, [
    isAdmin,
    homeReady,
    homeHidden,
    wheelPrefs,
    openMissionCount,
    totalNotificationCount,
    reflectionNeedsAction,
    dailyVotingNeedsAction,
    unreadSfMessages.length,
  ]);

  const N = items.length;
  const maxVisibleSlots = halfVisible * 2;
  const useCircularWrap = N > maxVisibleSlots;

  // Initial rest offset so items straddle the centered avatar evenly without parking behind it
  const restOffset = useMemo(() => {
    if (useCircularWrap) return halfVisible - 0.5;
    if (N % 2 === 0) return N / 2 - 0.5;
    return Math.max(0.5, Math.floor(N / 2) - 0.5);
  }, [useCircularWrap, halfVisible, N]);

  const [wheelPos, setWheelPos] = useState(restOffset);
  const wheelPosRef = useRef(wheelPos);
  wheelPosRef.current = wheelPos;

  const [isDragging, setIsDragging] = useState(false);
  const suppressClickUntilRef = useRef(0);
  const wheelThrottleRef = useRef(0);

  // Refs holding latest state for native touch / mouse listeners
  const metaRef = useRef({ N, useCircularWrap, isWide });
  metaRef.current = { N, useCircularWrap, isWide };

  const clampWheelPos = (val) => {
    const { N: count, useCircularWrap: wrap } = metaRef.current;
    if (wrap) return val;
    const minPos = -0.5;
    const maxPos = Math.max(0.5, count - 0.5);
    return Math.max(minPos, Math.min(maxPos, val));
  };

  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof ResizeObserver !== 'function') return undefined;
    const update = () => setWheelW(el.clientWidth || 360);
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Re-center rest offset when item count or responsive layout changes
  useEffect(() => {
    setWheelPos(restOffset);
  }, [restOffset]);

  // Native non-passive touch swipe handler + desktop mouse drag handler
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return undefined;

    const touchState = {
      active: false,
      startX: 0,
      startY: 0,
      startPos: 0,
      lastX: 0,
      lastT: 0,
      vx: 0,
      axis: null,
      moved: 0,
    };

    const onTouchStart = (e) => {
      if (e.touches.length !== 1) return;
      if (e.target.closest?.('[data-wheel-control="true"]')) return;
      const t = e.touches[0];
      touchState.active = true;
      touchState.startX = t.clientX;
      touchState.startY = t.clientY;
      touchState.startPos = wheelPosRef.current;
      touchState.lastX = t.clientX;
      touchState.lastT = performance.now();
      touchState.vx = 0;
      touchState.axis = null;
      touchState.moved = 0;
    };

    const onTouchMove = (e) => {
      if (!touchState.active || e.touches.length !== 1) return;
      const t = e.touches[0];
      const dx = t.clientX - touchState.startX;
      const dy = t.clientY - touchState.startY;
      touchState.moved = Math.max(touchState.moved, Math.abs(dx));

      if (touchState.axis === null && (Math.abs(dx) > 5 || Math.abs(dy) > 5)) {
        if (Math.abs(dx) >= Math.abs(dy) * 0.75) {
          touchState.axis = 'x';
          setIsDragging(true);
        } else {
          touchState.axis = 'y';
          touchState.active = false;
          return;
        }
      }

      if (touchState.axis === 'x') {
        if (e.cancelable) e.preventDefault();
        const now = performance.now();
        const dt = Math.max(1, now - touchState.lastT);
        touchState.vx = (t.clientX - touchState.lastX) / dt;
        touchState.lastX = t.clientX;
        touchState.lastT = now;

        const pxPerSlot = metaRef.current.isWide ? 68 : 50;
        setWheelPos(clampWheelPos(touchState.startPos - dx / pxPerSlot));
      }
    };

    const onTouchEnd = () => {
      if (!touchState.active) return;
      const wasHorizontal = touchState.axis === 'x';
      const moved = touchState.moved;
      const vx = touchState.vx;
      touchState.active = false;
      touchState.axis = null;
      setIsDragging(false);

      if (wasHorizontal || moved > 8) {
        suppressClickUntilRef.current = Date.now() + 280;
        const flickSlots = Math.max(-2, Math.min(2, Math.round(-vx * 1.4)));
        const snapped = Math.round(wheelPosRef.current + flickSlots - 0.5) + 0.5;
        setWheelPos(clampWheelPos(snapped));
      }
    };

    // Desktop mouse drag support (for non-touch pointers)
    const mouseState = { active: false, startX: 0, startPos: 0, moved: 0 };

    const onMouseDown = (e) => {
      if (e.button !== 0) return;
      if (e.target.closest?.('[data-wheel-control="true"]')) return;
      mouseState.active = true;
      mouseState.startX = e.clientX;
      mouseState.startPos = wheelPosRef.current;
      mouseState.moved = 0;
      setIsDragging(true);
    };

    const onMouseMove = (e) => {
      if (!mouseState.active) return;
      const dx = e.clientX - mouseState.startX;
      mouseState.moved = Math.max(mouseState.moved, Math.abs(dx));
      const pxPerSlot = metaRef.current.isWide ? 72 : 54;
      setWheelPos(clampWheelPos(mouseState.startPos - dx / pxPerSlot));
    };

    const onMouseUp = () => {
      if (!mouseState.active) return;
      const moved = mouseState.moved;
      mouseState.active = false;
      setIsDragging(false);
      if (moved > 6) {
        suppressClickUntilRef.current = Date.now() + 240;
      }
      setWheelPos((prev) => clampWheelPos(Math.round(prev - 0.5) + 0.5));
    };

    el.addEventListener('touchstart', onTouchStart, { passive: true });
    el.addEventListener('touchmove', onTouchMove, { passive: false });
    el.addEventListener('touchend', onTouchEnd, { passive: true });
    el.addEventListener('touchcancel', onTouchEnd, { passive: true });
    el.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);

    return () => {
      el.removeEventListener('touchstart', onTouchStart);
      el.removeEventListener('touchmove', onTouchMove);
      el.removeEventListener('touchend', onTouchEnd);
      el.removeEventListener('touchcancel', onTouchEnd);
      el.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
    };
  }, []);

  const spinBy = (delta) => {
    setWheelPos((prev) => {
      const snapped = Math.round(prev - 0.5) + 0.5;
      return clampWheelPos(snapped + delta);
    });
  };

  const handleWheelScroll = (e) => {
    const now = Date.now();
    if (now - wheelThrottleRef.current < 90) return;
    wheelThrottleRef.current = now;
    const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
    if (Math.abs(delta) < 4) return;
    spinBy(delta > 0 ? 1 : -1);
  };

  const activateItem = (item) => {
    if (Date.now() < suppressClickUntilRef.current) return;
    if (item.action === 'missions') {
      openMissions();
    } else if (item.action === 'notifications') {
      openNotifications();
    } else if (item.action === 'media') {
      if (mediaUrl) {
        const a = document.createElement('a');
        a.href = mediaUrl;
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
        a.click();
      } else {
        setMediaNotice(true);
      }
    } else if (item.to) {
      if (item.to === '/' && pathname === '/') {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } else {
        navigate(item.to);
      }
    }
  };

  const isItemActive = (item) => {
    if (item.action === 'missions') return modal?.type === 'missions' || modal?.type === 'mission';
    if (item.action === 'notifications') return modal?.type === 'notifications';
    if (item.to) return pathname === item.to && !modal;
    return false;
  };

  // Horizontal separation wider than center avatar half-width (30px / 34px) at ±0.5,
  // while passing smoothly through x = 0 behind the avatar and staying clear of rim controls.
  const innerR = isWide ? 68 : Math.min(60, Math.max(54, wheelW * 0.175));
  const outerSpan = isWide
    ? Math.min(185, Math.max(130, wheelW / 2 - 58 - innerR))
    : Math.max(46, (wheelW / 2 - 56 - innerR) * 1.18);

  return (
    <>
      <nav
        aria-label="Wheel bottom navigation"
        className="fixed bottom-0 inset-x-0 z-40 pointer-events-none px-2 sm:px-4 pb-2"
      >
        <div
          ref={containerRef}
          onWheel={handleWheelScroll}
          style={{ touchAction: 'pan-y' }}
          className="pointer-events-auto relative max-w-2xl mx-auto w-full h-[80px] sm:h-[86px] border-2 border-ink/20 bg-white rounded-t-[28px] sm:rounded-t-[36px] rounded-b-2xl shadow-[0_4px_18px_rgba(17,17,17,0.10)] overflow-hidden select-none cursor-grab active:cursor-grabbing"
        >
          {/* Subtle circular wheel rim passing behind the avatar */}
          <div
            aria-hidden="true"
            className="absolute inset-x-4 top-2 -bottom-12 rounded-t-[999px] border-t border-dashed border-ink/15 bg-white pointer-events-none"
          />

          {/* Left spin button */}
          <button
            type="button"
            data-wheel-control="true"
            onClick={() => spinBy(-1)}
            aria-label="Rotate wheel left"
            className="absolute left-1.5 bottom-2 z-30 w-7 h-7 sm:w-8 sm:h-8 rounded-full border border-ink/20 bg-white hover:bg-neutral-50 text-ink font-bold text-sm flex items-center justify-center shadow-sm cursor-pointer transition"
          >
            ‹
          </button>

          {/* Customize wheel & notification alerts button (top-right corner rim) */}
          <button
            type="button"
            data-wheel-control="true"
            onClick={openWheelSettings}
            aria-label="Customize panel and notifications"
            title="Customize panel & notifications"
            className="absolute right-1.5 top-2 z-30 w-6 h-6 sm:w-7 sm:h-7 rounded-full border border-ink/20 bg-white hover:bg-neutral-50 text-ink flex items-center justify-center shadow-sm cursor-pointer transition"
          >
            <WheelGearIcon className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
          </button>

          {/* Right spin button */}
          <button
            type="button"
            data-wheel-control="true"
            onClick={() => spinBy(1)}
            aria-label="Rotate wheel right"
            className="absolute right-1.5 bottom-2 z-30 w-7 h-7 sm:w-8 sm:h-8 rounded-full border border-ink/20 bg-white hover:bg-neutral-50 text-ink font-bold text-sm flex items-center justify-center shadow-sm cursor-pointer transition"
          >
            ›
          </button>

          {/* Rotating wheel items passing behind the centered avatar */}
          <div className="relative w-full h-full">
            {items.map((item, idx) => {
              let raw = idx - wheelPos;
              if (useCircularWrap) {
                raw = (((idx - wheelPos) % N) + N) % N;
                if (raw > N / 2) raw -= N;
              }

              const absRaw = Math.abs(raw);
              const maxShowRaw = halfVisible - 0.1;
              if (absRaw > maxShowRaw) return null;

              const sign = raw < 0 ? -1 : 1;
              const x =
                absRaw <= 0.5
                  ? raw * 2 * innerR
                  : sign *
                    (innerR +
                      Math.sin(Math.min(1.45, ((absRaw - 0.5) / (halfVisible - 0.5)) * (isWide ? 1.05 : 0.92))) *
                        outerSpan);

              const normArch = absRaw / halfVisible;
              const y = Math.pow(normArch, 1.85) * (isWide ? 22 : 18);
              const rot = sign * Math.min(20, absRaw * (isWide ? 5.5 : 8.5));
              const scale = 1 - Math.min(0.18, normArch * 0.16);
              const edgeFade = absRaw > halfVisible - 0.65 ? Math.max(0, (maxShowRaw - absRaw) / 0.55) : 1;
              const centerBehindFade = absRaw < 0.42 ? 0.35 + (absRaw / 0.42) * 0.65 : 1;
              const opacity = Math.min(edgeFade, centerBehindFade);
              const active = isItemActive(item);

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => activateItem(item)}
                  aria-label={item.label}
                  title={item.label}
                  style={{
                    left: '50%',
                    top: '9px',
                    touchAction: 'pan-y',
                    transform: `translate3d(calc(-50% + ${x.toFixed(1)}px), ${y.toFixed(1)}px, 0) rotate(${rot.toFixed(1)}deg) scale(${scale.toFixed(3)})`,
                    opacity,
                    zIndex: absRaw < 0.42 ? 5 : 12,
                    pointerEvents: opacity < 0.25 ? 'none' : 'auto',
                  }}
                  className={`absolute w-[46px] sm:w-[54px] flex flex-col items-center justify-center gap-0.5 py-1 px-1 rounded-xl border ${
                    isDragging ? '' : 'transition-[transform,opacity] duration-200 ease-out'
                  } cursor-pointer ${
                    item.id === 'alerts' && item.badge > 1
                      ? 'notif-slow-blink border-ink'
                      : active
                        ? 'bg-white border-ink text-ink shadow-sm'
                        : 'bg-white border-transparent hover:border-ink/20 text-ink'
                  }`}
                >
                  <div className="relative">
                    <WheelItemVisual item={item} className="w-6 h-6 sm:w-7 sm:h-7" />
                    {item.badge > 0 ? (
                      <span className="absolute -top-1 -right-1.5 min-w-[15px] h-[15px] px-1 rounded-full bg-[#D94E5C] text-white border border-white font-mono text-[8px] font-extrabold flex items-center justify-center leading-none">
                        {item.badge > 99 ? '99+' : item.badge}
                      </span>
                    ) : item.hasTask ? (
                      <span
                        aria-hidden="true"
                        className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-[#3A8E62] border border-white"
                      />
                    ) : null}
                  </div>
                  <span className="font-mono text-[8.5px] sm:text-[9.5px] font-bold uppercase leading-none tracking-tight truncate max-w-full">
                    {item.label}
                  </span>
                </button>
              );
            })}
          </div>

          {/* CENTER PARTICIPANT AVATAR HUB (uniform white inside the wheel bar) */}
          <button
            type="button"
            data-wheel-control="true"
            onClick={() => openAccount(null)}
            aria-label={profile ? `My account: ${profile.name}` : 'Sign in or register'}
            title={profile ? `${profile.name} · ${formatScore(profile.score)} PTS` : 'Sign in / Register'}
            className={`absolute left-1/2 -translate-x-1/2 bottom-2 z-20 w-[60px] sm:w-[68px] h-[56px] sm:h-[60px] border-2 rounded-2xl px-1.5 py-1 bg-white flex flex-col items-center justify-center gap-0.5 shadow-[0_2px_8px_rgba(17,17,17,0.10)] cursor-pointer transition hover:bg-neutral-50 ${
              modal?.type === 'account'
                ? 'border-cobalt text-ink'
                : 'border-ink/25 text-ink'
            }`}
          >
            {profile ? (
              <>
                <MouseAvatar user={profile} size="w-7 h-7 sm:w-8 sm:h-8" rounded="rounded-lg" border="border border-ink/30" />
                <span className="font-mono text-[8.5px] sm:text-[9px] font-extrabold text-cobalt tabular-nums leading-none truncate max-w-full">
                  {formatScore(profile.score)} PTS
                </span>
              </>
            ) : (
              <>
                <img src={SPRITES.hello.src} alt="" className="w-7 h-7 object-contain shrink-0" draggable={false} />
                <span className="font-mono text-[8.5px] font-extrabold uppercase leading-none text-ink">
                  Sign in
                </span>
              </>
            )}
          </button>
        </div>
      </nav>

      {mediaNotice && (
        <ModalShell title="Photo & Video Upload" maxW="max-w-md" onClose={() => setMediaNotice(false)}>
          <div className="flex flex-col gap-3 text-center items-center">
            <div className="w-12 h-12 rounded-xl border-[3px] border-ink bg-neon flex items-center justify-center shadow-b4">
              <img src={ERASMUS_STICKERS.camera} alt="" className="w-6 h-6 object-contain" draggable={false} />
            </div>
            <h3 className="text-xl font-extrabold uppercase">Shared folder coming soon!</h3>
            <p className="text-sm font-medium">
              The organizers will add the shared folder link here soon so everyone can upload their photos and videos from the project.
            </p>
            <button type="button" className="btn bg-sun text-xs" onClick={() => setMediaNotice(false)}>Got it</button>
          </div>
        </ModalShell>
      )}
    </>
  );
}
