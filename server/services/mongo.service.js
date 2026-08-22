const crypto = require('crypto');
const ContentHash = require('../models/ContentHash');

function hashUrl(url) {
  return crypto.createHash('sha256').update(String(url).trim().toLowerCase()).digest('hex');
}

/**
 * Per the PRD: contentHash = SHA256(url). If this user has already seen the
 * hash, skip (duplicate); otherwise store it and treat the URL as new for
 * them. Scoped per user_id — the same URL can be independently claimed by
 * different users' AI queues.
 *
 * Returns true  -> URL is new for this user, has been recorded, safe to queue.
 * Returns false -> this user already saw the URL, caller should skip it.
 *
 * Uses the same shared Mongoose connection as every other model now — the
 * unique (user_id, contentHash) index on the model still makes this atomic:
 * two overlapping generation runs for the same user can never both "win" on
 * the same URL.
 */
async function registerIfNew(userId, url, meta = {}) {
  const contentHash = hashUrl(url);
  try {
    await ContentHash.create({
      user_id: userId,
      contentHash,
      url,
      headline: meta.headline || null,
      source: meta.source || null,
    });
    return true;
  } catch (err) {
    if (err.code === 11000) return false; // duplicate key -> this user already saw it
    throw err;
  }
}

module.exports = { registerIfNew, hashUrl };
