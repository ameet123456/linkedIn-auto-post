const axios = require('axios');
const nodemailer = require('nodemailer');
const fs = require('fs');
const path = require('path');
const logger = require('../utils/logger');

const CLIENT_URL = process.env.CLIENT_URL || 'http://localhost:5173';
const SERVER_URL = process.env.SERVER_URL || 'http://localhost:5000';
const EMAIL_FROM = process.env.EMAIL_FROM || 'Linked <no-reply@linkedconnect.local>';
// 'resend' (default) requires a verified sending domain. 'gmail' sends
// through a real Gmail account via SMTP + an App Password — no domain
// ownership/verification needed, good for a personal-project deployment.
const EMAIL_PROVIDER = (process.env.EMAIL_PROVIDER || 'resend').toLowerCase();

// The "LINKED" wordmark, embedded via CID (Content-ID), NOT a base64 data:
// URI. Gmail and Outlook both strip <img src="data:..."> for security
// reasons — CID is the standard, universally-supported way to ship an
// image as part of the email itself without a public URL. The image is
// sent as a proper MIME attachment and referenced in the HTML as
// src="cid:linked-logo"; each provider's attachments API below wires that
// up (nodemailer's `cid` field for Gmail, Resend's `content_id` field).
const LOGO_PATH = path.join(__dirname, '../assets/linked-logo.png');
const LOGO_CID = 'linked-logo';
const LOGO_BASE64 = fs.readFileSync(LOGO_PATH).toString('base64');

let gmailTransporter = null;
function getGmailTransporter() {
  if (gmailTransporter) return gmailTransporter;
  gmailTransporter = nodemailer.createTransport({
    service: 'gmail',
    auth: {
      user: process.env.EMAIL_USER, // the full gmail.com address sending the mail
      pass: process.env.EMAIL_APP_PASSWORD, // 16-char App Password, NOT the account password
    },
  });
  return gmailTransporter;
}

/**
 * sendViaProvider dispatches to whichever provider EMAIL_PROVIDER selects.
 * Swapping providers is an env var change, not a code change — every
 * caller in this file goes through sendMail(), not a provider directly.
 * Both branches attach the logo as a CID-referenced inline image (see
 * LOGO_CID above) — every email sent through this file gets it for free.
 *
 * If neither an EMAIL_API_KEY (Resend) nor EMAIL_USER/EMAIL_APP_PASSWORD
 * (Gmail) is configured, emails are logged to the console instead of sent,
 * so the reset/verification flows are fully testable without either.
 */
