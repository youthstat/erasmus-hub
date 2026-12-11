import { useEffect, useState } from 'react';
import ModalShell from '../modals/ModalShell.jsx';
import { usePWAInstall } from '../../utils/usePWAInstall.js';
import { SITE_BRAND } from '../../config/settings.js';
import { V2_STICKERS } from '../../assets/v2_stickers/index.js';
import androidSticker from '../../assets/pwa_stickers/android.webp';
import appleSticker from '../../assets/pwa_stickers/apple.webp';
import chromeSticker from '../../assets/pwa_stickers/chrome.webp';
import safariSticker from '../../assets/pwa_stickers/safari.webp';

const APP_URL = SITE_BRAND.publicUrl || 'https://youthstat.github.io/erasmus-hub/';

export const ENGLISH_PWA_INSTALL_GUIDE = `📱 HOW TO INSTALL "HUB FOR YOUTH" AS AN APP ON YOUR PHONE

Official link: ${APP_URL}

──────────────────────────
🤖 ANDROID (Google Chrome)
──────────────────────────
1. Open ${APP_URL} directly in Google Chrome (if you opened it inside another app's built-in browser, tap ⋮ → "Open in Chrome" first).
2. Tap the yellow ↓ Install button at the top bar of the site (or tap Chrome's ⋮ menu in the top-right corner).
3. Tap "Install app" or "Add to Home screen".
4. Tap "Install" to confirm — the Hub Youth icon will appear on your Home Screen and work even on weak Wi-Fi!

──────────────────────────
🍎 iOS (Safari)
──────────────────────────
1. Open ${APP_URL} directly in Safari (Apple requires Safari — not Chrome or another app's built-in browser).
2. Tap the Share icon (square with an upward arrow ↑) at the bottom of Safari.
3. Scroll down and tap "Add to Home Screen".
4. Tap "Add" in the top-right corner — the Hub Youth icon will appear on your Home Screen!`;

function DownloadArrowIcon({ className = 'w-4 h-4' }) {
  return (
    <svg className={className} fill="none" stroke="currentColor" strokeWidth="2.6" viewBox="0 0 24 24" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" d="M4 16v1.5A2.5 2.5 0 006.5 20h11a2.5 2.5 0 002.5-2.5V16m-4-4.5L12 15.5m0 0l-4-4m4 4V4" />
    </svg>
  );
}

function SafariShareIcon({ className = 'w-5 h-5' }) {
  return (
    <svg className={className} fill="none" stroke="currentColor" strokeWidth="2.2" viewBox="0 0 24 24" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 3v12m0-12l-4 4m4-4l4 4M5 12v7a2 2 0 002 2h10a2 2 0 002-2v-7" />
    </svg>
  );
}

function PlusSquareIcon({ className = 'w-5 h-5' }) {
  return (
    <svg className={className} fill="none" stroke="currentColor" strokeWidth="2.2" viewBox="0 0 24 24" aria-hidden="true">
      <rect x="3" y="3" width="18" height="18" rx="3" />
      <path strokeLinecap="round" d="M12 8v8m-4-4h8" />
    </svg>
  );
}

