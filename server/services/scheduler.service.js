const cron = require("node-cron");
const postService = require("./post.service");
const { PUBLISH_INTERVAL_MINUTES,adjustToBusinessHours } = require("./aiQueue.service");

let task = null;

async function publishSinglePost(post) {
  try {
    const updated = await postService.publishPost(post.id);
    console.log(`Scheduler: post ${post.id} -> ${updated.status}`);
  } catch (err) {
    console.error(
      `Scheduler: unexpected error publishing post ${post.id}:`,
      err
    );
  }
}

async function recoverQueue(overduePosts) {
  console.log(
    `Recovery Mode: ${overduePosts.length} overdue posts detected.`
  );

  // Publish the oldest overdue post
  await publishSinglePost(overduePosts[0]);
  

  // Remaining posts will be rescheduled
  const remaining = overduePosts.slice(1);

  let nextTime = new Date();

  for (const post of remaining) {
    nextTime = new Date(
      nextTime.getTime() + PUBLISH_INTERVAL_MINUTES * 60 * 1000
    );

    // Business-hour adjustment will be added here
    nextTime = adjustToBusinessHours(nextTime);

await postService.reschedulePost(post.id, nextTime);

    console.log(
      `Recovery: rescheduled ${post.id} -> ${nextTime.toISOString()}`
    );
  }
}

async function runDueScheduledPosts() {
  let duePosts;

  try {
    duePosts = await postService.listDuePosts();
  } catch (err) {
    console.error("Scheduler: failed to query due posts:", err);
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

  console.log(
    "Scheduler started: checking for due scheduled posts every minute."
  );

  return task;
}

module.exports = {
  startScheduler,
  runDueScheduledPosts,
};