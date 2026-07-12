const path = require('path');
const fs = require('fs');
const { db } = require('../database/db');
const authService = require('./auth.service');
const linkedinService = require('./linkedin.service');
const { UPLOAD_DIR } = require('../middleware/upload.middleware');

function createPost({ userId, content, imageUrl, status, scheduledFor }) {
  const stmt = db.prepare(`
    INSERT INTO posts (user_id, content, image_url, status, scheduled_for)
    VALUES (?, ?, ?, ?, ?)
  `);
  const result = stmt.run(userId, content, imageUrl || null, status, scheduledFor || null);
  return findPostById(result.lastInsertRowid);
}

function findPostById(id) {
  return db.prepare('SELECT * FROM posts WHERE id = ?').get(id);
}

function findPostByIdForUser(id, userId) {
  return db.prepare('SELECT * FROM posts WHERE id = ? AND user_id = ?').get(id, userId);
}

function listPostsForUser(userId) {
  return db
    .prepare('SELECT * FROM posts WHERE user_id = ? ORDER BY COALESCE(scheduled_for, created_at) DESC, id DESC')
    .all(userId);
}

function listDuePosts() {
  // status = scheduled AND scheduled_for <= now
  //
  // scheduled_for is stored as a full ISO 8601 UTC string (e.g.
  // "2026-07-12T10:30:00.000Z", produced by JS's Date#toISOString()).
  // SQLite's datetime('now') instead returns its own normalized format
  // ("2026-07-12 10:30:00" — space separator, no 'Z', no milliseconds).
  // A raw `scheduled_for <= datetime('now')` is a plain TEXT comparison,
  // and the literal "T" byte in the ISO string sorts after the space in
  // SQLite's format, so it silently returns wrong results (posts can look
  // "not due" even when they're overdue) instead of erroring.
  //
  // Wrapping BOTH sides in SQLite's datetime() normalizes them to the same
  // "YYYY-MM-DD HH:MM:SS" UTC representation before comparing, so the
  // comparison is always correct regardless of which exact ISO 8601
  // variant scheduled_for was written in. This is the one place due-ness
  // is decided, so fixing the comparison here is enough — no other query
  // needs to change.
  return db
    .prepare(`
      SELECT * FROM posts
      WHERE status = 'scheduled' AND datetime(scheduled_for) <= datetime('now')
    `)
    .all();
}

function updatePostStatus(id, fields) {
  const current = findPostById(id);
  if (!current) return null;

  const next = {
    status: fields.status ?? current.status,
    linkedin_post_id: fields.linkedin_post_id ?? current.linkedin_post_id,
    published_at: fields.published_at ?? current.published_at,
    error_message: fields.error_message === undefined ? current.error_message : fields.error_message,
  };

  db.prepare(`
    UPDATE posts SET
      status = ?,
      linkedin_post_id = ?,
      published_at = ?,
      error_message = ?,
      updated_at = datetime('now')
    WHERE id = ?
  `).run(next.status, next.linkedin_post_id, next.published_at, next.error_message, id);

  return findPostById(id);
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
function updatePostFields(id, { content, imageUrl, imageProvided, scheduledFor, scheduledForProvided }) {
  const current = findPostById(id);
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

  const nextContent = content !== undefined ? content : current.content;
  const nextImageUrl = imageProvided ? imageUrl : current.image_url;

  db.prepare(`
    UPDATE posts SET
      content = ?,
      image_url = ?,
      status = ?,
      scheduled_for = ?,
      error_message = ?,
      updated_at = datetime('now')
    WHERE id = ?
  `).run(nextContent, nextImageUrl, nextStatus, nextScheduledFor, nextErrorMessage, id);

  return findPostById(id);
}

/**
 * Scheduled -> Draft. Does not delete anything, only clears the schedule.
 */
function cancelSchedule(id) {
  db.prepare(`
    UPDATE posts SET
      status = 'draft',
      scheduled_for = NULL,
      updated_at = datetime('now')
    WHERE id = ?
  `).run(id);
  return findPostById(id);
}

function deletePost(id) {
  const post = findPostById(id);
  if (!post) return null;
  db.prepare('DELETE FROM posts WHERE id = ?').run(id);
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
  const post = findPostById(postId);
  if (!post) {
    throw new Error(`Post ${postId} not found`);
  }

  const user = authService.findUserById(post.user_id);

  if (!user || !user.linkedin_connected || !user.access_token || !user.linkedin_id) {
    return updatePostStatus(postId, {
      status: 'failed',
      error_message: 'LinkedIn account is not connected. Please connect LinkedIn and try again.',
    });
  }

  if (user.token_expiry && new Date(user.token_expiry).getTime() <= Date.now()) {
    return updatePostStatus(postId, {
      status: 'failed',
      error_message: 'Your LinkedIn access token has expired. Please reconnect your LinkedIn account.',
    });
  }

  updatePostStatus(postId, { status: 'publishing' });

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
      published_at: new Date().toISOString(),
      error_message: null,
    });
  } catch (err) {
    const message = describeLinkedInError(err);
    console.error(`Failed to publish post ${postId}:`, message);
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
};
