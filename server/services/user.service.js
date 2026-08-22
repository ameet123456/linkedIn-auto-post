const User = require('../models/User');
const { encrypt, decrypt } = require('../utils/crypto.util');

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
      access_token: encrypt(tokenData.access_token),
      refresh_token: encrypt(tokenData.refresh_token || null),
      token_expiry: tokenExpiry,
      linkedin_connected: true,
    },
    { new: true }
  );
}

/**
 * Persists a refreshed access token (and rotated refresh token, if
 * LinkedIn issued a new one) after services/linkedin.service.js
 * refreshAccessToken() succeeds. Keeps encryption entirely inside this
 * service — callers never touch ciphertext directly.
 */
async function updateLinkedInTokens(userId, tokenData) {
  const tokenExpiry = tokenData.expires_in
    ? new Date(Date.now() + tokenData.expires_in * 1000)
    : null;

  const update = {
    access_token: encrypt(tokenData.access_token),
    token_expiry: tokenExpiry,
  };
  // LinkedIn may or may not rotate the refresh token on each refresh call —
  // only overwrite it if a new one was actually returned.
  if (tokenData.refresh_token) {
    update.refresh_token = encrypt(tokenData.refresh_token);
  }

  return User.findByIdAndUpdate(userId, update, { new: true });
}

/**
 * Returns { accessToken, refreshToken } decrypted, or nulls if the user
 * has never connected LinkedIn. This is the ONLY place outside
 * crypto.util.js that should call decrypt() on these fields.
 */
function getDecryptedLinkedInTokens(user) {
  return {
    accessToken: decrypt(user.access_token),
    refreshToken: decrypt(user.refresh_token),
  };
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

module.exports = {
  saveLinkedInConnection,
  updateLinkedInTokens,
  getDecryptedLinkedInTokens,
  disconnectLinkedIn,
};
