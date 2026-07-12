const { db } = require('../database/db');

function saveLinkedInConnection(userId, profile, tokenData) {
  const tokenExpiry = tokenData.expires_in
    ? new Date(Date.now() + tokenData.expires_in * 1000).toISOString()
    : null;

  const stmt = db.prepare(`
    UPDATE users SET
      linkedin_id = ?,
      linkedin_name = ?,
      linkedin_email = ?,
      linkedin_picture = ?,
      access_token = ?,
      refresh_token = ?,
      token_expiry = ?,
      linkedin_connected = 1
    WHERE id = ?
  `);

  stmt.run(
    profile.sub,
    profile.name,
    profile.email || null,
    profile.picture || null,
    tokenData.access_token,
    tokenData.refresh_token || null,
    tokenExpiry,
    userId
  );

  return db.prepare('SELECT * FROM users WHERE id = ?').get(userId);
}

function disconnectLinkedIn(userId) {
  const stmt = db.prepare(`
    UPDATE users SET
      linkedin_id = NULL,
      linkedin_name = NULL,
      linkedin_email = NULL,
      linkedin_picture = NULL,
      access_token = NULL,
      refresh_token = NULL,
      token_expiry = NULL,
      linkedin_connected = 0
    WHERE id = ?
  `);
  stmt.run(userId);
  return db.prepare('SELECT * FROM users WHERE id = ?').get(userId);
}

module.exports = { saveLinkedInConnection, disconnectLinkedIn };
