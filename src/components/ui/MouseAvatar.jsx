import { COSTUME_BY_ID, findBgEntry } from '../../config/costumes.js';
import { SPRITES } from '../mascot/sprites.js';

/**
 * Renders a participant's customized mouse avatar (either one of the separate costume PNGs,
 * a free classic hub mouse look, or a demo Rattie sprite) full-frame over the chosen color,
 * gradient, or Hub scenic picture background.
 */
export default function MouseAvatar({
  user = null,
  costumeId = null,
  bgColor = null,
  photoSprite = null,
  photo = null,
  name = '',
  size = 'w-12 h-12',
  rounded = 'rounded-xl',
  border = 'border-[3px] border-ink',
  className = '',
}) {
  const resolvedCostumeId = costumeId ?? user?.avatarCostume ?? null;
  const resolvedBg = bgColor ?? user?.avatarBg ?? '#FFE600';
  const resolvedSprite = photoSprite ?? user?.photoSprite ?? null;
  const costume = resolvedCostumeId ? COSTUME_BY_ID.get(resolvedCostumeId) : null;
  const bgEntry = findBgEntry(resolvedBg);

  const bgStyle = bgEntry?.img
    ? undefined
    : bgEntry?.gradient
      ? { background: bgEntry.gradient }
      : { backgroundColor: bgEntry?.hex || resolvedBg || '#FFE600' };

  const mouseSrc =
    costume?.img ||
    (resolvedSprite && SPRITES[resolvedSprite] ? SPRITES[resolvedSprite].src : null) ||
    SPRITES.hello?.src ||
    SPRITES.idle?.src ||
    photo ||
    '';

  const title = costume?.name || 'Plain Mouse';
  const alt = name ? `${name} (${title})` : title;

  return (
    <div
      title={title}
      className={`relative ${size} ${rounded} ${border} overflow-hidden shrink-0 flex items-center justify-center ${className}`}
      style={bgStyle}
    >
      {bgEntry?.img && (
        <img
          src={bgEntry.img}
          alt=""
          aria-hidden="true"
          draggable={false}
          className="absolute inset-0 w-full h-full object-cover scale-[1.08] select-none pointer-events-none"
        />
      )}
      {mouseSrc ? (
        <img
          src={mouseSrc}
          alt={alt}
          draggable={false}
          className={`relative z-10 w-full h-full object-contain select-none ${
            bgEntry?.img ? 'drop-shadow-[0_2px_3px_rgba(0,0,0,0.45)]' : ''
          }`}
        />
      ) : (
        <span className="relative z-10 font-extrabold uppercase">{(name || '?').trim().charAt(0)}</span>
      )}
    </div>
  );
}
