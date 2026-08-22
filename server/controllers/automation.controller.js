const automationService = require('../services/automation.service');
const User = require('../models/User');
const Post = require('../models/Post');
const postService = require('../services/post.service');
const logger = require('../utils/logger');

/** GET /api/automation — full config + status summary for the calling user. */
async function getAutomation(req, res) {
  try {
    const summary = await automationService.getSummary(req.user.id, Post);
    if (!summary) return res.status(404).json({ success: false, message: 'User not found.' });
    res.json({ success: true, ...summary });
  } catch (err) {
    logger.error('GET /api/automation error:', err.message);
    res.status(500).json({ success: false, message: 'Could not load your AI Auto Post settings.' });
  }
}

/** PUT /api/automation/settings — update content strategy / schedule / publishing mode. Does not turn automation on by itself. */
async function updateSettings(req, res) {
  try {
    const { contentTypes, topics, frequency, postingWindow, days, timezone, publishingMode } = req.body || {};
    const result = await automationService.updateSettings(req.user.id, {
      contentTypes,
      topics,
      frequency,
      postingWindow,
      days,
      timezone,
      publishingMode,
    });
    if (result.error) return res.status(result.status).json({ success: false, message: result.error });
    res.json({ success: true, automation: result.automation });
  } catch (err) {
    logger.error('PUT /api/automation/settings error:', err.message);
    res.status(500).json({ success: false, message: 'Could not save your AI Auto Post settings.' });
  }
}

/**
 * POST /api/automation/enable
 * Body: { confirmed?: boolean } — required (and must be true) when the
 * saved publishingMode is 'auto', as a server-side backstop behind the
 * frontend's own confirmation modal (see automation.service.js enable()).
 */
async function enable(req, res) {
  try {
    const result = await automationService.enable(req.user.id, { confirmed: req.body?.confirmed === true });
    if (result.error) return res.status(result.status).json({ success: false, message: result.error });
    res.json({ success: true, automation: result.automation });
  } catch (err) {
    logger.error('POST /api/automation/enable error:', err.message);
    res.status(500).json({ success: false, message: 'Could not turn on AI Auto Post.' });
  }
}

async function pause(req, res) {
  try {
    const result = await automationService.pause(req.user.id);
    if (result.error) return res.status(result.status).json({ success: false, message: result.error });
    res.json({ success: true, automation: result.automation, message: 'Automation paused. Existing scheduled posts will still publish.' });
  } catch (err) {
    logger.error('POST /api/automation/pause error:', err.message);
    res.status(500).json({ success: false, message: 'Could not pause AI Auto Post.' });
  }
}

async function resume(req, res) {
  try {
    const result = await automationService.resume(req.user.id);
    if (result.error) return res.status(result.status).json({ success: false, message: result.error });
    res.json({ success: true, automation: result.automation });
  } catch (err) {
    logger.error('POST /api/automation/resume error:', err.message);
    res.status(500).json({ success: false, message: 'Could not resume AI Auto Post.' });
  }
}

async function disable(req, res) {
  try {
    const result = await automationService.disable(req.user.id);
    if (result.error) return res.status(result.status).json({ success: false, message: result.error });
    res.json({ success: true, automation: result.automation, message: 'Automation is off. Existing scheduled posts will remain scheduled.' });
  } catch (err) {
    logger.error('POST /api/automation/disable error:', err.message);
    res.status(500).json({ success: false, message: 'Could not turn off AI Auto Post.' });
  }
}

/** GET /api/automation/queue — this user's pending-approval + scheduled AI posts, soonest first. */
async function getQueue(req, res) {
  try {
    const posts = await Post.find({
      user_id: req.user.id,
      origin: 'ai',
      status: { $in: ['pending_approval', 'scheduled'] },
    }).sort({ scheduled_for: 1, created_at: 1 });

    res.json({ success: true, queue: posts.map(postService.toPublicPost) });
  } catch (err) {
    logger.error('GET /api/automation/queue error:', err.message);
    res.status(500).json({ success: false, message: 'Could not load your AI queue.' });
  }
}

module.exports = { getAutomation, updateSettings, enable, pause, resume, disable, getQueue };
