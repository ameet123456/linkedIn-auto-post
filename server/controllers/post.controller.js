const path = require('path');
const fs = require('fs');
const postService = require('../services/post.service');
const authService = require('../services/auth.service');
const { UPLOAD_DIR } = require('../middleware/upload.middleware');

function publicImageUrl(filename) {
  return filename ? `/uploads/${filename}` : null;
}

function removeUploadedFile(filename) {
  if (!filename) return;
  const filePath = path.join(UPLOAD_DIR, filename);
  fs.unlink(filePath, (err) => {
    if (err && err.code !== 'ENOENT') console.error('Failed to remove uploaded file:', err);
  });
}

function assertLinkedInConnected(user) {
  if (!user || !user.linkedin_connected) {
    return 'Connect your LinkedIn account before publishing or scheduling a post.';
  }
  return null;
}

/**
 * POST /api/posts/publish
 * multipart/form-data: content, image? (single file)
 */
async function publishNow(req, res) {
  try {
    const { content } = req.body;
    const user = await authService.findUserById(req.user.id);

    const connectionError = assertLinkedInConnected(user);
    if (connectionError) {
      if (req.file) removeUploadedFile(req.file.filename);
      return res.status(400).json({ success: false, message: connectionError });
    }

    if (!content || !content.trim()) {
      if (req.file) removeUploadedFile(req.file.filename);
      return res.status(400).json({ success: false, message: 'Post content cannot be empty.' });
    }

    const post = await postService.createPost({
      userId: req.user.id,
      content: content.trim(),
      imageUrl: publicImageUrl(req.file?.filename),
      status: 'draft',
      scheduledFor: null,
    });

    const updated = await postService.publishPost(post.id);

    const statusCode = updated.status === 'published' ? 201 : 502;
    return res.status(statusCode).json({
      success: updated.status === 'published',
      message: updated.status === 'published'
        ? 'Post published to LinkedIn successfully.'
        : (updated.error_message || 'Failed to publish post to LinkedIn.'),
      post: postService.toPublicPost(updated),
    });
  } catch (err) {
    console.error('publishNow error:', err);
    return res.status(500).json({ success: false, message: 'Something went wrong while publishing your post.' });
  }
}

/**
 * POST /api/posts/schedule
 * multipart/form-data: content, scheduled_for (ISO datetime string), image?
 */
async function schedule(req, res) {
  try {
    const { content, scheduled_for } = req.body;
    const user = await authService.findUserById(req.user.id);

    const connectionError = assertLinkedInConnected(user);
    if (connectionError) {
      if (req.file) removeUploadedFile(req.file.filename);
      return res.status(400).json({ success: false, message: connectionError });
    }

    if (!content || !content.trim()) {
      if (req.file) removeUploadedFile(req.file.filename);
      return res.status(400).json({ success: false, message: 'Post content cannot be empty.' });
    }

    if (!scheduled_for) {
      if (req.file) removeUploadedFile(req.file.filename);
      return res.status(400).json({ success: false, message: 'A scheduled date and time is required.' });
    }

    const scheduledDate = new Date(scheduled_for);
    if (Number.isNaN(scheduledDate.getTime())) {
      if (req.file) removeUploadedFile(req.file.filename);
      return res.status(400).json({ success: false, message: 'Invalid scheduled date/time.' });
    }

    if (scheduledDate.getTime() <= Date.now()) {
      if (req.file) removeUploadedFile(req.file.filename);
      return res.status(400).json({ success: false, message: 'Scheduled time must be in the future.' });
    }

    const post = await postService.createPost({
      userId: req.user.id,
      content: content.trim(),
      imageUrl: publicImageUrl(req.file?.filename),
      status: 'scheduled',
      scheduledFor: scheduledDate.toISOString(),
    });

    return res.status(201).json({
      success: true,
      message: 'Post scheduled successfully.',
      post: postService.toPublicPost(post),
    });
  } catch (err) {
    console.error('schedule error:', err);
    return res.status(500).json({ success: false, message: 'Something went wrong while scheduling your post.' });
  }
}

/**
 * GET /api/posts — only the logged-in user's posts
 */
async function getPosts(req, res) {
  try {
    const posts = await postService.listPostsForUser(req.user.id);
    return res.json({ success: true, posts: posts.map(postService.toPublicPost) });
  } catch (err) {
    console.error('getPosts error:', err);
    return res.status(500).json({ success: false, message: 'Could not load your posts.' });
  }
}

