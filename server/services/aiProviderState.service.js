const logger = require('../utils/logger');

/**
 * Runtime (in-memory, non-persisted) health state for every AI provider
 * credential the gateway knows about — Gemini Key 1, Gemini Key 2, Groq.
 *
 * This generalizes the pattern that used to live only in
 * geminiQuota.service.js (a single shared cooldown) into per-credential
 * state, so Key 1 cooling down doesn't take Key 2 down with it.
 *
 * Deliberately NOT persisted to MongoDB — this is process-local
 * infrastructure state, not user content. A server restart resetting it
 * back to "healthy" is fine and expected.
 */

const DEFAULT_COOLDOWN_MS = 15 * 60 * 1000; // used only if a provider gives no retry hint

const state = new Map(); // credentialId -> { status, cooldownUntil, lastError, failureCount }

function get(credentialId) {
  if (!state.has(credentialId)) {
    state.set(credentialId, {
      status: "healthy",
      cooldownUntil: null,
      lastError: null,
      failureCount: 0,
    });
  }
  return state.get(credentialId);
}

function isHealthy(credentialId) {
  const entry = get(credentialId);
  if (entry.status !== "cooldown") return true;
  if (entry.cooldownUntil && Date.now() >= entry.cooldownUntil) {
    // Cooldown window has elapsed — treat as healthy again on next use.
    entry.status = "healthy";
    entry.cooldownUntil = null;
    return true;
  }
  return false;
}

/** cooldownMs: pass a provider-supplied retry delay when available; falls back to DEFAULT_COOLDOWN_MS. */
function markCooldown(credentialId, { cooldownMs, error } = {}) {
  const entry = get(credentialId);
  const delay = Number.isFinite(cooldownMs) && cooldownMs > 0 ? cooldownMs : DEFAULT_COOLDOWN_MS;
  entry.status = "cooldown";
  entry.cooldownUntil = Date.now() + delay;
  entry.failureCount += 1;
  entry.lastError = error ? { message: String(error).slice(0, 300), at: new Date().toISOString() } : entry.lastError;
  logger.warn(
    `AI Gateway: credential "${credentialId}" entering cooldown for ${Math.round(delay / 1000)}s (failure #${entry.failureCount}).`
  );
}

function markHealthy(credentialId) {
  const entry = get(credentialId);
  entry.status = "healthy";
  entry.cooldownUntil = null;
}

function remainingCooldownSeconds(credentialId) {
  const entry = get(credentialId);
  if (isHealthy(credentialId)) return 0;
  return Math.ceil((entry.cooldownUntil - Date.now()) / 1000);
}

/** Server-side/log-only snapshot — never send this to a client response. */
function snapshot() {
  const out = {};
  for (const [id, entry] of state.entries()) {
    out[id] = {
      status: entry.status,
      cooldownUntil: entry.cooldownUntil,
      failureCount: entry.failureCount,
      lastError: entry.lastError,
    };
  }
  return out;
}

module.exports = { isHealthy, markCooldown, markHealthy, remainingCooldownSeconds, snapshot };
