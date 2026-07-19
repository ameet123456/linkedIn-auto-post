const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const User = require('../models/User');

const SALT_ROUNDS = 10;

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

function generateToken(user) {
  return jwt.sign(
    { id: user.id, email: user.email },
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
    linkedin_id: user.linkedin_id,
    linkedin_name: user.linkedin_name,
    linkedin_email: user.linkedin_email,
    linkedin_picture: user.linkedin_picture,
    linkedin_connected: !!user.linkedin_connected,
    token_expiry: user.token_expiry,
    created_at: user.created_at,
  };
}

module.exports = {
  findUserByEmail,
  findUserById,
  createUser,
  verifyPassword,
  generateToken,
  toPublicUser,
};