/**
 * POST /api/posts/:id/retry — only for posts owned by the user with status 'failed'
 */
async function retry(req, res) {
  try {
    const post = await postService.findPostByIdForUser(req.params.id, req.user.id);
    if (!post) {
      return res.status(404).json({ success: false, message: 'Post not found.' });
    }
    if (post.status !== 'failed') {
      return res.status(400).json({ success: false, message: 'Only failed posts can be retried.' });
    }

    const updated = await postService.publishPost(post.id);
    const statusCode = updated.status === 'published' ? 200 : 502;

    return res.status(statusCode).json({
      success: updated.status === 'published',
      message: updated.status === 'published'
        ? 'Post published to LinkedIn successfully.'
        : (updated.error_message || 'Retry failed. Please try again.'),
      post: postService.toPublicPost(updated),
    });
  } catch (err) {
    console.error('retry error:', err);
    return res.status(500).json({ success: false, message: 'Something went wrong while retrying this post.' });
  }
}

/**
 * GET /api/posts/:id — single post, used to prefill the Compose page for editing
 */
async function getPostById(req, res) {
  try {
    const post = await postService.findPostByIdForUser(req.params.id, req.user.id);
    if (!post) {
      return res.status(404).json({ success: false, message: 'Post not found.' });
    }
    return res.json({ success: true, post: postService.toPublicPost(post) });
  } catch (err) {
    console.error('getPostById error:', err);
    return res.status(500).json({ success: false, message: 'Could not load this post.' });
  }
}

/**
 * POST /api/posts/save-draft
 * multipart/form-data: content, image?
 * A draft never talks to LinkedIn — everything happens locally.
 */
async function saveDraft(req, res) {
  try {
    const { content } = req.body;
    const trimmed = (content || '').trim();

    if (!trimmed && !req.file) {
      return res.status(400).json({ success: false, message: 'Add some content or an image before saving a draft.' });
    }

    const post = await postService.createPost({
      userId: req.user.id,
      content: trimmed,
      imageUrl: publicImageUrl(req.file?.filename),
      status: 'draft',
      scheduledFor: null,
    });

    return res.status(201).json({
      success: true,
      message: 'Draft saved.',
      post: postService.toPublicPost(post),
    });
  } catch (err) {
    console.error('saveDraft error:', err);
    if (req.file) removeUploadedFile(req.file.filename);
    return res.status(500).json({ success: false, message: 'Something went wrong while saving your draft.' });
  }
}

/**
 * PUT /api/posts/:id
 * multipart/form-data: content?, scheduled_for?, remove_image?, image?
 * Edits a draft/scheduled/failed post's content, image, and/or schedule.
 * Never contacts LinkedIn — publishing only ever happens via publishPost().
 */
async function updatePost(req, res) {
  try {
    const post = await postService.findPostByIdForUser(req.params.id, req.user.id);
    if (!post) {
      if (req.file) removeUploadedFile(req.file.filename);
      return res.status(404).json({ success: false, message: 'Post not found.' });
    }

    if (post.status === 'published' || post.status === 'publishing') {
      if (req.file) removeUploadedFile(req.file.filename);
      return res.status(400).json({
        success: false,
        message: `A ${post.status} post can no longer be edited.`,
      });
    }

    const { content, scheduled_for, remove_image } = req.body;

    if (content !== undefined && !content.trim()) {
      if (req.file) removeUploadedFile(req.file.filename);
      return res.status(400).json({ success: false, message: 'Post content cannot be empty.' });
    }

    let scheduledForProvided = false;
    let scheduledForIso = null;
    if (scheduled_for) {
      const scheduledDate = new Date(scheduled_for);
      if (Number.isNaN(scheduledDate.getTime())) {
        if (req.file) removeUploadedFile(req.file.filename);
        return res.status(400).json({ success: false, message: 'Invalid scheduled date/time.' });
      }
      if (scheduledDate.getTime() <= Date.now()) {
        if (req.file) removeUploadedFile(req.file.filename);
        return res.status(400).json({ success: false, message: 'Scheduled time must be in the future.' });
      }
      scheduledForProvided = true;
      scheduledForIso = scheduledDate.toISOString();
    }

    let imageProvided = false;
    let nextImageUrl;
    if (req.file) {
      imageProvided = true;
      nextImageUrl = publicImageUrl(req.file.filename);
      if (post.image_url) removeUploadedFile(path.basename(post.image_url));
    } else if (remove_image === 'true' || remove_image === true) {
      imageProvided = true;
      nextImageUrl = null;
      if (post.image_url) removeUploadedFile(path.basename(post.image_url));
    }

    const updated = await postService.updatePostFields(post.id, {
      content: content !== undefined ? content.trim() : undefined,
      imageUrl: nextImageUrl,
      imageProvided,
      scheduledFor: scheduledForIso,
      scheduledForProvided,
    });

    return res.json({
      success: true,
      message: scheduledForProvided ? 'Schedule updated.' : 'Post updated.',
      post: postService.toPublicPost(updated),
    });
  } catch (err) {
    console.error('updatePost error:', err);
    if (req.file) removeUploadedFile(req.file.filename);
    return res.status(500).json({ success: false, message: 'Something went wrong while updating this post.' });
  }
}

