const mongoose = require('mongoose');

// Mirrors the old SQLite `users` table 1:1. `id` (string) is available for
// free via Mongoose's built-in virtual getter on `_id`, so every place in
// the app that reads `user.id` keeps working unchanged.

const CONTENT_TYPES = ['industry_news', 'educational', 'insights', 'career', 'ai_technology'];
const PUBLISHING_MODES = ['review', 'auto', 'smart'];
const FREQUENCY_TYPES = ['per_day'];

/**
 * Per-user AI Auto Post configuration. `enabled` is the master ON/OFF
 * switch; `paused` only means something when enabled is true (ACTIVE vs
 * PAUSED vs OFF is derived as: !enabled -> OFF, enabled && paused -> PAUSED,
 * enabled && !paused -> ACTIVE). See services/automation.service.js for
 * all read/write logic and migration from the legacy `ai_automation_enabled`
 * boolean — nothing outside that service should touch these fields
 * directly, to keep validation and defaults in one place.
 */
const automationSchema = new mongoose.Schema(
  {
    enabled: { type: Boolean, required: true, default: false },
    paused: { type: Boolean, required: true, default: false },
    publishingMode: { type: String, enum: PUBLISHING_MODES, default: 'review' },
    contentTypes: [{ type: String, enum: CONTENT_TYPES }],
    topics: [{ type: String, trim: true, maxlength: 120 }],
    frequency: {
      type: { type: String, enum: FREQUENCY_TYPES, default: 'per_day' },
      postsPerDay: { type: Number, default: 1, min: 1, max: 6 },
    },
    postingWindow: {
      start: { type: String, default: '09:00' }, // "HH:MM", 24h, in `timezone`
      end: { type: String, default: '19:00' },
    },
    days: [{ type: String, enum: ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'] }],
    timezone: { type: String, default: 'Asia/Kolkata' },
    // Set the first time this user's config is migrated/initialized —
    // this, not any particular field's value, is what marks "has this
    // user's automation been set up yet" (Mongoose applies every field's
    // *default* on read regardless of whether it's actually stored in
    // Mongo yet, so an empty `days` or default `publishingMode` can't be
    // used to detect an unmigrated legacy document; this timestamp can).
    configuredAt: { type: Date, default: null },
    // Atomic per-user generation lock (see automation.service.js /
    // automation.service.js claimUserForGeneration) — a Mongo-level compare-
    // and-set so two overlapping scheduler ticks, or two server instances,
    // can never both generate for the same user at once. Deliberately a
    // plain Date compared server-side rather than in-memory state, so it
    // survives a restart safely (a stale lock just expires on its own).
    generationLockedUntil: { type: Date, default: null },
  },
  { _id: false }
);

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    password: { type: String, required: true },

    // Bumped on password change / explicit "log out everywhere". A JWT's
    // embedded token_version must match this value or requireAuth rejects
    // it — see middleware/auth.middleware.js. This is what makes logout
    // (and password reset/change) actually invalidate previously-issued
    // tokens instead of just clearing the cookie on one device.
    token_version: { type: Number, required: true, default: 0 },

    email_verified: { type: Boolean, required: true, default: false },
    email_verification_token_hash: { type: String, default: null },
    email_verification_expires: { type: Date, default: null },

    password_reset_token_hash: { type: String, default: null },
    password_reset_expires: { type: Date, default: null },

    linkedin_id: { type: String, default: null },
    linkedin_name: { type: String, default: null },
    linkedin_email: { type: String, default: null },
    linkedin_picture: { type: String, default: null },
    // access_token / refresh_token are stored encrypted (AES-256-GCM, see
    // utils/crypto.util.js) — always go through services/user.service.js
    // (saveLinkedInConnection / getDecryptedLinkedInTokens) rather than
    // reading these fields directly, or you'll get ciphertext.
    access_token: { type: String, default: null },
    refresh_token: { type: String, default: null },
    token_expiry: { type: Date, default: null },
    linkedin_connected: { type: Boolean, required: true, default: false },

    // Legacy single boolean, kept for backward compatibility — see
    // services/automation.service.js resolveAutomation() for how existing
    // users on this old flag are migrated the first time their automation
    // config is read. New code should read/write `automation` instead.
    ai_automation_enabled: { type: Boolean, required: true, default: false },

    automation: { type: automationSchema, default: () => ({}) },
  },
  {
    // Only `created_at` existed on the old table — no `updated_at` for users.
    timestamps: { createdAt: 'created_at', updatedAt: false },
  }
);

module.exports = mongoose.model('User', userSchema);
module.exports.CONTENT_TYPES = CONTENT_TYPES;
module.exports.PUBLISHING_MODES = PUBLISHING_MODES;
module.exports.FREQUENCY_TYPES = FREQUENCY_TYPES;
