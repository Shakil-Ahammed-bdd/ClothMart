// backend/src/services/email/emailTemplates.js
// Professional HTML & plain-text email templates for ClothMart transactional notifications.

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getBaseUrls() {
  const clientUrl = (process.env.CLIENT_URL || 'http://localhost:5173').replace(/\/+$/, '');
  const backendUrl = (process.env.BACKEND_PUBLIC_URL || `http://localhost:${process.env.PORT || 5000}`).replace(/\/+$/, '');
  const logoUrl = process.env.EMAIL_LOGO_URL || `${backendUrl}/api/uploads/branding/clothmart-logo.jpg`;
  const supportEmail = process.env.SUPPORT_EMAIL || process.env.EMAIL_FROM || 'support@clothmart.com';
  return { clientUrl, backendUrl, logoUrl, supportEmail };
}

function wrapLayout({ title, preheader, bodyHtml }) {
  const { clientUrl, logoUrl, supportEmail } = getBaseUrls();
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(title)}</title>
</head>
<body style="margin:0;padding:0;background-color:#f8f9fb;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#1f2937;">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;">${escapeHtml(preheader)}</div>
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#f8f9fb;padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:580px;background-color:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #e5e7eb;box-shadow:0 4px 16px rgba(17,24,39,0.06);">
          <tr>
            <td style="background:linear-gradient(135deg,#1e4f91 0%,#9d174d 60%,#ea6a1a 100%);padding:24px 32px;text-align:center;">
              <div style="display:inline-block;background-color:#ffffff;border-radius:14px;padding:8px 14px;margin-bottom:8px;">
                <img src="${escapeHtml(logoUrl)}" alt="ClothMart" width="96" style="display:block;max-width:96px;height:auto;margin:0 auto;border:0;font-size:18px;font-weight:800;color:#1e4f91;" />
              </div>
              <div style="font-size:12px;color:#fce7f3;margin-top:4px;letter-spacing:0.6px;text-transform:uppercase;">Bangladesh's Premier Apparel Marketplace</div>
            </td>
          </tr>
          <tr>
            <td style="padding:32px;">
              ${bodyHtml}
            </td>
          </tr>
          <tr>
            <td style="background-color:#f9fafb;padding:20px 32px;border-top:1px solid #e5e7eb;font-size:12px;color:#6b7280;line-height:1.6;">
              <div><strong>ClothMart Customer Support</strong></div>
              <div>Website: <a href="${escapeHtml(clientUrl)}" style="color:#be185d;text-decoration:none;">${escapeHtml(clientUrl)}</a> · Support: <a href="mailto:${escapeHtml(supportEmail)}" style="color:#be185d;text-decoration:none;">${escapeHtml(supportEmail)}</a></div>
              <div style="margin-top:6px;color:#9ca3af;">© ${new Date().getFullYear()} ClothMart. All rights reserved.</div>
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
  const { clientUrl, supportEmail } = getBaseUrls();
  const safeName = escapeHtml(name || 'Valued Customer');
  const loginUrl = `${clientUrl}/login`;

  const html = wrapLayout({
    title: 'Welcome to ClothMart',
    preheader: 'Your ClothMart account registration is complete. Sign in to start shopping.',
    bodyHtml: `
      <h1 style="margin:0 0 12px;font-size:22px;font-weight:700;color:#111827;">Welcome to ClothMart, ${safeName}!</h1>
      <p style="margin:0 0 16px;font-size:15px;line-height:1.6;color:#374151;">
        Your ClothMart account has been created successfully. You can now sign in anytime to browse our latest retail collections, track your orders, and manage your wishlist.
      </p>
      <div style="background-color:#fdf2f8;border:1px solid #fbcfe8;border-radius:12px;padding:16px;margin:20px 0;">
        <div style="font-size:13px;font-weight:700;color:#9d174d;margin-bottom:4px;">Registration Confirmed</div>
        <div style="font-size:13px;color:#4b5563;">Account Holder: <strong>${safeName}</strong></div>
      </div>
      <div style="text-align:center;margin:28px 0;">
        <a href="${escapeHtml(loginUrl)}" style="display:inline-block;background-color:#be185d;color:#ffffff;font-size:14px;font-weight:700;text-decoration:none;padding:12px 28px;border-radius:10px;">
          Login Now
        </a>
      </div>
      <p style="margin:0;font-size:13px;line-height:1.6;color:#6b7280;">
        Visit our store at <a href="${escapeHtml(clientUrl)}" style="color:#be185d;">${escapeHtml(clientUrl)}</a>. If you need any assistance, reach out to our support team at <a href="mailto:${escapeHtml(supportEmail)}" style="color:#be185d;">${escapeHtml(supportEmail)}</a>.
      </p>
    `,
  });

  const text = [
    `Welcome to ClothMart, ${name || 'Valued Customer'}!`,
    '',
    'Your ClothMart account registration was successful. You can log in immediately:',
    `Login Now: ${loginUrl}`,
    `Website: ${clientUrl}`,
    `Support: ${supportEmail}`,
  ].join('\n');

  return { subject: 'Welcome to ClothMart — Registration Successful', html, text };
}

