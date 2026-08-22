import api from './axios';

/**
 * Publish a post to LinkedIn immediately.
 * @param {{content: string, image?: File}} data
 */
export function publishPost({ content, image }) {
  const formData = new FormData();
  formData.append('content', content);
  if (image) formData.append('image', image);

  return api.post('/posts/publish', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
}

/**
 * Schedule a post for a future date/time.
 * @param {{content: string, scheduledFor: string, image?: File}} data
 */
export function schedulePost({ content, scheduledFor, image }) {
  const formData = new FormData();
  formData.append('content', content);
  formData.append('scheduled_for', scheduledFor);
  if (image) formData.append('image', image);

  return api.post('/posts/schedule', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
}

/** Draft one post from a topic/prompt. Does not save or publish anything. */
export function generateDraft(topic) {
  return api.post('/posts/generate', { topic });
}

export function getPosts() {
  return api.get('/posts');
}

export function getPost(id) {
  return api.get(`/posts/${id}`);
}

export function retryPost(id) {
  return api.post(`/posts/${id}/retry`);
}

/**
 * Save a new draft. Never talks to LinkedIn.
 * @param {{content: string, image?: File}} data
 */
export function saveDraft({ content, image }) {
  const formData = new FormData();
  formData.append('content', content);
  if (image) formData.append('image', image);

  return api.post('/posts/save-draft', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
}

/**
 * Edit an existing draft/scheduled/failed post's content, image, and/or
 * schedule. Never talks to LinkedIn.
 * @param {string|number} id
 * @param {{content?: string, scheduledFor?: string, image?: File, removeImage?: boolean}} data
 */
export function updatePost(id, { content, scheduledFor, image, removeImage }) {
  const formData = new FormData();
  if (content !== undefined) formData.append('content', content);
  if (scheduledFor) formData.append('scheduled_for', scheduledFor);
  if (image) formData.append('image', image);
  if (removeImage) formData.append('remove_image', 'true');

  return api.put(`/posts/${id}`, formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
}

/** Publish an existing draft/scheduled/failed post right now. */
export function publishExisting(id) {
  return api.post(`/posts/${id}/publish`);
}

/** Scheduled -> Draft. Does not delete the post. */
export function cancelSchedule(id) {
  return api.post(`/posts/${id}/cancel`);
}

export function deletePost(id) {
  return api.delete(`/posts/${id}`);
}
