import { SITE_BRAND } from '../config/settings.js';
import { SPRITES } from '../components/mascot/sprites.js';
import { V2_STICKERS } from '../assets/v2_stickers/index.js';

export function getPublicBaseUrl() {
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

export function buildRattieMailImageUrl() {
  return `${getPublicBaseUrl()}assets/rattie_mail_sticker.jpg`;
}

export function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function buildPasswordResetHtmlEmail({
  userName = '',
  resetUrl = '%LINK%',
  rattieImageUrl = buildRattieResetImageUrl(),
} = {}) {
  const safeName = escapeHtml(userName);
  const safeResetUrl = escapeHtml(resetUrl);
  const safeRattieImg = escapeHtml(rattieImageUrl);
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
      <td style="background-color:#FFF7D6;padding:24px 24px;text-align:center;border-bottom:3px solid #141414;">
        <div style="font-family:monospace;font-size:11px;font-weight:800;letter-spacing:1px;text-transform:uppercase;color:#1D4ED8;">
          ${SITE_BRAND.teamSignature}
        </div>
        <h1 style="margin:8px 0 0;font-size:23px;line-height:1.2;font-weight:800;color:#141414;text-transform:uppercase;">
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
              <a href="${safeResetUrl}" style="display:inline-block;padding:13px 28px;font-family:monospace;font-size:14px;font-weight:800;color:#141414;text-decoration:none;text-transform:uppercase;letter-spacing:0.6px;">
                Set New Password →
              </a>
            </td>
          </tr>
        </table>
        <p style="margin:0 0 18px;font-size:12px;color:#635E4E;">
          If the button doesn&apos;t open automatically, copy and paste this link into your browser:<br />
          <a href="${safeResetUrl}" style="color:#1D4ED8;word-break:break-all;">${safeResetUrl}</a>
        </p>
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#F7F5EE;border:2px solid #141414;border-radius:12px;margin:0 0 18px;">
          <tr>
            <td style="padding:14px 16px;font-size:12px;line-height:1.5;color:#4B4731;">
              <b style="color:#141414;text-transform:uppercase;font-family:monospace;">Need help or didn&apos;t request this?</b><br />
              If you didn&apos;t ask for a password reset, you can safely ignore this email.<br />
              For additional details, please contact the <b>${SITE_BRAND.teamSignature}</b>:
              <a href="mailto:${SITE_BRAND.developerEmail}" style="color:#1D4ED8;font-weight:700;">${SITE_BRAND.developerEmail}</a>
            </td>
          </tr>
        </table>
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#FAF8F2;border:2px solid #141414;border-radius:14px;">
          <tr>
            <td style="padding:14px 16px;text-align:center;font-family:monospace;font-size:11px;color:#4B4731;">
              <img src="${safeRattieImg}" alt="Rattie Patty" width="76" height="76" style="display:block;margin:0 auto 8px;border:0;object-fit:contain;" />
              Sent by ${SITE_BRAND.teamSignature} · ${SITE_BRAND.name}
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export function buildRegistrationWelcomePlainText({
  userName = '',
  userEmail = '',
  country = '',
  siteUrl = getPublicBaseUrl(),
} = {}) {
  const name = userName || 'Participant';
  return [
    `Hi ${name},`,
    '',
    `Thank you for registering on ${SITE_BRAND.name}!`,
    country ? `Country: ${country}` : '',
    userEmail ? `Email: ${userEmail}` : '',
    '',
    `Open the hub: ${siteUrl}`,
    '',
    'How to install on your phone:',
    '- iOS (Safari): Open the link in Safari -> tap Share -> Add to Home Screen -> Add.',
    '- Android (Chrome): Open the link in Chrome -> tap menu (⋮) -> Install app / Add to Home Screen.',
    '',
    `Questions? Contact ${SITE_BRAND.developerEmail}`,
  ].filter(Boolean).join('\n');
}

export function buildRegistrationWelcomeHtmlEmail({
  userName = '',
  userEmail = '',
  country = '',
  siteUrl = getPublicBaseUrl(),
  rattieImageUrl = buildRattieMailImageUrl(),
} = {}) {
  const safeName = escapeHtml(userName || 'Participant');
  const safeEmail = escapeHtml(userEmail);
  const safeCountry = escapeHtml(country);
  const safeSiteUrl = escapeHtml(siteUrl);
  const safeRattieImg = escapeHtml(rattieImageUrl);

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>${SITE_BRAND.name} — Registration Confirmed</title>
  <style>
    @keyframes rattieBob {
      0%, 100% { transform: translateY(0px) rotate(0deg); }
      50% { transform: translateY(-4px) rotate(-2deg); }
    }
    .rattie-anim { animation: rattieBob 2.6s ease-in-out infinite; }
  </style>
</head>
<body style="margin:0;padding:28px 14px;background-color:#EEF2FF;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;color:#141414;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:580px;margin:0 auto;background-color:#FFFFFF;border:3px solid #141414;border-radius:20px;overflow:hidden;">
    <tr>
      <td style="background-color:#141414;padding:16px 24px;">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
          <tr>
            <td style="color:#FFFFFF;font-family:monospace;font-size:15px;font-weight:900;letter-spacing:1.4px;text-transform:uppercase;">
              ${SITE_BRAND.name}
            </td>
            <td align="right">
              <span style="display:inline-block;background-color:#00FF7F;color:#141414;font-family:monospace;font-size:10px;font-weight:900;padding:4px 9px;border-radius:6px;text-transform:uppercase;letter-spacing:0.6px;">
                Registered ✓
              </span>
            </td>
          </tr>
        </table>
      </td>
    </tr>
    <tr>
      <td style="background-color:#2E5BFF;padding:28px 24px;text-align:center;border-bottom:3px solid #141414;">
        <div style="display:inline-block;background-color:#FFE600;color:#141414;border:2px solid #141414;border-radius:8px;padding:4px 12px;font-family:monospace;font-size:11px;font-weight:900;letter-spacing:0.9px;text-transform:uppercase;">
          ${SITE_BRAND.teamSignature}
        </div>
        <h1 style="margin:12px 0 6px;font-size:25px;line-height:1.18;font-weight:900;color:#FFFFFF;text-transform:uppercase;letter-spacing:-0.2px;">
          Welcome to ${SITE_BRAND.name}
        </h1>
        <p style="margin:0;font-size:14px;font-weight:600;color:#E2EAFF;">
          Your participant account is ready, ${safeName}.
        </p>
      </td>
    </tr>
    <tr>
      <td style="padding:26px 24px;font-size:15px;line-height:1.6;color:#22242C;">
        <p style="margin:0 0 12px;font-weight:700;">Hi ${safeName},</p>
        <p style="margin:0 0 18px;">
          Thank you for completing your registration on <b>${SITE_BRAND.name}</b>! You now have access to the live schedule, Secret Friend, missions, daily voting, team reflection, and your Mouse Avatar wardrobe.
        </p>

        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#FFF9DC;border:2.5px solid #141414;border-radius:14px;margin:0 0 22px;">
          <tr>
            <td style="padding:14px 16px;font-family:monospace;font-size:12px;line-height:1.65;color:#141414;">
              <div style="font-weight:900;text-transform:uppercase;margin-bottom:4px;color:#1D4ED8;">Your Account Details</div>
              <div><b>Name:</b> ${safeName}</div>
              ${safeCountry ? `<div><b>Country:</b> ${safeCountry}</div>` : ''}
              ${safeEmail ? `<div><b>Email:</b> ${safeEmail}</div>` : ''}
            </td>
          </tr>
        </table>

        <table role="presentation" cellspacing="0" cellpadding="0" border="0" align="center" style="margin:0 auto 14px;">
          <tr>
            <td align="center" style="background-color:#00FF7F;border:3px solid #141414;border-radius:14px;">
              <a href="${safeSiteUrl}" style="display:inline-block;padding:14px 30px;font-family:monospace;font-size:14px;font-weight:900;color:#141414;text-decoration:none;text-transform:uppercase;letter-spacing:0.6px;">
                Open ${SITE_BRAND.name} →
              </a>
            </td>
          </tr>
        </table>
        <p style="margin:0 0 24px;text-align:center;font-size:12px;color:#5B5E6B;">
          Website link:<br />
          <a href="${safeSiteUrl}" style="color:#1D4ED8;font-weight:700;word-break:break-all;">${safeSiteUrl}</a>
        </p>

        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#F5F7FF;border:2.5px solid #141414;border-radius:14px;margin:0 0 20px;">
          <tr>
            <td style="background-color:#141414;color:#FFE600;padding:10px 16px;font-family:monospace;font-size:12px;font-weight:900;text-transform:uppercase;letter-spacing:0.6px;">
              How To Install The App On Your Phone
            </td>
          </tr>
          <tr>
            <td style="padding:14px 16px;font-size:13px;line-height:1.55;color:#1E2230;">
              <div style="margin-bottom:12px;padding-bottom:10px;border-bottom:1.5px solid #D9E0F5;">
                <b style="font-family:monospace;text-transform:uppercase;color:#141414;">iOS System (Safari)</b><br />
                1. Open <a href="${safeSiteUrl}" style="color:#1D4ED8;font-weight:700;">the website link</a> in <b>Safari</b>.<br />
                2. Tap the <b>Share</b> button (square with upward arrow).<br />
                3. Scroll down, tap <b>Add to Home Screen</b>, then tap <b>Add</b>.
              </div>
              <div>
                <b style="font-family:monospace;text-transform:uppercase;color:#141414;">Android (Google Chrome)</b><br />
                1. Open <a href="${safeSiteUrl}" style="color:#1D4ED8;font-weight:700;">the website link</a> in <b>Chrome</b>.<br />
                2. Tap the <b>⋮ menu</b> in the top-right corner (or the install banner).<br />
                3. Tap <b>Install app</b> or <b>Add to Home Screen</b>.
              </div>
            </td>
          </tr>
        </table>

        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#F8F7F2;border:2px solid #141414;border-radius:14px;margin:0 0 18px;">
          <tr>
            <td style="padding:14px 16px;font-size:13px;line-height:1.55;color:#2E2B22;">
              <div style="font-family:monospace;font-size:12px;font-weight:900;text-transform:uppercase;margin-bottom:6px;color:#141414;">
                Quick Tips
              </div>
              <div style="margin-bottom:4px;">• <b>Live Schedule:</b> Session times automatically adjust to the project&apos;s local timezone.</div>
              <div style="margin-bottom:4px;">• <b>Secret Friend:</b> Fill in your profile so your Secret Friend knows your favourites &amp; allergies.</div>
              <div>• <b>Need to update your email?</b> You can edit and confirm your email anytime inside <b>My account</b>.</div>
            </td>
          </tr>
        </table>

        <p style="margin:0 0 18px;font-size:12px;color:#5B5E6B;text-align:center;">
          Need help? Write to
          <a href="mailto:${SITE_BRAND.developerEmail}" style="color:#1D4ED8;font-weight:700;">${SITE_BRAND.developerEmail}</a>.
        </p>

        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#FAF8F2;border:2px solid #141414;border-radius:14px;">
          <tr>
            <td style="padding:16px;text-align:center;font-family:monospace;font-size:11px;color:#4B4731;">
              <img class="rattie-anim" src="${safeRattieImg}" alt="Rattie Patty with letter" width="84" height="84" style="display:block;margin:0 auto 8px;border:0;object-fit:contain;" />
              See you in the Hub! · Rattie Patty · ${SITE_BRAND.name}
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export function buildEmailConfirmationHtmlEmail({
  userName = '',
  targetEmail = '',
  code = '0000',
  rattieImageUrl = buildRattieMailImageUrl(),
} = {}) {
  const safeName = escapeHtml(userName || 'Participant');
  const safeEmail = escapeHtml(targetEmail);
  const safeCode = escapeHtml(code);
  const safeRattieImg = escapeHtml(rattieImageUrl);

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>${SITE_BRAND.name} — Confirm Your Email</title>
</head>
<body style="margin:0;padding:28px 14px;background-color:#EEF2FF;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;color:#141414;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:540px;margin:0 auto;background-color:#FFFFFF;border:3px solid #141414;border-radius:18px;overflow:hidden;">
    <tr>
      <td style="background-color:#141414;padding:16px 24px;">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
          <tr>
            <td style="color:#FFFFFF;font-family:monospace;font-size:14px;font-weight:900;letter-spacing:1.4px;text-transform:uppercase;">
              ${SITE_BRAND.name}
            </td>
            <td align="right" style="color:#FFE600;font-family:monospace;font-size:11px;font-weight:700;text-transform:uppercase;">
              Email Confirmation
            </td>
          </tr>
        </table>
      </td>
    </tr>
    <tr>
      <td style="background-color:#2E5BFF;padding:24px 24px;text-align:center;border-bottom:3px solid #141414;">
        <div style="display:inline-block;background-color:#FFE600;color:#141414;border:2px solid #141414;border-radius:8px;padding:4px 12px;font-family:monospace;font-size:11px;font-weight:900;letter-spacing:0.9px;text-transform:uppercase;">
          ${SITE_BRAND.teamSignature}
        </div>
        <h1 style="margin:10px 0 0;font-size:22px;line-height:1.2;font-weight:900;color:#FFFFFF;text-transform:uppercase;">
          Confirm your email address
        </h1>
      </td>
    </tr>
    <tr>
      <td style="padding:26px 24px;font-size:15px;line-height:1.6;color:#22242C;">
        <p style="margin:0 0 12px;font-weight:700;">Hi ${safeName},</p>
        <p style="margin:0 0 18px;">
          Enter this 4-digit code in <b>My account</b> to confirm <b>${safeEmail}</b> for your <b>${SITE_BRAND.name}</b> profile:
        </p>
        <table role="presentation" cellspacing="0" cellpadding="0" border="0" align="center" style="margin:0 auto 20px;">
          <tr>
            <td align="center" style="background-color:#FFE600;border:3px solid #141414;border-radius:14px;padding:14px 32px;font-family:monospace;font-size:32px;font-weight:900;letter-spacing:10px;color:#141414;">
              ${safeCode}
            </td>
          </tr>
        </table>
        <p style="margin:0 0 18px;font-size:12px;color:#5B5E6B;">
          This code expires in 30 minutes. If you did not request this email change, you can ignore this message.
        </p>
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#FAF8F2;border:2px solid #141414;border-radius:14px;">
          <tr>
            <td style="padding:14px 16px;text-align:center;font-family:monospace;font-size:11px;color:#4B4731;">
              <img src="${safeRattieImg}" alt="Rattie Patty with letter" width="76" height="76" style="display:block;margin:0 auto 8px;border:0;object-fit:contain;" />
              ${SITE_BRAND.teamSignature} · ${SITE_BRAND.name}
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

async function renderImageToJpegBase64(src, bgColor = '#FAF8F2', size = 220) {
  if (typeof document === 'undefined' || !src) return '';
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = bgColor;
        ctx.fillRect(0, 0, size, size);
        const pad = Math.round(size * 0.06);
        const box = size - pad * 2;
        const scale = Math.min(box / (img.naturalWidth || size), box / (img.naturalHeight || size));
        const w = (img.naturalWidth || size) * scale;
        const h = (img.naturalHeight || size) * scale;
        ctx.drawImage(img, (size - w) / 2, (size - h) / 2, w, h);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.88);
        resolve(dataUrl.split(',')[1] || '');
      } catch {
        resolve('');
      }
    };
    img.onerror = () => resolve('');
    img.src = src;
  });
}

