const mongoose = require('mongoose');

// Phase 2.6 — AI Content Automation duplicate detection. Was previously a
// plain `content_hashes` collection reached via a second, separate
// MongoClient connection (services/mongo.service.js); now it's a Mongoose
// model on the same connection as everything else. contentHash = SHA256(url).
//
// Scoped per user_id: dedup must not be global, or one user's AI queue
// consuming a news URL would silently block every other user from ever
// getting a post about that same story.
const contentHashSchema = new mongoose.Schema(
  {
    user_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    contentHash: { type: String, required: true },
    url: { type: String, required: true },
    headline: { type: String, default: null },
    source: { type: String, default: null },
  },
  {
    timestamps: { createdAt: 'createdAt', updatedAt: false },
    collection: 'content_hashes',
  }
);

// Same URL can now be recorded once per user, never twice for the same user.
contentHashSchema.index({ user_id: 1, contentHash: 1 }, { unique: true });

module.exports = mongoose.model('ContentHash', contentHashSchema);
