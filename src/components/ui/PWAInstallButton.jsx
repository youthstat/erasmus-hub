import { useState } from 'react';
import ModalShell from '../modals/ModalShell.jsx';
import { usePWAInstall } from '../../utils/usePWAInstall.js';

export default function PWAInstallButton() {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  const btnCls =
    'btn !px-2 sm:!px-2.5 !py-1.5 h-9 sm:h-10 text-xs bg-[#FFE200] text-ink shrink-0 flex items-center gap-1';

  const DownloadIcon = (
    <svg className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
    </svg>
  );

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        aria-label="Install App"
        title="Install Hub as App"
        className={btnCls}
      >
        {DownloadIcon}
        <span className="hidden md:inline font-extrabold">Install</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          aria-label="Install on iPhone or iPad"
          title="Add to Home Screen"
          className={btnCls}
        >
          {DownloadIcon}
          <span className="hidden md:inline font-extrabold">Install</span>
        </button>

        {showIOSGuide && (
          <ModalShell title="Install App on iOS" maxW="max-w-sm" onClose={() => setShowIOSGuide(false)}>
            <div className="flex flex-col gap-3 text-sm">
              <p className="font-semibold">
                Add <b>Hub for Youth</b> to your iPhone / iPad home screen for quick launch and offline access:
              </p>
              <ol className="list-decimal pl-5 space-y-1.5 text-ink/90">
                <li>
                  Tap the <b>Share</b> icon in the Safari toolbar.
                </li>
                <li>
                  Scroll down and tap <b>Add to Home Screen</b>.
                </li>
                <li>
                  Tap <b>Add</b> in the top-right corner.
                </li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="btn bg-sun text-ink text-xs self-end"
              >
                Got it
              </button>
            </div>
          </ModalShell>
        )}
      </>
    );
  }

  return null;
}
