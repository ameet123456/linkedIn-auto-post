import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { resolveImageUrl } from '../api/axios';
import { timeAgo, scheduleLabel } from '../utils/time';
import ConfirmDialog from './ConfirmDialog';

const STATUS_META = {
  draft: { icon: '📝', label: 'Draft', badge: 'bg-slate-100 text-slate-600' },
  scheduled: { icon: '🟡', label: 'Scheduled', badge: 'bg-amber-100 text-amber-700' },
  publishing: { icon: '🔵', label: 'Publishing...', badge: 'bg-blue-100 text-blue-700' },
  published: { icon: '🟢', label: 'Published', badge: 'bg-emerald-100 text-emerald-700' },
  failed: { icon: '🔴', label: 'Failed', badge: 'bg-red-100 text-red-600' },
};

export default function PostCard({ post, busy, onPublish, onDelete, onCancelSchedule, onRetry }) {
  const navigate = useNavigate();
  const [confirmAction, setConfirmAction] = useState(null); // null | 'publish' | 'delete' | 'cancel'

  const meta = STATUS_META[post.status] || STATUS_META.draft;
  const imageUrl = resolveImageUrl(post.image_url);

  function runConfirmed() {
    if (confirmAction === 'publish') onPublish(post.id);
    if (confirmAction === 'delete') onDelete(post.id);
    if (confirmAction === 'cancel') onCancelSchedule(post.id);
    setConfirmAction(null);
  }

  return (
    <div className="flex gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      {imageUrl && (
        <img src={imageUrl} alt="Post attachment" className="h-20 w-20 shrink-0 rounded-lg object-cover" />
      )}

      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-3">
          <span className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${meta.badge}`}>
            <span aria-hidden>{meta.icon}</span>
            {meta.label}
          </span>
        </div>

        <p className="mt-2 whitespace-pre-wrap break-words text-sm text-slate-800">{post.content}</p>

        <div className="mt-3 text-xs text-slate-500">
          {post.status === 'published' && post.published_at && <p>Published {timeAgo(post.published_at)}</p>}
          {post.status === 'scheduled' && post.scheduled_for && <p>{scheduleLabel(post.scheduled_for)}</p>}
          {post.status === 'draft' && post.updated_at && <p>Last edited {timeAgo(post.updated_at)}</p>}
          {post.status === 'failed' && post.error_message && <p className="text-red-500">{post.error_message}</p>}
        </div>

        <div className="mt-3 flex flex-wrap gap-3">
          {post.status === 'published' && post.linkedin_url && (
            <a
              href={post.linkedin_url}
              target="_blank"
              rel="noreferrer"
              className="text-sm font-medium text-linkedin hover:underline"
            >
              View on LinkedIn
            </a>
          )}

          {post.status === 'draft' && (
            <>
              <button onClick={() => navigate(`/compose/${post.id}`)} className="text-sm font-medium text-slate-700 hover:underline">
                Edit
              </button>
              <button
                onClick={() => setConfirmAction('publish')}
                disabled={busy}
                className="text-sm font-medium text-linkedin hover:underline disabled:opacity-50"
              >
                Publish
              </button>
              <button
                onClick={() => navigate(`/compose/${post.id}?openSchedule=1`)}
                className="text-sm font-medium text-slate-700 hover:underline"
              >
                Schedule
              </button>
              <button
                onClick={() => setConfirmAction('delete')}
                disabled={busy}
                className="text-sm font-medium text-red-500 hover:underline disabled:opacity-50"
              >
                Delete
              </button>
            </>
          )}

          {post.status === 'scheduled' && (
            <>
              <button onClick={() => navigate(`/compose/${post.id}`)} className="text-sm font-medium text-slate-700 hover:underline">
                Edit
              </button>
              <button
                onClick={() => setConfirmAction('publish')}
                disabled={busy}
                className="text-sm font-medium text-linkedin hover:underline disabled:opacity-50"
              >
                Publish Now
              </button>
              <button
                onClick={() => setConfirmAction('cancel')}
                disabled={busy}
                className="text-sm font-medium text-red-500 hover:underline disabled:opacity-50"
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
                className="rounded-md border border-red-200 bg-red-50 px-3 py-1.5 text-sm font-medium text-red-600 hover:bg-red-100 disabled:opacity-60"
              >
                {busy ? 'Retrying...' : 'Retry'}
              </button>
              <button onClick={() => navigate(`/compose/${post.id}`)} className="text-sm font-medium text-slate-700 hover:underline">
                Edit
              </button>
              <button
                onClick={() => setConfirmAction('delete')}
                disabled={busy}
                className="text-sm font-medium text-red-500 hover:underline disabled:opacity-50"
              >
                Delete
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
