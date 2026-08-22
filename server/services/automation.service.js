/**
 * Everything about a user's AI Auto Post configuration lives here:
 * reading it (with backward-compatible migration from the old
 * `ai_automation_enabled` boolean), validating updates, computing the
 * next valid posting slot from their window/days/timezone/frequency, and
 * the atomic per-user generation lock that prevents overlapping scheduler
 * ticks (or, later, multiple server instances) from double-generating.
 *
 * Nothing outside this file should read/write `User.automation` directly.
 */

const { toZonedTime, fromZonedTime } = require('date-fns-tz');
const User = require('../models/User');
const logger = require('../utils/logger');
const { CONTENT_TYPES, PUBLISHING_MODES } = User;

const ALL_DAYS = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];
const WEEKDAYS = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday'];

const NEW_USER_DEFAULTS = {
  enabled: false,
  paused: false,
  publishingMode: 'review',
  contentTypes: [],
  topics: [],
  frequency: { type: 'per_day', postsPerDay: 1 },
  postingWindow: { start: '09:00', end: '19:00' },
  days: WEEKDAYS,
  timezone: 'Asia/Kolkata',
  generationLockedUntil: null,
};

/**
 * Backward-compat migration for users who predate AI Auto Post and only
 * ever had `ai_automation_enabled`. This runs lazily (on first read) and
 * persists the result so it only ever runs once per user.
 *
 * DECISION (documented per Part 15 of the spec): a user who had
 * ai_automation_enabled=true was already getting fully automatic
 * publishing on the old education-news pipeline at a fixed 45-minute
 * cadence with no approval step — silently switching them to "review"
 * mode would be a behavior change (posts would stop publishing until
 * manually approved), and silently keeping them on a hidden legacy path
 * would defeat the point of this migration. So: they're migrated to
 * publishingMode='auto' (matching their existing behavior), contentTypes
 * = ['industry_news'] (their existing content source), days = all seven
 * (the old scheduler only skipped Sunday — mirrored here as 6 days,
 * i.e. every day except Sunday), and a 3-posts/day frequency as a
 * reasonable approximation of the old interval-based cadence. This is a
 * judgment call, not a perfect behavioral clone — a genuinely identical
 * migration isn't possible since "per_day" and "every 45 minutes up to a
 * queue depth" are different models.
 */
const LEGACY_AUTO_MIGRATION = {
  enabled: true,
  paused: false,
  publishingMode: 'auto',
  contentTypes: ['industry_news'],
  topics: [],
  frequency: { type: 'per_day', postsPerDay: 3 },
  postingWindow: { start: '09:00', end: '19:00' },
  days: ALL_DAYS.filter((d) => d !== 'sunday'),
  timezone: 'Asia/Kolkata',
  generationLockedUntil: null,
};

function needsMigration(user) {
  // See the `configuredAt` comment in models/User.js for why this (and not
  // e.g. an empty `days` array or default publishingMode) is the correct
  // signal — Mongoose applies field defaults on every read, so those would
  // look identical for a genuinely-new user and a never-migrated legacy one.
  return !user.automation?.configuredAt;
}

/** Reads (and migrates + persists, if needed) one user's automation config. Never throws for a missing user — caller is expected to have already loaded it. */
async function resolveAutomation(user) {
  if (!needsMigration(user)) return user.automation;

  const defaults = user.ai_automation_enabled ? LEGACY_AUTO_MIGRATION : NEW_USER_DEFAULTS;
  user.automation = { ...defaults, configuredAt: new Date() };
  await user.save();
  logger.info(
    `Automation: migrated user ${user.id} (legacy ai_automation_enabled=${!!user.ai_automation_enabled}) -> publishingMode="${defaults.publishingMode}".`
  );
  return user.automation;
}

