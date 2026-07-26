const Post = require("../models/Post");
const postService = require("./post.service");
const authService = require("./auth.service");
const aiService = require("./ai.service");
const mongoService = require("./mongo.service");
const { toZonedTime, fromZonedTime } = require("date-fns-tz");

const QUEUE_THRESHOLD = Number(process.env.QUEUE_THRESHOLD) || 10;
const GENERATE_COUNT = Number(process.env.GENERATE_COUNT) || 15;
const PUBLISH_INTERVAL_MINUTES =
  Number(process.env.PUBLISH_INTERVAL_MINUTES) || 45;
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
  const user = await authService.findUserByEmail(AI_PUBLISHER_EMAIL);

  if (!user) {
    throw new Error(
      `AI_PUBLISHER_EMAIL (${AI_PUBLISHER_EMAIL}) does not match any registered user.`
    );
  }

  return user;
}

async function countQueuedAiPosts() {
  return Post.countDocuments({ origin: "ai", status: "scheduled" });
}


function adjustToBusinessHours(date) {
  const timeZone = "Asia/Kolkata";

  // Convert UTC -> IST
  let local = toZonedTime(date, timeZone);

  const hour = local.getHours();

  // Before 9 AM
  if (hour < 9) {
    local.setHours(9, 0, 0, 0);
  }

  // After or at 7 PM
  else if (hour >= 19) {
    local.setDate(local.getDate() + 1);
    local.setHours(9, 0, 0, 0);
  }

  // Skip Sunday
  while (local.getDay() === 0) {
    local.setDate(local.getDate() + 1);
    local.setHours(9, 0, 0, 0);
  }

  // Convert IST -> UTC before saving
  return fromZonedTime(local, timeZone);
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
    origin: "ai",
    status: { $in: ["scheduled", "published"] },
  }).sort({ scheduled_for: -1 });

  const now = new Date();
  const latest = latestPost?.scheduled_for || null;
  const base = latest && latest > now ? latest : now;
  const next = new Date(base.getTime() + PUBLISH_INTERVAL_MINUTES * 60 * 1000);

  return adjustToBusinessHours(next);
}

function buildContent(candidate) {
  // Clean AI-generated text
  let body = (candidate.linkedinPost || "")
    .replace(/(?:^|\s)#\w+/g, "")      // Remove any hashtags
    .replace(/https?:\/\/\S+/g, "")    // Remove any URLs
    .replace(/\n{3,}/g, "\n\n")         // Remove excessive blank lines
    .trim();

  // Normalize hashtags
  const hashtags = Array.isArray(candidate.hashtags)
    ? [...new Set(
        candidate.hashtags
          .filter(Boolean)
          .map(tag => tag.replace(/^#/, "").trim())
          .filter(tag => tag.length > 0)
      )]
      .slice(0, 4)
      .map(tag => `#${tag}`)
      .join(" ")
    : "";

  return `${body}

Read more:
${candidate.url}

${hashtags}`.trim();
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
    status: "scheduled",
    scheduledFor,
  });
  post.origin = "ai";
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
  const next = await Post.findOne({ origin: "ai", status: "scheduled" }).sort({
    scheduled_for: 1,
    _id: 1,
  });
  if (!next) return null;
  return postService.publishPost(next.id);
}

module.exports = {
  countQueuedAiPosts,
  generateAndQueuePosts,
  adjustToBusinessHours,  
  publishOldestQueuedNow,
  QUEUE_THRESHOLD,
  GENERATE_COUNT,
  PUBLISH_INTERVAL_MINUTES,
};
