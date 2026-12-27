// backend/src/services/email/emailTemplates.js
// Professional HTML & plain-text email templates for ClothMart transactional notifications.
// Uses centralized production URL configuration so outgoing emails never leak localhost URLs
// and always display the publicly accessible HTTPS ClothMart logo.

const DEFAULT_PRODUCTION_FRONTEND_URL = 'https://clothmart.app';
const DEFAULT_PRODUCTION_LOGO_URL = 'https://www.clothmart.app/clothmart-logo.png';

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function isLocalhostUrl(url) {
  if (!url) return true;
  try {
    const parsed = new URL(url);
    return /^(localhost|127\.0\.0\.1|0\.0\.0\.0)$/i.test(parsed.hostname);
  } catch {
    return true;
  }
}

function isValidHttpUrl(url) {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function normalizeUrl(value) {
  return typeof value === 'string' ? value.trim().replace(/\/+$/, '') : '';
}

/**
 * Centralized email URL configuration.
 * - Uses FRONTEND_URL (preferred) or the first valid non-localhost origin from CLIENT_URL.
 * - Always resolves to https://clothmart.app when unset or accidentally pointing to localhost.
 * - Uses EMAIL_LOGO_URL (if non-localhost HTTPS) or https://www.clothmart.app/clothmart-logo.png
 *   (verified 200 OK image/jpeg with zero redirects for reliable Gmail/Outlook/mobile rendering).
 */
export function getEmailConfig() {
  const isProd = process.env.NODE_ENV === 'production' || Boolean(process.env.VERCEL);

  const candidates = [
    normalizeUrl(process.env.FRONTEND_URL),
    ...String(process.env.CLIENT_URL || '')
      .split(',')
      .map(normalizeUrl),
  ].filter(Boolean);

  // Prefer the first valid non-localhost HTTPS/HTTP origin
  let frontendUrl = candidates.find((u) => isValidHttpUrl(u) && !isLocalhostUrl(u));

  if (!frontendUrl) {
    // Allow explicit non-prod override only if explicitly configured, never for outgoing customer emails by default
    const rawFrontend = normalizeUrl(process.env.FRONTEND_URL);
    if (!isProd && isValidHttpUrl(rawFrontend) && process.env.ALLOW_LOCALHOST_EMAIL_LINKS === 'true') {
      frontendUrl = rawFrontend;
    } else {
      frontendUrl = DEFAULT_PRODUCTION_FRONTEND_URL;
    }
  }

  // Upgrade http://clothmart.app -> https://clothmart.app
  if (frontendUrl.startsWith('http://') && /clothmart\.app$/i.test(new URL(frontendUrl).hostname)) {
    frontendUrl = frontendUrl.replace(/^http:\/\//i, 'https://');
  }

  const configuredLogo = normalizeUrl(process.env.EMAIL_LOGO_URL);
  const logoUrl =
    isValidHttpUrl(configuredLogo) &&
    configuredLogo.startsWith('https://') &&
    !isLocalhostUrl(configuredLogo)
      ? configuredLogo
      : DEFAULT_PRODUCTION_LOGO_URL;

  const supportEmail =
    (process.env.SUPPORT_EMAIL || '').trim() ||
    (process.env.EMAIL_FROM || '').replace(/^.*<([^>]+)>.*$/, '$1').trim() ||
    'clothmartshopping@gmail.com';

  return {
    frontendUrl,
    clientUrl: frontendUrl,
    logoUrl,
    supportEmail,
  };
}

function wrapLayout({ title, preheader, bodyHtml }) {
  const { frontendUrl, logoUrl, supportEmail } = getEmailConfig();
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(title)}</title>
</head>
<body style="margin:0;padding:0;background-color:#f8f9fb;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#1f2937;">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;mso-hide:all;">${escapeHtml(preheader)}</div>
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#f8f9fb;padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:580px;background-color:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #e5e7eb;">
          <tr>
            <td align="center" style="background-color:#9d174d;background:linear-gradient(135deg,#1e4f91 0%,#9d174d 60%,#ea6a1a 100%);padding:26px 32px;text-align:center;">
              <a href="${escapeHtml(frontendUrl)}" target="_blank" rel="noopener noreferrer" style="display:inline-block;text-decoration:none;margin-bottom:8px;">
                <img src="${escapeHtml(logoUrl)}" alt="ClothMart Logo" width="112" style="display:block;width:112px;max-width:112px;height:auto;margin:0 auto;border:0;outline:none;text-decoration:none;font-size:18px;font-weight:800;color:#ffffff;" />
              </a>
              <div style="font-size:12px;color:#fce7f3;margin-top:2px;letter-spacing:0.6px;text-transform:uppercase;font-weight:600;">Bangladesh's Premier Apparel Marketplace</div>
            </td>
          </tr>
          <tr>
            <td style="padding:32px;">
              ${bodyHtml}
            </td>
          </tr>
          <tr>
            <td style="background-color:#f9fafb;padding:20px 32px;border-top:1px solid #e5e7eb;font-size:12px;color:#6b7280;line-height:1.6;text-align:center;">
              <div><strong>ClothMart Customer Support</strong></div>
              <div>Website: <a href="${escapeHtml(frontendUrl)}" target="_blank" rel="noopener noreferrer" style="color:#be185d;text-decoration:none;font-weight:600;">${escapeHtml(frontendUrl)}</a> &nbsp;&middot;&nbsp; Support: <a href="mailto:${escapeHtml(supportEmail)}" style="color:#be185d;text-decoration:none;">${escapeHtml(supportEmail)}</a></div>
              <div style="margin-top:6px;color:#9ca3af;">&copy; ${new Date().getFullYear()} ClothMart. All rights reserved.</div>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export function buildWelcomeEmail({ name }) {
  const { frontendUrl, supportEmail } = getEmailConfig();
  const safeName = escapeHtml(name || 'Valued Customer');
  const loginUrl = `${frontendUrl}/login`;
  const trackOrderUrl = `${frontendUrl}/track-order`;

  const html = wrapLayout({
    title: 'Welcome to ClothMart',
    preheader: 'Your ClothMart account registration is complete. Visit our store to start shopping.',
    bodyHtml: `
      <h1 style="margin:0 0 12px;font-size:22px;font-weight:700;color:#111827;">Welcome to ClothMart, ${safeName}!</h1>
      <p style="margin:0 0 16px;font-size:15px;line-height:1.6;color:#374151;">
        Your ClothMart account has been created successfully. You can now browse our latest retail collections, track your orders, and manage your wishlist anytime.
      </p>
      <div style="background-color:#fdf2f8;border:1px solid #fbcfe8;border-radius:12px;padding:16px;margin:20px 0;">
        <div style="font-size:13px;font-weight:700;color:#9d174d;margin-bottom:4px;">Registration Confirmed</div>
        <div style="font-size:13px;color:#4b5563;">Account Holder: <strong>${safeName}</strong></div>
      </div>
      <table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin:26px auto;text-align:center;">
        <tr>
          <td align="center" style="border-radius:10px;background-color:#be185d;">
            <a href="${escapeHtml(frontendUrl)}" target="_blank" rel="noopener noreferrer" style="display:inline-block;background-color:#be185d;color:#ffffff;font-size:14px;font-weight:700;text-decoration:none;padding:13px 30px;border-radius:10px;">
              Visit Our Store
            </a>
          </td>
        </tr>
      </table>
      <p style="margin:0 0 12px;text-align:center;font-size:13px;color:#4b5563;">
        Already ready to shop? <a href="${escapeHtml(loginUrl)}" target="_blank" rel="noopener noreferrer" style="color:#be185d;font-weight:700;text-decoration:none;">Login Now</a> &nbsp;&middot;&nbsp; <a href="${escapeHtml(trackOrderUrl)}" target="_blank" rel="noopener noreferrer" style="color:#be185d;font-weight:600;text-decoration:none;">Track Order</a>
      </p>
      <p style="margin:0;font-size:13px;line-height:1.6;color:#6b7280;">
        If you need any assistance, reach out to our support team at <a href="mailto:${escapeHtml(supportEmail)}" style="color:#be185d;text-decoration:none;">${escapeHtml(supportEmail)}</a>.
      </p>
    `,
  });

  const text = [
    `Welcome to ClothMart, ${name || 'Valued Customer'}!`,
    '',
    'Your ClothMart account registration was successful.',
    `Visit Our Store: ${frontendUrl}`,
    `Login Now: ${loginUrl}`,
    `Track Order: ${trackOrderUrl}`,
    `Support: ${supportEmail}`,
  ].join('\n');

  return { subject: 'Welcome to ClothMart — Registration Successful', html, text };
}

export function buildPasswordResetOtpEmail({ name, otp, expiresMinutes = 5 }) {
  const { frontendUrl } = getEmailConfig();
  const safeName = escapeHtml(name || 'Customer');
  const safeOtp = escapeHtml(otp);
  const resetPageUrl = `${frontendUrl}/forgot-password`;

  const html = wrapLayout({
    title: 'Password Reset Request — ClothMart',
    preheader: `Your ClothMart password reset OTP is ${otp}. Valid for ${expiresMinutes} minutes.`,
    bodyHtml: `
      <h1 style="margin:0 0 12px;font-size:22px;font-weight:700;color:#111827;">Password Reset Request</h1>
      <p style="margin:0 0 16px;font-size:15px;line-height:1.6;color:#374151;">
        Hi ${safeName}, we received a request to reset the password for your ClothMart account. Use the 6-digit verification code below to continue:
      </p>
      <div style="background-color:#f3f4f6;border:1px solid #d1d5db;border-radius:12px;padding:20px;text-align:center;margin:22px 0;">
        <div style="font-size:11px;font-weight:700;letter-spacing:1.2px;text-transform:uppercase;color:#6b7280;margin-bottom:8px;">One-Time Verification Code</div>
        <div style="font-size:32px;font-weight:800;letter-spacing:8px;color:#cc0c1d;font-family:'Courier New',Courier,monospace;">${safeOtp}</div>
        <div style="font-size:12px;color:#4b5563;margin-top:8px;">This code expires in <strong>${expiresMinutes} minutes</strong>.</div>
      </div>
      <div style="background-color:#fffbeb;border:1px solid #fde68a;border-radius:10px;padding:12px 16px;font-size:13px;color:#92400e;line-height:1.5;">
        <strong>Security Notice:</strong> Never share this OTP with anyone. If you did not request a password reset, you can safely ignore this email&mdash;your account remains secure.
      </div>
      <p style="margin:18px 0 0;font-size:12px;color:#6b7280;text-align:center;">
        Reset page: <a href="${escapeHtml(resetPageUrl)}" target="_blank" rel="noopener noreferrer" style="color:#be185d;text-decoration:none;">${escapeHtml(resetPageUrl)}</a>
      </p>
    `,
  });

  const text = [
    'ClothMart — Password Reset Request',
    '',
    `Hi ${name || 'Customer'},`,
    `Your 6-digit password reset OTP is: ${otp}`,
    `This OTP expires in ${expiresMinutes} minutes.`,
    `Reset page: ${resetPageUrl}`,
    '',
    'If you did not request a password reset, please ignore this email.',
  ].join('\n');

  return { subject: 'ClothMart Password Reset OTP Code', html, text };
}

export function buildPasswordChangedEmail({ name }) {
  const { frontendUrl, supportEmail } = getEmailConfig();
  const safeName = escapeHtml(name || 'Customer');
  const loginUrl = `${frontendUrl}/login`;

  const html = wrapLayout({
    title: 'Password Changed Successfully — ClothMart',
    preheader: 'Your ClothMart account password has been updated.',
    bodyHtml: `
      <h1 style="margin:0 0 12px;font-size:22px;font-weight:700;color:#111827;">Password Changed Successfully</h1>
      <p style="margin:0 0 16px;font-size:15px;line-height:1.6;color:#374151;">
        Hi ${safeName}, this is a confirmation that the password for your ClothMart account was successfully updated on ${escapeHtml(new Date().toUTCString())}.
      </p>
      <table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin:24px auto;text-align:center;">
        <tr>
          <td align="center" style="border-radius:10px;background-color:#be185d;">
            <a href="${escapeHtml(loginUrl)}" target="_blank" rel="noopener noreferrer" style="display:inline-block;background-color:#be185d;color:#ffffff;font-size:14px;font-weight:700;text-decoration:none;padding:12px 28px;border-radius:10px;">
              Sign In to ClothMart
            </a>
          </td>
        </tr>
      </table>
      <p style="margin:0;font-size:13px;line-height:1.6;color:#6b7280;">
        If you did not perform this change, please contact ClothMart Support immediately at <a href="mailto:${escapeHtml(supportEmail)}" style="color:#be185d;text-decoration:none;">${escapeHtml(supportEmail)}</a>.
      </p>
    `,
  });

  const text = [
    'ClothMart — Password Changed Successfully',
    '',
    `Hi ${name || 'Customer'},`,
    'Your ClothMart account password was successfully updated.',
    `Sign in here: ${loginUrl}`,
    `Visit Store: ${frontendUrl}`,
    `If this was not you, contact support immediately at ${supportEmail}.`,
  ].join('\n');

  return { subject: 'ClothMart — Your Password Was Changed', html, text };
}

export function buildWholesaleApprovedEmail({ name, businessName }) {
  const { frontendUrl, supportEmail } = getEmailConfig();
  const safeName = escapeHtml(name || 'Valued Partner');
  const safeBiz = escapeHtml(businessName || 'your business');
  const wholesaleUrl = `${frontendUrl}/shop/wholesale`;
  const loginUrl = `${frontendUrl}/login`;

  const html = wrapLayout({
    title: 'Your ClothMart Wholesale Account Has Been Approved!',
    preheader: `Congratulations ${name || ''}! Your ClothMart wholesale application is approved.`,
    bodyHtml: `
      <h1 style="margin:0 0 12px;font-size:22px;font-weight:700;color:#111827;">Wholesale Account Approved</h1>
      <p style="margin:0 0 16px;font-size:15px;line-height:1.6;color:#374151;">
        Hi ${safeName}, great news! Your wholesale account application for <strong>${safeBiz}</strong> has been reviewed and <strong>approved</strong>.
      </p>
      <div style="background-color:#ecfdf5;border:1px solid #a7f3d0;border-radius:12px;padding:16px;margin:20px 0;">
        <div style="font-size:13px;font-weight:700;color:#065f46;margin-bottom:6px;">ClothMart Wholesale Portal Access Active</div>
        <div style="font-size:13px;color:#047857;line-height:1.5;">
          You can now sign in with your existing registered email and password to browse bulk B2B lots, wholesale pricing tiers, and place wholesale orders.
        </div>
      </div>
      <table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin:26px auto;text-align:center;">
        <tr>
          <td align="center" style="border-radius:10px;background-color:#be185d;">
            <a href="${escapeHtml(wholesaleUrl)}" target="_blank" rel="noopener noreferrer" style="display:inline-block;background-color:#be185d;color:#ffffff;font-size:14px;font-weight:700;text-decoration:none;padding:12px 28px;border-radius:10px;">
              Access Wholesale Portal
            </a>
          </td>
        </tr>
      </table>
      <p style="margin:0;font-size:13px;line-height:1.6;color:#6b7280;">
        Sign in at <a href="${escapeHtml(loginUrl)}" target="_blank" rel="noopener noreferrer" style="color:#be185d;text-decoration:none;">${escapeHtml(loginUrl)}</a> using your ClothMart email and password. For B2B support, contact <a href="mailto:${escapeHtml(supportEmail)}" style="color:#be185d;text-decoration:none;">${escapeHtml(supportEmail)}</a>.
      </p>
    `,
  });

  const text = [
    'Your ClothMart Wholesale Account Has Been Approved!',
    '',
    `Hi ${name || 'Valued Partner'},`,
    `Your wholesale application for ${businessName || 'your business'} has been approved.`,
    'You can now use the ClothMart Wholesale Portal by signing in with your registered email and password:',
    `Wholesale Portal: ${wholesaleUrl}`,
    `Login: ${loginUrl}`,
    `Support: ${supportEmail}`,
  ].join('\n');

  return {
    subject: 'Your ClothMart Wholesale Account Has Been Approved!',
    html,
    text,
  };
}

export function buildWholesaleRejectedEmail({ name, businessName, reason }) {
  const { frontendUrl, supportEmail } = getEmailConfig();
  const safeName = escapeHtml(name || 'Customer');
  const safeBiz = escapeHtml(businessName || 'your business');
  const cleanReason = reason && String(reason).trim() ? String(reason).trim() : '';
  const reapplyUrl = `${frontendUrl}/wholesale/apply`;

  const reasonBlockHtml = cleanReason
    ? `<div style="background-color:#fef2f2;border:1px solid #fecaca;border-radius:12px;padding:14px 16px;margin:18px 0;">
         <div style="font-size:12px;font-weight:700;color:#991b1b;text-transform:uppercase;letter-spacing:0.4px;margin-bottom:4px;">Rejection Reason</div>
         <div style="font-size:13px;color:#7f1d1d;line-height:1.5;">${escapeHtml(cleanReason)}</div>
       </div>`
    : '';

  const html = wrapLayout({
    title: 'Update on Your ClothMart Wholesale Application',
    preheader: 'An update regarding your ClothMart wholesale account application.',
    bodyHtml: `
      <h1 style="margin:0 0 12px;font-size:22px;font-weight:700;color:#111827;">Wholesale Application Update</h1>
      <p style="margin:0 0 16px;font-size:15px;line-height:1.6;color:#374151;">
        Hi ${safeName}, thank you for applying for a ClothMart Wholesale account for <strong>${safeBiz}</strong>. After reviewing your submission, we are unable to approve your wholesale application at this time.
      </p>
      ${reasonBlockHtml}
      <p style="margin:0 0 16px;font-size:14px;line-height:1.6;color:#4b5563;">
        Your regular ClothMart Retail account remains active and unchanged. You are welcome to update your business details and submit a new wholesale application in the future.
      </p>
      <table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin:24px auto;text-align:center;">
        <tr>
          <td align="center" style="border-radius:10px;background-color:#be185d;">
            <a href="${escapeHtml(reapplyUrl)}" target="_blank" rel="noopener noreferrer" style="display:inline-block;background-color:#be185d;color:#ffffff;font-size:14px;font-weight:700;text-decoration:none;padding:12px 26px;border-radius:10px;">
              Review &amp; Reapply
            </a>
          </td>
        </tr>
      </table>
      <p style="margin:0;font-size:13px;line-height:1.6;color:#6b7280;">
        If you have questions, please contact our support team at <a href="mailto:${escapeHtml(supportEmail)}" style="color:#be185d;text-decoration:none;">${escapeHtml(supportEmail)}</a>.
      </p>
    `,
  });

  const text = [
    'Update on Your ClothMart Wholesale Application',
    '',
    `Hi ${name || 'Customer'},`,
    `Your ClothMart wholesale application for ${businessName || 'your business'} was not approved at this time.`,
    ...(cleanReason ? [`Reason: ${cleanReason}`] : []),
    'Your Retail account remains active. You may update your details and reapply later:',
    reapplyUrl,
    `Store: ${frontendUrl}`,
    `Support: ${supportEmail}`,
  ].join('\n');

  return {
    subject: 'Update on Your ClothMart Wholesale Application',
    html,
    text,
  };
}

// ── New Device / Suspicious Login Security Alert ─────────────────────────
export function buildSuspiciousLoginAlertEmail({
  name,
  device = 'Unknown device',
  browser = 'Unknown browser',
  os = 'Unknown OS',
  location = 'Unavailable',
  ip = null,
  loginAt = new Date(),
}) {
  const { frontendUrl, supportEmail } = getEmailConfig();
  const safeName = escapeHtml(name || 'Customer');
  const resetUrl = `${frontendUrl}/forgot-password`;
  const formattedTime = new Date(loginAt).toUTCString();

  const maskedIp = ip ? String(ip).replace(/\.\d+$/, '.***') : null;

  const html = wrapLayout({
    title: 'Security Alert: New Sign-In Detected — ClothMart',
    preheader: `New sign-in to your ClothMart account from ${browser} on ${os}.`,
    bodyHtml: `
      <h1 style="margin:0 0 12px;font-size:22px;font-weight:700;color:#111827;">New Sign-In Detected</h1>
      <p style="margin:0 0 16px;font-size:15px;line-height:1.6;color:#374151;">
        Hi ${safeName}, we noticed a sign-in to your ClothMart account from a device or browser we haven't seen before.
      </p>
      <div style="background-color:#fffbeb;border:1px solid #fde68a;border-radius:12px;padding:16px;margin:20px 0;font-size:13px;color:#78350f;line-height:1.7;">
        <div><strong>Device:</strong> ${escapeHtml(device)}</div>
        <div><strong>Browser:</strong> ${escapeHtml(browser)}</div>
        <div><strong>Operating System:</strong> ${escapeHtml(os)}</div>
        <div><strong>Approximate Location:</strong> ${escapeHtml(location || 'Unavailable')}</div>
        ${maskedIp ? `<div><strong>IP Address:</strong> ${escapeHtml(maskedIp)}</div>` : ''}
        <div><strong>Date &amp; Time:</strong> ${escapeHtml(formattedTime)}</div>
      </div>
      <p style="margin:0 0 16px;font-size:14px;line-height:1.6;color:#4b5563;">
        If this was you, no action is needed. If you do <strong>not</strong> recognize this sign-in, please reset your password immediately to keep your account safe.
      </p>
      <table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin:24px auto;text-align:center;">
        <tr>
          <td align="center" style="border-radius:10px;background-color:#be185d;">
            <a href="${escapeHtml(resetUrl)}" target="_blank" rel="noopener noreferrer" style="display:inline-block;background-color:#be185d;color:#ffffff;font-size:14px;font-weight:700;text-decoration:none;padding:12px 28px;border-radius:10px;">
              Reset My Password
            </a>
          </td>
        </tr>
      </table>
      <p style="margin:0;font-size:13px;line-height:1.6;color:#6b7280;">
        Need help? Contact ClothMart Support at <a href="mailto:${escapeHtml(supportEmail)}" style="color:#be185d;text-decoration:none;">${escapeHtml(supportEmail)}</a>.
      </p>
    `,
  });

  const text = [
    'ClothMart Security Alert — New Sign-In Detected',
    '',
    `Hi ${name || 'Customer'},`,
    'We detected a sign-in from a previously unseen device or browser:',
    `Device: ${device}`,
    `Browser: ${browser}`,
    `OS: ${os}`,
    `Location: ${location || 'Unavailable'}`,
    ...(maskedIp ? [`IP: ${maskedIp}`] : []),
    `Time: ${formattedTime}`,
    '',
    `If this was not you, reset your password immediately: ${resetUrl}`,
    `Support: ${supportEmail}`,
  ].join('\n');

  return { subject: 'Security Alert: New Sign-In to Your ClothMart Account', html, text };
}

// ── Order Lifecycle Transactional Email ──────────────────────────────────
export function buildOrderNotificationEmail({
  name,
  orderId,
  orderType = 'RETAIL',
  statusLabel = 'Updated',
  heading = 'Order Update',
  summary = '',
  totalAmount = null,
  trackingNumber = null,
  deliveryPartner = null,
  notes = null,
  tone = 'pink',
}) {
  const { frontendUrl, supportEmail } = getEmailConfig();
  const safeName = escapeHtml(name || 'Customer');
  const orderUrl = `${frontendUrl}/orders/${encodeURIComponent(orderId)}`;
  const trackUrl = `${frontendUrl}/track-order`;
  const palette =
    tone === 'green'
      ? { bg: '#ecfdf5', border: '#a7f3d0', text: '#065f46' }
      : tone === 'amber'
        ? { bg: '#fffbeb', border: '#fde68a', text: '#92400e' }
        : tone === 'red'
          ? { bg: '#fef2f2', border: '#fecaca', text: '#991b1b' }
          : { bg: '#fdf2f8', border: '#fbcfe8', text: '#9d174d' };

  const html = wrapLayout({
    title: `${heading} — Order #${orderId}`,
    preheader: `Order #${orderId}: ${statusLabel}. ${summary}`,
    bodyHtml: `
      <h1 style="margin:0 0 12px;font-size:22px;font-weight:700;color:#111827;">${escapeHtml(heading)}</h1>
      <p style="margin:0 0 16px;font-size:15px;line-height:1.6;color:#374151;">
        Hi ${safeName}, ${escapeHtml(summary)}
      </p>
      <div style="background-color:${palette.bg};border:1px solid ${palette.border};border-radius:12px;padding:16px;margin:20px 0;font-size:13px;color:${palette.text};line-height:1.7;">
        <div><strong>Order ID:</strong> #${escapeHtml(orderId)} (${escapeHtml(orderType)})</div>
        <div><strong>Status:</strong> ${escapeHtml(statusLabel)}</div>
        ${totalAmount !== null ? `<div><strong>Total Amount:</strong> &#2547;${escapeHtml(Number(totalAmount).toLocaleString())}</div>` : ''}
        ${deliveryPartner ? `<div><strong>Courier Partner:</strong> ${escapeHtml(deliveryPartner)}</div>` : ''}
        ${trackingNumber ? `<div><strong>Tracking Number:</strong> ${escapeHtml(trackingNumber)}</div>` : ''}
        ${notes ? `<div><strong>Note:</strong> ${escapeHtml(notes)}</div>` : ''}
      </div>
      <table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin:24px auto;text-align:center;">
        <tr>
          <td align="center" style="border-radius:10px;background-color:#be185d;">
            <a href="${escapeHtml(orderUrl)}" target="_blank" rel="noopener noreferrer" style="display:inline-block;background-color:#be185d;color:#ffffff;font-size:14px;font-weight:700;text-decoration:none;padding:12px 28px;border-radius:10px;">
              View Order Details
            </a>
          </td>
        </tr>
      </table>
      <p style="margin:0;font-size:13px;color:#6b7280;text-align:center;">
        <a href="${escapeHtml(trackUrl)}" target="_blank" rel="noopener noreferrer" style="color:#be185d;text-decoration:none;font-weight:600;">Track Your Order</a> &nbsp;&middot;&nbsp; <a href="mailto:${escapeHtml(supportEmail)}" style="color:#be185d;text-decoration:none;">${escapeHtml(supportEmail)}</a>
      </p>
    `,
  });

  const text = [
    `ClothMart — ${heading}`,
    '',
    `Hi ${name || 'Customer'},`,
    summary,
    `Order ID: #${orderId} (${orderType})`,
    `Status: ${statusLabel}`,
    ...(totalAmount !== null ? [`Total Amount: BDT ${Number(totalAmount).toLocaleString()}`] : []),
    ...(deliveryPartner ? [`Courier Partner: ${deliveryPartner}`] : []),
    ...(trackingNumber ? [`Tracking Number: ${trackingNumber}`] : []),
    ...(notes ? [`Note: ${notes}`] : []),
    `View Order: ${orderUrl}`,
    `Track Order: ${trackUrl}`,
    `Support: ${supportEmail}`,
  ].join('\n');

  return { subject: `ClothMart Order #${orderId} — ${statusLabel}`, html, text };
}

// ── Payment Notification Email ───────────────────────────────────────────
export function buildPaymentNotificationEmail({
  name,
  orderId,
  orderType = 'RETAIL',
  statusLabel = 'Updated',
  heading = 'Payment Update',
  summary = '',
  totalAmount = null,
  paymentMethod = 'Cash on Delivery',
  notes = null,
  tone = 'green',
}) {
  return buildOrderNotificationEmail({
    name,
    orderId,
    orderType,
    statusLabel: `Payment ${statusLabel}`,
    heading,
    summary,
    totalAmount,
    notes: [paymentMethod ? `Method: ${paymentMethod}` : null, notes].filter(Boolean).join(' · ') || null,
    tone,
  });
}

// ── Delivery Notification Email ──────────────────────────────────────────
export function buildDeliveryNotificationEmail({
  name,
  orderId,
  orderType = 'RETAIL',
  statusLabel = 'Updated',
  heading = 'Delivery Update',
  summary = '',
  trackingNumber = null,
  deliveryPartner = null,
  notes = null,
  tone = 'pink',
}) {
  return buildOrderNotificationEmail({
    name,
    orderId,
    orderType,
    statusLabel,
    heading,
    summary,
    trackingNumber,
    deliveryPartner,
    notes,
    tone,
  });
}
