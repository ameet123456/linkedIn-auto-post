import { useCallback, useEffect, useState } from 'react';
import { getPosts } from '../api/postApi';

/**
 * Fetches the current user's posts from the existing `/posts` endpoint.
 * Purely a data hook — no new API surface, just de-duplicates the
 * fetch/loading/error boilerplate that both Dashboard and My Posts need.
 */
export function usePosts() {
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const reload = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const { data } = await getPosts();
      setPosts(data.posts || []);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not load your posts.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    reload();
  }, [reload]);

  return { posts, setPosts, loading, error, reload };
}

/** Tally posts by status. Shared by Dashboard's overview cards and My Posts' filter tabs. */
export function countPostsByStatus(posts) {
  const counts = { all: posts.length, published: 0, scheduled: 0, draft: 0, failed: 0 };
  posts.forEach((p) => {
    if (counts[p.status] !== undefined) counts[p.status] += 1;
  });
  return counts;
}
