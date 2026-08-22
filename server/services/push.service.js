const webpush = require('web-push');
const PushSubscription = require('../models/PushSubscription');
const logger = require('../utils/logger');

const VAPID_PUBLIC_KEY = process.env.VAPID_PUBLIC_KEY;
const VAPID_PRIVATE_KEY = process.env.VAPID_PRIVATE_KEY;

// web-push requires subject to be a "mailto:" or "https:" URL, not a bare
// email — auto-fix the common case instead of crashing the whole server
// over one malformed env var in an optional feature.
let VAPID_SUBJECT = process.env.VAPID_SUBJECT || 'mailto:admin@example.com';
if (!/^mailto:|^https?:\/\//i.test(VAPID_SUBJECT)) {
  VAPID_SUBJECT = `mailto:${VAPID_SUBJECT}`;
}

let configured = Boolean(VAPID_PUBLIC_KEY && VAPID_PRIVATE_KEY);
if (configured) {
  try {
    webpush.setVapidDetails(VAPID_SUBJECT, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY);
  } catch (err) {
    // Never let a bad VAPID_* value take down the whole app — push is one
    // optional feature, not core plumbing. Log clearly and just disable it.
    configured = false;
    logger.error(`Push notifications disabled: invalid VAPID configuration (${err.message}).`);
  }
} else {
  logger.warn('Push notifications disabled: VAPID_PUBLIC_KEY/VAPID_PRIVATE_KEY not set.');
}

function getPublicKey() {
  return configured ? VAPID_PUBLIC_KEY : null;
}

/** Upsert by endpoint — re-subscribing on the same device just refreshes keys. */
async function subscribe(userId, subscription) {
  const { endpoint, keys } = subscription || {};
  if (!endpoint || !keys?.p256dh || !keys?.auth) {
    throw new Error('Invalid push subscription.');
  }
  await PushSubscription.findOneAndUpdate(
    { endpoint },
    { user_id: userId, endpoint, keys: { p256dh: keys.p256dh, auth: keys.auth } },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );
}

async function unsubscribe(userId, endpoint) {
  if (!endpoint) return;
  await PushSubscription.deleteOne({ endpoint, user_id: userId });
}

/**
 * Sends a short push notification to every device this user has subscribed
 * on. Keep payloads small and clear: a title, one short line of body text,
 * and — only when there's somewhere useful to go (e.g. a published post's
 * LinkedIn link) — a url. Never blocks the caller on delivery failures;
 * dead subscriptions (410/404) are pruned automatically.
 */
async function notifyUser(userId, { title, body, url = null }) {
  if (!configured) {
    logger.warn(`Push notify skipped for user ${userId}: VAPID not configured.`);
    return;
  }
  if (!userId) {
    logger.warn('Push notify skipped: no userId provided.');
    return;
  }

  const subs = await PushSubscription.find({ user_id: userId });
  if (subs.length === 0) {
    logger.info(`Push notify skipped for user ${userId}: no subscriptions on file.`);
    return;
  }

  const payload = JSON.stringify({ title, body, url });
  let sent = 0;

  await Promise.all(
    subs.map(async (sub) => {
      try {
        await webpush.sendNotification(
          { endpoint: sub.endpoint, keys: { p256dh: sub.keys.p256dh, auth: sub.keys.auth } },
          payload
        );
        sent += 1;
      } catch (err) {
        if (err.statusCode === 404 || err.statusCode === 410) {
          await PushSubscription.deleteOne({ _id: sub._id });
          logger.warn(`Push subscription expired/gone for user ${userId}, removed.`);
        } else {
          logger.error('Push send failed:', err.statusCode, err.body || err.message);
        }
      }
    })
  );

  logger.info(`Push notify "${title}" for user ${userId}: sent to ${sent}/${subs.length} device(s).`);
}

module.exports = { getPublicKey, subscribe, unsubscribe, notifyUser };