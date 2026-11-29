import { useEffect, useMemo, useRef, useState } from 'react';
import {
  DIARY_COSTUME_STICKERS,
  DIARY_DECO_STICKERS,
  DIARY_MOUSE_STICKERS,
  DIARY_PATTY_STICKERS,
  DIARY_STICKER_BY_ID,
} from '../../assets/diary/index.js';

const PAPER_PRESETS = [
  { id: 'cream', label: 'Journal Cream', hex: '#F4EDE1' },
  { id: 'ivory', label: 'Warm Ivory', hex: '#FFFDF6' },
  { id: 'lavender', label: 'Soft Lavender', hex: '#F1EBFF' },
  { id: 'mint', label: 'Sage Mist', hex: '#EBF7F0' },
  { id: 'blush', label: 'Blush Paper', hex: '#FCEEF3' },
  { id: 'sky', label: 'Sky Pastel', hex: '#EBF4FD' },
];

const DEFAULT_DAYS_COUNT = 3;

function makeEmptyDay(dayNumber) {
  return {
    dayNumber,
    date: '',
    pageColor: '#F4EDE1',
    mood: 5,
    moodNote: '',
    q2Emotion: '',
    q3Energy: '',
    q4Gratitude: '',
    q5Tomorrow: '',
    stickers: [], // { uid, id, xPct, yPct, rot, scale }
    updatedAt: null,
  };
}

function migrateDay(raw, idx) {
  const base = makeEmptyDay(raw?.dayNumber || idx + 1);
  // Migrate cleanly if old schema entries exist in localStorage
  const migratedStickers = Array.isArray(raw?.stickers)
    ? raw.stickers.map((s, si) => ({
        uid: s.uid || `${s.id}_${si}`,
        id: s.id,
        xPct: typeof s.xPct === 'number' ? s.xPct : 12 + ((si * 17) % 72),
        yPct: typeof s.yPct === 'number' ? s.yPct : 14 + ((si * 19) % 68),
        rot: typeof s.rot === 'number' ? s.rot : ((si % 5) - 2) * 5,
        scale: typeof s.scale === 'number' ? s.scale : 1,
      }))
    : [];

  return {
    ...base,
    ...raw,
    mood: typeof raw?.mood === 'number' ? raw.mood : 5,
    q2Emotion: raw?.q2Emotion ?? [raw?.emotionText, raw?.bodyWhere].filter(Boolean).join(' — '),
    q3Energy: raw?.q3Energy ?? [
      raw?.drainedBy ? `Drained: ${raw.drainedBy}` : '',
      raw?.energizedBy ? `Gave energy: ${raw.energizedBy}` : '',
    ].filter(Boolean).join('\n'),
    q4Gratitude: raw?.q4Gratitude ?? raw?.gratefulFor ?? '',
    q5Tomorrow: raw?.q5Tomorrow ?? [raw?.kindTomorrow, raw?.notes].filter(Boolean).join('\n'),
    stickers: migratedStickers,
  };
}

function loadDiaryState(storageKey) {
  try {
    const raw = localStorage.getItem(storageKey);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.days) && parsed.days.length > 0) {
        return {
          days: parsed.days.map(migrateDay),
          activeIndex: Number(parsed.activeIndex) || 0,
        };
      }
    }
  } catch {
    /* ignore storage parse errors */
  }
  return {
    days: Array.from({ length: DEFAULT_DAYS_COUNT }, (_, i) => makeEmptyDay(i + 1)),
    activeIndex: 0,
  };
}

function moodStickerFor(val) {
  const n = Number(val);
  if (n <= 2) return DIARY_STICKER_BY_ID.get('m_sad') || DIARY_MOUSE_STICKERS[5];
  if (n <= 4) return DIARY_STICKER_BY_ID.get('m_tired') || DIARY_MOUSE_STICKERS[4];
  if (n <= 6) return DIARY_STICKER_BY_ID.get('m_tea') || DIARY_MOUSE_STICKERS[2];
  if (n <= 8) return DIARY_STICKER_BY_ID.get('m_heart') || DIARY_MOUSE_STICKERS[1];
  return DIARY_STICKER_BY_ID.get('m_joy') || DIARY_MOUSE_STICKERS[3];
}

function wrapTextLines(ctx, text, maxWidth) {
  const rawParagraphs = String(text || '').split('\n');
  const lines = [];
  for (const para of rawParagraphs) {
    if (!para.trim()) {
      lines.push('');
      continue;
    }
    const words = para.split(/\s+/);
    let current = '';
    for (const w of words) {
      const test = current ? `${current} ${w}` : w;
      if (ctx.measureText(test).width > maxWidth && current) {
        lines.push(current);
        current = w;
      } else {
        current = test;
      }
    }
    if (current) lines.push(current);
  }
  return lines;
}

