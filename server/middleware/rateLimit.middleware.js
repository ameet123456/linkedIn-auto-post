const rateLimit = require('express-rate-limit');
const { ipKeyGenerator } = require('express-rate-limit');

// Login/register: brute-force and account-creation abuse protection.
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many attempts. Please try again in a few minutes.' },
});

// AI generation: keyed by authenticated user (falls back to IP if somehow
// unauthenticated), since this is the endpoint that burns AI provider quota.
const generateLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  max: 15,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => req.user?.id || ipKeyGenerator(req.ip),
  message: { success: false, message: 'Too many generation requests. Please wait a bit before trying again.' },
});

// General fallback for everything else under /api.
const generalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 300,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many requests. Please slow down.' },
});

// ─── Public homepage demo ───────────────────────────────────────────────
// The demo is unauthenticated, so it's keyed by IP and deliberately
// stricter than the authenticated generateLimiter above — it's the one
// endpoint on the whole app any anonymous visitor (or bot) can hit.
const DEMO_RATE_LIMIT = Number(process.env.DEMO_RATE_LIMIT) || 5;
const DEMO_RATE_WINDOW = Number(process.env.DEMO_RATE_WINDOW) || 60 * 60 * 1000; // 1 hour

const demoLimiter = rateLimit({
  windowMs: DEMO_RATE_WINDOW,
  max: DEMO_RATE_LIMIT,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => ipKeyGenerator(req.ip),
  message: { success: false, message: 'Demo limit reached. Create an account to continue.' },
});

// Global, app-wide emergency ceiling across ALL visitors combined — a
// fixed key means every request shares the same bucket regardless of IP,
// so this is the backstop against distributed/rotating-IP abuse burning
// through provider quota even when each individual IP looks fine.
const DEMO_DAILY_LIMIT = Number(process.env.DEMO_DAILY_LIMIT) || 500;

const demoDailyLimiter = rateLimit({
  windowMs: 24 * 60 * 60 * 1000,
  max: DEMO_DAILY_LIMIT,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: () => 'global-demo-daily',
  message: { success: false, message: 'Demo limit reached. Create an account to continue.' },
});

module.exports = { authLimiter, generateLimiter, generalLimiter, demoLimiter, demoDailyLimiter };
