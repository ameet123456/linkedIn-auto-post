const mongoose = require('mongoose');

// Mirrors the old SQLite `posts` table (including the Phase 2.6
// `origin` / `source_url` columns that used to be added via guarded
// ALTER TABLE). `id` (string) comes for free via Mongoose's `_id` virtual.
const postSchema = new mongoose.Schema(
  {
    user_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    linkedin_post_id: { type: String, default: null },
    content: { type: String, required: true },
    image_url: { type: String, default: null },
    status: {
      type: String,
      required: true,
      // 'pending_approval' — AI Auto Post "review" mode: generated but
      // not yet scheduled/published until the user approves it. Not used
      // by anything else; see automation.service.js.
      enum: ['draft', 'pending_approval', 'scheduled', 'publishing', 'published', 'failed'],
      default: 'draft',
    },
    scheduled_for: { type: Date, default: null },
    published_at: { type: Date, default: null },
    error_message: { type: String, default: null },

    // Phase 2.6 — 'user' for everything created through Compose (unchanged
    // behavior), 'ai' for posts the automation queued.
    origin: { type: String, required: true, default: 'user' },
    source_url: { type: String, default: null },
  },
  {
    timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' },
  }
);

// Same indexes the SQLite schema had.
postSchema.index({ user_id: 1 });
postSchema.index({ status: 1, scheduled_for: 1 });
postSchema.index({ origin: 1, status: 1 });

module.exports = mongoose.model('Post', postSchema);
