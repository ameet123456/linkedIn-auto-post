const User = require('../models/User');

async function saveLinkedInConnection(userId, profile, tokenData) {
  const tokenExpiry = tokenData.expires_in
    ? new Date(Date.now() + tokenData.expires_in * 1000)
    : null;

  return User.findByIdAndUpdate(
    userId,
    {
      linkedin_id: profile.sub,
      linkedin_name: profile.name,
      linkedin_email: profile.email || null,
      linkedin_picture: profile.picture || null,
      access_token: tokenData.access_token,
      refresh_token: tokenData.refresh_token || null,
      token_expiry: tokenExpiry,
      linkedin_connected: true,
    },
    { new: true }
  );
}

async function disconnectLinkedIn(userId) {
  return User.findByIdAndUpdate(
    userId,
    {
      linkedin_id: null,
      linkedin_name: null,
      linkedin_email: null,
      linkedin_picture: null,
      access_token: null,
      refresh_token: null,
      token_expiry: null,
      linkedin_connected: false,
    },
    { new: true }
  );
}

module.exports = { saveLinkedInConnection, disconnectLinkedIn };
