const Post = require("../models/Post");
const User = require("../models/User");
const postService = require("./post.service");
const aiService = require("./ai.service");
const mongoService = require("./mongo.service");
const postRenderer = require("./postRenderer.service");
const aiGateway = require("./aiGateway.service");
const automationService = require("./automation.service");
const contentStrategy = require("./contentStrategy.service");
const logger = require('../utils/logger');

// Legacy fallback only — used solely inside resolveAutomation's one-time
// migration of pre-AI-Auto-Post users (automation.service.js), never as
// live per-cycle configuration anymore. New/current behavior always comes
// from the per-user `automation` document.
const GENERATE_COUNT = Number(process.env.GENERATE_COUNT) || 15;

/**
 * Multi-user: AI-generated posts are owned by whichever real app user has
 * AI Auto Post turned on (User.automation.enabled), not a single hardcoded
 * account. Each eligible user gets their own independent generate/dedupe/
 * queue cycle, scoped by user_id throughout.
 *
 * Matches both already-migrated users (`automation.enabled: true`) and
 * legacy users who had the old `ai_automation_enabled` flag on but haven't
 * had their first read-triggered migration yet (`automation.configuredAt`
 * genuinely absent/null in the stored document) — see
 * automation.service.js resolveAutomation() for the migration itself.
 */
async function getEligibleUsers() {
  return User.find({
    linkedin_connected: true,
    $or: [
      { "automation.enabled": true },
      { ai_automation_enabled: true, "automation.configuredAt": null },
    ],
  });
}

async function countQueuedAiPosts(userId) {
  return Post.countDocuments({
    origin: "ai",
    status: { $in: ["pending_approval", "scheduled"] },
    user_id: userId,
  });
}

/**
 * Inserts one AI-generated post via the existing postService.createPost()
 * (unchanged), then tags it origin='ai' + source_url. `status` is
 * publishingMode-dependent: 'review' mode queues it as 'pending_approval'
 * with no scheduled_for yet (a time is only assigned once the user
 * approves it — see post.controller.js `approve`); 'auto' mode queues it
 * straight to 'scheduled' with a computed slot.
 */
async function createAiPost({ userId, content, status, scheduledFor, sourceUrl }) {
  const post = await postService.createPost({
    userId,
    content,
    imageUrl: null,
    status,
    scheduledFor: scheduledFor || null,
  });
  post.origin = "ai";
  post.source_url = sourceUrl || null;
  await post.save();
  return post;
}

/**
 * The full generate -> dedupe -> queue cycle for ONE user, strategy-aware:
 * - If "Industry / News" is one of their selected content types, that
 *   portion is generated via the existing Google-Search-grounded pipeline
 *   (ai.service.generateCandidatePosts — Gemini Key 1 -> Key 2 only, never
 *   Groq, since fabricated "news" without real search grounding would be
 *   worse than not generating).
 * - Every other selected category + custom topic is generated one at a
 *   time through the AI Gateway's full fallback chain
 *   (aiGateway.generatePost -> Gemini Key 1 -> Key 2 -> Groq).
 *
 * `neededCount` is how many NEW posts this cycle should try to add,
 * computed by the caller from the user's frequency vs. current queue depth.
 */
async function generateAndQueuePosts(userId, automation, neededCount) {
  let queued = 0;
  let skippedDuplicates = 0;
  let candidatesFound = 0;
  const status = automation.publishingMode === "auto" ? "scheduled" : "pending_approval";

  // Track the latest slot handed out so far *this cycle*, so multiple
  // posts queued in the same run don't all collide on the same slot —
  // computeNextSlot only looks at what's already in MongoDB otherwise.
  let latestSlotThisCycle = await latestScheduledSlot(userId);

  async function nextSlotFor() {
    const slot = automationService.computeNextSlot(automation, new Date(), latestSlotThisCycle);
    latestSlotThisCycle = slot;
    return slot;
  }

  // ─── Industry / News (grounded, Gemini-only) ───────────────────────
  if (contentStrategy.usesNewsStrategy(automation) && queued < neededCount) {
    const candidates = await aiService.generateCandidatePosts(GENERATE_COUNT);
    candidatesFound += candidates.length;

    for (const candidate of candidates) {
      if (queued >= neededCount) break;

      const isNew = await mongoService.registerIfNew(userId, candidate.source_url, {
        headline: candidate.topic,
        source: candidate.source_name,
      });
      if (!isNew) {
        skippedDuplicates += 1;
        continue;
      }

      await createAiPost({
        userId,
        content: postRenderer.renderPost(candidate),
        status,
        scheduledFor: status === "scheduled" ? (await nextSlotFor()).toISOString() : null,
        sourceUrl: candidate.source_url,
      });
      queued += 1;
    }
  }

  // ─── Everything else (topic pool, one AI Gateway call per post) ────
  const topicPool = contentStrategy.buildTopicPool(automation);
  if (topicPool.length && queued < neededCount) {
    for (let i = 0; queued < neededCount && i < neededCount * 2; i++) {
      const topic = topicPool[i % topicPool.length];
      candidatesFound += 1;
      try {
        const structured = await aiGateway.generatePost({ topic });
        await createAiPost({
          userId,
          content: postRenderer.renderPost(structured),
          status,
          scheduledFor: status === "scheduled" ? (await nextSlotFor()).toISOString() : null,
          sourceUrl: null,
        });
        queued += 1;
      } catch (err) {
        logger.error(`AI queue: topic-pool generation failed for user ${userId} ("${topic}") — ${err.message}`);
        break; // provider exhausted (ValidationError won't happen here — topic is always non-empty) — stop this pass
      }
    }
  }

  return { candidatesFound, queued, skippedDuplicates };
}

