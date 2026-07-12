const { db } = require('../database/db');
const postService = require('./post.service');
const authService = require('./auth.service');
const aiService = require('./ai.service');
const mongoService = require('./mongo.service');

const QUEUE_THRESHOLD = Number(process.env.QUEUE_THRESHOLD) || 10;
const GENERATE_COUNT = Number(process.env.GENERATE_COUNT) || 15;
const PUBLISH_INTERVAL_MINUTES = Number(process.env.PUBLISH_INTERVAL_MINUTES) || 45;
const AI_PUBLISHER_EMAIL = process.env.AI_PUBLISHER_EMAIL;

/**
 * AI-generated posts are still owned by a real app user (the existing
 * `posts.user_id` foreign key + publishPost() require this), so this env
 * var picks which registered user's connected LinkedIn account the
 * automation publishes through. No changes to the users table or auth are
 * needed — this just looks an existing user up by email.
 */
function getPublisherUser() {
  if (!AI_PUBLISHER_EMAIL) {
    throw new Error('AI_PUBLISHER_EMAIL is not set — cannot determine which LinkedIn account should auto-publish AI posts.');
  }
  const user = authService.findUserByEmail(AI_PUBLISHER_EMAIL);
  if (!user) {
    throw new Error(`AI_PUBLISHER_EMAIL (${AI_PUBLISHER_EMAIL}) does not match any registered user.`);
  }
  return user;
}

function countQueuedAiPosts() {
  return db
    .prepare(`SELECT COUNT(*) AS count FROM posts WHERE origin = 'ai' AND status = 'scheduled'`)
    .get().count;
}

/**
 * FIFO slot picker: the next AI post is scheduled PUBLISH_INTERVAL_MINUTES
 * after the latest already-queued (or already-published) AI post, so posts
 * always publish in the order they were generated, spaced by the
 * configured interval. If there's no history yet, the first slot is
 * PUBLISH_INTERVAL_MINUTES from now.
 */
function nextSlot() {
  const row = db
    .prepare(`
      SELECT MAX(scheduled_for) AS latest FROM posts
      WHERE origin = 'ai' AND status IN ('scheduled', 'published')
    `)
    .get();
  const now = new Date();
  const latest = row?.latest ? new Date(row.latest) : null;
  const base = latest && latest > now ? latest : now;
  return new Date(base.getTime() + PUBLISH_INTERVAL_MINUTES * 60 * 1000);
}

function buildContent(candidate) {
  const hashtags = Array.isArray(candidate.hashtags)
    ? candidate.hashtags
        .filter(Boolean)
        .map((h) => (h.startsWith('#') ? h : `#${h}`))
        .join(' ')
    : '';
  const body = candidate.linkedinPost.trim();
  return hashtags ? `${body}\n\n${hashtags}` : body;
}

/**
 * Inserts one AI-generated post via the existing postService.createPost()
 * (unchanged), then tags it origin='ai' + source_url — the only two new
 * columns added for this feature.
 */
function createAiPost({ userId, content, scheduledFor, sourceUrl }) {
  const post = postService.createPost({
    userId,
    content,
    imageUrl: null,
    status: 'scheduled',
    scheduledFor,
  });
  db.prepare(`UPDATE posts SET origin = 'ai', source_url = ? WHERE id = ?`).run(sourceUrl, post.id);
  return postService.findPostById(post.id);
}

/**
 * The full generate -> dedupe -> queue cycle: one Gemini call, then for
 * each candidate, an atomic Mongo dedup check, and — if new — an insert
 * into the existing `posts` table as a `scheduled` row. Called by the
 * automatic threshold check (production) and by POST /api/dev/generate-now
 * (development).
 */
async function generateAndQueuePosts() {
  const publisher = getPublisherUser();
  const candidates = await aiService.generateCandidatePosts(GENERATE_COUNT); // the ONE Gemini call

  let queued = 0;
  let skippedDuplicates = 0;

  for (const candidate of candidates) {
    const isNew = await mongoService.registerIfNew(candidate.url, {
      headline: candidate.headline,
      source: candidate.source,
    });

    if (!isNew) {
      skippedDuplicates += 1;
      continue;
    }

    createAiPost({
      userId: publisher.id,
      content: buildContent(candidate),
      scheduledFor: nextSlot().toISOString(),
      sourceUrl: candidate.url,
    });

    queued += 1;
  }

  return { candidatesFound: candidates.length, queued, skippedDuplicates };
}

/**
 * Dev-only helper: publishes the single oldest queued AI post immediately,
 * regardless of its scheduled_for time, by reusing the exact same
 * postService.publishPost() the real scheduler calls — no separate
 * publishing path.
 */
async function publishOldestQueuedNow() {
  const next = db
    .prepare(`
      SELECT * FROM posts WHERE origin = 'ai' AND status = 'scheduled'
      ORDER BY scheduled_for ASC, id ASC LIMIT 1
    `)
    .get();
  if (!next) return null;
  return postService.publishPost(next.id);
}

module.exports = {
  countQueuedAiPosts,
  generateAndQueuePosts,
  publishOldestQueuedNow,
  QUEUE_THRESHOLD,
  GENERATE_COUNT,
  PUBLISH_INTERVAL_MINUTES,
};
