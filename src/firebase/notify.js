import { doc, getDoc } from 'firebase/firestore';
import { db } from './config.js';
import {
  DEFAULT_TELEGRAM_SCREENS,
  HELP_NOTIFY_WEBHOOK_URL,
  TELEGRAM_BOT_TOKEN,
  TELEGRAM_CHAT_ID,
} from '../config/settings.js';

const EVENT_TO_SCREEN = {
  facilitator_help: 'facilitator_help',
  help_ticket: 'help_ticket',
  mission_submission: 'mission_submission',
  missions_queue_overflow: 'mission_submission',
  heist_pending: 'heist_pending',
  secret_deal: 'secret_deal',
  reflection_submitted: 'reflection_submitted',
  password_reset_request: 'password_reset_request',
  admin_digest: 'admin_digest',
  gossips_dump: 'admin_digest',
};

function formatTelegramMessage(payload = {}) {
  if (payload.text) return String(payload.text);
  const title = payload.title || `🔔 Hub for Youth · ${payload.category || 'Alert'}`;
  const lines = [
    payload.category ? `Category: ${payload.category}` : '',
    payload.priority ? `Priority: ${String(payload.priority).toUpperCase()}` : '',
    payload.from ? `From: ${payload.from}` : '',
    payload.location ? `Where: ${payload.location}` : '',
    payload.contact ? `Contact: ${payload.contact}` : '',
    payload.message || '',
  ].filter(Boolean);
  return `${title}\n\n${lines.join('\n')}`.trim();
}

