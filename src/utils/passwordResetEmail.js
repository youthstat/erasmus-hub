import { SITE_BRAND } from '../config/settings.js';
import { SPRITES } from '../components/mascot/sprites.js';

function getPublicBaseUrl() {
  const fallback = SITE_BRAND.publicUrl || 'https://youthstat.github.io/erasmus-hub/';
  if (typeof window === 'undefined') return fallback;
  const host = window.location.hostname || '';
  const isPreviewOrLocal =
    window.location.protocol === 'file:' ||
    host === 'localhost' ||
    host === '127.0.0.1' ||
    host.endsWith('.run.app');
  if (isPreviewOrLocal) return fallback;
  const path = window.location.pathname.endsWith('/')
    ? window.location.pathname
    : window.location.pathname.replace(/\/[^/]*$/, '/');
  return `${window.location.origin}${path}`;
}

export function buildResetActionUrl(query = '') {
  const base = getPublicBaseUrl();
  const q = query ? (query.startsWith('?') ? query : `?${query}`) : '';
  return `${base}${q}#/reset-password`;
}

export function buildRattieResetImageUrl() {
  return `${getPublicBaseUrl()}assets/rattie_password_reset.jpg`;
}

export function buildPasswordResetHtmlEmail({
  userName = '',
  resetUrl = '%LINK%',
  rattieImageUrl = buildRattieResetImageUrl(),
} = {}) {
  const safeName = String(userName || '').replace(/[<>&"]/g, '');
  const greeting = safeName ? `Hi ${safeName},` : 'Hi there,';

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>${SITE_BRAND.name} — Password Reset</title>
</head>
<body style="margin:0;padding:28px 16px;background-color:#F5F2E8;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;color:#141414;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:540px;margin:0 auto;background-color:#FFFFFF;border:3px solid #141414;border-radius:18px;overflow:hidden;">
    <tr>
      <td style="background-color:#141414;padding:16px 24px;">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
          <tr>
            <td style="color:#FFFFFF;font-family:monospace;font-size:14px;font-weight:800;letter-spacing:1.5px;text-transform:uppercase;">
              ${SITE_BRAND.name}
            </td>
            <td align="right" style="color:#FFE600;font-family:monospace;font-size:11px;font-weight:700;text-transform:uppercase;">
              Password Recovery
            </td>
          </tr>
        </table>
      </td>
    </tr>
    <tr>
      <td style="background-color:#FFF7D6;padding:28px 24px;text-align:center;border-bottom:3px solid #141414;">
        <img src="${rattieImageUrl}" alt="Rattie Patty — ${SITE_BRAND.name} Password Reset" width="124" height="124" style="display:block;margin:0 auto 14px;border:3px solid #141414;border-radius:18px;background-color:#FFFFFF;object-fit:contain;" />
        <div style="font-family:monospace;font-size:11px;font-weight:800;letter-spacing:1px;text-transform:uppercase;color:#1D4ED8;">
          From the ${SITE_BRAND.teamSignature}
        </div>
        <h1 style="margin:8px 0 0;font-size:24px;line-height:1.2;font-weight:800;color:#141414;text-transform:uppercase;">
          Reset your password
        </h1>
      </td>
    </tr>
    <tr>
      <td style="padding:26px 24px;font-size:15px;line-height:1.6;color:#2E2B22;">
        <p style="margin:0 0 12px;font-weight:700;">${greeting}</p>
        <p style="margin:0 0 22px;">
          We received a request to reset the password for your <b>${SITE_BRAND.name}</b> account. Click the button below to choose a new password right away:
        </p>
        <table role="presentation" cellspacing="0" cellpadding="0" border="0" align="center" style="margin:0 auto 22px;">
          <tr>
            <td align="center" style="background-color:#00FF7F;border:3px solid #141414;border-radius:12px;">
              <a href="${resetUrl}" style="display:inline-block;padding:13px 28px;font-family:monospace;font-size:14px;font-weight:800;color:#141414;text-decoration:none;text-transform:uppercase;letter-spacing:0.6px;">
                Set New Password →
              </a>
            </td>
          </tr>
        </table>
        <p style="margin:0 0 18px;font-size:12px;color:#635E4E;">
          If the button doesn&apos;t open automatically, copy and paste this link into your browser:<br />
          <a href="${resetUrl}" style="color:#1D4ED8;word-break:break-all;">${resetUrl}</a>
        </p>
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#F7F5EE;border:2px solid #141414;border-radius:12px;">
          <tr>
            <td style="padding:14px 16px;font-size:12px;line-height:1.5;color:#4B4731;">
              <b style="color:#141414;text-transform:uppercase;font-family:monospace;">Need help or didn&apos;t request this?</b><br />
              If you didn&apos;t ask for a password reset, you can safely ignore this email.<br />
              For additional details, please contact the <b>${SITE_BRAND.teamSignature}</b> / developer:
              <a href="mailto:${SITE_BRAND.developerEmail}" style="color:#1D4ED8;font-weight:700;">${SITE_BRAND.developerEmail}</a>
            </td>
          </tr>
        </table>
      </td>
    </tr>
    <tr>
      <td style="padding:14px 24px;background-color:#FAF8F2;border-top:2px solid #E6E1D3;text-align:center;font-family:monospace;font-size:11px;color:#6E6957;">
        Sent with care by Rattie Patty · ${SITE_BRAND.name}
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export async function getRattieEmailBase64() {
  if (typeof document === 'undefined') return '';
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        const size = 240;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, size, size);
        ctx.drawImage(img, 0, 0, size, size);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
        resolve(dataUrl.split(',')[1] || '');
      } catch {
        resolve('');
      }
    };
    img.onerror = () => resolve('');
    img.src = SPRITES.passwordReset.src;
  });
}

export const APPS_SCRIPT_MAILER_SNIPPET = `function doPost(e) {
  var data = JSON.parse(e.postData.contents || '{}');
  if ((data.event === 'password_reset_email' || data.event === 'developer_contact') && data.to && data.htmlBody) {
    var html = data.htmlBody;
    var opts = {
      to: data.to,
      subject: data.subject || '${SITE_BRAND.name} — Password Reset',
      htmlBody: html,
      name: data.teamSignature || '${SITE_BRAND.teamSignature}',
      replyTo: data.developerEmail || '${SITE_BRAND.developerEmail}'
    };
    if (data.rattieBase64) {
      opts.inlineImages = {
        rattie: Utilities.newBlob(Utilities.base64Decode(data.rattieBase64), 'image/jpeg', 'rattie.jpg')
      };
      if (data.rattieImageUrl) {
        opts.htmlBody = html.split(data.rattieImageUrl).join('cid:rattie');
      }
    }
    MailApp.sendEmail(opts);
  }
  return ContentService.createTextOutput('ok');
}`;