async function sendViaProvider({ to, subject, html, text }) {
  if (EMAIL_PROVIDER === 'gmail') {
    if (!process.env.EMAIL_USER || !process.env.EMAIL_APP_PASSWORD) {
      logger.info(
        { to, subject, preview: text },
        '[email:dev-fallback] EMAIL_USER/EMAIL_APP_PASSWORD not set — logging instead of sending'
      );
      return { simulated: true };
    }
    return getGmailTransporter().sendMail({
      from: EMAIL_FROM || process.env.EMAIL_USER,
      to,
      subject,
      html,
      text,
      attachments: [
        {
          filename: 'linked-logo.png',
          path: LOGO_PATH,
          cid: LOGO_CID, // nodemailer wires this to a Content-ID MIME header automatically
        },
      ],
    });
  }

  // Default: Resend
  const apiKey = process.env.EMAIL_API_KEY;
  if (!apiKey) {
    logger.info(
      { to, subject, preview: text },
      '[email:dev-fallback] EMAIL_API_KEY not set — logging instead of sending'
    );
    return { simulated: true };
  }

  const { data } = await axios.post(
    'https://api.resend.com/emails',
    {
      from: EMAIL_FROM,
      to,
      subject,
      html,
      text,
      attachments: [
        {
          filename: 'linked-logo.png',
          content: LOGO_BASE64,
          content_id: LOGO_CID, // Resend's inline-image field: https://resend.com/docs/dashboard/emails/embed-inline-images
        },
      ],
    },
    { headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' } }
  );
  return data;
}

async function sendMail(options) {
  try {
    return await sendViaProvider(options);
  } catch (err) {
    // Email failures should never take down the calling request (e.g. a
    // registration that already succeeded) — log and let the caller decide
    // whether to surface a soft warning to the user.
    logger.error(
      { err: err.response?.data || err.message, to: options.to, provider: EMAIL_PROVIDER },
      'Failed to send email'
    );
    throw err;
  }
}

/**
 * Builds a branded, table-based HTML email — table layout + inline styles
 * only, since many email clients (Outlook especially) ignore <style> blocks
 * and modern CSS. Shared by every transactional email so they all look
 * consistent. The logo is referenced via cid: (see LOGO_CID above), not a
 * data: URI or a hosted URL.
 */
function buildEmailHtml({ heading, bodyLines, buttonText, buttonUrl, footerNote }) {
  const brandColor = '#0A66C2'; // LinkedIn blue, matches the app's accent color
  const paragraphs = bodyLines
    .map(
      (line) =>
        `<p style="margin:0 0 16px;font-size:15px;line-height:1.6;color:#334155;">${line}</p>`
    )
    .join('');

  return `
<!DOCTYPE html>
<html>
  <body style="margin:0;padding:0;background-color:#f1f5f9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#f1f5f9;padding:32px 16px;">
      <tr>
        <td align="center">
          <table role="presentation" width="480" cellpadding="0" cellspacing="0" style="max-width:480px;width:100%;background-color:#ffffff;border-radius:12px;overflow:hidden;box-shadow:0 1px 3px rgba(0,0,0,0.08);">
            <tr>
              <td style="background-color:#ffffff;padding:24px 32px;border-bottom:1px solid #e2e8f0;">
                <img src="cid:${LOGO_CID}" width="36" height="30" alt="Linked" style="display:block;" />
              </td>
            </tr>
            <tr>
              <td style="padding:32px;">
                <h1 style="margin:0 0 16px;font-size:20px;line-height:1.3;color:#0f172a;">${heading}</h1>
                ${paragraphs}
                <table role="presentation" cellpadding="0" cellspacing="0" style="margin:8px 0 24px;">
                  <tr>
                    <td style="border-radius:8px;background-color:${brandColor};">
                      <a href="${buttonUrl}" style="display:inline-block;padding:12px 28px;font-size:15px;font-weight:600;color:#ffffff;text-decoration:none;border-radius:8px;">${buttonText}</a>
                    </td>
                  </tr>
                </table>
                <p style="margin:0 0 4px;font-size:13px;color:#94a3b8;">Or paste this link into your browser:</p>
                <p style="margin:0 0 24px;font-size:13px;word-break:break-all;"><a href="${buttonUrl}" style="color:${brandColor};">${buttonUrl}</a></p>
                <hr style="border:none;border-top:1px solid #e2e8f0;margin:0 0 20px;" />
                <p style="margin:0;font-size:13px;line-height:1.6;color:#94a3b8;">${footerNote}</p>
              </td>
            </tr>
          </table>
          <p style="margin:20px 0 0;font-size:12px;color:#94a3b8;">Linked</p>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}

async function sendVerificationEmail(user, rawToken) {
  // Points at the BACKEND directly (not CLIENT_URL) — this is a link the
  // user clicks from their email client, and GET /api/auth/verify-email
  // is the endpoint that actually verifies the token; it then redirects
  // the browser into the frontend app itself (see auth.controller.js
  // verifyEmail). There is no frontend page at this path — sending users
  // to CLIENT_URL/verify-email would 404/fall through to the homepage
  // without ever calling the backend.
  const link = `${SERVER_URL.replace(/\/$/, '')}/api/auth/verify-email?token=${rawToken}`;
  return sendMail({
    to: user.email,
    subject: 'Verify your email — Linked',
    text: `Hi ${user.name}, verify your email by visiting: ${link} (expires in 24 hours)`,
    html: buildEmailHtml({
      heading: `Hi ${user.name}, confirm your email`,
      bodyLines: [
        'Thanks for signing up for Linked. Click the button below to verify your email address and finish setting up your account.',
      ],
      buttonText: 'Verify email',
      buttonUrl: link,
      footerNote: "This link expires in 24 hours. If you didn't create this account, you can safely ignore this email.",
    }),
  });
}

async function sendPasswordResetEmail(user, rawToken) {
  const link = `${CLIENT_URL.replace(/\/$/, '')}/reset-password?token=${rawToken}`;
  return sendMail({
    to: user.email,
    subject: 'Reset your password — Linked',
    text: `Hi ${user.name}, reset your password by visiting: ${link} (expires in 1 hour). If you didn't request this, ignore this email.`,
    html: buildEmailHtml({
      heading: `Hi ${user.name}, reset your password`,
      bodyLines: [
        'We received a request to reset the password for your Linked account. Click the button below to choose a new one.',
      ],
      buttonText: 'Reset password',
      buttonUrl: link,
      footerNote: "This link expires in 1 hour. If you didn't request this, you can safely ignore this email — your password will not change.",
    }),
  });
}

module.exports = { sendMail, sendVerificationEmail, sendPasswordResetEmail };