import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Plus, Rocket, CheckCircle2, FileEdit, AlertCircle } from 'lucide-react';
import AppShell from '../components/layout/AppShell';
import PostCard from '../components/PostCard';
import Button from '../components/ui/Button';
import Tabs from '../components/ui/Tabs';
import SearchInput from '../components/ui/SearchInput';
import StatCard from '../components/ui/StatCard';
import EmptyState from '../components/ui/EmptyState';
import { SkeletonPostCard, SkeletonCard } from '../components/ui/Skeleton';
import { useToast } from '../context/ToastContext';
import { usePosts, countPostsByStatus } from '../hooks/usePosts';
import { retryPost, publishExisting, deletePost, cancelSchedule } from '../api/postApi';

const FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'published', label: 'Published' },
  { key: 'scheduled', label: 'Scheduled' },
  { key: 'draft', label: 'Drafts' },
  { key: 'failed', label: 'Failed' },
];

const EMPTY_STATES = {
  all: { icon: Rocket, title: 'No posts yet', description: 'Write your first LinkedIn post to get started.' },
  published: { icon: CheckCircle2, title: 'Nothing published yet', description: 'Publish a post to see it show up here.' },
  scheduled: { icon: Rocket, title: 'No scheduled posts yet', description: 'Schedule a post so your queue never runs dry.' },
  draft: { icon: FileEdit, title: 'No drafts yet', description: 'Save one from Compose to pick up later.' },
  failed: { icon: AlertCircle, title: 'No failed posts', description: "That's a good thing — nothing to fix." },
};

function sortPosts(posts, filter) {
  const copy = [...posts];
  switch (filter) {
    case 'scheduled':
      return copy.sort((a, b) => new Date(a.scheduled_for) - new Date(b.scheduled_for)); // nearest first
    case 'draft':
      return copy.sort((a, b) => new Date(b.updated_at) - new Date(a.updated_at)); // recently edited
    case 'failed':
      return copy.sort((a, b) => new Date(b.updated_at) - new Date(a.updated_at)); // latest failure
    case 'published':
      return copy.sort((a, b) => new Date(b.published_at) - new Date(a.published_at)); // newest first
    default:
      return copy.sort((a, b) => new Date(b.updated_at) - new Date(a.updated_at));
  }
}

function matchesSearch(post, query) {
  if (!query) return true;
  return post.content.toLowerCase().includes(query.toLowerCase());
}

export default function MyPosts() {
  const toast = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const { posts, setPosts, loading, error, reload } = usePosts();
  const [busyId, setBusyId] = useState(null);

  // Derived directly from the URL (rather than local state seeded once)
  // so that navigating here with new query params — e.g. the TopBar's
  // global search sending you to `/my-posts?q=...`, or a Dashboard quick
  // action linking to `/my-posts?filter=scheduled` — always takes effect,
  // even when React Router keeps this component mounted across the
  // navigation (same route, different query string).
  const filter = searchParams.get('filter') || 'all';
  const search = searchParams.get('q') || '';

  function handleFilterChange(key) {
    const next = new URLSearchParams(searchParams);
    if (key === 'all') next.delete('filter');
    else next.set('filter', key);
    setSearchParams(next, { replace: true });
  }

  function handleSearchChange(value) {
    const next = new URLSearchParams(searchParams);
    if (value) next.set('q', value);
    else next.delete('q');
    setSearchParams(next, { replace: true });
  }

  const filteredPosts = useMemo(() => {
    const byStatus = filter === 'all' ? posts : posts.filter((p) => p.status === filter);
    const bySearch = byStatus.filter((p) => matchesSearch(p, search));
    return sortPosts(bySearch, filter);
  }, [posts, filter, search]);

  const counts = useMemo(() => countPostsByStatus(posts), [posts]);

  async function withBusy(id, fn) {
    setBusyId(id);
    try {
      await fn();
    } finally {
      setBusyId(null);
    }
  }

  function handleRetry(id) {
    withBusy(id, async () => {
      try {
        const { data } = await retryPost(id);
        toast[data.success ? 'success' : 'error'](data.message);
        await reload();
      } catch (err) {
        toast.error(err.response?.data?.message || 'Retry failed.');
      }
    });
  }

  function handlePublish(id) {
    withBusy(id, async () => {
      try {
        const { data } = await publishExisting(id);
        toast[data.success ? 'success' : 'error'](data.message);
        await reload();
      } catch (err) {
        toast.error(err.response?.data?.message || 'Publish failed.');
      }
    });
  }

  function handleDelete(id) {
    withBusy(id, async () => {
      try {
        await deletePost(id);
        toast.success('Post deleted.');
        setPosts((prev) => prev.filter((p) => p.id !== id));
      } catch (err) {
        toast.error(err.response?.data?.message || 'Could not delete post.');
      }
    });
  }

  function handleCancelSchedule(id) {
    withBusy(id, async () => {
      try {
        await cancelSchedule(id);
        toast.success('Schedule cancelled. Moved to drafts.');
        await reload();
      } catch (err) {
        toast.error(err.response?.data?.message || 'Could not cancel schedule.');
      }
    });
  }

  const emptyState = EMPTY_STATES[filter] || EMPTY_STATES.all;

  return (
    <AppShell title="My Posts">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-neutral-100">My Posts</h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-neutral-500">All your published, scheduled, and draft LinkedIn posts.</p>
        </div>
        <Button as={Link} to="/compose" icon={Plus} className="hidden sm:inline-flex">
          New Post
        </Button>
      </div>

      {/* Statistics */}
      {loading ? (
        <div className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <SkeletonCard key={i} />
          ))}
        </div>
      ) : (
        <div className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
          <StatCard icon={CheckCircle2} tone="emerald" label="Published" value={counts.published} />
          <StatCard icon={Rocket} tone="blue" label="Scheduled" value={counts.scheduled} />
          <StatCard icon={FileEdit} tone="slate" label="Drafts" value={counts.draft} />
          <StatCard icon={AlertCircle} tone="red" label="Failed" value={counts.failed} />
        </div>
      )}

      <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center">
        <Tabs
          tabs={FILTERS.map((f) => ({ ...f, count: counts[f.key] }))}
          active={filter}
          onChange={handleFilterChange}
        />
        <SearchInput
          value={search}
          onChange={handleSearchChange}
          placeholder="Search content or #hashtags..."
          className="sm:ml-auto sm:w-64"
        />
      </div>

      <div className="mt-6 space-y-4">
        {loading && Array.from({ length: 3 }).map((_, i) => <SkeletonPostCard key={i} />)}

        {!loading && error && <p className="text-sm text-red-500 dark:text-red-400">{error}</p>}

        {!loading && !error && filteredPosts.length === 0 && (
          <EmptyState
            icon={emptyState.icon}
            title={emptyState.title}
            description={emptyState.description}
            actionLabel="New Post"
            actionTo="/compose"
          />
        )}

        {!loading &&
          filteredPosts.map((post) => (
            <PostCard
              key={post.id}
              post={post}
              busy={busyId === post.id}
              onPublish={handlePublish}
              onDelete={handleDelete}
              onCancelSchedule={handleCancelSchedule}
              onRetry={handleRetry}
            />
          ))}
      </div>

      {/* Mobile new-post FAB is covered by the bottom nav's Compose button */}
    </AppShell>
  );
}