/**
 * POST /api/posts/:id/publish — publish an existing draft/scheduled/failed
 * post right now. Reuses the same postService.publishPost() used by the
 * scheduler and by /api/posts/publish — no duplicate LinkedIn logic.
 */
async function publishExisting(req, res) {
  try {
    const post = await postService.findPostByIdForUser(req.params.id, req.user.id);
    if (!post) {
      return res.status(404).json({ success: false, message: 'Post not found.' });
    }
    if (!['draft', 'scheduled', 'failed'].includes(post.status)) {
      return res.status(400).json({ success: false, message: `A ${post.status} post cannot be published again.` });
    }

    const user = await authService.findUserById(req.user.id);
    const connectionError = assertLinkedInConnected(user);
    if (connectionError) {
      return res.status(400).json({ success: false, message: connectionError });
    }

    const updated = await postService.publishPost(post.id);
    const statusCode = updated.status === 'published' ? 200 : 502;

    return res.status(statusCode).json({
      success: updated.status === 'published',
      message: updated.status === 'published'
        ? 'Post published to LinkedIn successfully.'
        : (updated.error_message || 'Failed to publish post to LinkedIn.'),
      post: postService.toPublicPost(updated),
    });
  } catch (err) {
    console.error('publishExisting error:', err);
    return res.status(500).json({ success: false, message: 'Something went wrong while publishing this post.' });
  }
}

/**
 * POST /api/posts/:id/cancel — scheduled -> draft. Never deletes the post.
 */
async function cancel(req, res) {
  try {
    const post = await postService.findPostByIdForUser(req.params.id, req.user.id);
    if (!post) {
      return res.status(404).json({ success: false, message: 'Post not found.' });
    }
    if (post.status !== 'scheduled') {
      return res.status(400).json({ success: false, message: 'Only scheduled posts can be cancelled.' });
    }

    const updated = await postService.cancelSchedule(post.id);
    return res.json({
      success: true,
      message: 'Schedule cancelled. Post moved to drafts.',
      post: postService.toPublicPost(updated),
    });
  } catch (err) {
    console.error('cancel error:', err);
    return res.status(500).json({ success: false, message: 'Something went wrong while cancelling this schedule.' });
  }
}

/**
 * DELETE /api/posts/:id — used by Draft and Failed cards.
 */
async function remove(req, res) {
  try {
    const post = await postService.findPostByIdForUser(req.params.id, req.user.id);
    if (!post) {
      return res.status(404).json({ success: false, message: 'Post not found.' });
    }
    if (post.status === 'published' || post.status === 'publishing') {
      return res.status(400).json({ success: false, message: `A ${post.status} post cannot be deleted.` });
    }

    if (post.image_url) removeUploadedFile(path.basename(post.image_url));
    await postService.deletePost(post.id);

    return res.json({ success: true, message: 'Post deleted.' });
  } catch (err) {
    console.error('remove error:', err);
    return res.status(500).json({ success: false, message: 'Something went wrong while deleting this post.' });
  }
}

module.exports = {
  publishNow,
  schedule,
  getPosts,
  retry,
  getPostById,
  saveDraft,
  updatePost,
  publishExisting,
  cancel,
  remove,
};
