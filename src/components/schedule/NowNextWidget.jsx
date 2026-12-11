import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useApp } from '../../context/AppContext.jsx';
import { formatDateDotFromYmd, getNowAndNextForSchedule } from '../../utils/scheduleNow.js';
import { resolveScheduleSticker } from '../../firebase/schedule.js';

export default function NowNextWidget({ dimClass = '' }) {
  const { schedule } = useApp();
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 30000);
    return () => clearInterval(id);
  }, []);

  const {
    activeDay,
    currentSlot,
    nextSlot,
    localTime,
    timezoneLabel,
    todayDot,
    projectStartDate,
    projectDateRange,
    statusReason,
    isLiveTimed,
  } = useMemo(() => getNowAndNextForSchedule(schedule, now), [schedule, now]);

  const hasDays = Array.isArray(schedule?.days) && schedule.days.length > 0;
  if (!hasDays) return null;

  const hasLiveSlots = Boolean(activeDay && (currentSlot || nextSlot));

  const emptyHint = (() => {
    if (statusReason === 'before_start' && projectStartDate) {
      return `Project starts ${formatDateDotFromYmd(projectStartDate)} · Tap Full to preview schedule`;
    }
    if (projectDateRange) {
      return `Project schedule: ${projectDateRange} · Tap Full to view all days`;
    }
    return 'Tap Full → to view all scheduled project days';
  })();

  return (
    <section className={`box shadow-b4 overflow-hidden bg-white dark:bg-[#1B1E26] ${dimClass}`}>
      {/* Static blue bar with white text */}
      <div className="bg-cobalt text-white border-b-[2.5px] border-ink dark:border-line px-3 sm:px-4 py-1.5 flex items-center justify-between gap-2">
        <div className="font-mono text-[10.5px] sm:text-xs font-extrabold uppercase tracking-wider truncate">
          {activeDay
            ? <>Live Schedule · {activeDay.dayLabel} ({activeDay.dateLabel}) · <span className="tabular-nums">{localTime}</span> · {timezoneLabel}</>
            : <>Live Schedule · Today ({todayDot}) · <span className="tabular-nums">{localTime}</span> · {timezoneLabel}</>}
        </div>
        <Link
          to="/schedule"
          className="font-mono text-[10px] sm:text-xs font-extrabold uppercase text-white hover:underline whitespace-nowrap shrink-0"
        >
          Full →
        </Link>
      </div>

      <div className="p-2.5 sm:p-3 bg-paper">
        {hasLiveSlots ? (
          /* Compact single row: [Current Session Card] -> [Next Session Card] */
          <Link to="/schedule" className="flex items-center gap-1.5 sm:gap-3 min-w-0 group">
            <div className="flex-1 min-w-0 border-2 border-ink dark:border-line rounded-xl bg-white dark:bg-[#1B1E26] group-hover:bg-sun/10 dark:group-hover:bg-[#232732] transition-colors px-2.5 py-2 sm:px-3 sm:py-2.5 flex items-center gap-2 sm:gap-2.5">
              <img
                src={resolveScheduleSticker(currentSlot?.stickerKey || activeDay.stickerKey)}
                alt=""
                className="w-7 h-7 sm:w-8 sm:h-8 object-contain shrink-0"
                draggable={false}
              />
              <div className="min-w-0 flex-1">
                <div className="font-mono text-[9px] sm:text-[10px] font-extrabold uppercase text-cobalt dark:text-[#7AA2FF] leading-none">
                  {currentSlot ? (isLiveTimed ? 'Now' : 'Today') : 'Now'}
                </div>
                <div className="font-extrabold text-[11px] sm:text-sm uppercase leading-tight truncate mt-0.5 text-ink dark:text-fg">
                  {currentSlot ? currentSlot.title : 'Free time'}
                </div>
                <div className="font-mono text-[9.5px] sm:text-[10.5px] text-mute tabular-nums truncate mt-0.5">
                  {currentSlot?.time || 'Break'}
                </div>
              </div>
            </div>

            <span
              aria-hidden="true"
              className="shrink-0 font-mono font-black text-base sm:text-xl text-ink dark:text-fg select-none px-0.5"
            >
              →
            </span>

            <div className="flex-1 min-w-0 border-2 border-ink dark:border-line rounded-xl bg-white dark:bg-[#1B1E26] group-hover:bg-sun/10 dark:group-hover:bg-[#232732] transition-colors px-2.5 py-2 sm:px-3 sm:py-2.5 flex items-center gap-2 sm:gap-2.5">
              <img
                src={resolveScheduleSticker(nextSlot?.stickerKey || activeDay.stickerKey)}
                alt=""
                className="w-7 h-7 sm:w-8 sm:h-8 object-contain shrink-0"
                draggable={false}
              />
              <div className="min-w-0 flex-1">
                <div className="font-mono text-[9px] sm:text-[10px] font-extrabold uppercase text-mute leading-none">
                  Next
                </div>
                <div className="font-extrabold text-[11px] sm:text-sm uppercase leading-tight truncate mt-0.5 text-ink dark:text-fg">
                  {nextSlot ? nextSlot.title : 'End of day'}
                </div>
                <div className="font-mono text-[9.5px] sm:text-[10.5px] text-mute tabular-nums truncate mt-0.5">
                  {nextSlot?.time || 'Schedule'}
                </div>
              </div>
            </div>
          </Link>
        ) : (
          /* Today is not in the Live Schedule (or has no slots) */
          <Link
            to="/schedule"
            className="border-2 border-ink dark:border-line rounded-xl bg-white dark:bg-[#1B1E26] hover:bg-sun/10 dark:hover:bg-[#232732] transition-colors px-3 py-2 flex items-center gap-2.5 min-w-0"
          >
            <img
              src={resolveScheduleSticker(activeDay?.stickerKey || 'calendarPalm')}
              alt=""
              className="w-7 h-7 sm:w-8 sm:h-8 object-contain shrink-0"
              draggable={false}
            />
            <div className="min-w-0 flex-1">
              <div className="font-extrabold text-[11px] sm:text-sm uppercase leading-tight text-ink dark:text-fg truncate">
                No activities scheduled for today yet
              </div>
              <div className="font-mono text-[9.5px] sm:text-[10.5px] text-mute truncate mt-0.5">
                {emptyHint}
              </div>
            </div>
          </Link>
        )}
      </div>
    </section>
  );
}
