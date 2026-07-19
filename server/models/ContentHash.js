const mongoose = require('mongoose');

// Phase 2.6 — AI Content Automation duplicate detection. Was previously a
// plain `content_hashes` collection reached via a second, separate
// MongoClient connection (services/mongo.service.js); now it's a Mongoose
// model on the same connection as everything else. contentHash = SHA256(url).
const contentHashSchema = new mongoose.Schema(
  {
    contentHash: { type: String, required: true, unique: true },
    url: { type: String, required: true },
    headline: { type: String, default: null },
    source: { type: String, default: null },
  },
  {
    timestamps: { createdAt: 'createdAt', updatedAt: false },
    collection: 'content_hashes',
  }
);

module.exports = mongoose.model('ContentHash', contentHashSchema);
