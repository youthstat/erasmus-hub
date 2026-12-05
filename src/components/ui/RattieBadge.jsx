import { MOUSE_STICKERS } from '../../assets/mouse_stickers/index.js';

// Shown next to a participant's name when they received a secret gift or were robbed via Rattie Patty.
// Never reveals who sent the gift or committed the heist. Shows sticker + points only.
export default function RattieBadge({ event }) {
  if (!event || !event.amount) return null;
  const sec = event.at?.seconds;
  if (sec && Date.now() / 1000 - sec > 86400) return null;
  const gift = event.kind === 'gift';
  return (
    <span
      title={gift ? 'Received a secret gift' : 'Robbed via Rattie Patty'}
      className={`tag ml-1.5 align-middle !text-[10px] !px-1.5 !py-0.5 inline-flex items-center gap-1 ${
        gift ? 'bg-neon text-ink' : 'bg-hot text-white'
      }`}
    >
      <img
        src={gift ? MOUSE_STICKERS.mouseGift : MOUSE_STICKERS.mouseThief}
        alt=""
        className="w-3.5 h-3.5 object-contain shrink-0"
        draggable={false}
      />
      <span className="tabular-nums">{gift ? `+${event.amount}` : `−${event.amount}`}</span>
    </span>
  );
}
