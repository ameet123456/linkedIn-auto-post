const logger = require('../utils/logger');

/**
 * Validates required environment variables at startup and fails fast with
 * a clear, specific message rather than letting the app boot into a broken
 * state (e.g. JWT signing silently using `undefined` as the secret, or a
 * crash deep inside a request handler the first time a feature is used).
 *
 * Split into REQUIRED (app cannot function/ is unsafe to run without these)
 * and RECOMMENDED (specific features degrade or are disabled, but the app
 * still boots — e.g. no LinkedIn client secret just means LinkedIn connect
 * returns a clear 500 until it's configured, which linkedin.controller.js
 * already handles).
 */

const REQUIRED_VARS = [
  {
    name: 'JWT_SECRET',
    validate: (v) => typeof v === 'string' && v.length >= 32 && v !== 'replace-with-a-long-random-value',
    hint: 'Set to a long random string (32+ chars). Generate with: node -e "console.log(require(\'crypto\').randomBytes(48).toString(\'hex\'))"',
  },
  {
    name: 'MONGODB_URI',
    validate: (v) => typeof v === 'string' && v.length > 0,
    hint: 'Set to your MongoDB connection string (local or Atlas).',
  },
  {
    name: 'ENCRYPTION_KEY',
    validate: (v) => typeof v === 'string' && /^[0-9a-f]{64}$/i.test(v),
    hint: 'Must be a 64-character hex string (32 bytes). Generate with: node -e "console.log(require(\'crypto\').randomBytes(32).toString(\'hex\'))"',
  },
  {
    name: 'EMAIL_TOKEN_SECRET',
    validate: (v) => typeof v === 'string' && v.length >= 32 && v !== 'replace-with-a-long-random-value',
    hint: 'Set to a long random string, separate from JWT_SECRET (32+ chars).',
  },
];

const RECOMMENDED_VARS = [
  { name: 'LINKEDIN_CLIENT_ID', feature: 'LinkedIn connect/publish' },
  { name: 'LINKEDIN_CLIENT_SECRET', feature: 'LinkedIn connect/publish' },
  { name: 'VAPID_PUBLIC_KEY', feature: 'push notifications' },
  { name: 'VAPID_PRIVATE_KEY', feature: 'push notifications' },
  { name: 'EMAIL_API_KEY', feature: 'outbound email (falls back to console logging in dev)' },
];

function validateEnv() {
  const missing = [];

  for (const v of REQUIRED_VARS) {
    const value = process.env[v.name];
    if (!v.validate(value)) {
      missing.push(v);
    }
  }

  if (missing.length > 0) {
    logger.error('❌ Invalid or missing required environment variables:');
    for (const v of missing) {
      logger.error(`   - ${v.name}: ${v.hint}`);
    }
    logger.error('Refusing to start. Fix server/.env (see server/.env.example) and try again.');
    process.exit(1);
  }

  const missingRecommended = RECOMMENDED_VARS.filter((v) => !process.env[v.name]);
  if (missingRecommended.length > 0) {
    for (const v of missingRecommended) {
      logger.warn(`⚠ ${v.name} not set — ${v.feature} will not work until it is configured.`);
    }
  }
}

module.exports = { validateEnv };