function validateSettingsPatch(patch) {
  const errors = [];

  if (patch.contentTypes !== undefined) {
    if (!Array.isArray(patch.contentTypes) || patch.contentTypes.some((t) => !CONTENT_TYPES.includes(t))) {
      errors.push(`contentTypes must only contain: ${CONTENT_TYPES.join(', ')}`);
    }
  }
  if (patch.topics !== undefined) {
    if (!Array.isArray(patch.topics) || patch.topics.some((t) => typeof t !== 'string' || !t.trim() || t.length > 120)) {
      errors.push('topics must be an array of short strings (max 120 characters each).');
    } else if (patch.topics.length > 20) {
      errors.push('You can have at most 20 custom topics.');
    }
  }
  if (patch.frequency !== undefined) {
    const postsPerDay = Number(patch.frequency?.postsPerDay);
    if (!Number.isInteger(postsPerDay) || postsPerDay < 1 || postsPerDay > 6) {
      errors.push('frequency.postsPerDay must be an integer between 1 and 6.');
    }
  }
  if (patch.postingWindow !== undefined) {
    const { start, end } = patch.postingWindow || {};
    const timeRe = /^([01]\d|2[0-3]):([0-5]\d)$/;
    if (!timeRe.test(start) || !timeRe.test(end)) {
      errors.push('postingWindow.start/end must be "HH:MM" 24-hour times.');
    } else if (toMinutes(start) >= toMinutes(end)) {
      errors.push('postingWindow.start must be before postingWindow.end.');
    }
  }
  if (patch.days !== undefined) {
    if (!Array.isArray(patch.days) || patch.days.length === 0 || patch.days.some((d) => !ALL_DAYS.includes(d))) {
      errors.push(`days must be a non-empty array from: ${ALL_DAYS.join(', ')}`);
    }
  }
  if (patch.timezone !== undefined) {
    if (typeof patch.timezone !== 'string' || !isValidTimezone(patch.timezone)) {
      errors.push('timezone must be a valid IANA timezone name.');
    }
  }
  if (patch.publishingMode !== undefined) {
    if (!PUBLISHING_MODES.includes(patch.publishingMode)) {
      errors.push(`publishingMode must be one of: ${PUBLISHING_MODES.join(', ')}`);
    }
    if (patch.publishingMode === 'smart') {
      errors.push('Smart Mode is coming soon and cannot be enabled yet.');
    }
  }

  return errors;
}

