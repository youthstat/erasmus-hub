import { ADMIN_NOTIFY_EMAIL, HELP_NOTIFY_WEBHOOK_URL } from '../config/settings.js';

/**
 * Sends a non-blocking JSON alert payload to the admin's Google Apps Script Web App URL
 * (which forwards to Telegram and/or Email without exposing any bot token in GitHub Pages).
 */
export async function dispatchAdminAlert(payload, customWebhookUrl = '') {
  const url = String(customWebhookUrl || HELP_NOTIFY_WEBHOOK_URL || '').trim();
  if (!/^https:\/\//i.test(url)) return false;
  try {
    await fetch(url, {
      method: 'POST',
      mode: 'no-cors',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(payload),
    });
    return true;
  } catch {
    return false;
  }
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
