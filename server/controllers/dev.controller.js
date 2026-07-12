const aiQueueService = require('../services/aiQueue.service');
const postService = require('../services/post.service');

function devEndpointsEnabled() {
  return process.env.NODE_ENV !== 'production';
}

/**
 * POST /api/dev/generate-now
 * Runs one full generate -> dedupe -> queue cycle immediately, bypassing
 * the QUEUE_THRESHOLD check, so a developer can see AI posts appear
 * without waiting for the 5-minute automatic check.
 */
async function generateNow(req, res) {
  if (!devEndpointsEnabled()) {
    return res.status(403).json({ success: false, message: 'Dev endpoints are disabled in production.' });
  }
  try {
    const result = await aiQueueService.generateAndQueuePosts();
    res.json({ success: true, ...result });
  } catch (err) {
    console.error('POST /api/dev/generate-now failed:', err);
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
    console.error('POST /api/dev/publish-now failed:', err);
    res.status(500).json({ success: false, message: err.message });
  }
}

module.exports = { generateNow, publishNow };
