// Last point change next to a score: translucent green "+50" / red "−10" (+ optional Outfit Coins chip)
export default function PointsDelta({ change, showCoins = false }) {
  if (!change) return null;
  const hasDelta = Boolean(change.delta);
  const coins = showCoins ? Number(change.coinsDelta) || 0 : 0;
  if (!hasDelta && coins <= 0) return null;
  const plus = (change.delta || 0) > 0;
  return (
    <span className="inline-flex items-center gap-1 shrink-0">
      {hasDelta && (
        <span title={change.reason || ''}
          className={`ml-1 sm:ml-2 align-middle rounded px-1 sm:px-1.5 py-0.5 font-mono text-[10px] sm:text-xs font-bold ${plus ? 'bg-neon/30 text-[#007a33] dark:text-neon' : 'bg-hot/20 text-hot dark:text-[#FF7B8E]'}`}>
          {plus ? '+' : '−'}{Math.abs(change.delta)}
        </span>
      )}
      {coins > 0 && (
        <span title="Outfit Coins earned"
          className="align-middle rounded px-1.5 py-0.5 font-mono text-[10px] font-bold bg-[#DCD0FF] text-ink">
          +{coins} 🪙
        </span>
      )}
    </span>
  );
}
