const Post = require('../models/Post');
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
 * `posts.user_id` reference + publishPost() require this), so this env var
 * picks which registered user's connected LinkedIn account the automation
 * publishes through. No changes to the users collection or auth are
 * needed — this just looks an existing user up by email.
 */
const User = require("../models/User");

async function getPublisherUser() {


  const users = await User.find({}, "email name");

  const user = await authService.findUserByEmail(AI_PUBLISHER_EMAIL);

  if (!user) {
    throw new Error(
      `AI_PUBLISHER_EMAIL (${AI_PUBLISHER_EMAIL}) does not match any registered user.`
    );
  }

  return user;
}

async function countQueuedAiPosts() {
  return Post.countDocuments({ origin: 'ai', status: 'scheduled' });
}

/**
 * FIFO slot picker: the next AI post is scheduled PUBLISH_INTERVAL_MINUTES
 * after the latest already-queued (or already-published) AI post, so posts
 * always publish in the order they were generated, spaced by the
 * configured interval. If there's no history yet, the first slot is
 * PUBLISH_INTERVAL_MINUTES from now.
 */
async function nextSlot() {
  const latestPost = await Post.findOne({
    origin: 'ai',
    status: { $in: ['scheduled', 'published'] },
  }).sort({ scheduled_for: -1 });

  const now = new Date();
  const latest = latestPost?.scheduled_for || null;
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
 * (unchanged), then tags it origin='ai' + source_url — the only two extra
 * fields this feature adds on top of an ordinary post.
 */
async function createAiPost({ userId, content, scheduledFor, sourceUrl }) {
  const post = await postService.createPost({
    userId,
    content,
    imageUrl: null,
    status: 'scheduled',
    scheduledFor,
  });
  post.origin = 'ai';
  post.source_url = sourceUrl;
  await post.save();
  return post;
}

/**
 * The full generate -> dedupe -> queue cycle: one Gemini call, then for
 * each candidate, an atomic Mongo dedup check, and — if new — an insert
 * into the existing `posts` collection as a `scheduled` document. Called
 * by the automatic threshold check (production) and by
 * POST /api/dev/generate-now (development).
 */
async function generateAndQueuePosts() {
  const publisher = await getPublisherUser();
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

    await createAiPost({
      userId: publisher.id,
      content: buildContent(candidate),
      scheduledFor: (await nextSlot()).toISOString(),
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
  const next = await Post.findOne({ origin: 'ai', status: 'scheduled' }).sort({
    scheduled_for: 1,
    _id: 1,
  });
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
