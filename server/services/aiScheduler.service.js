const cron = require('node-cron');
const aiQueueService = require('./aiQueue.service');

let task = null;

async function checkAndGenerate() {
  try {
    const queued = await aiQueueService.countQueuedAiPosts();
    if (queued >= aiQueueService.QUEUE_THRESHOLD) return;

    console.log(
      `AI scheduler: queued AI posts (${queued}) below threshold (${aiQueueService.QUEUE_THRESHOLD}); generating more.`
    );
    const result = await aiQueueService.generateAndQueuePosts();
    console.log(
      `AI scheduler: found ${result.candidatesFound} candidates, queued ${result.queued}, skipped ${result.skippedDuplicates} duplicates.`
    );
  } catch (err) {
    console.error("========== GEMINI ERROR ==========");
console.error("Message:", err.message);
console.error("Code:", err.code);
console.error("Status:", err.response?.status);
console.error("Data:", err.response?.data);
console.error("Stack:", err.stack);
  }
}

/**
 * Checks the AI queue depth every 5 minutes and triggers a generation
 * cycle if it's below QUEUE_THRESHOLD. This is intentionally a *separate*,
 * lightweight cron job from the existing publishing scheduler
 * (services/scheduler.service.js), which is completely untouched — it
 * still owns all actual publishing, including for AI-generated posts,
 * because they're just ordinary 'scheduled' rows in the same `posts`
 * table.
 *
 * Respects AUTO_START=false (development mode): when set, this job never
 * starts, and generation/publishing is driven manually through
 * POST /api/dev/generate-now and POST /api/dev/publish-now instead.
 */
function startAiScheduler() {
  if (process.env.AUTO_START === 'false') {
    console.log('AI scheduler: AUTO_START=false — automatic generation disabled. Use /api/dev endpoints for local testing.');
    return null;
  }
  if (task) return task;

  task = cron.schedule('*/5 * * * *', checkAndGenerate);
  checkAndGenerate(); // also run once at boot so a fresh queue fills immediately
  console.log('AI scheduler started: checking queue threshold every 5 minutes.');
  return task;
}

module.exports = { startAiScheduler, checkAndGenerate };
