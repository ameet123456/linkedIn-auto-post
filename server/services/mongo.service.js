const crypto = require('crypto');
const ContentHash = require('../models/ContentHash');

function hashUrl(url) {
  return crypto.createHash('sha256').update(String(url).trim().toLowerCase()).digest('hex');
}

/**
 * Per the PRD: contentHash = SHA256(url). If the hash already exists,
 * skip (duplicate); otherwise store it and treat the URL as new.
 *
 * Returns true  -> URL is new, has been recorded, safe to queue.
 * Returns false -> URL was already seen, caller should skip it.
 *
 * Uses the same shared Mongoose connection as every other model now — the
 * unique index on contentHash (declared on the model) still makes this
 * atomic: two overlapping generation runs can never both "win" on the same
 * URL.
 */
async function registerIfNew(url, meta = {}) {
  const contentHash = hashUrl(url);
  try {
    await ContentHash.create({
      contentHash,
      url,
      headline: meta.headline || null,
      source: meta.source || null,
    });
    return true;
  } catch (err) {
    if (err.code === 11000) return false; // duplicate key -> already seen
    throw err;
  }
}

module.exports = { registerIfNew, hashUrl };
