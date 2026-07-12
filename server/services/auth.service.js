const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { db } = require('../database/db');

const SALT_ROUNDS = 10;

function findUserByEmail(email) {
  return db.prepare('SELECT * FROM users WHERE email = ?').get(email);
}

function findUserById(id) {
  return db.prepare('SELECT * FROM users WHERE id = ?').get(id);
}

async function createUser({ name, email, password }) {
  const hashed = await bcrypt.hash(password, SALT_ROUNDS);
  const stmt = db.prepare(
    'INSERT INTO users (name, email, password) VALUES (?, ?, ?)'
  );
  const result = stmt.run(name, email, hashed);
  return findUserById(result.lastInsertRowid);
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
