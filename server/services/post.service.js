const path = require('path');
const fs = require('fs');
const mongoose = require('mongoose');
const Post = require('../models/Post');
const authService = require('./auth.service');
const linkedinService = require('./linkedin.service');
const userService = require('./user.service');
const pushService = require('./push.service');
const { UPLOAD_DIR } = require('../middleware/upload.middleware');
const logger = require('../utils/logger');

async function createPost({ userId, content, imageUrl, status, scheduledFor }) {
  return Post.create({
    user_id: userId,
    content,
    image_url: imageUrl || null,
    status,
    scheduled_for: scheduledFor || null,
  });
}

async function findPostById(id) {
  if (!mongoose.Types.ObjectId.isValid(id)) return null;
  return Post.findById(id);
}

async function findPostByIdForUser(id, userId) {
  if (!mongoose.Types.ObjectId.isValid(id)) return null;
  return Post.findOne({ _id: id, user_id: userId });
}

/**
 * ORDER BY COALESCE(scheduled_for, created_at) DESC, id DESC — same
 * ordering the old SQL used, just done in application code since "sort by
 * whichever of these two date fields is set" doesn't map onto a single
 * Mongo index sort. Per-user post counts are small, so this is cheap.
 */
async function listPostsForUser(userId) {
  const posts = await Post.find({ user_id: userId });
  return posts.slice().sort((a, b) => {
    const aTime = (a.scheduled_for || a.created_at).getTime();
    const bTime = (b.scheduled_for || b.created_at).getTime();
    if (bTime !== aTime) return bTime - aTime;
    return b.id.localeCompare(a.id);
  });
}

async function listDuePosts() {
  return Post.find({
    status: "scheduled",
    scheduled_for: { $lte: new Date() },
  }).sort({ scheduled_for: 1 });
}

async function updatePostStatus(id, fields) {
  const current = await findPostById(id);
  if (!current) return null;

  current.status = fields.status ?? current.status;
  current.linkedin_post_id = fields.linkedin_post_id ?? current.linkedin_post_id;
  current.published_at = fields.published_at ?? current.published_at;
  current.error_message = fields.error_message === undefined ? current.error_message : fields.error_message;

  await current.save();
  return current;
}

function toPublicPost(post) {
  if (!post) return null;
  return {
    id: post.id,
    linkedin_post_id: post.linkedin_post_id,
    content: post.content,
    image_url: post.image_url,
    status: post.status,
    scheduled_for: post.scheduled_for,
    published_at: post.published_at,
    error_message: post.error_message,
    created_at: post.created_at,
    updated_at: post.updated_at,
    // Phase 2.6 — present on every post; 'user' for everything created
    // through Compose (unchanged behavior), 'ai' for posts the automation
    // queued. source_url is only set for 'ai' posts.
    origin: post.origin || 'user',
    source_url: post.source_url || null,
    linkedin_url: post.linkedin_post_id
      ? `https://www.linkedin.com/feed/update/${post.linkedin_post_id}/`
      : null,
  };
}

/**
 * Phase 2.5 — generic editor for a post's content/image/schedule. Used by
 * the reused Compose page (create vs. edit is just "POST /save-draft or
 * /publish or /schedule" vs. "PUT /:id"). Never talks to LinkedIn — that
 * only ever happens inside publishPost().
 *
 * - Editing a 'failed' post clears its error and drops it back to 'draft'
 *   (or straight to 'scheduled' if a new scheduled_for is given), since the
 *   user is choosing to change it rather than retry it as-is.
 * - Providing scheduledFor moves/keeps the post as 'scheduled'.
 * - Omitting scheduledFor leaves an already-scheduled post's schedule alone
 *   and leaves an already-draft post as 'draft'.
 */
async function updatePostFields(id, { content, imageUrl, imageProvided, scheduledFor, scheduledForProvided }) {
  const current = await findPostById(id);
  if (!current) return null;

  let nextStatus = current.status;
  let nextScheduledFor = current.scheduled_for;
  let nextErrorMessage = current.error_message;

  if (current.status === 'failed') {
    nextStatus = 'draft';
    nextScheduledFor = null;
    nextErrorMessage = null;
  }

  if (scheduledForProvided) {
    nextStatus = 'scheduled';
    nextScheduledFor = scheduledFor;
    nextErrorMessage = null;
  }

  current.content = content !== undefined ? content : current.content;
  current.image_url = imageProvided ? imageUrl : current.image_url;
  current.status = nextStatus;
  current.scheduled_for = nextScheduledFor;
  current.error_message = nextErrorMessage;

  await current.save();
  return current;
}

/**
 * Scheduled -> Draft. Does not delete anything, only clears the schedule.
 */
async function cancelSchedule(id) {
  const current = await findPostById(id);
  if (!current) return null;
  current.status = 'draft';
  current.scheduled_for = null;
  await current.save();
  return current;
}

async function deletePost(id) {
  const post = await findPostById(id);
  if (!post) return null;
  await Post.deleteOne({ _id: id });
  return post;
}