function isValidTimezone(tz) {
  try {
    Intl.DateTimeFormat(undefined, { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

async function updateSettings(userId, patch) {
  const user = await User.findById(userId);
  if (!user) return { error: 'User not found.', status: 404 };

  await resolveAutomation(user);

  const errors = validateSettingsPatch(patch);
  if (errors.length) return { error: errors.join(' '), status: 400 };

  if (patch.contentTypes !== undefined) user.automation.contentTypes = patch.contentTypes;
  if (patch.topics !== undefined) user.automation.topics = patch.topics.map((t) => t.trim());
  if (patch.frequency !== undefined) user.automation.frequency = { type: 'per_day', postsPerDay: Number(patch.frequency.postsPerDay) };
  if (patch.postingWindow !== undefined) user.automation.postingWindow = { start: patch.postingWindow.start, end: patch.postingWindow.end };
  if (patch.days !== undefined) user.automation.days = patch.days;
  if (patch.timezone !== undefined) user.automation.timezone = patch.timezone;
  if (patch.publishingMode !== undefined) user.automation.publishingMode = patch.publishingMode;

  await user.save();
  return { automation: user.automation };
}

/**
 * POST /api/automation/enable requires `confirmed: true` in the request
 * body whenever the saved publishingMode is 'auto' — a server-side
 * backstop (in addition to the frontend's confirmation modal) against
 * accidentally turning on unattended publishing with one click.
 */
async function enable(userId, { confirmed } = {}) {
  const user = await User.findById(userId);
  if (!user) return { error: 'User not found.', status: 404 };
  await resolveAutomation(user);

  if (!user.linkedin_connected) {
    return { error: 'Connect your LinkedIn account before enabling AI Auto Post.', status: 400 };
  }
  if (!user.automation.contentTypes.length && !user.automation.topics.length) {
    return { error: 'Choose at least one content type or topic before enabling AI Auto Post.', status: 400 };
  }
  if (user.automation.publishingMode === 'smart') {
    return { error: 'Smart Mode is coming soon and cannot be enabled yet.', status: 400 };
  }
  if (user.automation.publishingMode === 'auto' && !confirmed) {
    return { error: 'Auto-publish requires explicit confirmation.', status: 400 };
  }

  user.automation.enabled = true;
  user.automation.paused = false;
  user.ai_automation_enabled = true; // keep the legacy flag in sync for any code that still reads it
  await user.save();
  return { automation: user.automation };
}

async function pause(userId) {
  const user = await User.findById(userId);
  if (!user) return { error: 'User not found.', status: 404 };
  await resolveAutomation(user);
  if (!user.automation.enabled) return { error: 'AI Auto Post is not on.', status: 400 };

  user.automation.paused = true;
  await user.save();
  return { automation: user.automation };
}

async function resume(userId) {
  const user = await User.findById(userId);
  if (!user) return { error: 'User not found.', status: 404 };
  await resolveAutomation(user);
  if (!user.automation.enabled) return { error: 'AI Auto Post is off. Turn it on instead of resuming.', status: 400 };

  user.automation.paused = false;
  await user.save();
  return { automation: user.automation };
}

async function disable(userId) {
  const user = await User.findById(userId);
  if (!user) return { error: 'User not found.', status: 404 };
  await resolveAutomation(user);

  user.automation.enabled = false;
  user.automation.paused = false;
  user.ai_automation_enabled = false;
  await user.save();
  return { automation: user.automation };
}

function toMinutes(hhmm) {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

const DAY_NAMES = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];

/**
 * Computes the next valid slot (a UTC Date) for a new AI post, given the
 * user's posting window/days/timezone/frequency and the last slot already
 * used. Spaces posts evenly across the window based on postsPerDay, skips
 * disallowed days, and rolls over to the next allowed day once the window
 * for "today" is full — capped at 14 days out as a sanity bound so a
 * misconfigured/empty `days` array can never loop forever (validation
 * already requires at least one day, but this is cheap insurance).
 */
function computeNextSlot(automation, referenceUtcDate, lastUsedUtcDate) {
  const { postingWindow, days, timezone, frequency } = automation;
  const windowStart = toMinutes(postingWindow.start);
  const windowEnd = toMinutes(postingWindow.end);
  const spacing = Math.max(15, Math.floor((windowEnd - windowStart) / Math.max(1, frequency.postsPerDay)));

  let local = toZonedTime(referenceUtcDate, timezone);
  if (lastUsedUtcDate) {
    const lastLocal = toZonedTime(lastUsedUtcDate, timezone);
    if (lastLocal > local) {
      local = new Date(lastLocal.getTime() + spacing * 60 * 1000);
    }
  }

  for (let i = 0; i < 14; i++) {
    const minutesOfDay = local.getHours() * 60 + local.getMinutes();
    const dayName = DAY_NAMES[local.getDay()];

    if (!days.includes(dayName)) {
      local = startOfNextDayAtWindowStart(local, windowStart);
      continue;
    }
    if (minutesOfDay < windowStart) {
      local.setHours(Math.floor(windowStart / 60), windowStart % 60, 0, 0);
      continue;
    }
    if (minutesOfDay >= windowEnd) {
      local = startOfNextDayAtWindowStart(local, windowStart);
      continue;
    }
    // Valid day + inside the window.
    return fromZonedTime(local, timezone);
  }

  // Should be unreachable given validation guarantees >=1 allowed day.
  return fromZonedTime(local, timezone);
}

function startOfNextDayAtWindowStart(localDate, windowStartMinutes) {
  const next = new Date(localDate);
  next.setDate(next.getDate() + 1);
  next.setHours(Math.floor(windowStartMinutes / 60), windowStartMinutes % 60, 0, 0);
  return next;
}

/**
 * Atomic per-user claim: only one caller (this process or, in a future
 * multi-instance deployment, any other instance) can hold a user's
 * generation lock at a time. This is a plain findOneAndUpdate compare-
 * and-set against MongoDB, not an in-memory flag, so it's safe across
 * overlapping cron ticks AND across a server restart — a crashed process
 * simply leaves the lock to expire on its own rather than deadlocking the
 * user's automation forever.
 */
async function claimUserForGeneration(userId, lockDurationMs = 5 * 60 * 1000) {
  const now = new Date();
  const claimed = await User.findOneAndUpdate(
    {
      _id: userId,
      $or: [{ 'automation.generationLockedUntil': null }, { 'automation.generationLockedUntil': { $lt: now } }],
    },
    { $set: { 'automation.generationLockedUntil': new Date(now.getTime() + lockDurationMs) } },
    { new: true }
  );
  return claimed; // null if another process already holds the lock
}

async function releaseUserGenerationLock(userId) {
  await User.updateOne({ _id: userId }, { $set: { 'automation.generationLockedUntil': null } });
}

/** Server-side/log-safe summary — no provider/queue internals, just what the product UI shows. */
async function getSummary(userId, PostModel) {
  const user = await User.findById(userId);
  if (!user) return null;
  const automation = await resolveAutomation(user);

  const queued = await PostModel.find({
    user_id: userId,
    origin: 'ai',
    status: { $in: ['pending_approval', 'scheduled'] },
  }).sort({ scheduled_for: 1, created_at: 1 });

  const nextScheduled = queued.find((p) => p.status === 'scheduled' && p.scheduled_for);

  const status = !automation.enabled ? 'off' : automation.paused ? 'paused' : 'active';

  return {
    status, // 'active' | 'paused' | 'off'
    automation,
    queueCount: queued.length,
    pendingApprovalCount: queued.filter((p) => p.status === 'pending_approval').length,
    nextPost: nextScheduled ? { id: nextScheduled.id, scheduledFor: nextScheduled.scheduled_for } : null,
  };
}

module.exports = {
  resolveAutomation,
  updateSettings,
  enable,
  pause,
  resume,
  disable,
  computeNextSlot,
  claimUserForGeneration,
  releaseUserGenerationLock,
  getSummary,
  CONTENT_TYPES,
  PUBLISHING_MODES,
  ALL_DAYS,
};
