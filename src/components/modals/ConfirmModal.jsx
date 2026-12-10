import ModalShell from './ModalShell.jsx';

export default function ConfirmModal({
  title = 'Confirm action',
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  danger = true,
  busy = false,
  zClass = 'z-[70]',
  onConfirm,
  onCancel,
}) {
  return (
    <ModalShell title={title} onClose={() => !busy && onCancel?.()} maxW="max-w-md" zClass={zClass}>
      <div className="flex flex-col gap-4">
        <p className="text-sm font-medium text-ink dark:text-fg leading-relaxed whitespace-pre-line">{message}</p>
        <div className="flex flex-wrap justify-end gap-2.5 pt-2 border-t-2 border-ink/15 dark:border-line/35">
          <button
            type="button"
            disabled={busy}
            onClick={onCancel}
            className="btn bg-white dark:bg-[#232732] text-ink dark:text-fg !px-3.5 !py-1.5 text-xs disabled:opacity-50"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={onConfirm}
            className={`btn !px-3.5 !py-1.5 text-xs disabled:opacity-50 ${
              danger ? 'bg-hot text-white' : 'bg-neon text-ink'
            }`}
          >
            {busy ? 'Working…' : confirmLabel}
          </button>
        </div>
      </div>
    </ModalShell>
  );
}
