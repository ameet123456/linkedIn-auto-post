const crypto = require('crypto');

/**
 * Shared helper for any "emailed single-use link" flow (password reset,
 * email verification). The RAW token is what goes in the email link and is
 * never stored anywhere; only its HMAC-SHA256 hash is persisted in MongoDB.
 * This means a database leak alone can never be used to reset a user's
 * password or fake email verification — the raw token that produced the
 * stored hash was only ever sent to the user's inbox.
 *
 * EMAIL_TOKEN_SECRET must be set (a separate secret from JWT_SECRET, so a
 * leak of one doesn't compromise the other).
 */

function generateRawToken() {
  return crypto.randomBytes(32).toString('hex');
}

function hashToken(rawToken) {
  const secret = process.env.EMAIL_TOKEN_SECRET;
  if (!secret) {
    throw new Error('EMAIL_TOKEN_SECRET is not set.');
  }
  return crypto.createHmac('sha256', secret).update(rawToken).digest('hex');
}

/**
 * Returns { rawToken, tokenHash, expiresAt } for a new link, given a
 * validity window in minutes. Store tokenHash + expiresAt; email rawToken.
 */
function createTokenPair(expiresInMinutes) {
  const rawToken = generateRawToken();
  const tokenHash = hashToken(rawToken);
  const expiresAt = new Date(Date.now() + expiresInMinutes * 60 * 1000);
  return { rawToken, tokenHash, expiresAt };
}

module.exports = { generateRawToken, hashToken, createTokenPair };
