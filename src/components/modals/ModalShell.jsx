export default function ModalShell({ title, onClose, children, maxW = 'max-w-2xl', zClass = 'z-50' }) {
  return (
    <div
      className={`fixed inset-0 ${zClass} flex items-start sm:items-center justify-center p-2.5 sm:p-4 bg-black/60 backdrop-blur-[3px] overflow-y-auto`}
      onClick={onClose}
    >
      <div
        className={`my-auto w-full ${maxW} bg-white dark:bg-[#1B1E26] text-ink dark:text-fg border-[3px] sm:border-4 border-ink dark:border-line rounded-2xl sm:rounded-[20px] shadow-b6 sm:shadow-[8px_8px_0_#111] dark:sm:shadow-[8px_8px_0_#050608] overflow-hidden`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="bg-[#FFE200] text-ink px-3 py-2 sm:px-4 sm:py-2.5 border-b-[2.5px] sm:border-b-[3px] border-ink dark:border-line flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
            <span className="inline-block w-2.5 h-2.5 sm:w-3 sm:h-3 bg-ink shrink-0" />
            <span className="font-mono font-extrabold text-xs sm:text-sm tracking-wider uppercase truncate">{title}</span>
          </div>
          <button
            onClick={onClose}
            aria-label="Close"
            className="w-6 h-6 sm:w-7 sm:h-7 shrink-0 bg-[#FF4766] border-2 border-ink rounded-md text-white font-black text-xs sm:text-sm flex items-center justify-center shadow-b2 active:translate-x-[1px] active:translate-y-[1px] active:shadow-none cursor-pointer"
          >
            ✕
          </button>
        </div>
        <div className="p-3 sm:p-5 md:p-7 flex flex-col gap-3 sm:gap-5 max-h-[85vh] overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}
