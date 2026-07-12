import { useEffect, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import Navbar from '../components/Navbar';
import ComposeEditor from '../components/ComposeEditor';
import ImageUploader from '../components/ImageUploader';
import PostPreview from '../components/PostPreview';
import ConfirmDialog from '../components/ConfirmDialog';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  publishPost,
  schedulePost,
  saveDraft,
  getPost,
  updatePost,
  publishExisting,
  cancelSchedule,
} from '../api/postApi';

// Zero-pad to 2 digits, for building the <input type="date"/time"> values
// below (both need "04" not "4").
function pad2(n) {
  return String(n).padStart(2, '0');
}

/**
 * Splits a Date into the {date, time} strings the "date"/"time" <input>
 * pair expect (YYYY-MM-DD / HH:MM), IN THE BROWSER'S LOCAL TIME — matching
 * what those inputs actually display and let the user edit.
 *
 * Previously the date half came from d.toISOString().slice(0, 10), which
 * is the UTC calendar date, while the time half came from
 * d.toTimeString(), which is the LOCAL time. For anyone not at UTC+0 those
 * two can disagree on which calendar day it is (e.g. 11:30 PM local in a
 * UTC+5:30 timezone is already the next day in UTC), so editing an
 * existing scheduled post could silently shift it by a day. Deriving both
 * halves from the same local getters keeps them consistent.
 */
function defaultScheduleParts(baseDate) {
  const d = baseDate ? new Date(baseDate) : new Date(Date.now() + 30 * 60 * 1000);
  const date = `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
  const time = `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
  return { date, time };
}

