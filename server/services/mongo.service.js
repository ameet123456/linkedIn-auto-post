const { MongoClient } = require('mongodb');
const crypto = require('crypto');

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017';
const MONGODB_DB_NAME = process.env.MONGODB_DB_NAME || 'linkedconnect';

let connectPromise = null;
let collectionPromise = null;

/**
 * Lazily connects on first use (not at require-time) so the rest of the
 * server can start even if Mongo isn't reachable yet; the error only
 * surfaces when a generation cycle actually needs duplicate detection.
 */
function getCollection() {
  if (!collectionPromise) {
    const client = new MongoClient(MONGODB_URI);
    connectPromise = client.connect();
    collectionPromise = connectPromise.then(async (connectedClient) => {
      const collection = connectedClient.db(MONGODB_DB_NAME).collection('content_hashes');
      // Unique index makes duplicate detection atomic: two overlapping
      // generation runs can never both "win" on the same URL.
      await collection.createIndex({ contentHash: 1 }, { unique: true });
      return collection;
    });
  }
  return collectionPromise;
}

function hashUrl(url) {
  return crypto.createHash('sha256').update(String(url).trim().toLowerCase()).digest('hex');
}

/**
 * Per the PRD: contentHash = SHA256(url). If the hash already exists,
 * skip (duplicate); otherwise store it and treat the URL as new.
 *
 * Returns true  -> URL is new, has been recorded, safe to queue.
 * Returns false -> URL was already seen, caller should skip it.
 */
async function registerIfNew(url, meta = {}) {
  const collection = await getCollection();
  const contentHash = hashUrl(url);
  try {
    await collection.insertOne({
      contentHash,
      url,
      headline: meta.headline || null,
      source: meta.source || null,
      createdAt: new Date(),
    });
    return true;
  } catch (err) {
    if (err.code === 11000) return false; // duplicate key -> already seen
    throw err;
  }
}

async function closeMongo() {
  if (connectPromise) {
    const client = await connectPromise;
    await client.close();
  }
}

module.exports = { registerIfNew, hashUrl, closeMongo };