export default function PWAInstallButton() {
  const { isInstallable, isInstalled, isIOS, isInAppBrowser, install } = usePWAInstall();
  const [open, setOpen] = useState(false);
  const [platform, setPlatform] = useState(() => (isIOS ? 'ios' : 'android'));
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedGuide, setCopiedGuide] = useState(false);
  const [installMsg, setInstallMsg] = useState('');
  const [installing, setInstalling] = useState(false);

  useEffect(() => {
    if (isIOS) setPlatform('ios');
  }, [isIOS]);

  if (isInstalled) return null;

  const appIconSrc = `${import.meta.env.BASE_URL}pwa-192x192.png`;

  const handleCopy = async (text, setter) => {
    try {
      await navigator.clipboard.writeText(text);
      setter(true);
      setTimeout(() => setter(false), 2200);
    } catch {
      /* clipboard fallback ignored */
    }
  };

  const handleNativeInstall = async () => {
    setInstalling(true);
    setInstallMsg('');
    try {
      const ok = await install();
      if (ok) {
        setOpen(false);
      } else {
        setInstallMsg('If the popup was dismissed, you can follow the 3 Chrome steps below anytime.');
      }
    } catch {
      setInstallMsg('Use Chrome ⋮ menu → "Install app" below.');
    } finally {
      setInstalling(false);
    }
  };

  const androidSteps = [
    {
      n: '01',
      title: 'Open in Google Chrome',
      text: 'Open the Hub link directly in Google Chrome (not inside another app’s built-in browser).',
      visual: (
        <img
          src={chromeSticker}
          alt="Google Chrome"
          className="w-9 h-9 object-contain shrink-0 drop-shadow-[0_1.5px_0_rgba(17,17,17,0.2)]"
          draggable={false}
        />
      ),
    },
    {
      n: '02',
      title: 'Tap ↓ Install or ⋮ Menu',
      text: 'Tap the yellow ↓ arrow button at the top bar, or tap Chrome’s ⋮ menu → "Install app" / "Add to Home screen".',
      visual: (
        <span className="w-9 h-9 rounded-lg border-2 border-ink bg-[#FFE200] text-ink flex items-center justify-center shadow-b2 shrink-0">
          <DownloadArrowIcon className="w-5 h-5" />
        </span>
      ),
    },
    {
      n: '03',
      title: 'Confirm "Install"',
      text: 'Tap Install. Hub Youth appears on your Home Screen and stays fast even on weak Wi-Fi!',
      visual: (
        <img src={appIconSrc} alt="Hub Youth icon" className="w-9 h-9 rounded-lg border-2 border-ink object-cover shrink-0" draggable={false} />
      ),
    },
  ];

  const iosSteps = [
    {
      n: '01',
      title: 'Open in Safari',
      text: 'Open the Hub link in Safari (iOS requires Safari — Chrome or in-app browsers do not show this option).',
      visual: (
        <img
          src={safariSticker}
          alt="Safari"
          className="w-9 h-9 object-contain shrink-0 drop-shadow-[0_1.5px_0_rgba(17,17,17,0.2)]"
          draggable={false}
        />
      ),
    },
    {
      n: '02',
      title: 'Tap Share (Square + ↑)',
      text: 'Tap the Share icon at the bottom toolbar of Safari (top-right on iPad).',
      visual: (
        <span className="w-9 h-9 rounded-lg border-2 border-ink bg-white text-cobalt flex items-center justify-center shadow-b2 shrink-0">
          <SafariShareIcon className="w-5 h-5" />
        </span>
      ),
    },
    {
      n: '03',
      title: 'Tap "Add to Home Screen"',
      text: 'Scroll down the share sheet, tap "Add to Home Screen", then tap "Add" in the top-right corner.',
      visual: (
        <span className="w-9 h-9 rounded-lg border-2 border-ink bg-neon text-ink flex items-center justify-center shadow-b2 shrink-0">
          <PlusSquareIcon className="w-5 h-5" />
        </span>
      ),
    },
  ];

  const steps = platform === 'ios' ? iosSteps : androidSteps;

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setInstallMsg('');
          setOpen(true);
        }}
        aria-label="Download Hub as App (Install Guide)"
        title="Download App (Android & iOS)"
        className="btn !px-2 sm:!px-2.5 !py-1.5 h-9 sm:h-10 text-xs bg-[#FFE200] text-ink shrink-0 flex items-center gap-1"
      >
        <DownloadArrowIcon className="w-4 h-4 shrink-0" />
        <span className="hidden md:inline font-extrabold">App</span>
      </button>

      {open && (
        <ModalShell title="Download Hub as App" maxW="max-w-lg" onClose={() => setOpen(false)}>
          <div className="flex flex-col gap-3.5 sm:gap-4">
            {/* Visual Hero: Cobalt Blue Banner with White Text + App Icon + Mouse Sticker */}
            <div className="border-[2.5px] border-ink rounded-2xl bg-cobalt text-white p-3.5 sm:p-4 flex items-center gap-3.5 shadow-b4">
              <div className="relative shrink-0">
                <img
                  src={appIconSrc}
                  alt="Hub Youth App Icon"
                  className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl border-[2.5px] border-ink bg-[#FFE600] object-cover shadow-b2"
                  draggable={false}
                />
                <span className="absolute -bottom-1.5 -right-1.5 w-7 h-7 rounded-lg border-2 border-ink bg-neon text-ink flex items-center justify-center shadow-[1.5px_1.5px_0_#111]">
                  <DownloadArrowIcon className="w-4 h-4" />
                </span>
              </div>
              <div className="min-w-0 flex-1">
                <h3 className="text-base sm:text-lg font-extrabold uppercase leading-tight text-white">
                  Install Hub for Youth
                </h3>
                <p className="text-[11px] sm:text-xs font-semibold text-white/90 leading-snug mt-0.5">
                  Add it to your phone like a real app — faster loading and works on weak Wi-Fi!
                </p>
              </div>
              <img
                src={V2_STICKERS.mouseThumbsup}
                alt=""
                className="hidden sm:block w-14 h-14 object-contain shrink-0 drop-shadow-[0_2px_0_rgba(17,17,17,0.2)]"
                draggable={false}
              />
            </div>

            {/* Official URL Bar with Copy */}
            <div className="border-2 border-ink dark:border-line rounded-xl bg-paper p-2.5 sm:p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="font-mono text-[10px] font-extrabold uppercase text-mute">Official Hub Link</div>
                <a
                  href={APP_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-mono text-[11px] sm:text-xs font-bold text-cobalt dark:text-[#7AA2FF] underline break-all"
                >
                  {APP_URL}
                </a>
              </div>
              <button
                type="button"
                onClick={() => handleCopy(APP_URL, setCopiedLink)}
                className={`btn !px-3 !py-1.5 min-h-[40px] text-[11px] shrink-0 ${
                  copiedLink ? 'bg-neon text-ink' : 'bg-white dark:bg-[#232732] text-ink dark:text-fg'
                }`}
              >
                {copiedLink ? '✓ Copied Link' : 'Copy Link'}
              </button>
            </div>

            {isInAppBrowser && (
              <div className="border-2 border-ink rounded-xl bg-[#FFF3B0] px-3 py-2 text-xs font-semibold text-ink">
                <b>Tip:</b> You are inside an in-app browser. Tap the menu button and choose <b>Open in Chrome</b> (Android) or <b>Open in Safari</b> (iOS) before installing.
              </div>
            )}

            {/* Two Platform Windows Selector: Android | iOS */}
            <div className="grid grid-cols-2 gap-2" role="tablist" aria-label="Choose your phone system">
              <button
                type="button"
                role="tab"
                aria-selected={platform === 'android'}
                onClick={() => setPlatform('android')}
                className={`border-[2.5px] border-ink rounded-xl px-3 py-2.5 min-h-[44px] font-mono text-xs font-extrabold uppercase flex items-center justify-center gap-2 transition cursor-pointer ${
                  platform === 'android'
                    ? 'bg-neon text-ink shadow-b4 -translate-y-0.5'
                    : 'bg-white dark:bg-[#232732] text-ink/80 dark:text-fg/85 hover:bg-paper'
                }`}
              >
                <img src={androidSticker} alt="" className="w-6 h-6 object-contain shrink-0" draggable={false} />
                <span>Android</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={platform === 'ios'}
                onClick={() => setPlatform('ios')}
                className={`border-[2.5px] border-ink rounded-xl px-3 py-2.5 min-h-[44px] font-mono text-xs font-extrabold uppercase flex items-center justify-center gap-2 transition cursor-pointer ${
                  platform === 'ios'
                    ? 'bg-[#FFE200] text-ink shadow-b4 -translate-y-0.5'
                    : 'bg-white dark:bg-[#232732] text-ink/80 dark:text-fg/85 hover:bg-paper'
                }`}
              >
                <img src={appleSticker} alt="" className="w-6 h-6 object-contain shrink-0" draggable={false} />
                <span>iOS</span>
              </button>
            </div>

            {/* Active Platform Instructions Panel */}
            <div
              role="tabpanel"
              className={`border-[2.5px] border-ink dark:border-line rounded-2xl p-3 sm:p-4 flex flex-col gap-3 ${
                platform === 'ios' ? 'bg-[#FFFDF2] dark:bg-[#232732]' : 'bg-[#F3FFF7] dark:bg-[#1E2623]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[11px] font-extrabold uppercase text-ink dark:text-fg">
                  {platform === 'ios' ? 'Safari on iOS Instructions' : 'Google Chrome on Android'}
                </span>
                <span className="font-mono text-[10px] font-bold uppercase px-2 py-0.5 rounded border border-ink dark:border-line bg-white dark:bg-[#1B1E26] text-ink dark:text-fg">
                  {platform === 'ios' ? 'Safari Required' : 'Chrome Browser'}
                </span>
              </div>

              {/* 1-Tap Native Install CTA when ready on Android / Desktop */}
              {platform === 'android' && isInstallable && (
                <div className="border-2 border-ink dark:border-line rounded-xl bg-white dark:bg-[#1B1E26] p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 shadow-b2">
                  <div className="text-xs font-bold text-ink dark:text-fg">
                    Your browser is ready for 1-tap installation!
                  </div>
                  <button
                    type="button"
                    disabled={installing}
                    onClick={handleNativeInstall}
                    className="btn bg-neon text-ink !px-3.5 !py-2 min-h-[44px] text-xs shrink-0"
                  >
                    <DownloadArrowIcon className="w-4 h-4 shrink-0" />
                    <span>{installing ? 'Opening…' : 'Install App Now'}</span>
                  </button>
                </div>
              )}

              {installMsg && (
                <p className="font-mono text-[11px] font-bold text-cobalt dark:text-[#7AA2FF]">{installMsg}</p>
              )}

              <div className="flex flex-col gap-2.5">
                {steps.map((s) => (
                  <div
                    key={s.n}
                    className="border-2 border-ink dark:border-line rounded-xl bg-white dark:bg-[#1B1E26] p-2.5 sm:p-3 flex items-center gap-3 shadow-b2"
                  >
                    {s.visual}
                    <div className="min-w-0 flex-1">
                      <div className="font-mono text-[10px] font-extrabold uppercase text-cobalt dark:text-[#7AA2FF]">
                        Step {s.n}
                      </div>
                      <div className="text-xs sm:text-sm font-extrabold text-ink dark:text-fg leading-tight">
                        {s.title}
                      </div>
                      <p className="text-[11px] sm:text-xs font-medium text-ink/85 dark:text-mute leading-snug mt-0.5">
                        {s.text}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Footer Actions: Copy Full English Guide + Close */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t-2 border-ink/15 dark:border-line/35">
              <button
                type="button"
                onClick={() => handleCopy(ENGLISH_PWA_INSTALL_GUIDE, setCopiedGuide)}
                className={`btn !px-3 !py-2 min-h-[44px] text-[11px] ${
                  copiedGuide ? 'bg-neon text-ink' : 'bg-white dark:bg-[#232732] text-ink dark:text-fg'
                }`}
              >
                {copiedGuide ? '✓ English Guide Copied' : 'Copy English Guide'}
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="btn bg-ink dark:bg-[#FFE600] text-[#FFE600] dark:text-ink !px-4 !py-2 min-h-[44px] text-xs"
              >
                Got it
              </button>
            </div>
          </div>
        </ModalShell>
      )}
    </>
  );
}