async function latestScheduledSlot(userId) {
  const latest = await Post.findOne({
    origin: "ai",
    status: { $in: ["scheduled", "published"] },
    user_id: userId,
  }).sort({ scheduled_for: -1 });
  return latest?.scheduled_for || null;
}

/**
 * Runs one generation cycle across every eligible user. Each user's cycle
 * is isolated: a per-user atomic lock (automation.service.js
 * claimUserForGeneration — a MongoDB compare-and-set, not an in-memory
 * flag) means two overlapping cron ticks, or two server instances, can
 * never both generate for the same user at once; a lock that's never
 * released (e.g. the process crashed mid-cycle) simply expires on its own
 * after 5 minutes rather than blocking that user's automation forever.
 *
 * Gemini being fully unavailable (both keys cooling down) is a shared,
 * app-wide resource problem, not a per-user one — the first such failure
 * stops the whole cycle immediately rather than burning through the same
 * exhausted window for every remaining user.
 */
async function runGenerationCycle() {
  if (!aiGateway.isGeminiSearchAvailable()) {
    logger.info("AI scheduler: skipping cycle — Gemini Key 1 and Key 2 are both cooling down.");
    return [];
  }

  const users = await getEligibleUsers();
  const results = [];

  for (const user of users) {
    const automation = await automationService.resolveAutomation(user);

    if (!automation.enabled || automation.paused) continue; // shouldn't happen given the query, but defensive
    if (automation.publishingMode === "smart") {
      logger.warn(`AI scheduler: user ${user.id} is in Smart Mode, which is not implemented — skipping (Smart Mode never executes).`);
      continue;
    }
    if (!automation.contentTypes.length && !automation.topics.length) continue; // nothing configured to post about yet

    const claimed = await automationService.claimUserForGeneration(user.id);
    if (!claimed) {
      logger.info(`AI scheduler: user ${user.id} is already being processed (locked) — skipping this tick.`);
      continue;
    }

    try {
      const queueDepth = await countQueuedAiPosts(user.id);
      const targetDepth = automation.frequency.postsPerDay * 2; // ~2 days of buffer
      const needed = targetDepth - queueDepth;
      if (needed <= 0) continue;

      logger.info(`AI scheduler: user ${user.id} queue (${queueDepth}) below target (${targetDepth}); generating up to ${needed} more.`);
      const result = await generateAndQueuePosts(user.id, automation, needed);
      logger.info(`AI scheduler: user ${user.id} — found ${result.candidatesFound}, queued ${result.queued}, skipped ${result.skippedDuplicates}.`);
      results.push({ userId: user.id, ...result });
    } catch (err) {
      if (!aiGateway.isGeminiSearchAvailable()) {
        logger.warn(`AI scheduler: Gemini exhausted on user ${user.id} — stopping this cycle, remaining users deferred to next cron tick.`);
        await automationService.releaseUserGenerationLock(user.id);
        break; // stop the whole cycle, not just this user
      }
      logger.error(`AI scheduler: generation failed for user ${user.id} — ${err.message}`);
    } finally {
      await automationService.releaseUserGenerationLock(user.id);
    }
  }

  return results;
}

/**
 * Dev-only helper: publishes the single oldest queued+scheduled AI post
 * immediately, regardless of its scheduled_for time, by reusing the exact
 * same postService.publishPost() the real scheduler calls — no separate
 * publishing path. Not user-scoped — dev/local convenience only.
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
  runGenerationCycle,
  publishOldestQueuedNow,
  getEligibleUsers,
};
