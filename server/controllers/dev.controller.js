const aiQueueService = require('../services/aiQueue.service');
const postService = require('../services/post.service');
const automationService = require('../services/automation.service');
const User = require('../models/User');
const logger = require('../utils/logger');

function devEndpointsEnabled() {
  return process.env.NODE_ENV !== 'production';
}

/**
 * POST /api/dev/generate-now
 * Runs one full generate -> dedupe -> queue cycle immediately for the
 * calling (authenticated) dev user, bypassing the normal queue-depth
 * check, so a developer can see AI posts appear without waiting for the
 * 5-minute automatic check. Uses whatever content strategy the dev user
 * has configured on the AI Auto Post page (defaults apply if they haven't
 * configured one yet — see automation.service.js resolveAutomation).
 */
async function generateNow(req, res) {
  if (!devEndpointsEnabled()) {
    return res.status(403).json({ success: false, message: 'Dev endpoints are disabled in production.' });
  }
  try {
    const user = await User.findById(req.user.id);
    const automation = await automationService.resolveAutomation(user);
    if (!automation.contentTypes.length && !automation.topics.length) {
      return res.status(400).json({
        success: false,
        message: 'Configure at least one content type or topic on the AI Auto Post page first.',
      });
    }
    const result = await aiQueueService.generateAndQueuePosts(req.user.id, automation, 3);
    res.json({ success: true, ...result });
  } catch (err) {
    logger.error('POST /api/dev/generate-now failed:', err);
    res.status(500).json({ success: false, message: err.message });
  }
}

/**
 * POST /api/dev/publish-now
 * Publishes the oldest queued AI post immediately (ignoring its
 * scheduled_for time) via the existing postService.publishPost(), so a
 * developer can exercise publishing without waiting for the interval.
 */
async function publishNow(req, res) {
  if (!devEndpointsEnabled()) {
    return res.status(403).json({ success: false, message: 'Dev endpoints are disabled in production.' });
  }
  try {
    const post = await aiQueueService.publishOldestQueuedNow();
    if (!post) {
      return res.json({ success: true, message: 'No queued AI posts to publish.' });
    }
    res.json({ success: true, post: postService.toPublicPost(post) });
  } catch (err) {
    logger.error('POST /api/dev/publish-now failed:', err);
    res.status(500).json({ success: false, message: err.message });
  }
}

module.exports = { generateNow, publishNow };
