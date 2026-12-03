import { useState } from 'react';
import { useApp } from '../../context/AppContext.jsx';
import { ERASMUS_STICKERS } from '../../assets/erasmus/index.js';

const TYPES = [
  ['info', '📢 Info', 'bg-sun text-ink'],
  ['urgent', '🚨 Urgent', 'bg-hot text-white'],
  ['celebration', '🎉 Fun / News', 'bg-neon text-ink'],
];

const fmtTime = (ts) => {
  const d = ts?.toDate?.();
  return d ? d.toLocaleString([], { month: 'short', day: '2-digit', hour: '2-digit', minute: '2-digit' }) : 'just now';
};

export default function AnnouncementsAdminPanel({ onSent = null }) {
  const { announcements, sendAnnouncement, deleteAnnouncement } = useApp();
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [type, setType] = useState('info');
  const [busy, setBusy] = useState(false);
  const [flash, setFlash] = useState('');
  const [err, setErr] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!message.trim()) return setErr('Write a message to send to everyone.');
    setBusy(true);
    setErr('');
    setFlash('');
    try {
      await sendAnnouncement({ title, message, type, authorName: 'Organizers' });
      setTitle('');
      setMessage('');
      setFlash('Notification sent to all participants!');
      setTimeout(() => setFlash(''), 4000);
      if (onSent) onSent();
    } catch (e2) {
      setErr(e2?.message || 'Could not send notification.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col gap-5">
      <form onSubmit={handleSubmit} className="box p-4 sm:p-5 bg-white flex flex-col gap-3.5">
        <div className="flex items-center gap-2.5 border-b-2 border-ink pb-2.5">
          <img src={ERASMUS_STICKERS.megaphone} alt="" className="w-6 h-6 object-contain shrink-0" draggable={false} />
          <div className="min-w-0">
            <h3 className="font-extrabold uppercase text-sm sm:text-base leading-tight">
              Send message to all participants
            </h3>
            <p className="font-mono text-[11px] text-mute">
              Everyone online gets an instant popup and badge alert in Notifications.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {TYPES.map(([id, label, activeCls]) => (
            <button
              key={id}
              type="button"
              onClick={() => setType(id)}
              className={`border-2 border-ink rounded-lg px-3 py-1.5 font-mono text-xs font-extrabold uppercase cursor-pointer transition ${
                type === id ? `${activeCls} shadow-b2` : 'bg-paper text-ink'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <label className="flex flex-col gap-1 font-mono text-xs font-bold uppercase">
          Headline (optional)
          <input
            className="input !py-2 text-sm"
            maxLength={100}
            placeholder="e.g. Gathering in 10 minutes!"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
        </label>

        <label className="flex flex-col gap-1 font-mono text-xs font-bold uppercase">
          Message *
          <textarea
            rows={3}
            required
            maxLength={800}
            className="input !py-2.5 text-sm font-sans resize-y"
            placeholder="Write your announcement for all participants…"
            value={message}
            onChange={(e) => { setMessage(e.target.value); setErr(''); }}
          />
        </label>

        {err && <p className="font-mono text-xs font-bold text-hot">{err}</p>}
        {flash && (
          <div className="border-2 border-ink rounded-xl bg-neon px-3.5 py-2 font-mono text-xs font-bold text-ink">
            ✓ {flash}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <span className="font-mono text-[11px] text-mute">{message.length}/800 chars</span>
          <button type="submit" disabled={busy} className="btn bg-sun text-ink text-xs sm:text-sm disabled:opacity-50">
            {busy ? 'Sending…' : '📢 Notify everyone →'}
          </button>
        </div>
      </form>

      <section className="box overflow-hidden bg-white">
        <div className="bg-ink text-white px-4 py-2.5 font-mono text-xs font-bold uppercase flex items-center justify-between">
          <span>Sent announcements ({announcements.length})</span>
        </div>
        <div className="divide-y-2 divide-ink/15">
          {announcements.map((a) => {
            const badgeCls =
              a.type === 'urgent' ? 'bg-hot text-white' : a.type === 'celebration' ? 'bg-neon text-ink' : 'bg-sun text-ink';
            return (
              <div key={a.id} className="p-3.5 flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`tag !text-[10px] ${badgeCls}`}>{a.type === 'urgent' ? 'URGENT' : a.type === 'celebration' ? 'NEWS' : 'INFO'}</span>
                    <b className="text-sm uppercase break-words">{a.title}</b>
                  </div>
                  <p className="text-sm text-ink/90 mt-1 whitespace-pre-line break-words">{a.message}</p>
                  <div className="font-mono text-[11px] text-mute mt-1">{fmtTime(a.createdAt)}</div>
                </div>
                {confirmDeleteId === a.id ? (
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => { deleteAnnouncement(a.id); setConfirmDeleteId(null); }}
                      className="tag bg-hot text-white cursor-pointer"
                    >
                      Delete
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(null)}
                      className="tag bg-white text-ink cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    aria-label="Delete announcement"
                    onClick={() => setConfirmDeleteId(a.id)}
                    className="tag bg-white text-ink hover:bg-hot hover:text-white cursor-pointer shrink-0"
                  >
                    ✕
                  </button>
                )}
              </div>
            );
          })}
          {announcements.length === 0 && (
            <p className="p-4 font-mono text-xs text-mute">No announcements sent yet.</p>
          )}
        </div>
      </section>
    </div>
  );
}
