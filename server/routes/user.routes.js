const express = require('express');
const logger = require('../utils/logger');
const router = express.Router();
const { requireAuth } = require('../middleware/auth.middleware');
const authService = require('../services/auth.service');
const pushService = require('../services/push.service');

// GET /api/user/push/public-key — needed client-side before subscribe() can
// run; the VAPID public key isn't sensitive, so no auth required.
router.get('/push/public-key', (req, res) => {
  const key = pushService.getPublicKey();
  if (!key) return res.status(503).json({ success: false, message: 'Push notifications are not configured.' });
  res.json({ success: true, publicKey: key });
});

router.post('/push/subscribe', requireAuth, async (req, res) => {
  try {
    await pushService.subscribe(req.user.id, req.body?.subscription);
    res.json({ success: true });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message || 'Could not save subscription.' });
  }
});

router.post('/push/unsubscribe', requireAuth, async (req, res) => {
  try {
    await pushService.unsubscribe(req.user.id, req.body?.endpoint);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Could not remove subscription.' });
  }
});

// POST /api/user/ai-automation — opt in/out of the automated AI post
// pipeline. Off by default (see User.ai_automation_enabled); requires
// LinkedIn to already be connected, since automation publishes there.
router.post('/ai-automation', requireAuth, async (req, res) => {
  try {
    const enabled = Boolean(req.body?.enabled);
    const user = await authService.findUserById(req.user.id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }
    if (enabled && !user.linkedin_connected) {
      return res.status(400).json({ success: false, message: 'Connect LinkedIn before enabling AI automation.' });
    }
    user.ai_automation_enabled = enabled;
    await user.save();
    return res.json({ success: true, user: authService.toPublicUser(user) });
  } catch (err) {
    logger.error('POST /api/user/ai-automation error:', err);
    return res.status(500).json({ success: false, message: 'Could not update AI automation setting.' });
  }
});

// GET /api/user/me — convenience alias, same as /api/auth/me
router.get('/me', requireAuth, async (req, res) => {
  try {
    const user = await authService.findUserById(req.user.id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }
    return res.json({ success: true, user: authService.toPublicUser(user) });
  } catch (err) {
    logger.error('GET /api/user/me error:', err);
    return res.status(500).json({ success: false, message: 'Could not load your profile.' });
  }
});

module.exports = router;
