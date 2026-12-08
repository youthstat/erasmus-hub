import { useNavigate } from 'react-router-dom';
import { useApp } from '../../context/AppContext.jsx';
import { coinsForPoints } from '../../firebase/wallet.js';
import ModalShell from './ModalShell.jsx';

export default function ThankYouModal({ info }) {
  const { closeModal } = useApp();
  const navigate = useNavigate();
  const goHome = () => { closeModal(); navigate('/'); };
  const instant = Boolean(info?.instant);
  const pts = Number(info?.points) || 0;
  const coins = Number(info?.coins ?? coinsForPoints(pts)) || 0;

  return (
    <ModalShell title={instant ? 'Points collected!' : 'Submission success'} onClose={goHome}>
      <span className="tag bg-neon shadow-b4 -rotate-1 self-start text-[11px] sm:text-xs px-2.5 py-1">
        {instant
          ? `✓ +${pts} PTS${coins > 0 ? ` · +${coins} Coins` : ''} added`
          : '✓ Verification dispatched'}
      </span>
      <h1 className="text-lg sm:text-xl font-extrabold uppercase leading-tight">
        {instant ? 'Nice work!' : 'Thank you!'}
      </h1>
      <p className="max-w-xl text-xs sm:text-sm text-[#4b4731] leading-snug">
        {instant ? (
          <>
            Your confirmation for <b className="text-ink">{info?.title || 'this mission'}</b> is complete —{' '}
            <b className="text-ink">+{pts} PTS</b>
            {coins > 0 && (
              <>
                {' '}and <b className="text-ink">+{coins} Outfit Coins</b> (to buy mouse costumes &amp; backgrounds in the Wardrobe)
              </>
            )}{' '}
            have been credited straight to your score.
          </>
        ) : (
          <>
            Your submission has been logged into the <b className="text-ink">project verification queue</b>.
            Moderators will review it and credit your points{coins > 0 ? ` (+${coins} Outfit Coins)` : ''} shortly.
          </>
        )}
      </p>
      <div className="flex flex-col-reverse sm:flex-row justify-between gap-2.5 pt-2.5 border-t-[2.5px] sm:border-t-[3px] border-ink">
        <button className="btn bg-white !px-3 !py-1.5 text-xs" onClick={() => { closeModal(); navigate('/leaderboard'); }}>View leaderboard</button>
        <button className="btn bg-sun !px-3 !py-1.5 text-xs" onClick={goHome}>Exit to hub →</button>
      </div>
    </ModalShell>
  );
}
