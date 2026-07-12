const express = require('express');
const router = express.Router();
const devController = require('../controllers/dev.controller');
const { requireAuth } = require('../middleware/auth.middleware');

// Development-only endpoints for exercising Phase 2.6 AI automation
// immediately, instead of waiting on the cron intervals. Actually disabled
// in production inside the controller (NODE_ENV check), same auth as every
// other route in the app.
router.post('/generate-now', requireAuth, devController.generateNow);
router.post('/publish-now', requireAuth, devController.publishNow);

module.exports = router;
