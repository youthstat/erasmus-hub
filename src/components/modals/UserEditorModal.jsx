import { useState } from 'react';
import { useApp } from '../../context/AppContext.jsx';
import { countryOf } from '../../hooks/useGame.js';
import { formatScore } from '../../utils/format.js';
import ModalShell from './ModalShell.jsx';
import ConfirmModal from './ConfirmModal.jsx';

// Admin: add a new participant or edit / rename / set project status / delete an existing one
export default function UserEditorModal({ user }) {
  const { closeModal, saveUser, removeUser } = useApp();
  const initialScore = user?.score === -Infinity || (typeof user?.score === 'number' && user.score <= -1e15)
    ? '-∞'
    : (user?.score ?? 0);
  const [f, setF] = useState({
    name: user?.name || '',
    country: countryOf(user),
    email: user?.email || '',
    fromProject: user ? user.fromProject !== false : true,
    score: String(initialScore),
  });
  const [confirmDelete, setConfirmDelete] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    await saveUser({
      name: f.name.trim(),
      country: f.country.trim(),
      email: f.email.trim(),
      fromProject: Boolean(f.fromProject),
      score: f.score,
    }, user?.id);
    closeModal();
  };

  const performDelete = async () => {
    if (!user) return;
    await removeUser(user.id);
    setConfirmDelete(false);
    closeModal();
  };

  return (
    <ModalShell title={user ? 'Edit / rename participant' : 'Add participant'} onClose={closeModal} maxW="max-w-md">
      <form onSubmit={submit} className="flex flex-col gap-4">
        <label className="flex flex-col gap-1 font-mono text-xs font-bold uppercase">Name (rename) *
          <input className="input" required maxLength={40} value={f.name} onChange={set('name')} />
        </label>
        <label className="flex flex-col gap-1 font-mono text-xs font-bold uppercase">Country *
          <input className="input" required maxLength={30} value={f.country} onChange={set('country')} />
        </label>
        <div className="flex flex-col gap-1.5">
          <span className="font-mono text-xs font-bold uppercase">Project status (admin decides)</span>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setF({ ...f, fromProject: true })}
              className={`border-[3px] border-ink rounded-xl px-3 py-2 font-mono text-xs font-extrabold uppercase cursor-pointer ${
                f.fromProject ? 'bg-neon text-ink shadow-b4' : 'bg-white dark:bg-[#232732] dark:text-fg hover:bg-paper'
              }`}
            >
              ✓ From project
            </button>
            <button
              type="button"
              onClick={() => setF({ ...f, fromProject: false })}
              className={`border-[3px] border-ink rounded-xl px-3 py-2 font-mono text-xs font-extrabold uppercase cursor-pointer ${
                !f.fromProject ? 'bg-sun text-ink shadow-b4' : 'bg-white dark:bg-[#232732] dark:text-fg hover:bg-paper'
              }`}
            >
              Outside project
            </button>
          </div>
        </div>
        <label className="flex flex-col gap-1 font-mono text-xs font-bold uppercase">Email (optional)
          <input className="input" type="email" placeholder="participant@example.com" value={f.email} onChange={set('email')} />
          <span className="font-mono text-[10px] font-normal normal-case text-mute">Optional — participants can register with any email of their choice.</span>
        </label>
        <label className="flex flex-col gap-1 font-mono text-xs font-bold uppercase">Points (enter number or -∞)
          <input className="input" type="text" value={f.score} onChange={set('score')} placeholder="0 or -∞" />
          <span className="font-mono text-[10px] font-normal normal-case text-mute">Current display: {formatScore(user?.score ?? 0)}</span>
        </label>
        <div className="flex flex-wrap justify-between gap-2 pt-3 border-t-2 border-ink dark:border-line">
          <div className="flex gap-2">
            <button type="button" className="btn bg-white dark:bg-[#232732] dark:text-fg" onClick={closeModal}>Cancel</button>
            {user && (
              <button type="button" className="btn bg-hot text-white" onClick={() => setConfirmDelete(true)}>Delete</button>
            )}
          </div>
          <button type="submit" className="btn bg-sun text-ink">{user ? 'Save' : 'Add'}</button>
        </div>
      </form>
      {confirmDelete && user && (
        <ConfirmModal
          title="Delete participant"
          message={`Delete participant "${user.name}" completely?`}
          confirmLabel="Delete"
          zClass="z-[70]"
          onCancel={() => setConfirmDelete(false)}
          onConfirm={performDelete}
        />
      )}
    </ModalShell>
  );
}