export function buildPasswordResetOtpEmail({ name, otp, expiresMinutes = 5 }) {
  const safeName = escapeHtml(name || 'Customer');
  const safeOtp = escapeHtml(otp);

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
        <strong>Security Notice:</strong> Never share this OTP with anyone. If you did not request a password reset, you can safely ignore this email—your account remains secure.
      </div>
    `,
  });

  const text = [
    'ClothMart — Password Reset Request',
    '',
    `Hi ${name || 'Customer'},`,
    `Your 6-digit password reset OTP is: ${otp}`,
    `This OTP expires in ${expiresMinutes} minutes.`,
    '',
    'If you did not request a password reset, please ignore this email.',
  ].join('\n');

  return { subject: 'ClothMart Password Reset OTP Code', html, text };
}

export function buildPasswordChangedEmail({ name }) {
  const { clientUrl, supportEmail } = getBaseUrls();
  const safeName = escapeHtml(name || 'Customer');
  const loginUrl = `${clientUrl}/login`;

  const html = wrapLayout({
    title: 'Password Changed Successfully — ClothMart',
    preheader: 'Your ClothMart account password has been updated.',
    bodyHtml: `
      <h1 style="margin:0 0 12px;font-size:22px;font-weight:700;color:#111827;">Password Changed Successfully</h1>
      <p style="margin:0 0 16px;font-size:15px;line-height:1.6;color:#374151;">
        Hi ${safeName}, this is a confirmation that the password for your ClothMart account was successfully updated on ${escapeHtml(new Date().toUTCString())}.
      </p>
      <div style="text-align:center;margin:24px 0;">
        <a href="${escapeHtml(loginUrl)}" style="display:inline-block;background-color:#be185d;color:#ffffff;font-size:14px;font-weight:700;text-decoration:none;padding:12px 28px;border-radius:10px;">
          Sign In to ClothMart
        </a>
      </div>
      <p style="margin:0;font-size:13px;line-height:1.6;color:#6b7280;">
        If you did not perform this change, please contact ClothMart Support immediately at <a href="mailto:${escapeHtml(supportEmail)}" style="color:#be185d;">${escapeHtml(supportEmail)}</a>.
      </p>
    `,
  });

  const text = [
    'ClothMart — Password Changed Successfully',
    '',
    `Hi ${name || 'Customer'},`,
    'Your ClothMart account password was successfully updated.',
    `Sign in here: ${loginUrl}`,
    `If this was not you, contact support immediately at ${supportEmail}.`,
  ].join('\n');

  return { subject: 'ClothMart — Your Password Was Changed', html, text };
}

export function buildWholesaleApprovedEmail({ name, businessName }) {
  const { clientUrl, supportEmail } = getBaseUrls();
  const safeName = escapeHtml(name || 'Valued Partner');
  const safeBiz = escapeHtml(businessName || 'your business');
  const wholesaleUrl = `${clientUrl}/shop/wholesale`;
  const loginUrl = `${clientUrl}/login`;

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
      <div style="text-align:center;margin:26px 0;">
        <a href="${escapeHtml(wholesaleUrl)}" style="display:inline-block;background-color:#be185d;color:#ffffff;font-size:14px;font-weight:700;text-decoration:none;padding:12px 28px;border-radius:10px;">
          Access Wholesale Portal
        </a>
      </div>
      <p style="margin:0;font-size:13px;line-height:1.6;color:#6b7280;">
        Sign in at <a href="${escapeHtml(loginUrl)}" style="color:#be185d;">${escapeHtml(loginUrl)}</a> using your ClothMart email and password. For B2B support, contact <a href="mailto:${escapeHtml(supportEmail)}" style="color:#be185d;">${escapeHtml(supportEmail)}</a>.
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
  const { clientUrl, supportEmail } = getBaseUrls();
  const safeName = escapeHtml(name || 'Customer');
  const safeBiz = escapeHtml(businessName || 'your business');
  const cleanReason = reason && String(reason).trim() ? String(reason).trim() : '';
  const reapplyUrl = `${clientUrl}/wholesale/apply`;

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
      <div style="text-align:center;margin:24px 0;">
        <a href="${escapeHtml(reapplyUrl)}" style="display:inline-block;background-color:#be185d;color:#ffffff;font-size:14px;font-weight:700;text-decoration:none;padding:12px 26px;border-radius:10px;">
          Review &amp; Reapply
        </a>
      </div>
      <p style="margin:0;font-size:13px;line-height:1.6;color:#6b7280;">
        If you have questions, please contact our support team at <a href="mailto:${escapeHtml(supportEmail)}" style="color:#be185d;">${escapeHtml(supportEmail)}</a>.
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
    `Support: ${supportEmail}`,
  ].join('\n');

  return {
    subject: 'Update on Your ClothMart Wholesale Application',
    html,
    text,
  };
}
