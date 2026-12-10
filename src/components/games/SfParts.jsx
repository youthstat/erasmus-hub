import { SF_PROFILE_FIELDS } from '../../config/settings.js';
import MouseAvatar from '../ui/MouseAvatar.jsx';

// customized mouse avatar in a framed square with a piece of tape, like on the dossier
export function Avatar({ user = null, costumeId = null, bgColor = null, photo, photoSprite, name, size = 'w-20 h-20 sm:w-24 sm:h-24' }) {
  return (
    <div className="relative shrink-0">
      <div className="absolute -top-2 left-3 w-10 h-3 bg-cobalt/70 -rotate-6 z-10" />
      <MouseAvatar
        user={user}
        costumeId={costumeId}
        bgColor={bgColor}
        photoSprite={photoSprite}
        photo={photo}
        name={name}
        size={size}
        rounded="rounded-none"
        className="shadow-b4"
      />
    </div>
  );
}

// a window with a dark title bar
export function Win({ title, children, right }) {
  return (
    <div className="box shadow-b8 overflow-hidden bg-white dark:bg-[#1B1E26]">
      <div className="bg-ink dark:bg-[#0D0F14] text-white px-4 py-2 flex items-center justify-between gap-3 font-mono text-xs font-bold uppercase border-b-[3px] border-ink dark:border-line">
        <span className="truncate">{title}</span>{right}
      </div>
      {children}
    </div>
  );
}

export const FieldCard = ({ f, value, empty }) => (
  <div className={`border-[2.5px] sm:border-[3px] border-ink dark:border-line rounded-xl shadow-b4 p-3 sm:p-3.5 flex flex-col gap-1.5 ${f.danger ? 'bg-hot/12 dark:bg-hot/20' : 'bg-white dark:bg-[#1B1E26]'}`}>
    <div className="font-mono text-[11px] font-bold uppercase flex items-center gap-2 leading-tight">
      {f.sticker ? (
        <img src={f.sticker} alt="" className="w-5 h-5 object-contain shrink-0" draggable={false} />
      ) : (
        <span aria-hidden="true">{f.icon}</span>
      )}
      <span>{f.title}</span>
    </div>
    {value ? (
      <p className="text-xs sm:text-sm font-medium whitespace-pre-line break-words leading-snug">{value}</p>
    ) : (
      <p className="text-xs sm:text-sm font-medium text-mute italic leading-snug">{empty}</p>
    )}
  </div>
);

export { SF_PROFILE_FIELDS };
