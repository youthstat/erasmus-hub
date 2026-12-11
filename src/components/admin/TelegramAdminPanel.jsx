import { useEffect, useState } from 'react';
import { useApp } from '../../context/AppContext.jsx';
import { sendTestHelpNotification } from '../../firebase/help.js';
import { DEFAULT_TELEGRAM_SCREENS, TELEGRAM_ALERT_SCREENS } from '../../config/settings.js';
import { V2_STICKERS } from '../../assets/v2_stickers/index.js';

export default function TelegramAdminPanel() {
  const { hubSettings, saveHubSettings, isSuperAdmin } = useApp();

  const [webhookUrl, setWebhookUrl] = useState(() => hubSettings?.notifyWebhookUrl || '');
  const [tgToken, setTgToken] = useState(() => hubSettings?.telegramBotToken || '');
  const [tgChatId, setTgChatId] = useState(() => hubSettings?.telegramChatId || '');
  const [screens, setScreens] = useState(() => ({
    ...DEFAULT_TELEGRAM_SCREENS,
    ...(hubSettings?.telegramScreens || {}),
  }));

  const [connBusy, setConnBusy] = useState(false);
  const [connOk, setConnOk] = useState('');
  const [connErr, setConnErr] = useState('');

  const [screensBusy, setScreensBusy] = useState(false);
  const [screensOk, setScreensOk] = useState('');
  const [screensErr, setScreensErr] = useState('');

  useEffect(() => {
    if (typeof hubSettings?.notifyWebhookUrl === 'string') {
      setWebhookUrl(hubSettings.notifyWebhookUrl);
    }
    if (typeof hubSettings?.telegramBotToken === 'string') {
      setTgToken(hubSettings.telegramBotToken);
    }
    if (typeof hubSettings?.telegramChatId === 'string') {
      setTgChatId(hubSettings.telegramChatId);
    }
    if (hubSettings?.telegramScreens && typeof hubSettings.telegramScreens === 'object') {
      setScreens({ ...DEFAULT_TELEGRAM_SCREENS, ...hubSettings.telegramScreens });
    }
  }, [
    hubSettings?.notifyWebhookUrl,
    hubSettings?.telegramBotToken,
    hubSettings?.telegramChatId,
    hubSettings?.telegramScreens,
  ]);

  const cleanUrl = webhookUrl.trim();
  const cleanToken = tgToken.trim();
  const cleanChat = tgChatId.trim();
  const hasConnection = Boolean(cleanUrl || (cleanToken && cleanChat));

  const enabledCount = TELEGRAM_ALERT_SCREENS.filter((s) => screens[s.id] !== false).length;

  const saveConnection = async (e) => {
    e.preventDefault();
    if (cleanUrl && !/^https:\/\//i.test(cleanUrl)) {
      setConnErr('Connection link must start with https://');
      return;
    }
    setConnBusy(true);
    setConnOk('');
    setConnErr('');
    try {
      await saveHubSettings({
        notifyWebhookUrl: cleanUrl,
        telegramBotToken: cleanToken,
        telegramChatId: cleanChat,
      });
      setConnOk(
        hasConnection
          ? 'Telegram connection saved to database!'
          : 'Telegram connection cleared.',
      );
    } catch (err) {
      setConnErr(err.message || 'Could not save Telegram connection.');
    } finally {
      setConnBusy(false);
    }
  };

  const testConnection = async () => {
    if (cleanUrl && !/^https:\/\//i.test(cleanUrl)) {
      setConnErr('Connection link must start with https://');
      return;
    }
    setConnBusy(true);
    setConnOk('');
    setConnErr('');
    try {
      await sendTestHelpNotification({
        webhookUrl: cleanUrl,
        telegramBotToken: cleanToken,
        telegramChatId: cleanChat,
      });
      setConnOk('Connected! Test notification sent to Telegram.');
    } catch (err) {
      setConnErr(err.message || 'Could not reach Telegram. Check link / token and Chat ID.');
    } finally {
      setConnBusy(false);
    }
  };

  const persistScreens = async (nextScreens, flashText) => {
    setScreens(nextScreens);
    setScreensBusy(true);
    setScreensOk('');
    setScreensErr('');
    try {
      await saveHubSettings({ telegramScreens: nextScreens });
      setScreensOk(flashText || 'Saved to database.');
    } catch (err) {
      setScreensErr(err.message || 'Could not save screen settings.');
    } finally {
      setScreensBusy(false);
    }
  };

  const toggleScreen = (screenId) => {
    const nextVal = screens[screenId] === false;
    const nextScreens = { ...screens, [screenId]: nextVal };
    persistScreens(nextScreens, nextVal ? 'Notification enabled.' : 'Notification muted.');
  };

  const setAllScreens = (enabled) => {
    const nextScreens = Object.fromEntries(
      TELEGRAM_ALERT_SCREENS.map((s) => [s.id, enabled]),
    );
    persistScreens(nextScreens, enabled ? 'All screens enabled.' : 'All screens muted.');
  };

  return (
    <div className="flex flex-col gap-5">
      {/* 1. Connection & Link Configuration */}
      {isSuperAdmin && (
        <section className="box overflow-hidden bg-white dark:bg-[#1B1E26]">
          <div className="bg-[#38BDF8] text-ink border-b-[3px] border-ink px-4 py-3 font-mono font-extrabold uppercase flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-2">
              <img src={V2_STICKERS.uiPlane} alt="" className="w-5 h-5 object-contain shrink-0" draggable={false} />
              <span>Telegram Connection &amp; Link</span>
            </span>
            <span className={`tag !text-[10px] ${hasConnection ? 'bg-neon text-ink' : 'bg-white text-ink'}`}>
              {hasConnection ? 'Connected' : 'Not Connected'}
            </span>
          </div>

          <form onSubmit={saveConnection} className="p-4 bg-paper flex flex-col gap-3.5">
            <p className="text-xs text-ink/85 dark:text-fg/85 leading-relaxed">
              Paste your <b>Telegram Webhook / Relay URL</b> (e.g. Google Apps Script, Cloudflare Worker, or Telegram Bot API URL) <b>and/or</b> your <b>Bot Token + Chat ID</b> below. Everything saves securely to the Firebase database so it works statically on GitHub Pages.
            </p>

            <label className="flex flex-col gap-1 font-mono text-[11px] font-extrabold uppercase">
              <span>Telegram Connection Link / Webhook URL</span>
              <input
                type="url"
                className="input !shadow-none !py-2 text-xs font-mono"
                placeholder="https://script.google.com/macros/s/.../exec  or  https://api.telegram.org/bot.../sendMessage?chat_id=..."
                value={webhookUrl}
                onChange={(e) => { setWebhookUrl(e.target.value); setConnOk(''); setConnErr(''); }}
              />
            </label>

            <div className="grid sm:grid-cols-2 gap-3 pt-1 border-t border-ink/15 dark:border-line/20">
              <label className="flex flex-col gap-1 font-mono text-[11px] font-extrabold uppercase">
                <span>Or Direct Bot Token (@BotFather)</span>
                <input
                  type="text"
                  className="input !shadow-none !py-2 font-mono text-xs"
                  placeholder="123456789:AAH..."
                  value={tgToken}
                  onChange={(e) => { setTgToken(e.target.value); setConnOk(''); setConnErr(''); }}
                />
              </label>
              <label className="flex flex-col gap-1 font-mono text-[11px] font-extrabold uppercase">
                <span>Telegram Chat / Group ID</span>
                <input
                  type="text"
                  className="input !shadow-none !py-2 font-mono text-xs"
                  placeholder="-1001234567890 or 123456789"
                  value={tgChatId}
                  onChange={(e) => { setTgChatId(e.target.value); setConnOk(''); setConnErr(''); }}
                />
              </label>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <button
                type="submit"
                disabled={connBusy}
                className="btn bg-neon text-ink text-xs disabled:opacity-50"
              >
                {connBusy ? 'Saving…' : '💾 Save Connection'}
              </button>
              <button
                type="button"
                disabled={connBusy || !hasConnection}
                onClick={testConnection}
                className="btn bg-sun text-ink text-xs disabled:opacity-50"
              >
                ✈️ Test Connection
              </button>
            </div>

            {connOk && (
              <div className="border-2 border-ink rounded-lg bg-neon text-ink px-3 py-1.5 font-mono text-xs font-bold self-start">
                ✓ {connOk}
              </div>
            )}
            {connErr && (
              <div className="border-2 border-ink rounded-lg bg-hot text-white px-3 py-1.5 font-mono text-xs font-bold self-start">
                {connErr}
              </div>
            )}
          </form>
        </section>
      )}

      {/* 2. Per-Screen Notification Checkboxes */}
      <section className="box overflow-hidden bg-white dark:bg-[#1B1E26]">
        <div className="bg-ink text-white border-b-[3px] border-ink px-4 py-3 font-mono font-extrabold uppercase flex flex-wrap items-center justify-between gap-2">
          <span>
            Choose Screens Sending to Telegram ({enabledCount}/{TELEGRAM_ALERT_SCREENS.length} active)
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={screensBusy}
              onClick={() => setAllScreens(true)}
              className="tag bg-neon text-ink !text-[10px] cursor-pointer"
            >
              Select All
            </button>
            <button
              type="button"
              disabled={screensBusy}
              onClick={() => setAllScreens(false)}
              className="tag bg-white text-ink !text-[10px] cursor-pointer"
            >
              Clear All
            </button>
          </div>
        </div>

        <div className="p-4 bg-paper flex flex-col gap-2.5">
          <p className="text-xs text-mute">
            Tick the screens from which notifications should arrive in Telegram. Unticked screens still work in the Admin Panel, without sending Telegram messages.
          </p>

          <div className="grid sm:grid-cols-2 gap-2.5">
            {TELEGRAM_ALERT_SCREENS.map((item) => {
              const checked = screens[item.id] !== false;
              return (
                <label
                  key={item.id}
                  className={`border-[2.5px] border-ink rounded-xl p-3 flex items-start gap-3 cursor-pointer transition-colors ${
                    checked ? 'bg-white dark:bg-[#232732] shadow-b2' : 'bg-white/55 dark:bg-[#1B1E26]/65 opacity-75'
                  }`}
                >
                  <img
                    src={item.sticker}
                    alt=""
                    draggable={false}
                    className="w-9 h-9 object-contain shrink-0 mt-0.5"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="font-extrabold text-xs sm:text-sm leading-tight text-ink dark:text-fg">
                      {item.label}
                    </div>
                    <div className="font-mono text-[10px] font-bold text-cobalt dark:text-[#7AA2FF] uppercase mt-0.5">
                      {item.screen}
                    </div>
                    <p className="text-[11px] text-mute leading-snug mt-1">
                      {item.description}
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={checked}
                    disabled={screensBusy}
                    onChange={() => toggleScreen(item.id)}
                    aria-label={`Send Telegram alerts from ${item.label}`}
                    className="w-5 h-5 accent-[#2E5BFF] border-2 border-ink rounded cursor-pointer shrink-0 mt-1"
                  />
                </label>
              );
            })}
          </div>

          <div className="flex items-center gap-3 pt-1">
            {screensOk && (
              <span className="tag bg-neon text-ink !text-[11px]">✓ {screensOk}</span>
            )}
            {screensErr && (
              <span className="tag bg-hot text-white !text-[11px]">{screensErr}</span>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
