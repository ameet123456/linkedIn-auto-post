import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import Navbar from '../components/Navbar';
import PostCard from '../components/PostCard';
import { useToast } from '../context/ToastContext';
import { getPosts, retryPost, publishExisting, deletePost, cancelSchedule } from '../api/postApi';

const FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'published', label: 'Published' },
  { key: 'scheduled', label: 'Scheduled' },
  { key: 'draft', label: 'Drafts' },
  { key: 'failed', label: 'Failed' },
];

const EMPTY_STATES = {
  all: { icon: '🚀', title: 'No posts yet', subtitle: 'Create your first one' },
  published: { icon: '🟢', title: 'Nothing published yet', subtitle: 'Publish a post to see it here' },
  scheduled: { icon: '🚀', title: 'No scheduled posts yet', subtitle: 'Create your first one' },
  draft: { icon: '📝', title: 'No drafts yet', subtitle: 'Save one from Compose' },
  failed: { icon: '🔴', title: 'No failed posts', subtitle: "That's a good thing!" },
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
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [busyId, setBusyId] = useState(null);

  async function loadPosts() {
    setLoading(true);
    setError('');
    try {
      const { data } = await getPosts();
      setPosts(data.posts);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not load your posts.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadPosts();
  }, []);

  const filteredPosts = useMemo(() => {
    const byStatus = filter === 'all' ? posts : posts.filter((p) => p.status === filter);
    const bySearch = byStatus.filter((p) => matchesSearch(p, search));
    return sortPosts(bySearch, filter);
  }, [posts, filter, search]);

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
        await loadPosts();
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
        await loadPosts();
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
        await loadPosts();
      } catch (err) {
        toast.error(err.response?.data?.message || 'Could not cancel schedule.');
      }
    });
  }

  const emptyState = EMPTY_STATES[filter] || EMPTY_STATES.all;

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar />
      <main className="mx-auto max-w-3xl px-6 py-10">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-semibold text-slate-900">My Posts</h1>
            <p className="mt-1 text-sm text-slate-500">All your published, scheduled, and draft LinkedIn posts.</p>
          </div>
          <Link
            to="/compose"
            className="rounded-md bg-linkedin px-4 py-2 text-sm font-semibold text-white hover:bg-linkedin-dark"
          >
            New Post
          </Link>
        </div>

        <div className="mt-6 flex flex-wrap items-center gap-3">
          <div className="flex flex-wrap gap-2">
            {FILTERS.map((f) => (
              <button
                key={f.key}
                onClick={() => setFilter(f.key)}
                className={`rounded-full border border-slate-200 px-3 py-1.5 text-sm font-medium ${
                  filter === f.key ? 'bg-linkedin text-white' : 'bg-white text-slate-600 hover:bg-slate-100'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search content or #hashtags..."
            className="ml-auto w-full max-w-xs rounded-md border border-slate-300 px-3 py-1.5 text-sm focus:border-linkedin focus:outline-none focus:ring-1 focus:ring-linkedin sm:w-64"
          />
        </div>

        <div className="mt-6 space-y-4">
          {loading && <p className="text-sm text-slate-500">Loading your posts...</p>}

          {!loading && error && <p className="text-sm text-red-500">{error}</p>}

          {!loading && !error && filteredPosts.length === 0 && (
            <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center">
              <div className="text-3xl">{emptyState.icon}</div>
              <p className="mt-2 text-sm font-medium text-slate-700">{emptyState.title}</p>
              <Link to="/compose" className="mt-1 inline-block text-sm font-medium text-linkedin hover:underline">
                {emptyState.subtitle}
              </Link>
            </div>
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
      </main>
    </div>
  );
}
