const mongoose = require('mongoose');

// Mirrors the old SQLite `users` table 1:1. `id` (string) is available for
// free via Mongoose's built-in virtual getter on `_id`, so every place in
// the app that reads `user.id` keeps working unchanged.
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

    linkedin_id: { type: String, default: null },
    linkedin_name: { type: String, default: null },
    linkedin_email: { type: String, default: null },
    linkedin_picture: { type: String, default: null },
    access_token: { type: String, default: null },
    refresh_token: { type: String, default: null },
    token_expiry: { type: Date, default: null },
    linkedin_connected: { type: Boolean, required: true, default: false },
  },
  {
    // Only `created_at` existed on the old table — no `updated_at` for users.
    timestamps: { createdAt: 'created_at', updatedAt: false },
  }
);

module.exports = mongoose.model('User', userSchema);
