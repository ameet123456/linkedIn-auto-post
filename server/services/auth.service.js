const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const User = require('../models/User');
const { createTokenPair, hashToken } = require('../utils/token.util');

const SALT_ROUNDS = 10;
const VERIFICATION_TOKEN_TTL_MINUTES = 24 * 60; // 24 hours
const PASSWORD_RESET_TOKEN_TTL_MINUTES = 60; // 1 hour

async function findUserByEmail(email) {
  return User.findOne({ email });
}

async function findUserById(id) {
  if (!mongoose.Types.ObjectId.isValid(id)) return null;
  return User.findById(id);
}

async function createUser({ name, email, password }) {
  const hashed = await bcrypt.hash(password, SALT_ROUNDS);
  return User.create({ name, email, password: hashed });
}

async function verifyPassword(plainPassword, hashedPassword) {
  return bcrypt.compare(plainPassword, hashedPassword);
}

// token_version is embedded so requireAuth can reject tokens issued before
// the user's last logout-everywhere / password change, even though JWTs
// are otherwise stateless. See models/User.js for the field and
// middleware/auth.middleware.js for the check.
function generateToken(user) {
  return jwt.sign(
    { id: user.id, email: user.email, token_version: user.token_version || 0 },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
  );
}

// Strips sensitive fields before sending a user object to the client.
function toPublicUser(user) {
  if (!user) return null;
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    email_verified: !!user.email_verified,
    linkedin_id: user.linkedin_id,
    linkedin_name: user.linkedin_name,
    linkedin_email: user.linkedin_email,
    linkedin_picture: user.linkedin_picture,
    linkedin_connected: !!user.linkedin_connected,
    ai_automation_enabled: !!user.ai_automation_enabled,
    token_expiry: user.token_expiry,
    created_at: user.created_at,
  };
}

/**
 * Generates a fresh email-verification token for a user, stores its hash +
 * expiry, and returns the RAW token (to be emailed, never stored). Used
 * both on register and on "resend verification email".
 */
async function issueEmailVerificationToken(userId) {
  const { rawToken, tokenHash, expiresAt } = createTokenPair(VERIFICATION_TOKEN_TTL_MINUTES);
  await User.findByIdAndUpdate(userId, {
    email_verification_token_hash: tokenHash,
    email_verification_expires: expiresAt,
  });
  return rawToken;
}

/**
 * Consumes a raw verification token from an emailed link. Returns the
 * updated user on success, or null if the token is invalid/expired (the
 * caller should treat both cases identically to avoid leaking which one it
 * was).
 */
async function verifyEmailToken(rawToken) {
  if (!rawToken) return null;
  const tokenHash = hashToken(rawToken);

  const user = await User.findOne({
    email_verification_token_hash: tokenHash,
    email_verification_expires: { $gt: new Date() },
  });
  if (!user) return null;

  user.email_verified = true;
  user.email_verification_token_hash = null;
  user.email_verification_expires = null;
  await user.save();
  return user;
}

/**
 * Generates a fresh password-reset token, stores its hash + expiry, and
 * returns the RAW token to be emailed. Always call this even if you're not
 * sure the user exists at the call site — callers should look the user up
 * first and simply skip calling this (while still returning a generic
 * "check your email" response) to avoid leaking account existence.
 */
async function issuePasswordResetToken(userId) {
  const { rawToken, tokenHash, expiresAt } = createTokenPair(PASSWORD_RESET_TOKEN_TTL_MINUTES);
  await User.findByIdAndUpdate(userId, {
    password_reset_token_hash: tokenHash,
    password_reset_expires: expiresAt,
  });
  return rawToken;
}

/**
 * Consumes a raw password-reset token and sets a new password. Also bumps
 * token_version, which invalidates every session that existed before the
 * reset — important, since a password reset is often triggered precisely
 * because an account may have been compromised.
 */
async function resetPasswordWithToken(rawToken, newPassword) {
  if (!rawToken) return null;
  const tokenHash = hashToken(rawToken);

  const user = await User.findOne({
    password_reset_token_hash: tokenHash,
    password_reset_expires: { $gt: new Date() },
  });
  if (!user) return null;

  user.password = await bcrypt.hash(newPassword, SALT_ROUNDS);
  user.password_reset_token_hash = null;
  user.password_reset_expires = null;
  user.token_version = (user.token_version || 0) + 1;
  await user.save();
  return user;
}

/**
 * Authenticated password change (user knows their current password).
 * Also bumps token_version — every OTHER session gets logged out, but the
 * caller re-issues a fresh token for the current session immediately after
 * calling this so the user themselves isn't logged out mid-flow.
 */
async function changePassword(userId, currentPassword, newPassword) {
  const user = await User.findById(userId);
  if (!user) return { ok: false, reason: 'not_found' };

  const valid = await bcrypt.compare(currentPassword, user.password);
  if (!valid) return { ok: false, reason: 'invalid_current_password' };

  user.password = await bcrypt.hash(newPassword, SALT_ROUNDS);
  user.token_version = (user.token_version || 0) + 1;
  await user.save();
  return { ok: true, user };
}

/** Bumps token_version with no other change — used for "log out everywhere". */
async function invalidateAllSessions(userId) {
  return User.findByIdAndUpdate(userId, { $inc: { token_version: 1 } }, { new: true });
}

module.exports = {
  findUserByEmail,
  findUserById,
  createUser,
  verifyPassword,
  generateToken,
  toPublicUser,
  issueEmailVerificationToken,
  verifyEmailToken,
  issuePasswordResetToken,
  resetPasswordWithToken,
  changePassword,
  invalidateAllSessions,
};