/**
 * THE single publishing function. Both the "Publish Now" endpoint and the
 * node-cron scheduler call this — publishing logic must never be duplicated
 * anywhere else.
 *
 * Loads the post + owning user, verifies the user still has a valid
 * LinkedIn connection, marks the post "publishing", calls out to LinkedIn,
 * and updates the post to "published" or "failed" based on the outcome.
 */
async function publishPost(postId) {
  const result = await doPublish(postId);

  // Fire-and-forget: notification delivery should never affect the publish
  // result itself. Success gets the LinkedIn link; failure stays short with
  // no link, per the "small and clear" notification policy.
  if (result) {
    if (result.status === 'published') {
      pushService
        .notifyUser(result.user_id, {
          title: 'Post published',
          body: 'Your post is live on LinkedIn.',
          url: result.linkedin_post_id ? `https://www.linkedin.com/feed/update/${result.linkedin_post_id}/` : null,
        })
        .catch((err) => logger.error('Push notify (published) failed:', err.message));
    } else if (result.status === 'failed') {
      pushService
        .notifyUser(result.user_id, { title: 'Post failed', body: 'Your post failed to publish.' })
        .catch((err) => logger.error('Push notify (failed) failed:', err.message));
    }
  }

  return result;
}

async function doPublish(postId) {
  const post = await findPostById(postId);
  if (!post) {
    throw new Error(`Post ${postId} not found`);
  }

  const user = await authService.findUserById(post.user_id);

  if (!user || !user.linkedin_connected || !user.access_token || !user.linkedin_id) {
    return updatePostStatus(postId, {
      status: 'failed',
      error_message: 'LinkedIn account is not connected. Please connect LinkedIn and try again.',
    });
  }

  let { accessToken, refreshToken } = userService.getDecryptedLinkedInTokens(user);

  // Proactively refresh if the token is already expired, or expires within
  // the next 5 minutes — cheaper than letting the LinkedIn API call fail
  // first and retrying, and avoids a race where the token expires mid-publish.
  const REFRESH_MARGIN_MS = 5 * 60 * 1000;
  const isNearExpiry =
    user.token_expiry && new Date(user.token_expiry).getTime() - Date.now() <= REFRESH_MARGIN_MS;

  if (isNearExpiry) {
    if (!refreshToken) {
      return updatePostStatus(postId, {
        status: 'failed',
        error_message: 'Your LinkedIn access token has expired. Please reconnect your LinkedIn account.',
      });
    }
    try {
      const refreshed = await linkedinService.refreshAccessToken(refreshToken);
      await userService.updateLinkedInTokens(user.id, refreshed);
      accessToken = refreshed.access_token;
    } catch (err) {
      logger.error(
        { err: err.response?.data || err.message, userId: user.id },
        'LinkedIn token refresh failed'
      );
      return updatePostStatus(postId, {
        status: 'failed',
        error_message: 'Your LinkedIn access token expired and could not be refreshed. Please reconnect your LinkedIn account.',
      });
    }
  }

  await updatePostStatus(postId, { status: 'publishing' });

  const imageAbsolutePath = post.image_url
    ? path.join(UPLOAD_DIR, path.basename(post.image_url))
    : null;

  if (imageAbsolutePath && !fs.existsSync(imageAbsolutePath)) {
    return updatePostStatus(postId, {
      status: 'failed',
      error_message: 'The uploaded image could not be found on the server.',
    });
  }

  try {
    const linkedinPostId = await linkedinService.publishToLinkedIn({
      accessToken: user.access_token,
      linkedinId: user.linkedin_id,
      content: post.content,
      imageAbsolutePath,
    });

    if (!linkedinPostId) {
      throw new Error('LinkedIn did not return a post ID.');
    }

    return updatePostStatus(postId, {
      status: 'published',
      linkedin_post_id: linkedinPostId,
      published_at: new Date(),
      error_message: null,
    });
  } catch (err) {
    const message = describeLinkedInError(err);
    logger.error(`Failed to publish post ${postId}:`, message);
    return updatePostStatus(postId, {
      status: 'failed',
      error_message: message,
    });
  }
}

function describeLinkedInError(err) {
  const status = err.response?.status;
  const apiMessage = err.response?.data?.message;

  if (status === 401) return 'LinkedIn rejected the request: your access token expired or was revoked. Please reconnect LinkedIn.';
  if (status === 403) return apiMessage || 'LinkedIn denied permission to publish. Make sure the app has the "Share on LinkedIn" permission.';
  if (status === 429) return 'LinkedIn rate limit reached. Please try again later.';
  if (status) return apiMessage || `LinkedIn API error (HTTP ${status}).`;
  if (err.code === 'ECONNABORTED') return 'Timed out while contacting LinkedIn. Please try again.';
  return err.message || 'An unexpected error occurred while publishing to LinkedIn.';
}

async function reschedulePost(postId, scheduledFor) {
  const post = await findPostById(postId);

  if (!post) return null;

  post.scheduled_for = scheduledFor;

  await post.save();

  return post;
}

module.exports = {
  createPost,
  findPostById,
  findPostByIdForUser,
  listPostsForUser,
  listDuePosts,
  updatePostStatus,
  updatePostFields,
  cancelSchedule,
  deletePost,
  toPublicPost,
  publishPost,
  reschedulePost,
};