function roundRectPath(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function loadImg(src) {
  return new Promise((resolve) => {
    if (!src) return resolve(null);
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

async function exportSpreadToPng(day) {
  const W = 1600;
  const H = 1040;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  // Outer warm desk backdrop
  ctx.fillStyle = '#EAE2D5';
  ctx.fillRect(0, 0, W, H);

  // Side index tabs
  ctx.fillStyle = '#C85A32';
  roundRectPath(ctx, 18, 175, 48, 86, 10);
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#1B1917';
  ctx.stroke();

  ctx.fillStyle = '#5D636A';
  roundRectPath(ctx, 22, 272, 44, 78, 10);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#C85A32';
  roundRectPath(ctx, W - 66, 510, 48, 92, 10);
  ctx.fill();
  ctx.stroke();

  // Dark leather cover
  ctx.fillStyle = '#1D1A17';
  roundRectPath(ctx, 52, 34, W - 104, H - 68, 36);
  ctx.fill();

  // Open paper spread
  const paperX = 82;
  const paperY = 58;
  const paperW = W - 164;
  const paperH = H - 116;
  ctx.fillStyle = day.pageColor || '#F4EDE1';
  roundRectPath(ctx, paperX, paperY, paperW, paperH, 24);
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#1B1917';
  ctx.stroke();

  // Center spine crease shadow
  const midX = W / 2;
  const spineGrad = ctx.createLinearGradient(midX - 36, 0, midX + 36, 0);
  spineGrad.addColorStop(0, 'rgba(0,0,0,0)');
  spineGrad.addColorStop(0.45, 'rgba(0,0,0,0.08)');
  spineGrad.addColorStop(0.5, 'rgba(0,0,0,0.22)');
  spineGrad.addColorStop(0.55, 'rgba(0,0,0,0.08)');
  spineGrad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = spineGrad;
  ctx.fillRect(midX - 36, paperY, 72, paperH);

  // Right elastic strap band
  ctx.fillStyle = '#1B1917';
  ctx.fillRect(W - 146, 36, 22, H - 72);

  // Header on Left Page
  const lx = paperX + 44;
  const lw = midX - paperX - 88;
  ctx.fillStyle = '#1B1917';
  ctx.font = '800 38px "Space Grotesk", system-ui, sans-serif';
  ctx.fillText(`DAY ${day.dayNumber}`, lx, paperY + 58);

  if (day.date) {
    ctx.font = '700 20px "Space Mono", monospace';
    ctx.fillStyle = '#555049';
    ctx.fillText(day.date, lx + 150, paperY + 56);
  }

  // Q1 Card: Mood Slider (Left Top)
  const c1y = paperY + 86;
  const c1h = 260;
  ctx.fillStyle = 'rgba(255,255,255,0.68)';
  roundRectPath(ctx, lx, c1y, lw, c1h, 18);
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#1B1917';
  ctx.stroke();

  ctx.fillStyle = '#1B1917';
  ctx.font = '800 21px "Space Grotesk", system-ui, sans-serif';
  ctx.fillText('1. How is your mood today?', lx + 24, c1y + 42);

  // Slider track & thumb
  const trackX = lx + 26;
  const trackY = c1y + 110;
  const trackW = lw - 165;
  ctx.fillStyle = '#E2D8C8';
  roundRectPath(ctx, trackX, trackY, trackW, 16, 8);
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#1B1917';
  ctx.stroke();

  const ratio = Math.max(0, Math.min(1, Number(day.mood ?? 5) / 10));
  ctx.fillStyle = '#C85A32';
  roundRectPath(ctx, trackX, trackY, Math.max(16, trackW * ratio), 16, 8);
  ctx.fill();

  const thumbX = trackX + trackW * ratio;
  ctx.fillStyle = '#FFE600';
  ctx.beginPath();
  ctx.arc(thumbX, trackY + 8, 16, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  const moodSt = moodStickerFor(day.mood ?? 5);
  const moodImg = await loadImg(moodSt?.src);
  if (moodImg) {
    const rMood = moodImg.width / (moodImg.height || 1);
    const mh = 56;
    const mw = mh * rMood;
    ctx.drawImage(moodImg, lx + lw - mw - 24, c1y + 18, mw, mh);
  }

  ctx.fillStyle = '#1B1917';
  ctx.font = '800 24px "Space Mono", monospace';
  ctx.fillText(`${day.mood ?? 5} / 10`, trackX + trackW + 22, trackY + 15);

  if (day.moodNote) {
    ctx.font = '500 19px "Space Grotesk", system-ui, sans-serif';
    ctx.fillStyle = '#2B2621';
    const mLines = wrapTextLines(ctx, day.moodNote, lw - 52).slice(0, 3);
    mLines.forEach((line, idx) => ctx.fillText(line, lx + 24, c1y + 168 + idx * 26));
  }

  // Q2 Card: Soft kraft card (Left Bottom)
  const c2y = c1y + c1h + 32;
  const c2h = paperY + paperH - c2y - 36;
  ctx.fillStyle = '#DECBB4';
  roundRectPath(ctx, lx, c2y, lw, c2h, 24);
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(27,25,23,0.45)';
  ctx.stroke();

  ctx.fillStyle = '#1B1917';
  ctx.font = '800 21px "Space Grotesk", system-ui, sans-serif';
  const q2Title = wrapTextLines(ctx, '2. What emotion felt strongest today, and where did you notice it?', lw - 48);
  q2Title.forEach((line, i) => ctx.fillText(line, lx + 24, c2y + 42 + i * 26));

  ctx.font = '500 19px "Space Grotesk", system-ui, sans-serif';
  ctx.fillStyle = '#221E1A';
  const q2Lines = wrapTextLines(ctx, day.q2Emotion || '—', lw - 48).slice(0, 12);
  q2Lines.forEach((line, i) => ctx.fillText(line, lx + 24, c2y + 106 + i * 27));

  // Right Page cards
  const rx = midX + 42;
  const rw = paperX + paperW - rx - 82;

  // Q3 Card: Graph grid card (Right Top)
  const c3y = paperY + 34;
  const c3h = 335;
  ctx.fillStyle = 'rgba(255,255,255,0.72)';
  ctx.fillRect(rx, c3y, rw, c3h);
  ctx.strokeStyle = 'rgba(27,25,23,0.12)';
  ctx.lineWidth = 1;
  for (let gx = rx + 28; gx < rx + rw; gx += 28) {
    ctx.beginPath(); ctx.moveTo(gx, c3y); ctx.lineTo(gx, c3y + c3h); ctx.stroke();
  }
  for (let gy = c3y + 28; gy < c3y + c3h; gy += 28) {
    ctx.beginPath(); ctx.moveTo(rx, gy); ctx.lineTo(rx + rw, gy); ctx.stroke();
  }
  ctx.strokeStyle = '#1B1917';
  ctx.lineWidth = 3.5;
  ctx.strokeRect(rx, c3y, rw, c3h);

  ctx.fillStyle = '#1B1917';
  ctx.font = '800 20px "Space Grotesk", system-ui, sans-serif';
  const q3Title = wrapTextLines(ctx, '3. What drained your energy today, and what gave you energy?', rw - 44);
  q3Title.forEach((line, i) => ctx.fillText(line, rx + 22, c3y + 38 + i * 25));

  ctx.font = '500 19px "Space Grotesk", system-ui, sans-serif';
  ctx.fillStyle = '#221E1A';
  const q3Lines = wrapTextLines(ctx, day.q3Energy || '—', rw - 44).slice(0, 8);
  q3Lines.forEach((line, i) => ctx.fillText(line, rx + 22, c3y + 102 + i * 27));

  // Q4 Card: Rounded slate/neutral pill banner (Right Middle)
  const c4y = c3y + c3h + 24;
  const c4h = 152;
  ctx.fillStyle = '#C9CDD1';
  roundRectPath(ctx, rx, c4y, rw, c4h, 30);
  ctx.fill();
  ctx.lineWidth = 3.5;
  ctx.strokeStyle = '#1B1917';
  ctx.stroke();

  ctx.fillStyle = '#1B1917';
  ctx.font = '800 20px "Space Grotesk", system-ui, sans-serif';
  ctx.fillText('4. One thing I am grateful for today', rx + 24, c4y + 36);
  ctx.font = '500 19px "Space Grotesk", system-ui, sans-serif';
  const q4Lines = wrapTextLines(ctx, day.q4Gratitude || '—', rw - 48).slice(0, 3);
  q4Lines.forEach((line, i) => ctx.fillText(line, rx + 24, c4y + 70 + i * 26));

  // Q5 Card: Chamfered ink-framed card (Right Bottom)
  const c5y = c4y + c4h + 24;
  const c5h = paperY + paperH - c5y - 36;
  ctx.fillStyle = 'rgba(255,255,255,0.65)';
  ctx.beginPath();
  ctx.moveTo(rx + 20, c5y);
  ctx.lineTo(rx + rw - 24, c5y);
  ctx.lineTo(rx + rw, c5y + 24);
  ctx.lineTo(rx + rw, c5y + c5h - 24);
  ctx.lineTo(rx + rw - 24, c5y + c5h);
  ctx.lineTo(rx + 20, c5y + c5h);
  ctx.lineTo(rx, c5y + c5h - 20);
  ctx.lineTo(rx, c5y + 20);
  ctx.closePath();
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#1B1917';
  ctx.stroke();

  // Orange tape accent on Q5 top
  ctx.fillStyle = '#C85A32';
  ctx.fillRect(rx + 56, c5y - 12, 92, 24);
  ctx.lineWidth = 2.5;
  ctx.strokeRect(rx + 56, c5y - 12, 92, 24);

  ctx.fillStyle = '#1B1917';
  ctx.font = '800 20px "Space Grotesk", system-ui, sans-serif';
  const q5Title = wrapTextLines(ctx, '5. One small, kind thing I can do for myself tomorrow', rw - 48);
  q5Title.forEach((line, i) => ctx.fillText(line, rx + 24, c5y + 42 + i * 25));

  ctx.font = '500 19px "Space Grotesk", system-ui, sans-serif';
  const q5Lines = wrapTextLines(ctx, day.q5Tomorrow || '—', rw - 48).slice(0, 7);
  q5Lines.forEach((line, i) => ctx.fillText(line, rx + 24, c5y + 106 + i * 26));

  // Draw all pinned user stickers at exact spread percentages!
  const stickers = Array.isArray(day.stickers) ? day.stickers : [];
  for (const st of stickers) {
    const item = DIARY_STICKER_BY_ID.get(st.id);
    if (!item) continue;
    const img = await loadImg(item.src);
    if (!img) continue;
    const sx = paperX + (st.xPct / 100) * paperW;
    const sy = paperY + (st.yPct / 100) * paperH;
    const maxDim = 112 * (st.scale || 1);
    const ratioImg = img.width / (img.height || 1);
    const dw = ratioImg >= 1 ? maxDim : maxDim * ratioImg;
    const dh = ratioImg >= 1 ? maxDim / ratioImg : maxDim;
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(((st.rot || 0) * Math.PI) / 180);
    ctx.drawImage(img, -dw / 2, -dh / 2, dw, dh);
    ctx.restore();
  }

  return new Promise((resolve) => {
    canvas.toBlob((blob) => {
      if (blob) {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `my-reflection-day-${day.dayNumber}.png`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 1500);
      } else {
        const a = document.createElement('a');
        a.href = canvas.toDataURL('image/png');
        a.download = `my-reflection-day-${day.dayNumber}.png`;
        a.click();
      }
      resolve();
    }, 'image/png');
  });
}

export default function SelfReflectionDiary({ userId = 'local' }) {
  const storageKey = `erasmus_private_diary_v2_${userId || 'guest'}`;
  const legacyKey = `erasmus_private_diary_v1_${userId || 'guest'}`;

  const [state, setState] = useState(() => {
    const cur = loadDiaryState(storageKey);
    // One-time seamless migration from v1 if v2 didn't exist yet
    try {
      if (!localStorage.getItem(storageKey) && localStorage.getItem(legacyKey)) {
        return loadDiaryState(legacyKey);
      }
    } catch { /* ignore */ }
    return cur;
  });

  const [stickerPack, setStickerPack] = useState('mice'); // 'mice' | 'patty' | 'costumes' | 'deco'
  const [selectedStickerUid, setSelectedStickerUid] = useState(null);
  const [pendingStickerId, setPendingStickerId] = useState(null); // tap-to-place mode on touch/click
  const [showGrounding, setShowGrounding] = useState(false);
  const [savingImg, setSavingImg] = useState(false);
  const [statusNotice, setStatusNotice] = useState('');

  const spreadRef = useRef(null);
  const dragStateRef = useRef(null);

  useEffect(() => {
    setState(loadDiaryState(storageKey));
    setSelectedStickerUid(null);
  }, [storageKey]);

  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(state));
    } catch {
      /* ignore quota errors */
    }
  }, [storageKey, state]);

  const activeIdx = Math.min(Math.max(0, state.activeIndex || 0), state.days.length - 1);
  const day = state.days[activeIdx] || state.days[0];
  const pageColor = day?.pageColor || '#F4EDE1';

  const pingStatus = (text) => {
    setStatusNotice(text);
    setTimeout(() => setStatusNotice(''), 2200);
  };

  const updateDay = (patch) => {
    setState((prev) => ({
      ...prev,
      days: prev.days.map((d, idx) =>
        idx === activeIdx ? { ...d, ...patch, updatedAt: new Date().toISOString() } : d,
      ),
    }));
  };

  const goToDay = (idx) => {
    setSelectedStickerUid(null);
    setState((prev) => ({
      ...prev,
      activeIndex: Math.min(Math.max(0, idx), prev.days.length - 1),
    }));
  };

  const addDay = () => {
    setSelectedStickerUid(null);
    setState((prev) => {
      const nextNum = prev.days.length + 1;
      const nextDays = [...prev.days, makeEmptyDay(nextNum)];
      return { days: nextDays, activeIndex: nextDays.length - 1 };
    });
  };

  const placeStickerAt = (stickerId, xPct, yPct) => {
    const uid = `${stickerId}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const clampedX = Math.max(4, Math.min(96, xPct));
    const clampedY = Math.max(5, Math.min(95, yPct));
    const current = Array.isArray(day.stickers) ? day.stickers : [];
    const rot = ((current.length % 5) - 2) * 4;
    updateDay({
      stickers: [...current, { uid, id: stickerId, xPct: clampedX, yPct: clampedY, rot, scale: 1 }],
    });
    setSelectedStickerUid(uid);
    setPendingStickerId(null);
  };

  const updatePinnedSticker = (uid, patch) => {
    const current = Array.isArray(day.stickers) ? day.stickers : [];
    updateDay({
      stickers: current.map((s) => (s.uid === uid ? { ...s, ...patch } : s)),
    });
  };

  const removePinnedSticker = (uid) => {
    const current = Array.isArray(day.stickers) ? day.stickers : [];
    updateDay({ stickers: current.filter((s) => s.uid !== uid) });
    if (selectedStickerUid === uid) setSelectedStickerUid(null);
  };

  const bringToFront = (uid) => {
    const current = Array.isArray(day.stickers) ? day.stickers : [];
    const target = current.find((s) => s.uid === uid);
    if (!target) return;
    updateDay({ stickers: [...current.filter((s) => s.uid !== uid), target] });
  };

  // Dragging from Sticker Drawer (HTML5 drag & drop)
  const handleTrayDragStart = (e, stickerId) => {
    e.dataTransfer.setData('text/plain', stickerId);
    e.dataTransfer.effectAllowed = 'copy';
  };

  const handleSpreadDragOver = (e) => {
    if (e.dataTransfer.types.includes('text/plain')) {
      e.preventDefault();
      e.dataTransfer.dropEffect = 'copy';
    }
  };

  const handleSpreadDrop = (e) => {
    e.preventDefault();
    const stickerId = e.dataTransfer.getData('text/plain');
    if (!stickerId || !DIARY_STICKER_BY_ID.has(stickerId) || !spreadRef.current) return;
    const rect = spreadRef.current.getBoundingClientRect();
    const xPct = ((e.clientX - rect.left) / rect.width) * 100;
    const yPct = ((e.clientY - rect.top) / rect.height) * 100;
    placeStickerAt(stickerId, xPct, yPct);
  };

  const handleSpreadClick = (e) => {
    if (pendingStickerId && spreadRef.current) {
      const rect = spreadRef.current.getBoundingClientRect();
      const xPct = ((e.clientX - rect.left) / rect.width) * 100;
      const yPct = ((e.clientY - rect.top) / rect.height) * 100;
      placeStickerAt(pendingStickerId, xPct, yPct);
      return;
    }
    if (e.target === spreadRef.current) {
      setSelectedStickerUid(null);
    }
  };

  // Smooth Pointer drag for any pinned sticker on the spread
  const startStickerMove = (e, st) => {
    e.stopPropagation();
    e.preventDefault();
    setSelectedStickerUid(st.uid);
    bringToFront(st.uid);
    if (!spreadRef.current) return;
    const rect = spreadRef.current.getBoundingClientRect();
    e.currentTarget.setPointerCapture?.(e.pointerId);
    dragStateRef.current = {
      uid: st.uid,
      startX: e.clientX,
      startY: e.clientY,
      origXPct: st.xPct,
      origYPct: st.yPct,
      rectW: rect.width,
      rectH: rect.height,
    };
  };

  const moveStickerDrag = (e) => {
    const d = dragStateRef.current;
    if (!d) return;
    e.preventDefault();
    const dxPct = ((e.clientX - d.startX) / d.rectW) * 100;
    const dyPct = ((e.clientY - d.startY) / d.rectH) * 100;
    const nextX = Math.max(3, Math.min(97, d.origXPct + dxPct));
    const nextY = Math.max(4, Math.min(96, d.origYPct + dyPct));
    setState((prev) => ({
      ...prev,
      days: prev.days.map((dayItem, idx) =>
        idx === activeIdx
          ? {
              ...dayItem,
              stickers: (dayItem.stickers || []).map((s) =>
                s.uid === d.uid ? { ...s, xPct: nextX, yPct: nextY } : s,
              ),
            }
          : dayItem,
      ),
    }));
  };

  const endStickerDrag = () => {
    if (!dragStateRef.current) return;
    dragStateRef.current = null;
    updateDay({}); // stamp updatedAt
  };

  const handleSaveAsImage = async () => {
    setSavingImg(true);
    try {
      await exportSpreadToPng(day);
      pingStatus('Saved PNG spread to downloads / gallery');
    } catch {
      pingStatus('Could not render image');
    } finally {
      setSavingImg(false);
    }
  };

  const pinnedStickers = Array.isArray(day.stickers) ? day.stickers : [];
  const selectedSticker = pinnedStickers.find((s) => s.uid === selectedStickerUid) || null;
  const moodBadgeSticker = moodStickerFor(day.mood);

  const PACK_TABS = useMemo(() => [
    { id: 'mice', label: 'Journal Mice', icon: DIARY_MOUSE_STICKERS[0].src, items: DIARY_MOUSE_STICKERS },
    { id: 'patty', label: 'Patty & Friends', icon: DIARY_PATTY_STICKERS[0].src, items: DIARY_PATTY_STICKERS },
    { id: 'costumes', label: 'Outfits', icon: DIARY_COSTUME_STICKERS[0]?.src || DIARY_MOUSE_STICKERS[1].src, items: DIARY_COSTUME_STICKERS },
    { id: 'deco', label: 'Tape & Doodles', icon: DIARY_DECO_STICKERS[0].src, items: DIARY_DECO_STICKERS },
  ], []);

  const activePackItems = PACK_TABS.find((p) => p.id === stickerPack)?.items || DIARY_MOUSE_STICKERS;

  return (
    <div className="flex flex-col gap-5">
      {/* Privacy & Safe Practice Header */}
      <section className="border-[3px] border-ink rounded-2xl shadow-b6 overflow-hidden bg-white">
        <div className="bg-[#FF94B8] border-b-[3px] border-ink px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <img src={DIARY_MOUSE_STICKERS[0].src} alt="Journal mouse" className="w-11 h-11 object-contain shrink-0" draggable={false} />
            <div className="min-w-0">
              <h2 className="text-lg sm:text-xl font-extrabold leading-tight">Personal Self-Reflection Journal</h2>
              <div className="text-xs text-ink/80 font-medium flex flex-wrap items-center gap-1.5 mt-0.5">
                <span>Private &amp; Anonymous</span>
                <span aria-hidden="true">·</span>
                <span>Saved only on this device</span>
                <span aria-hidden="true">·</span>
                <span>0 PTS (just for you)</span>
              </div>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowGrounding((v) => !v)}
              className="btn bg-white text-ink !px-3 !py-1.5 text-xs whitespace-nowrap shrink-0"
            >
              STOP &amp; 5-4-3-2-1 Grounding
            </button>
            <button
              type="button"
              disabled={savingImg}
              onClick={handleSaveAsImage}
              className="btn bg-sun text-ink !px-3.5 !py-1.5 text-xs whitespace-nowrap shrink-0"
            >
              {savingImg ? 'Rendering PNG…' : 'Save Page as Image'}
            </button>
          </div>
        </div>

        {/* Clean Practice Notes with hand-drawn stickers (no emoji icons) */}
        <div className="p-4 sm:p-5 bg-[#FAF6EE] grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3 text-xs sm:text-sm">
          <div className="border-2 border-ink/80 rounded-xl bg-white p-3 flex items-start gap-2.5">
            <img src={DIARY_DECO_STICKERS[30].src} alt="" className="w-8 h-8 object-contain shrink-0 mt-0.5" draggable={false} />
            <div>
              <div className="font-bold text-ink mb-0.5">Only You Can See It</div>
              <p className="text-ink/80 leading-snug">
                Never checked, graded, or read aloud. At group meetings we only ask: <i>“What did you notice in the process?”</i>
              </p>
            </div>
          </div>
          <div className="border-2 border-ink/80 rounded-xl bg-white p-3 flex items-start gap-2.5">
            <img src={DIARY_DECO_STICKERS[19].src} alt="" className="w-8 h-8 object-contain shrink-0 mt-0.5" draggable={false} />
            <div>
              <div className="font-bold text-ink mb-0.5">Permission for Imperfection</div>
              <p className="text-ink/80 leading-snug">
                Skipping a day is normal. Write a few words, move the mood slider, or decorate with stickers whenever you want.
              </p>
            </div>
          </div>
          <div className="border-2 border-ink/80 rounded-xl bg-white p-3 flex items-start gap-2.5">
            <img src={DIARY_DECO_STICKERS[22].src} alt="" className="w-8 h-8 object-contain shrink-0 mt-0.5" draggable={false} />
            <div>
              <div className="font-bold text-ink mb-0.5">5–10 Min Evening Time</div>
              <p className="text-ink/80 leading-snug">
                Try a steady 5–10 minute evening pause before sleep. Repeating these 5 prompts helps you notice your patterns.
              </p>
            </div>
          </div>
          <div className="border-2 border-ink/80 rounded-xl bg-white p-3 flex items-start gap-2.5">
            <img src={DIARY_DECO_STICKERS[7].src} alt="" className="w-8 h-8 object-contain shrink-0 mt-0.5" draggable={false} />
            <div>
              <div className="font-bold text-ink mb-0.5">The “STOP” Rule</div>
              <p className="text-ink/80 leading-snug">
                If a question brings heavy distress, skip it right away and switch to the 5-4-3-2-1 grounding check-in.
              </p>
            </div>
          </div>
        </div>

        {showGrounding && (
          <div className="border-t-[3px] border-ink bg-[#ECFDF5] p-4 sm:p-5 flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-extrabold text-sm sm:text-base">5-4-3-2-1 Grounding Pause</h3>
              <button type="button" onClick={() => setShowGrounding(false)} className="border-2 border-ink rounded-lg bg-white px-2.5 py-1 text-xs font-bold cursor-pointer">
                Close
              </button>
            </div>
            <p className="text-xs sm:text-sm text-ink/85">Breathe slowly and gently name around you:</p>
            <div className="grid grid-cols-1 sm:grid-cols-5 gap-2 text-xs">
              <div className="border-2 border-ink rounded-xl bg-white p-2.5"><b>5 things</b> you can see</div>
              <div className="border-2 border-ink rounded-xl bg-white p-2.5"><b>4 things</b> you can hear</div>
              <div className="border-2 border-ink rounded-xl bg-white p-2.5"><b>3 things</b> you can feel</div>
              <div className="border-2 border-ink rounded-xl bg-white p-2.5"><b>2 things</b> you can smell</div>
              <div className="border-2 border-ink rounded-xl bg-white p-2.5"><b>1 gentle breath</b> or taste</div>
            </div>
          </div>
        )}
      </section>

      {/* Toolbar: Day Pages + Paper Color Selector */}
      <div className="border-[3px] border-ink rounded-2xl bg-[#1D1A17] text-white px-4 py-3 flex flex-wrap items-center justify-between gap-3 shadow-b4">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={activeIdx <= 0}
            onClick={() => goToDay(activeIdx - 1)}
            className="border-2 border-white/80 rounded-lg bg-white text-ink px-3 py-1.5 font-mono text-xs font-extrabold whitespace-nowrap disabled:opacity-40 cursor-pointer"
          >
            ← Prev
          </button>
          <div className="flex flex-wrap items-center gap-1.5">
            {state.days.map((d, idx) => (
              <button
                key={d.dayNumber}
                type="button"
                onClick={() => goToDay(idx)}
                className={`border-2 rounded-lg px-2.5 py-1.5 font-mono text-xs font-extrabold whitespace-nowrap cursor-pointer transition ${
                  idx === activeIdx
                    ? 'bg-[#C85A32] border-[#C85A32] text-white'
                    : 'bg-transparent border-white/40 text-white hover:border-white'
                }`}
              >
                Day {d.dayNumber}
              </button>
            ))}
            <button
              type="button"
              onClick={addDay}
              className="border-2 border-dashed border-sun rounded-lg px-2.5 py-1.5 font-mono text-xs font-extrabold text-sun hover:bg-sun hover:text-ink whitespace-nowrap cursor-pointer"
            >
              + Add Day
            </button>
          </div>
          <button
            type="button"
            disabled={activeIdx >= state.days.length - 1}
            onClick={() => goToDay(activeIdx + 1)}
            className="border-2 border-white/80 rounded-lg bg-white text-ink px-3 py-1.5 font-mono text-xs font-extrabold whitespace-nowrap disabled:opacity-40 cursor-pointer"
          >
            Next →
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {statusNotice && <span className="font-mono text-xs text-neon font-bold">{statusNotice}</span>}
          <span className="font-mono text-xs text-white/75">Page tint:</span>
          {PAPER_PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              title={p.label}
              onClick={() => updateDay({ pageColor: p.hex })}
              className={`w-6 h-6 rounded-full border-2 border-white cursor-pointer transition-transform ${
                pageColor.toLowerCase() === p.hex.toLowerCase() ? 'scale-125 ring-2 ring-sun' : ''
              }`}
              style={{ backgroundColor: p.hex }}
            />
          ))}
          <input
            type="color"
            value={pageColor}
            onChange={(e) => updateDay({ pageColor: e.target.value })}
            title="Custom page color"
            className="w-7 h-6 border border-white rounded cursor-pointer p-0 bg-transparent"
          />
        </div>
      </div>

      {/* Main Spread + Sticker Game Studio */}
      <div className="flex flex-col xl:flex-row gap-5 items-start">
        {/* Bound Two-Page Notebook Spread */}
        <div className="flex-1 w-full min-w-0 relative px-2 sm:px-3">
          {/* Protruding Left Bookmark Tabs (like reference) */}
          <div className="hidden sm:flex flex-col gap-1.5 absolute left-0 top-16 z-10 pointer-events-none">
            <div className="w-4 h-12 rounded-l-md bg-[#C85A32] border-2 border-r-0 border-ink" />
            <div className="w-3.5 h-10 rounded-l-md bg-[#5D636A] border-2 border-r-0 border-ink ml-0.5" />
          </div>
          {/* Protruding Right Bookmark Tab */}
          <div className="hidden sm:flex flex-col gap-1.5 absolute right-0 top-56 z-10 pointer-events-none">
            <div className="w-4 h-12 rounded-r-md bg-[#C85A32] border-2 border-l-0 border-ink" />
          </div>

          {/* Dark Leather Notebook Cover */}
          <div className="bg-[#1D1A17] rounded-[28px] p-3 sm:p-4 md:p-5 border-[3px] border-ink shadow-b8 relative overflow-hidden">
            {/* Right Elastic Strap Accent (matches Cute_Mouse_Journal_Spread_802f8cec.png) */}
            <div
              aria-hidden="true"
              className="hidden sm:block absolute top-0 bottom-0 right-5 w-3.5 bg-[#11100E] border-x border-white/10 z-20 pointer-events-none"
            />

            {/* Two-Page Spread Canvas (Stickers can be dropped & moved ANYWHERE inside this!) */}
            <div
              ref={spreadRef}
              onDragOver={handleSpreadDragOver}
              onDrop={handleSpreadDrop}
              onClick={handleSpreadClick}
              className={`relative rounded-[20px] border-[3px] border-ink overflow-hidden grid grid-cols-1 lg:grid-cols-2 transition-colors ${
                pendingStickerId ? 'cursor-crosshair ring-4 ring-sun/70' : ''
              }`}
              style={{ backgroundColor: pageColor }}
            >
              {/* Center Notebook Spine Fold Shadow */}
              <div
                aria-hidden="true"
                className="hidden lg:block pointer-events-none absolute top-0 bottom-0 left-1/2 -translate-x-1/2 w-10 z-10"
                style={{
                  background:
                    'linear-gradient(90deg, rgba(0,0,0,0) 0%, rgba(27,25,23,0.08) 44%, rgba(27,25,23,0.2) 50%, rgba(27,25,23,0.08) 56%, rgba(0,0,0,0) 100%)',
                }}
              />

              {/* LEFT PAGE */}
              <div className="p-4 sm:p-6 lg:p-7 lg:pr-8 flex flex-col gap-5 relative border-b-[3px] lg:border-b-0 border-dashed border-ink/20">
                {/* Page Header + Checkered Decorative Strip */}
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b-2 border-dashed border-ink/25">
                  <div className="flex items-baseline gap-3">
                    <h3 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-ink">Day {day.dayNumber}</h3>
                    <span className="text-xs font-mono text-ink/60">Private Page</span>
                  </div>
                  <label className="flex items-center gap-2 font-mono text-xs font-bold">
                    <span className="text-ink/70">Date</span>
                    <input
                      type="date"
                      value={day.date || ''}
                      onChange={(e) => updateDay({ date: e.target.value })}
                      className="border-2 border-ink rounded-lg px-2 py-1 bg-white/90 text-ink text-xs"
                    />
                  </label>
                </div>

                {/* Question 1: Movable Mood Slider Card (taped top-left card look) */}
                <div className="relative pt-3">
                  {/* Dark washi tape strip behind top corner */}
                  <div aria-hidden="true" className="absolute -top-0.5 right-6 w-14 h-5 bg-[#2A2927] rotate-3 opacity-85 pointer-events-none" />
                  <div className="relative bg-white/80 border-[3px] border-ink rounded-2xl p-4 sm:p-5 shadow-[3px_4px_0_rgba(27,25,23,0.9)] flex flex-col gap-3">
                    <div className="flex items-center justify-between gap-3">
                      <div className="font-extrabold text-sm sm:text-base text-ink">
                        1. How is your mood today?
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <img
                          src={moodBadgeSticker.src}
                          alt={moodBadgeSticker.label}
                          className="w-11 h-11 object-contain"
                          draggable={false}
                        />
                        <span className="font-mono text-lg font-extrabold tabular-nums text-[#C85A32]">
                          {day.mood ?? 5}/10
                        </span>
                      </div>
                    </div>

                    {/* Draggable Range Slider */}
                    <div className="flex flex-col gap-1.5 py-1">
                      <input
                        type="range"
                        min={0}
                        max={10}
                        step={1}
                        aria-label="Mood scale from 0 to 10"
                        value={day.mood ?? 5}
                        onChange={(e) => updateDay({ mood: Number(e.target.value) })}
                        className="w-full h-3 rounded-full appearance-none cursor-pointer accent-[#C85A32] bg-[#E3D9C8] border-2 border-ink"
                      />
                      <div className="flex justify-between font-mono text-[11px] font-bold text-ink/60">
                        <span>0 · Heavy</span>
                        <span>5 · Steady</span>
                        <span>10 · Bright</span>
                      </div>
                    </div>

                    <input
                      type="text"
                      value={day.moodNote || ''}
                      onChange={(e) => updateDay({ moodNote: e.target.value })}
                      placeholder="Optional word for your mood…"
                      className="w-full border-2 border-ink/35 focus:border-ink rounded-xl px-3 py-2 text-sm bg-white/90 outline-none"
                    />
                  </div>
                </div>

                {/* Question 2: Soft Kraft Rounded Card (matches mid-left card in reference) */}
                <div className="relative bg-[#DECBB4]/85 border-2 border-ink/35 rounded-[24px] p-4 sm:p-5 flex-1 flex flex-col gap-2.5">
                  <img
                    src={DIARY_DECO_STICKERS[4].src}
                    alt=""
                    aria-hidden="true"
                    className="w-8 h-8 object-contain absolute -top-3 right-5 pointer-events-none"
                    draggable={false}
                  />
                  <label className="font-extrabold text-sm sm:text-base text-ink pr-6">
                    2. What emotion felt strongest today, and where did you notice it?
                  </label>
                  <textarea
                    rows={5}
                    value={day.q2Emotion || ''}
                    onChange={(e) => updateDay({ q2Emotion: e.target.value })}
                    placeholder="Write freely in your own words…"
                    className="w-full flex-1 border-2 border-ink/25 focus:border-ink rounded-xl p-3 text-sm bg-white/65 focus:bg-white/95 outline-none resize-y min-h-[120px]"
                  />
                </div>
              </div>

              {/* RIGHT PAGE */}
              <div className="p-4 sm:p-6 lg:p-7 lg:pl-8 lg:pr-10 flex flex-col gap-5 relative">
                {/* Question 3: Crisp Graph-Grid Sheet Card (matches top-right grid box) */}
                <div className="relative pt-2">
                  <div aria-hidden="true" className="absolute -top-1 left-1/2 -translate-x-1/2 w-12 h-4 bg-[#2A2927]/80 pointer-events-none" />
                  <div
                    className="border-[3px] border-ink bg-white/80 p-4 sm:p-5 flex flex-col gap-2.5"
                    style={{
                      backgroundImage:
                        'linear-gradient(to right, rgba(27,25,23,0.06) 1px, transparent 1px), linear-gradient(to bottom, rgba(27,25,23,0.06) 1px, transparent 1px)',
                      backgroundSize: '22px 22px',
                    }}
                  >
                    <label className="font-extrabold text-sm sm:text-base text-ink">
                      3. What drained your energy today, and what gave you energy?
                    </label>
                    <textarea
                      rows={4}
                      value={day.q3Energy || ''}
                      onChange={(e) => updateDay({ q3Energy: e.target.value })}
                      placeholder="Write freely in your own words…"
                      className="w-full border-2 border-ink/25 focus:border-ink rounded-xl p-3 text-sm bg-white/75 focus:bg-white/95 outline-none resize-y min-h-[105px]"
                    />
                  </div>
                </div>

                {/* Question 4: Rounded Slate Pill-Banner Card (matches mid-right pill bar) */}
                <div className="bg-[#CFD3D7]/85 border-[3px] border-ink rounded-[26px] px-4 py-3.5 sm:px-5 flex flex-col gap-2">
                  <div className="flex items-center gap-2">
                    <img src={DIARY_DECO_STICKERS[28].src} alt="" className="w-5 h-5 object-contain shrink-0" draggable={false} />
                    <label className="font-extrabold text-sm sm:text-base text-ink">
                      4. One thing I am grateful for today
                    </label>
                  </div>
                  <input
                    type="text"
                    value={day.q4Gratitude || ''}
                    onChange={(e) => updateDay({ q4Gratitude: e.target.value })}
                    placeholder="Write freely in your own words…"
                    className="w-full border-2 border-ink/25 focus:border-ink rounded-xl px-3 py-2 text-sm bg-white/75 focus:bg-white outline-none"
                  />
                </div>

                {/* Question 5: Chamfered Card with Orange Washi Tape & Cheese (matches bottom-right card) */}
                <div className="relative pt-2 flex-1 flex flex-col">
                  <div aria-hidden="true" className="absolute -top-0.5 left-8 w-16 h-5 bg-[#C85A32] border-2 border-ink z-10 pointer-events-none" />
                  <div className="relative border-[3px] border-ink rounded-2xl bg-white/78 p-4 sm:p-5 flex-1 flex flex-col gap-2.5">
                    <label className="font-extrabold text-sm sm:text-base text-ink pt-1">
                      5. One small, kind thing I can do for myself tomorrow
                    </label>
                    <textarea
                      rows={3}
                      value={day.q5Tomorrow || ''}
                      onChange={(e) => updateDay({ q5Tomorrow: e.target.value })}
                      placeholder="Write freely in your own words…"
                      className="w-full flex-1 border-2 border-ink/25 focus:border-ink rounded-xl p-3 text-sm bg-white/75 focus:bg-white outline-none resize-y min-h-[85px]"
                    />
                  </div>
                </div>
              </div>

              {/* FREE-PLACEMENT INTERACTIVE STICKER LAYER OVER THE ENTIRE 2-PAGE SPREAD */}
              {pinnedStickers.map((st) => {
                const item = DIARY_STICKER_BY_ID.get(st.id);
                if (!item) return null;
                const isSelected = selectedStickerUid === st.uid;
                const pxSize = Math.round(74 * (st.scale || 1));
                return (
                  <div
                    key={st.uid}
                    onPointerDown={(e) => startStickerMove(e, st)}
                    onPointerMove={moveStickerDrag}
                    onPointerUp={endStickerDrag}
                    onPointerCancel={endStickerDrag}
                    onClick={(e) => { e.stopPropagation(); setSelectedStickerUid(st.uid); }}
                    style={{
                      left: `${st.xPct}%`,
                      top: `${st.yPct}%`,
                      transform: `translate(-50%, -50%) rotate(${st.rot || 0}deg)`,
                      width: `${pxSize}px`,
                    }}
                    className={`absolute z-30 select-none touch-none cursor-grab active:cursor-grabbing group ${
                      isSelected ? 'ring-2 ring-[#C85A32] ring-offset-2 rounded-xl bg-white/25' : ''
                    }`}
                  >
                    <img
                      src={item.src}
                      alt={item.label}
                      draggable={false}
                      className="w-full h-auto object-contain drop-shadow-[0_3px_4px_rgba(0,0,0,0.22)] pointer-events-none"
                    />
                  </div>
                );
              })}
            </div>
          </div>

          {/* Floating Selected Sticker Controls Bar (appears cleanly below spread when a sticker is tapped) */}
          {selectedSticker && (
            <div className="mt-3 border-[3px] border-ink rounded-2xl bg-white px-4 py-2.5 shadow-b4 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-bold">
                <img
                  src={DIARY_STICKER_BY_ID.get(selectedSticker.id)?.src}
                  alt=""
                  className="w-8 h-8 object-contain"
                  draggable={false}
                />
                <span>{DIARY_STICKER_BY_ID.get(selectedSticker.id)?.label || 'Sticker'}</span>
                <span className="text-ink/50 font-normal hidden sm:inline">· Drag anywhere on the pages</span>
              </div>
              <div className="flex flex-wrap items-center gap-1.5 font-mono text-xs">
                <button
                  type="button"
                  onClick={() => updatePinnedSticker(selectedSticker.uid, { rot: (selectedSticker.rot || 0) - 15 })}
                  className="border-2 border-ink rounded-lg px-2.5 py-1 bg-paper font-bold cursor-pointer"
                >
                  ↺ Tilt
                </button>
                <button
                  type="button"
                  onClick={() => updatePinnedSticker(selectedSticker.uid, { rot: (selectedSticker.rot || 0) + 15 })}
                  className="border-2 border-ink rounded-lg px-2.5 py-1 bg-paper font-bold cursor-pointer"
                >
                  ↻ Tilt
                </button>
                <button
                  type="button"
                  onClick={() => updatePinnedSticker(selectedSticker.uid, { scale: Math.max(0.6, (selectedSticker.scale || 1) - 0.15) })}
                  className="border-2 border-ink rounded-lg px-2.5 py-1 bg-paper font-bold cursor-pointer"
                >
                  − Size
                </button>
                <button
                  type="button"
                  onClick={() => updatePinnedSticker(selectedSticker.uid, { scale: Math.min(1.8, (selectedSticker.scale || 1) + 0.15) })}
                  className="border-2 border-ink rounded-lg px-2.5 py-1 bg-paper font-bold cursor-pointer"
                >
                  + Size
                </button>
                <button
                  type="button"
                  onClick={() => removePinnedSticker(selectedSticker.uid)}
                  className="border-2 border-ink rounded-lg px-2.5 py-1 bg-hot text-white font-bold cursor-pointer"
                >
                  Remove
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Right / Bottom Sticker Game Drawer */}
        <aside className="w-full xl:w-80 border-[3px] border-ink rounded-2xl bg-white shadow-b6 overflow-hidden shrink-0">
          <div className="bg-sun border-b-[3px] border-ink px-4 py-3 flex items-center justify-between gap-2">
            <div>
              <h4 className="font-extrabold text-sm uppercase">Sticker Box ({pinnedStickers.length} placed)</h4>
              <p className="text-[11px] text-ink/80">
                {pendingStickerId
                  ? 'Now tap any spot on the open pages to stick it!'
                  : 'Drag onto pages (or tap a sticker, then tap the page)'}
              </p>
            </div>
            {pendingStickerId && (
              <button
                type="button"
                onClick={() => setPendingStickerId(null)}
                className="border-2 border-ink rounded-lg bg-white px-2 py-1 text-[11px] font-bold cursor-pointer"
              >
                Cancel
              </button>
            )}
          </div>

          {/* 4 Swappable Sticker Packs */}
          <div className="p-2.5 bg-[#FAF6EE] border-b-2 border-ink/15 grid grid-cols-2 gap-1.5">
            {PACK_TABS.map((pack) => {
              const active = stickerPack === pack.id;
              return (
                <button
                  key={pack.id}
                  type="button"
                  onClick={() => setStickerPack(pack.id)}
                  className={`border-2 border-ink rounded-xl px-2 py-1.5 text-left flex items-center gap-2 cursor-pointer transition ${
                    active ? 'bg-white shadow-b2' : 'bg-white/50 hover:bg-white'
                  }`}
                >
                  <img src={pack.icon} alt="" className="w-6 h-6 object-contain shrink-0" draggable={false} />
                  <span className="font-mono text-[10px] font-extrabold leading-tight truncate">{pack.label}</span>
                </button>
              );
            })}
          </div>

          {/* Draggable / Tappable Sticker Grid */}
          <div className="p-3 grid grid-cols-4 sm:grid-cols-6 xl:grid-cols-3 gap-2 max-h-[540px] overflow-y-auto bg-white">
            {activePackItems.map((st) => {
              const armed = pendingStickerId === st.id;
              return (
                <button
                  key={st.id}
                  type="button"
                  draggable
                  onDragStart={(e) => handleTrayDragStart(e, st.id)}
                  onClick={() => {
                    if (armed) {
                      // Second tap drops near center of spread automatically
                      placeStickerAt(st.id, 48 + Math.random() * 8, 45 + Math.random() * 10);
                    } else {
                      setPendingStickerId(st.id);
                    }
                  }}
                  title={`Drag "${st.label}" onto the journal, or click to place`}
                  className={`border-2 rounded-xl p-2 flex flex-col items-center gap-1 cursor-grab active:cursor-grabbing transition ${
                    armed ? 'border-[#C85A32] bg-sun/45 ring-2 ring-[#C85A32]' : 'border-ink/30 hover:border-ink bg-[#FAF6EE]'
                  }`}
                >
                  <img src={st.src} alt={st.label} className="h-11 w-auto object-contain pointer-events-none" draggable={false} />
                  <span className="font-mono text-[9px] font-bold leading-tight text-center truncate w-full text-ink/80">
                    {st.label}
                  </span>
                </button>
              );
            })}
          </div>
        </aside>
      </div>
    </div>
  );
}
