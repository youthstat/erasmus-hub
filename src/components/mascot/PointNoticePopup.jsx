import { useApp } from '../../context/AppContext.jsx';
import { SPRITES } from './sprites.js';

export default function PointNoticePopup() {
  const { myNotices, dismissNotice } = useApp();
  const popupNotices = (myNotices || []).filter((n) => n.kind === 'gift' || n.kind === 'robbed');
  if (popupNotices.length === 0) return null;
  const notice = popupNotices[0];
  const gift = notice.kind === 'gift';
  const sp = SPRITES[gift ? 'gift3' : 'thief2'];

  return (
    <div role="alertdialog" aria-modal="true" className="fixed inset-0 z-[70] bg-ink/75 flex items-center justify-center p-4">
      <div
        className={`mascot-pop max-w-[300px] sm:max-w-[330px] w-full border-[3px] border-ink rounded-2xl shadow-b6 p-3.5 sm:p-4 text-center flex flex-col items-center gap-2 ${
          gift ? 'bg-neon text-ink' : 'bg-hot text-white'
        }`}
      >
        <img src={sp.src} alt="" draggable={false} className="w-14 h-14 sm:w-16 sm:h-16 object-contain drop-shadow" />
        <div className="tag bg-white text-ink !text-[9px] !px-2 !py-0.5">
          {gift ? 'Secret gift' : 'Heist alert'}
        </div>
        <h2 className="text-base sm:text-lg font-extrabold uppercase leading-tight">
          {gift ? 'You received a gift!' : 'You were robbed!'}
        </h2>
        <div
          className={`text-xl sm:text-2xl font-extrabold font-mono px-3 py-0.5 border-2 border-ink rounded-lg shadow-b2 ${
            gift ? 'bg-sun text-ink' : 'bg-ink text-white'
          }`}
        >
          {gift ? `+${notice.amount} PTS` : `−${notice.amount} PTS`}
        </div>
        <p className="text-[11px] sm:text-xs font-semibold leading-snug">
          {gift
            ? 'Someone secretly sent you points from their own balance. Who was it? That stays a secret!'
            : 'Someone stole points from your balance via Rattie Patty. Who did it stays anonymous!'}
        </p>
        {notice.comment && (
          <div className="w-full border-2 border-ink rounded-lg bg-white text-ink p-2 shadow-b2 text-left">
            <div className="font-mono text-[9px] font-extrabold uppercase text-mute mb-0.5">Secret note</div>
            <p className="text-[11px] font-bold whitespace-pre-line break-words">“{notice.comment}”</p>
          </div>
        )}
        <button
          type="button"
          className="btn bg-white text-ink !px-3 !py-1 text-[11px] mt-0.5"
          onClick={() => dismissNotice(notice.id)}
        >
          {gift ? 'Thanks!' : 'Got it'} ✕
        </button>
        {popupNotices.length > 1 && (
          <span className="font-mono text-[10px] opacity-80">1 of {popupNotices.length} alerts</span>
        )}
      </div>
    </div>
  );
}
