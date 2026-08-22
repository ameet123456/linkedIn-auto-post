const mongoose = require('mongoose');
const logger = require('../utils/logger');

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017';
const MONGODB_DB_NAME = process.env.MONGODB_DB_NAME || 'linkedconnect';

mongoose.set('strictQuery', true);

/**
 * Connects the single shared Mongoose connection used by every model in the
 * app (User, Post, OAuthState, ContentHash). Replaces the old node:sqlite
 * `initDb()` — called once at server startup, before the HTTP server starts
 * accepting requests.
 */
async function connectDB() {
  await mongoose.connect(MONGODB_URI, { dbName: MONGODB_DB_NAME });
  logger.info(`MongoDB connected: ${MONGODB_DB_NAME}`);
  return mongoose.connection;
}

async function closeDB() {
  await mongoose.disconnect();
}

module.exports = { connectDB, closeDB };
