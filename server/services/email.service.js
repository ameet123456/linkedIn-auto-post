const axios = require('axios');
const logger = require('../utils/logger');

const CLIENT_URL = process.env.CLIENT_URL || 'http://localhost:5173';
const EMAIL_FROM = process.env.EMAIL_FROM || 'LinkedConnect <no-reply@linkedconnect.local>';

/**
 * Thin wrapper around Resend's HTTP API (https://resend.com/docs/api-reference/emails/send-email).
 * Swapping providers later only means rewriting sendViaProvider() — every
 * caller in this file goes through sendMail(), not the provider directly.
 *
 * If EMAIL_API_KEY is not set (e.g. local development), emails are logged
 * to the console instead of sent, so the reset/verification flows are
 * fully testable without a real provider or a real inbox.
 */
async function sendViaProvider({ to, subject, html, text }) {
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
    { from: EMAIL_FROM, to, subject, html, text },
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
    logger.error({ err: err.response?.data || err.message, to: options.to }, 'Failed to send email');
    throw err;
  }
}

async function sendVerificationEmail(user, rawToken) {
  const link = `${CLIENT_URL.replace(/\/$/, '')}/verify-email?token=${rawToken}`;
  return sendMail({
    to: user.email,
    subject: 'Verify your email — LinkedConnect',
    text: `Hi ${user.name}, verify your email by visiting: ${link} (expires in 24 hours)`,
    html: `<p>Hi ${user.name},</p><p>Confirm your email address for LinkedConnect:</p><p><a href="${link}">${link}</a></p><p>This link expires in 24 hours. If you didn't create this account, you can ignore this email.</p>`,
  });
}

async function sendPasswordResetEmail(user, rawToken) {
  const link = `${CLIENT_URL.replace(/\/$/, '')}/reset-password?token=${rawToken}`;
  return sendMail({
    to: user.email,
    subject: 'Reset your password — LinkedConnect',
    text: `Hi ${user.name}, reset your password by visiting: ${link} (expires in 1 hour). If you didn't request this, ignore this email.`,
    html: `<p>Hi ${user.name},</p><p>Reset your LinkedConnect password:</p><p><a href="${link}">${link}</a></p><p>This link expires in 1 hour. If you didn't request this, you can safely ignore this email — your password will not change.</p>`,
  });
}

module.exports = { sendMail, sendVerificationEmail, sendPasswordResetEmail };
