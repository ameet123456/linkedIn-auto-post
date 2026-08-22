require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const cookieParser = require('cookie-parser');
const mongoose = require('mongoose');

const { validateEnv } = require('./config/env');
const { connectDB } = require('./database/db');
const { UPLOAD_DIR } = require('./middleware/upload.middleware');
const { generalLimiter } = require('./middleware/rateLimit.middleware');
const { startScheduler } = require('./services/scheduler.service');
const { startAiScheduler } = require('./services/aiScheduler.service');
const authRoutes = require('./routes/auth.routes');
const linkedinRoutes = require('./routes/linkedin.routes');
const userRoutes = require('./routes/user.routes');
const postRoutes = require('./routes/post.routes');
const automationRoutes = require('./routes/automation.routes');
const demoRoutes = require('./routes/demo.routes');
const logger = require('./utils/logger');

validateEnv();

const app = express();
const PORT = process.env.PORT || 5000;
const CLIENT_URL = process.env.CLIENT_URL || 'http://localhost:5173';
const IS_PRODUCTION = process.env.NODE_ENV === 'production';

app.set('trust proxy', 1); // needed for correct req.ip behind a reverse proxy (rate limiting)
app.use(helmet({
  // Post images in /uploads are fetched cross-origin by the SPA (different
  // port than the API); Helmet's default same-origin CORP would block them.
  crossOriginResourcePolicy: { policy: 'cross-origin' },
}));
app.use(cors({ origin: CLIENT_URL, credentials: true }));
app.use(express.json({ limit: '20kb' })); // generous for post content/JSON bodies; images go via multipart, not JSON
app.use(cookieParser());

// Serves locally-stored post images (Phase 2). Files live outside the repo
// under server/uploads and are referenced by posts.image_url as /uploads/<file>.
app.use('/uploads', express.static(UPLOAD_DIR));

// Checks actual MongoDB connectivity rather than just "the process is
// alive" — readyState 1 is 'connected'. A load balancer or uptime monitor
// pointed at this now genuinely reflects whether the app can serve
// requests, not just whether the Node process is running.
app.get('/api/health', (req, res) => {
  const dbConnected = mongoose.connection.readyState === 1;
  const status = dbConnected ? 200 : 503;
  res.status(status).json({
    success: dbConnected,
    message: dbConnected ? 'Server is running.' : 'Server is running but the database is not connected.',
    db: dbConnected ? 'connected' : 'disconnected',
  });
});

app.use('/api', generalLimiter);
app.use('/api/auth', authRoutes);
app.use('/api/linkedin', linkedinRoutes);
app.use('/api/user', userRoutes);
app.use('/api/posts', postRoutes);
app.use('/api/automation', automationRoutes);

// Dev-only manual-trigger routes (POST /api/dev/generate-now,
// /api/dev/publish-now) are never mounted in production at all, rather
// than relying solely on the in-handler NODE_ENV check in
// controllers/dev.controller.js — defense in depth, and one less route to
// appear in production route listings / API scanners.
if (!IS_PRODUCTION) {
  const devRoutes = require('./routes/dev.routes');
  app.use('/api/dev', devRoutes);
}

// Public homepage demo — the global json() parser above already applies a
// 20kb body limit; the demo route is additionally guarded below (max
// prompt length + a stricter payload-size check) plus its own rate
// limiters, since this is the one endpoint any anonymous visitor can hit.
app.use('/api/demo', demoRoutes);

// 404 handler
app.use((req, res) => {
  res.status(404).json({ success: false, message: 'Route not found.' });
});

// Global error handler
app.use((err, req, res, next) => {
  logger.error(err);
  res.status(500).json({ success: false, message: 'Internal server error.' });
});

let server;

async function start() {
  try {
    await connectDB();
  } catch (err) {
    logger.error('❌ Failed to connect to MongoDB:', err.message);
    process.exit(1);
  }

  server = app.listen(PORT, () => {
    logger.info(`✅ Server running at http://localhost:${PORT}`);
    startScheduler();
    startAiScheduler();
  });
}

/**
 * Graceful shutdown: stop accepting new connections, let in-flight requests
 * finish, then close the Mongo connection cleanly. Without this, every
 * redeploy/restart on a platform that sends SIGTERM (Render, Railway,
 * Docker, Kubernetes, etc.) hard-kills in-flight requests and can leave the
 * Mongo connection in a bad state.
 */
function shutdown(signal) {
  logger.info(`${signal} received — shutting down gracefully...`);

  const forceExitTimer = setTimeout(() => {
    logger.error('Graceful shutdown timed out — forcing exit.');
    process.exit(1);
  }, 10_000);
  forceExitTimer.unref();

  if (!server) {
    process.exit(0);
    return;
  }

  server.close(async (err) => {
    if (err) {
      logger.error('Error while closing HTTP server:', err.message);
    }
    try {
      await mongoose.connection.close(false);
      logger.info('MongoDB connection closed.');
    } catch (closeErr) {
      logger.error('Error while closing MongoDB connection:', closeErr.message);
    } finally {
      clearTimeout(forceExitTimer);
      process.exit(err ? 1 : 0);
    }
  });
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

start();
