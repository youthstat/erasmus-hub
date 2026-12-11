import { useEffect, useState } from 'react';

export default function SpriteSequence({
  frames = [],
  intervalMs = 280,
  reducedIndex = 0,
  alt = '',
  className = 'w-20 h-20',
}) {
  const [idx, setIdx] = useState(() => Math.min(reducedIndex, Math.max(0, frames.length - 1)));

  useEffect(() => {
    if (frames.length <= 1) return undefined;
    const prefersReduced =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      setIdx(Math.min(reducedIndex, frames.length - 1));
      return undefined;
    }

    const timer = setInterval(() => {
      setIdx((prev) => (prev + 1) % frames.length);
    }, intervalMs);
    return () => clearInterval(timer);
  }, [frames.length, intervalMs, reducedIndex]);

  if (!frames.length) return null;

  return (
    <div className={`relative select-none shrink-0 ${className}`} role={alt ? 'img' : undefined} aria-label={alt || undefined}>
      {frames.map((src, i) => (
        <img
          key={src}
          src={src}
          alt={i === idx ? alt : ''}
          aria-hidden={i !== idx}
          draggable={false}
          className={i === idx ? 'w-full h-full object-contain block' : 'hidden'}
        />
      ))}
    </div>
  );
}
