import { useEffect, useState } from 'react';
import { useApp } from '../../context/AppContext.jsx';
import { subscribeGossipAccess, openGossipBoard, closeGossipBoard } from '../../firebase/services.js';

const when = (g) => {
  const d = g.createdAt?.toDate?.();                      // null for a moment while the server timestamp is pending
  return d ? d.toLocaleDateString([], { day: '2-digit', month: 'short' }) : 'just now';
};

// Everything the participants whispered to Rattie Patty. Only here (admin) the authors are visible (if they chose to show their name).
// The admin can also open a read-only "Gossip board" for participants — only with a password the admin sets.
export default function GossipsPanel() {
  const { gossips, clearGossips, deleteGossip, sendTelegramDigest, setError } = useApp();
  const [access, setAccess] = useState({ open: false });
  const [pw, setPw] = useState('');
  const [tgBusy, setTgBusy] = useState(false);
  const [tgFlash, setTgFlash] = useState('');
  useEffect(() => subscribeGossipAccess(setAccess, (e) => setError(e.message)), [setError]);

  const clearAll = () => {
    if (gossips.length && confirm(`Delete all ${gossips.length} gossips? This cannot be undone. Points that were already paid stay.`)) clearGossips();
  };
  const del = (g) => { if (confirm('Are you sure you want to delete this gossip? This cannot be undone.')) deleteGossip(g.id); };
  const open = async () => { try { await openGossipBoard(pw); setPw(''); } catch (e) { setError(e.message); } };
  const close = async () => { if (confirm('Close the Gossip board? Participants will not be able to read it.')) { try { await closeGossipBoard(); } catch (e) { setError(e.message); } } };

  const sendToTelegram = async () => {
    setTgBusy(true);
    setTgFlash('');
    try {
      const res = await sendTelegramDigest({ includeGossips: true });
      if (!res?.sent) {
        setError('Telegram webhook URL is not configured in Admin → Help Desk.');
      } else {
        setTgFlash(`Sent to Telegram: ${res.gossipsCount} gossip(s) · ${res.pendingMissions} pending mission(s) · ${res.pendingHeists} heist(s).`);
        setTimeout(() => setTgFlash(''), 5000);
      }
    } catch (e) {
      setError(e.message || 'Could not send report to Telegram.');
    } finally {
      setTgBusy(false);
    }
  };

  return (
    <section className="box overflow-hidden">
      <div className="bg-sun border-b-[3px] border-ink px-3 sm:px-4 py-2.5 sm:py-3 font-mono font-bold uppercase flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs sm:text-sm">🐭 Gossips for Rattie Patty · {gossips.length}</span>
        <span className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            disabled={tgBusy}
            onClick={sendToTelegram}
            className="tag bg-cobalt text-white disabled:opacity-45 cursor-pointer"
          >
            {tgBusy ? 'Sending…' : '📨 Send all to Telegram'}
          </button>
          <span className="tag bg-white normal-case">anonymous</span>
          <button type="button" className="tag bg-hot text-white disabled:opacity-40 cursor-pointer" disabled={!gossips.length} onClick={clearAll}>🗑 Clear all</button>
        </span>
      </div>

      {tgFlash && (
        <div className="bg-neon border-b-[3px] border-ink px-3 py-2 font-mono text-xs font-bold text-ink">
          ✓ {tgFlash}
        </div>
      )}

      {/* reading access for participants */}
      <div className="p-3 sm:p-4 border-b-[3px] border-ink bg-paper flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-2 font-mono text-xs font-bold uppercase">
          Gossip board for participants (read-only)
          <span className={`tag ${access.open ? 'bg-neon' : 'bg-white'}`}>{access.open ? 'OPEN' : 'CLOSED'}</span>
        </div>
        <div className="flex flex-wrap gap-2 items-center">
          <input className="input !py-2 !shadow-none max-w-xs" placeholder="Set a password for readers" value={pw} onChange={(e) => setPw(e.target.value)} />
          <button type="button" className="btn bg-neon text-xs disabled:opacity-50" disabled={pw.trim().length < 3} onClick={open}>{access.open ? 'Change password' : '▶ Open for readers'}</button>
          <button type="button" className="btn bg-white text-xs" disabled={!access.open} onClick={close}>■ Close access</button>
        </div>
        <p className="font-mono text-[11px] text-mute">Set the password first, then give it to the people you trust. Readers see only the texts and dates — never the authors. Typing a gossip starting with <b>-</b> also sends all gossips &amp; pending queue report to Telegram.</p>
      </div>

      <div className="divide-y-2 divide-ink">
        {gossips.map((g) => (
          <div key={g.id} className="p-4 flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <p className="whitespace-pre-line break-words">“{g.text}”</p>
              <div className="mt-1 font-mono text-xs text-mute"><b className="text-ink">Anonymous 🤫</b> · {when(g)} · {g.words} words{g.via === 'board' ? ' · written on the Gossip board' : ''}</div>
            </div>
            <span className="flex items-center gap-2 shrink-0">
              {g.points > 0 ? <span className="tag bg-neon">+{g.points} PTS</span> : <span className="tag bg-white">{g.via === 'board' ? 'FROM BOARD' : 'NO PTS'}</span>}
              <button className="tag bg-white" onClick={() => del(g)}>🗑 DELETE</button>
            </span>
          </div>
        ))}
        {gossips.length === 0 && <p className="p-4 font-mono text-sm">No gossips yet. Rattie is waiting…</p>}
      </div>
    </section>
  );
}
