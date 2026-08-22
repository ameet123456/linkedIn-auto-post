import { useEffect, useState } from 'react';
import { useNavigate, useParams, useSearchParams, Link } from 'react-router-dom';
import { AlertTriangle } from 'lucide-react';
import AppShell from '../components/layout/AppShell';
import ComposeEditor from '../components/ComposeEditor';
import ImageUploader from '../components/ImageUploader';
import PostPreview from '../components/PostPreview';
import ConfirmDialog from '../components/ConfirmDialog';
import Card from '../components/ui/Card';
import Button from '../components/ui/Button';
import Input from '../components/ui/Input';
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
  generateDraft,
} from '../api/postApi';

const DEMO_PROMPT = 'Create a LinkedIn post about how AI is transforming higher education in India.';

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

  // Manual "generate from a prompt" entry point, new posts only. Purely a
  // convenience that fills the editor below — the user still reviews/edits
  // and explicitly publishes/schedules/drafts like any typed post.
  const [showPromptBox, setShowPromptBox] = useState(!isEditing);
  const [promptText, setPromptText] = useState('');
  const [generating, setGenerating] = useState(false);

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

  async function handleGenerate() {
    if (!promptText.trim() || generating) return;
    setGenerating(true);
    try {
      const { data } = await generateDraft(promptText.trim());
      setContent(data.content);
      setShowPromptBox(false);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not generate a post. Try rewording your prompt.');
    } finally {
      setGenerating(false);
    }
  }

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

  const isScheduledPost = originalPost?.status === 'scheduled';

  return (
    <AppShell title={isEditing ? 'Edit Post' : 'Compose'}>
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-neutral-100">
          {isEditing ? 'Edit Post' : 'Compose'}
        </h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-neutral-500">
          {isEditing
            ? 'Update your content, image, or schedule.'
            : 'Write a post and publish it now, or schedule it for later.'}
        </p>

        {!linkedinConnected && (
          <div className="mt-6 flex items-start gap-2.5 rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-700 dark:text-amber-400">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              You need to connect your LinkedIn account before you can publish or schedule posts.{' '}
              <Link to="/dashboard" className="font-medium underline">
                Go to Dashboard
              </Link>
            </span>
          </div>
        )}

        {!loadingPost && !isEditing && showPromptBox && (
          <Card as="section" className="mt-6 space-y-3">
            <div>
              <h2 className="text-sm font-medium text-slate-900 dark:text-neutral-100">What do you want to post about?</h2>
              <p className="mt-0.5 text-sm text-slate-500 dark:text-neutral-500">
                Describe a topic and AI will draft a post you can review and edit below.
              </p>
            </div>
            <textarea
              rows={3}
              value={promptText}
              onChange={(e) => setPromptText(e.target.value)}
              placeholder={DEMO_PROMPT}
              className="w-full rounded-lg border border-slate-300 dark:border-neutral-700 px-3 py-2 text-sm focus:border-linkedin focus:dark:border-neutral-700 focus:outline-none focus:ring-1 focus:ring-linkedin focus:dark:ring-neutral-600"
            />
            <div className="flex flex-wrap gap-3">
              <Button onClick={handleGenerate} disabled={!promptText.trim() || generating}>
                {generating ? 'Generating...' : 'Generate'}
              </Button>
              <Button
                variant="secondary"
                type="button"
                onClick={() => setPromptText(DEMO_PROMPT)}
                disabled={generating}
              >
                Use demo prompt
              </Button>
              <Button
                variant="secondary"
                type="button"
                className="ml-auto"
                onClick={() => setShowPromptBox(false)}
                disabled={generating}
              >
                Write manually instead
              </Button>
            </div>
          </Card>
        )}

        {loadingPost ? (
          <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
            <Card className="h-96 animate-pulse" />
            <Card className="h-96 animate-pulse" />
          </div>
        ) : (
          <div className="mt-6 grid grid-cols-1 gap-6 pb-28 lg:grid-cols-2 lg:pb-0">
            <Card as="section" className="space-y-5">
              <ComposeEditor value={content} onChange={setContent} />
              <ImageUploader
                image={image}
                existingImageUrl={imageRemoved ? null : existingImageUrl}
                onChange={handleImageChange}
                onRemove={handleImageRemove}
              />

              {mode !== 'schedule' ? (
                <div className="hidden flex-wrap gap-3 pt-2 lg:flex">
                  <Button onClick={() => setConfirmAction('publish')} disabled={!canSubmit}>
                    {submitting === 'publish' ? 'Publishing...' : 'Publish Now'}
                  </Button>
                  <Button
                    variant="secondary"
                    onClick={() => setMode('schedule')}
                    disabled={!linkedinConnected || !!submitting}
                  >
                    Schedule
                  </Button>
                  <Button variant="secondary" onClick={handleSaveDraft} disabled={!canSaveDraft}>
                    {submitting === 'draft' ? 'Saving...' : 'Save Draft'}
                  </Button>
                  {isScheduledPost && (
                    <Button
                      variant="danger-ghost"
                      className="ml-auto"
                      onClick={() => setConfirmAction('cancel')}
                      disabled={!!submitting}
                    >
                      Cancel Schedule
                    </Button>
                  )}
                </div>
              ) : (
                <form onSubmit={handleSchedule} className="hidden space-y-4 border-t border-slate-100 dark:border-neutral-800 pt-4 lg:block">
                  <div className="grid grid-cols-2 gap-3">
                    <Input
                      label="Date"
                      type="date"
                      required
                      value={date}
                      min={defaultScheduleParts(new Date()).date}
                      onChange={(e) => setScheduleParts((prev) => ({ ...prev, date: e.target.value }))}
                    />
                    <Input
                      label="Time"
                      type="time"
                      required
                      value={time}
                      onChange={(e) => setScheduleParts((prev) => ({ ...prev, time: e.target.value }))}
                    />
                  </div>
                  <div className="flex flex-wrap gap-3">
                    <Button type="submit" disabled={!canSubmit}>
                      {submitting === 'schedule' ? 'Scheduling...' : isScheduledPost ? 'Update Schedule' : 'Schedule Post'}
                    </Button>
                    {!isScheduledPost && (
                      <Button type="button" variant="secondary" onClick={() => setMode(null)} disabled={!!submitting}>
                        Cancel
                      </Button>
                    )}
                    {isScheduledPost && (
                      <Button
                        type="button"
                        variant="danger-ghost"
                        onClick={() => setConfirmAction('cancel')}
                        disabled={!!submitting}
                      >
                        Cancel Schedule
                      </Button>
                    )}
                  </div>
                </form>
              )}
            </Card>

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
        )}
      </div>

      {/* Sticky mobile action bar */}
      {!loadingPost && (
        <div className="pb-safe fixed inset-x-0 bottom-16 z-20 border-t border-slate-200 dark:border-neutral-800 bg-white/95 dark:bg-black/90 px-4 py-3 backdrop-blur lg:hidden">
          {mode !== 'schedule' ? (
            <div className="flex gap-2">
              <Button variant="secondary" size="sm" onClick={handleSaveDraft} disabled={!canSaveDraft} className="flex-1">
                {submitting === 'draft' ? 'Saving...' : 'Draft'}
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setMode('schedule')}
                disabled={!linkedinConnected || !!submitting}
                className="flex-1"
              >
                Schedule
              </Button>
              <Button size="sm" onClick={() => setConfirmAction('publish')} disabled={!canSubmit} className="flex-1">
                {submitting === 'publish' ? 'Publishing...' : 'Publish'}
              </Button>
            </div>
          ) : (
            <form onSubmit={handleSchedule} className="space-y-2.5">
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="date"
                  required
                  value={date}
                  min={defaultScheduleParts(new Date()).date}
                  onChange={(e) => setScheduleParts((prev) => ({ ...prev, date: e.target.value }))}
                  className="w-full rounded-lg border border-slate-300 dark:border-neutral-700 px-2.5 py-2 text-sm focus:border-linkedin focus:dark:border-neutral-700 focus:outline-none focus:ring-1 focus:ring-linkedin focus:dark:ring-neutral-600"
                />
                <input
                  type="time"
                  required
                  value={time}
                  onChange={(e) => setScheduleParts((prev) => ({ ...prev, time: e.target.value }))}
                  className="w-full rounded-lg border border-slate-300 dark:border-neutral-700 px-2.5 py-2 text-sm focus:border-linkedin focus:dark:border-neutral-700 focus:outline-none focus:ring-1 focus:ring-linkedin focus:dark:ring-neutral-600"
                />
              </div>
              <div className="flex gap-2">
                {!isScheduledPost && (
                  <Button type="button" variant="secondary" size="sm" onClick={() => setMode(null)} className="flex-1">
                    Cancel
                  </Button>
                )}
                <Button type="submit" size="sm" disabled={!canSubmit} className="flex-1">
                  {submitting === 'schedule' ? 'Scheduling...' : isScheduledPost ? 'Update' : 'Schedule'}
                </Button>
              </div>
            </form>
          )}
        </div>
      )}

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
    </AppShell>
  );
}
