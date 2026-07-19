const mongoose = require('mongoose');

// Mirrors the old SQLite `oauth_states` table — short-lived CSRF-protection
// values for the LinkedIn OAuth flow. Rows are deleted as soon as they're
// consumed (see services/linkedin.service.js), same as before.
const oauthStateSchema = new mongoose.Schema(
  {
    state: { type: String, required: true, unique: true },
    user_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
  },
  {
    timestamps: { createdAt: 'created_at', updatedAt: false },
  }
);

module.exports = mongoose.model('OAuthState', oauthStateSchema);
