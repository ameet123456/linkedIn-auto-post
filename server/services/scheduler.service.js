const cron = require("node-cron");
const postService = require("./post.service");
const { toZonedTime, fromZonedTime } = require("date-fns-tz");
const logger = require('../utils/logger');

let task = null;

// Fallback-only constants for the recovery-mode rescheduler below. This
// path handles a batch of overdue posts across (potentially) many users'
// queues at once — a genuinely per-user reschedule would need to look up
// each post's owner's automation config individually, which recovery mode
// deliberately keeps simple since it's an emergency catch-up path, not the
// normal per-user scheduling flow (that lives in automation.service.js
// computeNextSlot(), used by aiQueue.service.js when queuing new posts).
const RECOVERY_INTERVAL_MINUTES = Number(process.env.PUBLISH_INTERVAL_MINUTES) || 45;
const RECOVERY_TIMEZONE = "Asia/Kolkata";

function adjustToBusinessHours(date) {
  let local = toZonedTime(date, RECOVERY_TIMEZONE);
  const hour = local.getHours();

  if (hour < 9) {
    local.setHours(9, 0, 0, 0);
  } else if (hour >= 19) {
    local.setDate(local.getDate() + 1);
    local.setHours(9, 0, 0, 0);
  }
  while (local.getDay() === 0) {
    local.setDate(local.getDate() + 1);
    local.setHours(9, 0, 0, 0);
  }

  return fromZonedTime(local, RECOVERY_TIMEZONE);
}

async function publishSinglePost(post) {
  try {
    const updated = await postService.publishPost(post.id);
    logger.info(`Scheduler: post ${post.id} -> ${updated.status}`);
  } catch (err) {
    logger.error(
      `Scheduler: unexpected error publishing post ${post.id}:`,
      err
    );
  }
}

async function recoverQueue(overduePosts) {
  logger.info(
    `Recovery Mode: ${overduePosts.length} overdue posts detected.`
  );

  // Publish the oldest overdue post
  await publishSinglePost(overduePosts[0]);
  

  // Remaining posts will be rescheduled
  const remaining = overduePosts.slice(1);

  let nextTime = new Date();

  for (const post of remaining) {
    nextTime = new Date(
      nextTime.getTime() + RECOVERY_INTERVAL_MINUTES * 60 * 1000
    );

    // Business-hour adjustment will be added here
    nextTime = adjustToBusinessHours(nextTime);

await postService.reschedulePost(post.id, nextTime);

    logger.info(
      `Recovery: rescheduled ${post.id} -> ${nextTime.toISOString()}`
    );
  }
}

async function runDueScheduledPosts() {
  let duePosts;

  try {
    duePosts = await postService.listDuePosts();
  } catch (err) {
    logger.error("Scheduler: failed to query due posts:", err);
    return;
  }

  if (duePosts.length === 0) {
    return;
  }

  // Normal case
  if (duePosts.length === 1) {
    await publishSinglePost(duePosts[0]);
    return;
  }

  // Recovery mode
  await recoverQueue(duePosts);
}

function startScheduler() {
  if (task) return task;

  task = cron.schedule("* * * * *", () => {
    runDueScheduledPosts();
  });

  logger.info(
    "Scheduler started: checking for due scheduled posts every minute."
  );

  return task;
}

module.exports = {
  startScheduler,
  runDueScheduledPosts,
};