function parseTelegramApiUrl(rawUrl) {
  const s = String(rawUrl || '').trim();
  const match = s.match(/^https:\/\/api\.telegram\.org\/bot([^/?#]+)\/?([^?#]*)(?:\?(.*))?$/i);
  if (!match) return null;
  const botToken = decodeURIComponent(match[1]);
  const params = new URLSearchParams(match[3] || '');
  const chatId = params.get('chat_id') || '';
  return { botToken, chatId };
}

async function resolveTelegramAndWebhook(notifyTarget = '') {
  const opts = typeof notifyTarget === 'object' && notifyTarget !== null
    ? notifyTarget
    : { webhookUrl: notifyTarget };

  let webhookUrl = String(opts.webhookUrl || HELP_NOTIFY_WEBHOOK_URL || '').trim();
  let botToken = String(opts.telegramBotToken || TELEGRAM_BOT_TOKEN || '').trim();
  let chatId = String(opts.telegramChatId || TELEGRAM_CHAT_ID || '').trim();
  let screens = opts.telegramScreens && typeof opts.telegramScreens === 'object'
    ? { ...DEFAULT_TELEGRAM_SCREENS, ...opts.telegramScreens }
    : null;

  if (!webhookUrl || !botToken || !chatId || !screens) {
    try {
      const hubSnap = await getDoc(doc(db, 'settings', 'hub'));
      if (hubSnap.exists()) {
        const d = hubSnap.data() || {};
        if (!webhookUrl && typeof d.notifyWebhookUrl === 'string') {
          webhookUrl = d.notifyWebhookUrl.trim();
        }
        if (!botToken && typeof d.telegramBotToken === 'string') {
          botToken = d.telegramBotToken.trim();
        }
        if (!chatId && typeof d.telegramChatId === 'string') {
          chatId = d.telegramChatId.trim();
        }
        if (!screens) {
          const savedScreens = d.telegramScreens && typeof d.telegramScreens === 'object' ? d.telegramScreens : {};
          screens = { ...DEFAULT_TELEGRAM_SCREENS, ...savedScreens };
        }
      }
    } catch {
      /* ignore fallback read errors */
    }
  }

  // Also support pasting https://api.telegram.org/bot<TOKEN>/sendMessage?chat_id=<ID> in the link field
  const parsedFromUrl = parseTelegramApiUrl(webhookUrl);
  if (parsedFromUrl) {
    if (!botToken && parsedFromUrl.botToken) botToken = parsedFromUrl.botToken;
    if (!chatId && parsedFromUrl.chatId) chatId = parsedFromUrl.chatId;
    webhookUrl = '';
  }

  return {
    webhookUrl,
    botToken,
    chatId,
    screens: screens || { ...DEFAULT_TELEGRAM_SCREENS },
  };
}

/**
 * Sends instant alert directly to Telegram Bot API (works client-side on GitHub Pages with no backend)
 * and/or via a saved HTTPS link (Apps Script / Cloudflare Worker webhook).
 * Respects per-screen toggles configured in Admin -> Telegram.
 */
export async function dispatchAdminAlert(payload, notifyTarget = '') {
  const { webhookUrl, botToken, chatId, screens } = await resolveTelegramAndWebhook(notifyTarget);

  const eventName = String(payload?.event || '').trim();
  const screenKey = EVENT_TO_SCREEN[eventName];
  if (screenKey && screens[screenKey] === false) {
    return false;
  }

  let sent = false;

  if (botToken && chatId) {
    try {
      const res = await fetch(`https://api.telegram.org/bot${encodeURIComponent(botToken)}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: chatId,
          text: formatTelegramMessage(payload),
        }),
      });
      if (res.ok) sent = true;
    } catch {
      /* ignore direct telegram error and allow webhook fallback */
    }
  }

  if (/^https:\/\//i.test(webhookUrl)) {
    try {
      await fetch(webhookUrl, {
        method: 'POST',
        mode: 'no-cors',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify(payload),
      });
      sent = true;
    } catch {
      /* ignore webhook network error */
    }
  }

  return sent;
}

export async function sendTelegramTestDirect({ webhookUrl = '', telegramBotToken = '', telegramChatId = '' } = {}, payload = {}) {
  let cleanUrl = String(webhookUrl || HELP_NOTIFY_WEBHOOK_URL || '').trim();
  let cleanToken = String(telegramBotToken || TELEGRAM_BOT_TOKEN || '').trim();
  let cleanChat = String(telegramChatId || TELEGRAM_CHAT_ID || '').trim();

  const parsedFromUrl = parseTelegramApiUrl(cleanUrl);
  if (parsedFromUrl) {
    if (!cleanToken && parsedFromUrl.botToken) cleanToken = parsedFromUrl.botToken;
    if (!cleanChat && parsedFromUrl.chatId) cleanChat = parsedFromUrl.chatId;
    cleanUrl = '';
  }

  if (cleanToken && cleanChat) {
    const res = await fetch(`https://api.telegram.org/bot${encodeURIComponent(cleanToken)}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: cleanChat,
        text: formatTelegramMessage(payload),
      }),
    });
    const data = await res.json().catch(() => null);
    if (!res.ok || (data && data.ok === false)) {
      throw new Error(data?.description || `Telegram API error (${res.status})`);
    }
    return true;
  }

  if (/^https:\/\//i.test(cleanUrl)) {
    await fetch(cleanUrl, {
      method: 'POST',
      mode: 'no-cors',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(payload),
    });
    return true;
  }

  throw new Error('Add a Telegram connection link or Bot Token + Chat ID first.');
}

/**
 * Calls a Google Apps Script Web App with CORS enabled (`text/plain` avoids OPTIONS preflight)
 * so 401 / login-redirect errors are caught honestly instead of being hidden by `no-cors`.
 */
export async function sendBrandedEmail(payload, webhookUrl) {
  const url = String(webhookUrl || '').trim();
  if (!/^https:\/\//i.test(url)) return { ok: false, reason: 'missing_url' };
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      return { ok: false, status: res.status, reason: res.status === 401 || res.status === 403 ? 'unauthorized' : 'http_error' };
    }
    const text = (await res.text()).trim().toLowerCase();
    if (text.startsWith('<!doctype') || text.includes('accounts.google.com') || text.includes('sorry, unable to open')) {
      return { ok: false, reason: 'unauthorized' };
    }
    return { ok: true, responseText: text };
  } catch {
    return { ok: false, reason: 'blocked_or_unauthorized' };
  }
}