export function getRattieEmailBase64() {
  return renderImageToJpegBase64(SPRITES.passwordReset.src, '#FFFFFF', 220);
}

export function getRattieMailStickerBase64() {
  return renderImageToJpegBase64(V2_STICKERS.mouseMail, '#FAF8F2', 220);
}

export function buildSfSwapCodeHtmlEmail({
  partnerName = '',
  requesterName = '',
  code = '0000',
  rattieImageUrl = buildRattieMailImageUrl(),
} = {}) {
  const safePartner = escapeHtml(partnerName);
  const safeRequester = escapeHtml(requesterName || 'Another participant');
  const safeCode = escapeHtml(code);
  const safeRattieImg = escapeHtml(rattieImageUrl);
  const greeting = safePartner ? `Hi ${safePartner},` : 'Hi there,';

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>${SITE_BRAND.name} — Secret Friend Swap Code</title>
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
              Secret Friend Swap
            </td>
          </tr>
        </table>
      </td>
    </tr>
    <tr>
      <td style="background-color:#F3EDFF;padding:24px 24px;text-align:center;border-bottom:3px solid #141414;">
        <div style="font-family:monospace;font-size:11px;font-weight:800;letter-spacing:1px;text-transform:uppercase;color:#1D4ED8;">
          ${SITE_BRAND.teamSignature}
        </div>
        <h1 style="margin:8px 0 0;font-size:22px;line-height:1.2;font-weight:800;color:#141414;text-transform:uppercase;">
          Secret Friend Swap Request
        </h1>
      </td>
    </tr>
    <tr>
      <td style="padding:26px 24px;font-size:15px;line-height:1.6;color:#2E2B22;">
        <p style="margin:0 0 12px;font-weight:700;">${greeting}</p>
        <p style="margin:0 0 18px;">
          <b>${safeRequester}</b> wants to mutually swap Secret Friend assignments with you. If you both agreed to swap, give this 4-digit confirmation code to <b>${safeRequester}</b>:
        </p>
        <table role="presentation" cellspacing="0" cellpadding="0" border="0" align="center" style="margin:0 auto 20px;">
          <tr>
            <td align="center" style="background-color:#FFE600;border:3px solid #141414;border-radius:14px;padding:14px 32px;font-family:monospace;font-size:32px;font-weight:900;letter-spacing:10px;color:#141414;">
              ${safeCode}
            </td>
          </tr>
        </table>
        <p style="margin:0 0 18px;font-size:13px;color:#4B4731;">
          Once <b>${safeRequester}</b> enters this code in the app, your Secret Friends will swap automatically and you will both receive each other&apos;s Secret Friend person. The code expires in 30 minutes.
        </p>
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#F7F5EE;border:2px solid #141414;border-radius:12px;margin:0 0 18px;">
          <tr>
            <td style="padding:14px 16px;font-size:12px;line-height:1.5;color:#4B4731;">
              <b style="color:#141414;text-transform:uppercase;font-family:monospace;">Did not agree to swap?</b><br />
              Do not share this code and simply ignore this email — your current Secret Friend will remain unchanged.
            </td>
          </tr>
        </table>
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#FAF8F2;border:2px solid #141414;border-radius:14px;">
          <tr>
            <td style="padding:14px 16px;text-align:center;font-family:monospace;font-size:11px;color:#4B4731;">
              <img src="${safeRattieImg}" alt="Rattie Patty with letter" width="76" height="76" style="display:block;margin:0 auto 8px;border:0;object-fit:contain;" />
              ${SITE_BRAND.teamSignature} · ${SITE_BRAND.name}
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export const APPS_SCRIPT_MAILER_SNIPPET = `function doPost(e) {
  var data = JSON.parse(e.postData.contents || '{}');
  if ((data.event === 'password_reset_email' || data.event === 'developer_contact' || data.event === 'sf_swap_code' || data.event === 'registration_welcome' || data.event === 'email_confirmation') && data.to && data.htmlBody) {
    var html = data.htmlBody;
    var opts = {
      to: data.to,
      subject: data.subject || '${SITE_BRAND.name}',
      body: data.textBody || 'Open this email in an HTML-compatible mail viewer.',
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