export default function Compose() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const isEditing = !!id;

  const [loadingPost, setLoadingPost] = useState(isEditing);
  const [originalPost, setOriginalPost] = useState(null);

  const [content, setContent] = useState('');
  const [image, setImage] = useState(null); // newly picked File
  const [existingImageUrl, setExistingImageUrl] = useState(null); // from server (edit mode)
  const [imageRemoved, setImageRemoved] = useState(false);

  const [mode, setMode] = useState(null); // null | 'schedule'
  const [{ date, time }, setScheduleParts] = useState(defaultScheduleParts());
  const [submitting, setSubmitting] = useState(null); // null | 'publish' | 'schedule' | 'draft' | 'cancel'
  const [confirmAction, setConfirmAction] = useState(null); // null | 'publish' | 'cancel'

  const linkedinConnected = !!user?.linkedin_connected;
  const trimmedContent = content.trim();
  const canSubmit = trimmedContent.length > 0 && linkedinConnected && !submitting;
  const canSaveDraft = (trimmedContent.length > 0 || existingImageUrl || image) && !submitting;

  useEffect(() => {
    if (!isEditing) return;

    (async () => {
      setLoadingPost(true);
      try {
        const { data } = await getPost(id);
        const post = data.post;
        setOriginalPost(post);
        setContent(post.content || '');
        setExistingImageUrl(post.image_url || null);

        if (post.status === 'scheduled' && post.scheduled_for) {
          setMode('schedule');
          setScheduleParts(defaultScheduleParts(post.scheduled_for));
        } else if (searchParams.get('openSchedule') === '1') {
          setMode('schedule');
        }
      } catch (err) {
        toast.error(err.response?.data?.message || 'Could not load this post.');
        navigate('/my-posts');
      } finally {
        setLoadingPost(false);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  function handleImageChange(file) {
    setImage(file);
    setImageRemoved(false);
  }

  function handleImageRemove() {
    setImage(null);
    setExistingImageUrl(null);
    setImageRemoved(true);
  }

  async function handlePublishNow() {
    if (!canSubmit) return;
    setSubmitting('publish');
    try {
      if (isEditing) {
        await updatePost(id, { content: trimmedContent, image, removeImage: imageRemoved });
        const { data } = await publishExisting(id);
        if (data.success) {
          toast.success('Published successfully.');
          navigate('/my-posts');
        } else {
          toast.error(data.message || 'Publish failed.');
        }
      } else {
        const { data } = await publishPost({ content: trimmedContent, image });
        if (data.success) {
          toast.success('Published successfully.');
          navigate('/my-posts');
        } else {
          toast.error(data.message || 'Publish failed.');
        }
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Publish failed. Please try again.');
    } finally {
      setSubmitting(null);
      setConfirmAction(null);
    }
  }

  async function handleSaveDraft() {
    if (!canSaveDraft) return;
    setSubmitting('draft');
    try {
      if (isEditing) {
        await updatePost(id, { content: trimmedContent, image, removeImage: imageRemoved });
        toast.success('Draft saved.');
      } else {
        await saveDraft({ content: trimmedContent, image });
        toast.success('Draft saved.');
      }
      navigate('/my-posts');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not save draft.');
    } finally {
      setSubmitting(null);
    }
  }

  async function handleSchedule(e) {
    e.preventDefault();
    if (!canSubmit || !date || !time) return;

    const scheduledFor = new Date(`${date}T${time}`);
    if (Number.isNaN(scheduledFor.getTime()) || scheduledFor.getTime() <= Date.now()) {
      toast.error('Scheduled time must be in the future.');
      return;
    }

    setSubmitting('schedule');
    try {
      if (isEditing) {
        await updatePost(id, {
          content: trimmedContent,
          image,
          removeImage: imageRemoved,
          scheduledFor: scheduledFor.toISOString(),
        });
        toast.success('Scheduled successfully.');
      } else {
        await schedulePost({
          content: trimmedContent,
          scheduledFor: scheduledFor.toISOString(),
          image,
        });
        toast.success('Scheduled successfully.');
      }
      navigate('/my-posts');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not schedule post.');
    } finally {
      setSubmitting(null);
    }
  }

  async function handleCancelSchedule() {
    setSubmitting('cancel');
    try {
      await cancelSchedule(id);
      toast.success('Schedule cancelled. Moved to drafts.');
      navigate('/my-posts');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not cancel schedule.');
    } finally {
      setSubmitting(null);
      setConfirmAction(null);
    }
  }

  if (loadingPost) {
    return (
      <div className="min-h-screen bg-slate-50">
        <Navbar />
        <main className="mx-auto max-w-5xl px-6 py-10 text-sm text-slate-500">Loading post...</main>
      </div>
    );
  }

  const isScheduledPost = originalPost?.status === 'scheduled';

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar />
      <main className="mx-auto max-w-5xl px-6 py-10">
        <h1 className="text-2xl font-semibold text-slate-900">
          {isEditing ? 'Edit Post' : 'Compose'}
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          {isEditing
            ? 'Update your content, image, or schedule.'
            : 'Write a post and publish it now, or schedule it for later.'}
        </p>

        {!linkedinConnected && (
          <div className="mt-6 rounded-md bg-amber-50 px-4 py-3 text-sm text-amber-700">
            You need to connect your LinkedIn account before you can publish or schedule posts.{' '}
            <a href="/dashboard" className="font-medium underline">
              Go to Dashboard
            </a>
          </div>
        )}

        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
          <section className="space-y-5 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
            <ComposeEditor value={content} onChange={setContent} />
            <ImageUploader
              image={image}
              existingImageUrl={imageRemoved ? null : existingImageUrl}
              onChange={handleImageChange}
              onRemove={handleImageRemove}
            />

            {mode !== 'schedule' ? (
              <div className="flex flex-wrap gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setConfirmAction('publish')}
                  disabled={!canSubmit}
                  className="rounded-md bg-linkedin px-5 py-2.5 text-sm font-semibold text-white hover:bg-linkedin-dark disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {submitting === 'publish' ? 'Publishing...' : 'Publish Now'}
                </button>
                <button
                  type="button"
                  onClick={() => setMode('schedule')}
                  disabled={!linkedinConnected || !!submitting}
                  className="rounded-md border border-slate-300 px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Schedule
                </button>
                <button
                  type="button"
                  onClick={handleSaveDraft}
                  disabled={!canSaveDraft}
                  className="rounded-md border border-slate-300 px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {submitting === 'draft' ? 'Saving...' : 'Save Draft'}
                </button>
                {isScheduledPost && (
                  <button
                    type="button"
                    onClick={() => setConfirmAction('cancel')}
                    disabled={!!submitting}
                    className="ml-auto rounded-md border border-red-200 bg-red-50 px-5 py-2.5 text-sm font-semibold text-red-600 hover:bg-red-100 disabled:opacity-50"
                  >
                    Cancel Schedule
                  </button>
                )}
              </div>
            ) : (
              <form onSubmit={handleSchedule} className="space-y-4 border-t border-slate-100 pt-4">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-sm font-medium text-slate-700">Date</label>
                    <input
                      type="date"
                      required
                      value={date}
                      min={defaultScheduleParts(new Date()).date}
                      onChange={(e) => setScheduleParts((prev) => ({ ...prev, date: e.target.value }))}
                      className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-linkedin focus:outline-none focus:ring-1 focus:ring-linkedin"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-sm font-medium text-slate-700">Time</label>
                    <input
                      type="time"
                      required
                      value={time}
                      onChange={(e) => setScheduleParts((prev) => ({ ...prev, time: e.target.value }))}
                      className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-linkedin focus:outline-none focus:ring-1 focus:ring-linkedin"
                    />
                  </div>
                </div>
                <div className="flex flex-wrap gap-3">
                  <button
                    type="submit"
                    disabled={!canSubmit}
                    className="rounded-md bg-linkedin px-5 py-2.5 text-sm font-semibold text-white hover:bg-linkedin-dark disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {submitting === 'schedule'
                      ? 'Scheduling...'
                      : isScheduledPost
                      ? 'Update Schedule'
                      : 'Schedule Post'}
                  </button>
                  {!isScheduledPost && (
                    <button
                      type="button"
                      onClick={() => setMode(null)}
                      disabled={!!submitting}
                      className="rounded-md border border-slate-300 px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-100"
                    >
                      Cancel
                    </button>
                  )}
                  {isScheduledPost && (
                    <button
                      type="button"
                      onClick={() => setConfirmAction('cancel')}
                      disabled={!!submitting}
                      className="rounded-md border border-red-200 bg-red-50 px-5 py-2.5 text-sm font-semibold text-red-600 hover:bg-red-100"
                    >
                      Cancel Schedule
                    </button>
                  )}
                </div>
              </form>
            )}
          </section>

          <section>
            <PostPreview
              content={trimmedContent}
              image={image}
              existingImageUrl={imageRemoved ? null : existingImageUrl}
              authorName={user?.linkedin_name || user?.name}
              authorPicture={user?.linkedin_picture}
            />
          </section>
        </div>
      </main>

      <ConfirmDialog
        open={confirmAction === 'publish'}
        title="Publish this post?"
        message="This will publish immediately to your connected LinkedIn account."
        confirmLabel="Publish"
        loading={submitting === 'publish'}
        onConfirm={handlePublishNow}
        onCancel={() => setConfirmAction(null)}
      />
      <ConfirmDialog
        open={confirmAction === 'cancel'}
        title="Cancel this schedule?"
        message="The post won't be deleted — it will move back to Drafts."
        confirmLabel="Cancel Schedule"
        danger
        loading={submitting === 'cancel'}
        onConfirm={handleCancelSchedule}
        onCancel={() => setConfirmAction(null)}
      />
    </div>
  );
}
