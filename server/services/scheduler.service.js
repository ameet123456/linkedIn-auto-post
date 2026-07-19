const cron = require('node-cron');
const postService = require('./post.service');

let task = null;

async function runDueScheduledPosts() {
  let duePosts;
  try {
    duePosts = await postService.listDuePosts();
  } catch (err) {
    console.error('Scheduler: failed to query due posts:', err);
    return;
  }
  

  for (const post of duePosts) {
    try {
      const updated = await postService.publishPost(post.id);
      console.log(`Scheduler: post ${post.id} -> ${updated.status}`);
    } catch (err) {
      // publishPost() already catches LinkedIn/API errors internally and
      // marks the post 'failed'; this only catches unexpected crashes
      // (e.g. a database failure) so one bad post can't kill the whole run.
      console.error(`Scheduler: unexpected error publishing post ${post.id}:`, err);
    }
  }
}

/**
 * Starts the cron job that checks for due scheduled posts every minute.
 * Safe to call once at server startup.
 */
function startScheduler() {
  if (task) return task;

  task = cron.schedule('* * * * *', () => {
    runDueScheduledPosts();
  });

  console.log('Scheduler started: checking for due scheduled posts every minute.');
  return task;
}

module.exports = { startScheduler, runDueScheduledPosts };
