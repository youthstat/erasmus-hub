import { CUSTOM_STICKERS } from '../../assets/custom_stickers/index.js';
import { formatDateDisplay } from '../../firebase/announcements.js';

export function getAnnouncementStickerSrc(ann) {
  if (ann?.stickerKey && CUSTOM_STICKERS[ann.stickerKey]) {
    return CUSTOM_STICKERS[ann.stickerKey];
  }
  switch (ann?.templateType) {
    case 'starting_soon': return CUSTOM_STICKERS.notifStartingSoon;
    case 'whats_up_next': return CUSTOM_STICKERS.notifWhatsUpNext;
    case 'culture_night': return CUSTOM_STICKERS.notifCultureNight;
    case 'heads_up': return CUSTOM_STICKERS.notifHeadsUp;
    case 'custom': return CUSTOM_STICKERS.notifCustom;
    case 'voting_results': return CUSTOM_STICKERS.dailyWinner;
    default: return CUSTOM_STICKERS.announceMegaphone;
  }
}

export default function NotificationTemplateCard({ item, compact = false, onOpenResults = null }) {
  const fields = item?.fields || {};
  const stickerSrc = getAnnouncementStickerSrc(item);
  const headline = fields.activity && item?.rawTitle
    ? `${item.rawTitle}: ${fields.activity}`
    : (item?.title || 'Notice');

  const metaItems = [
    fields.eventDate ? formatDateDisplay(fields.eventDate) : '',
    fields.eventTime || '',
    fields.place || '',
  ].filter(Boolean);

  return (
    <div className={`flex items-start ${compact ? 'gap-2' : 'gap-3'} min-w-0`}>
      <div className={`${compact ? 'w-7 h-7 rounded-lg p-0.5' : 'w-11 h-11 rounded-xl p-1'} border-2 border-ink bg-white flex items-center justify-center shrink-0`}>
        <img src={stickerSrc} alt="" className="w-full h-full object-contain" draggable={false} />
      </div>
      <div className={`min-w-0 flex-1 flex flex-col ${compact ? 'gap-0.5' : 'gap-1'}`}>
        <div className={`font-extrabold uppercase leading-tight break-words ${compact ? 'text-xs sm:text-sm' : 'text-sm sm:text-base'}`}>
          {headline}
        </div>

        {metaItems.length > 0 && (
          <div className={`font-mono font-bold opacity-90 break-words leading-tight ${compact ? 'text-[10px]' : 'text-xs'}`}>
            {metaItems.join(' · ')}
          </div>
        )}

        {(fields.changeBefore || fields.changeAfter) && (
          <div className={`font-medium rounded-lg border border-ink/25 bg-white/80 text-ink flex flex-wrap gap-x-2.5 gap-y-0.5 ${compact ? 'text-[10px] px-2 py-1' : 'text-xs sm:text-sm px-2.5 py-1.5'}`}>
            {fields.changeBefore && <span><b>Was:</b> {fields.changeBefore}</span>}
            {fields.changeAfter && <span><b>Now:</b> {fields.changeAfter}</span>}
          </div>
        )}

        {fields.bring && (
          <div className={`font-bold break-words leading-tight ${compact ? 'text-[11px]' : 'text-xs sm:text-sm'}`}>
            Bring with you: <span className="font-medium">{fields.bring}</span>
          </div>
        )}

        {(fields.extraText || (!item?.fields && item?.message)) && (
          <p className={`font-medium whitespace-pre-line break-words leading-snug ${compact ? 'text-[11px] sm:text-xs' : 'text-xs sm:text-sm'}`}>
            {fields.extraText || item.message}
          </p>
        )}

        {item?.kind === 'daily_voting_results' && onOpenResults && (
          <button
            type="button"
            onClick={onOpenResults}
            className="btn bg-ink text-sun !px-2.5 !py-0.5 text-[10px] self-start mt-0.5"
          >
            View voting results →
          </button>
        )}
      </div>
    </div>
  );
}
