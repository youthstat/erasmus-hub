import { SPRITES } from '../mascot/sprites.js';

// Shown next to a participant's name when they received a secret gift or were robbed via Rattie Patty.
// Never reveals who sent the gift or committed the heist. Shows original Rattie sticker + points only.
export default function RattieBadge({ event }) {
  if (!event || !event.amount) return null;
  const sec = event.at?.seconds;
  if (sec && Date.now() / 1000 - sec > 86400) return null;
  const gift = event.kind === 'gift';
  return (
    <span
      title={gift ? 'Received a secret gift' : 'You were robbed'}
      className={`tag ml-1 align-middle !text-[9px] !px-1 !py-0.5 inline-flex items-center gap-0.5 ${
        gift ? 'bg-neon text-ink' : 'bg-hot text-white'
      }`}
    >
      <img
        src={gift ? SPRITES.gift3.src : SPRITES.thief2.src}
        alt=""
        className="w-3 h-3 object-contain shrink-0"
        draggable={false}
      />
      <span className="tabular-nums">{gift ? `+${event.amount}` : `−${event.amount}`}</span>
    </span>
  );
}
