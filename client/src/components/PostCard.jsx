import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FileEdit, Clock, Loader2, CheckCircle2, AlertCircle, ExternalLink, RotateCw, Trash2 } from 'lucide-react';
import { resolveImageUrl } from '../api/axios';
import { timeAgo, scheduleLabel } from '../utils/time';
import ConfirmDialog from './ConfirmDialog';
import Badge from './ui/Badge';

const STATUS_META = {
  draft: { icon: FileEdit, label: 'Draft', tone: 'slate' },
  scheduled: { icon: Clock, label: 'Scheduled', tone: 'blue' },
  publishing: { icon: Loader2, label: 'Publishing...', tone: 'amber' },
  published: { icon: CheckCircle2, label: 'Published', tone: 'emerald' },
  failed: { icon: AlertCircle, label: 'Failed', tone: 'red' },
};

export default function PostCard({ post, busy, onPublish, onDelete, onCancelSchedule, onRetry }) {
  const navigate = useNavigate();
  const [confirmAction, setConfirmAction] = useState(null); // null | 'publish' | 'delete' | 'cancel'

  const meta = STATUS_META[post.status] || STATUS_META.draft;
  const StatusIcon = meta.icon;
  const imageUrl = resolveImageUrl(post.image_url);

  function runConfirmed() {
    if (confirmAction === 'publish') onPublish(post.id);
    if (confirmAction === 'delete') onDelete(post.id);
    if (confirmAction === 'cancel') onCancelSchedule(post.id);
    setConfirmAction(null);
  }

  return (
    <div className="flex flex-col gap-4 rounded-2xl border border-slate-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 p-5 shadow-soft transition-shadow duration-200 hover:shadow-soft-lg sm:flex-row">
      {imageUrl && (
        <img
          src={imageUrl}
          alt="Post attachment"
          className="h-40 w-full shrink-0 rounded-xl object-cover sm:h-20 sm:w-20"
        />
      )}

      <div className="min-w-0 flex-1">
        <Badge tone={meta.tone} icon={StatusIcon}>
          {meta.label}
        </Badge>

        <p className="mt-2.5 whitespace-pre-wrap break-words text-sm leading-relaxed text-slate-800 dark:text-neutral-200">
          {post.content}
        </p>

        <div className="mt-3 text-xs text-slate-500 dark:text-neutral-500">
          {post.status === 'published' && post.published_at && <p>Published {timeAgo(post.published_at)}</p>}
          {post.status === 'scheduled' && post.scheduled_for && <p>{scheduleLabel(post.scheduled_for)}</p>}
          {post.status === 'draft' && post.updated_at && <p>Last edited {timeAgo(post.updated_at)}</p>}
          {post.status === 'failed' && post.error_message && <p className="text-red-500 dark:text-red-400">{post.error_message}</p>}
        </div>

        <div className="mt-3.5 flex flex-wrap items-center gap-x-4 gap-y-2">
          {post.status === 'published' && post.linkedin_url && (
            <a
              href={post.linkedin_url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-sm font-medium text-linkedin dark:text-neutral-300 hover:underline"
            >
              View on LinkedIn <ExternalLink className="h-3.5 w-3.5" />
            </a>
          )}

          {post.status === 'draft' && (
            <>
              <button onClick={() => navigate(`/compose/${post.id}`)} className="text-sm font-medium text-slate-700 dark:text-neutral-300 hover:underline">
                Edit
              </button>
              <button
                onClick={() => setConfirmAction('publish')}
                disabled={busy}
                className="text-sm font-medium text-linkedin dark:text-neutral-300 hover:underline disabled:opacity-50"
              >
                Publish
              </button>
              <button
                onClick={() => navigate(`/compose/${post.id}?openSchedule=1`)}
                className="text-sm font-medium text-slate-700 dark:text-neutral-300 hover:underline"
              >
                Schedule
              </button>
              <button
                onClick={() => setConfirmAction('delete')}
                disabled={busy}
                className="ml-auto inline-flex items-center gap-1 text-sm font-medium text-red-500 dark:text-red-400 hover:underline disabled:opacity-50"
              >
                <Trash2 className="h-3.5 w-3.5" /> Delete
              </button>
            </>
          )}

          {post.status === 'scheduled' && (
            <>
              <button onClick={() => navigate(`/compose/${post.id}`)} className="text-sm font-medium text-slate-700 dark:text-neutral-300 hover:underline">
                Edit
              </button>
              <button
                onClick={() => setConfirmAction('publish')}
                disabled={busy}
                className="text-sm font-medium text-linkedin dark:text-neutral-300 hover:underline disabled:opacity-50"
              >
                Publish Now
              </button>
              <button
                onClick={() => setConfirmAction('cancel')}
                disabled={busy}
                className="ml-auto inline-flex items-center gap-1 text-sm font-medium text-red-500 dark:text-red-400 hover:underline disabled:opacity-50"
              >
                Cancel Schedule
              </button>
            </>
          )}

          {post.status === 'failed' && (
            <>
              <button
                onClick={() => onRetry(post.id)}
                disabled={busy}
                className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 px-3 py-1.5 text-sm font-medium text-red-600 dark:text-red-400 hover:bg-red-100 hover:dark:bg-red-950/50 disabled:opacity-60"
              >
                <RotateCw className={`h-3.5 w-3.5 ${busy ? 'animate-spin' : ''}`} />
                {busy ? 'Retrying...' : 'Retry'}
              </button>
              <button onClick={() => navigate(`/compose/${post.id}`)} className="text-sm font-medium text-slate-700 dark:text-neutral-300 hover:underline">
                Edit
              </button>
              <button
                onClick={() => setConfirmAction('delete')}
                disabled={busy}
                className="ml-auto inline-flex items-center gap-1 text-sm font-medium text-red-500 dark:text-red-400 hover:underline disabled:opacity-50"
              >
                <Trash2 className="h-3.5 w-3.5" /> Delete
              </button>
            </>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={!!confirmAction}
        title={
          confirmAction === 'publish'
            ? 'Publish this post?'
            : confirmAction === 'delete'
            ? 'Delete this post?'
            : 'Cancel this schedule?'
        }
        message={
          confirmAction === 'publish'
            ? 'This will publish immediately to your connected LinkedIn account.'
            : confirmAction === 'delete'
            ? 'This cannot be undone.'
            : "The post won't be deleted — it will move back to Drafts."
        }
        confirmLabel={confirmAction === 'publish' ? 'Publish' : confirmAction === 'delete' ? 'Delete' : 'Cancel Schedule'}
        danger={confirmAction !== 'publish'}
        loading={busy}
        onConfirm={runConfirmed}
        onCancel={() => setConfirmAction(null)}
      />
    </div>
  );
}
