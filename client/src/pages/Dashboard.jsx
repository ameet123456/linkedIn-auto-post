import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  PenSquare,
  Sparkles,
  ListChecks,
  BarChart3,
  CheckCircle2,
  Clock,
  FileEdit,
  AlertCircle,
  ArrowRight,
} from 'lucide-react';
import AppShell from '../components/layout/AppShell';
import LinkedInCard from '../components/LinkedInCard';
import Card from '../components/ui/Card';
import Badge from '../components/ui/Badge';
import StatCard from '../components/ui/StatCard';
import SectionHeader from '../components/ui/SectionHeader';
import ComingSoon from '../components/ui/ComingSoon';
import EmptyState from '../components/ui/EmptyState';
import Banner from '../components/ui/Banner';
import { SkeletonCard, SkeletonPostCard } from '../components/ui/Skeleton';
import { useAuth } from '../context/AuthContext';
import { usePosts, countPostsByStatus } from '../hooks/usePosts';
import { useLinkedInConnection } from '../hooks/useLinkedInConnection';
import { timeAgo, scheduleLabel } from '../utils/time';
import { resolveImageUrl } from '../api/axios';

const QUICK_ACTIONS = [
  { to: '/compose', icon: PenSquare, title: 'Create Post', description: 'Start writing from a blank page' },
  // { icon: Sparkles, title: 'Generate AI Posts', description: 'Draft posts from a prompt', comingSoon: true },
  { to: '/my-posts?filter=scheduled', icon: ListChecks, title: 'View Queue', description: 'See what is scheduled next' },
  { to: '/analytics', icon: BarChart3, title: 'Open Analytics', description: 'Track how posts perform' },
];

function greeting() {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 18) return 'Good afternoon';
  return 'Good evening';
}

export default function Dashboard() {
  const { user, refreshUser, resendVerification } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const { posts, loading: loadingPosts } = usePosts();
  const { connecting, disconnecting, message, setMessage, connect, disconnect } = useLinkedInConnection();
  const [resending, setResending] = useState(false);
  const [resendMessage, setResendMessage] = useState(null);

  // Handle redirect back from the LinkedIn OAuth callback
  useEffect(() => {
    const success = searchParams.get('linkedin_success');
    const error = searchParams.get('linkedin_error');
    const emailVerified = searchParams.get('email_verified');

    if (success) {
      setMessage({ type: 'success', text: 'LinkedIn account connected successfully!' });
      refreshUser();
    } else if (error) {
      setMessage({ type: 'error', text: error });
    }

    if (emailVerified) {
      setResendMessage({ type: 'success', text: 'Your email has been verified.' });
      refreshUser();
    }

    if (success || error) {
      searchParams.delete('linkedin_success');
      searchParams.delete('linkedin_error');
      setSearchParams(searchParams, { replace: true });
    }
    if (emailVerified) {
      searchParams.delete('email_verified');
      setSearchParams(searchParams, { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleResendVerification() {
    setResending(true);
    setResendMessage(null);
    try {
      const data = await resendVerification();
      setResendMessage({ type: 'success', text: data.message });
    } catch (err) {
      setResendMessage({
        type: 'error',
        text: err.response?.data?.message || 'Could not send verification email.',
      });
    } finally {
      setResending(false);
    }
  }

  const stats = useMemo(() => countPostsByStatus(posts), [posts]);

  const nextScheduled = useMemo(
    () =>
      posts
        .filter((p) => p.status === 'scheduled' && p.scheduled_for)
        .sort((a, b) => new Date(a.scheduled_for) - new Date(b.scheduled_for))[0],
    [posts]
  );

  const recentPublished = useMemo(
    () =>
      posts
        .filter((p) => p.status === 'published')
        .sort((a, b) => new Date(b.published_at) - new Date(a.published_at))
        .slice(0, 5),
    [posts]
  );

  const today = new Date().toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  });

  return (
    <AppShell title="Dashboard">
      <div className="space-y-8">
        {/* Greeting */}
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-neutral-100 sm:text-3xl">
            {greeting()}, {user?.name?.split(' ')[0]} 👋
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-neutral-500">
            {today} · {user?.linkedin_connected ? 'Everything is running smoothly today.' : 'Connect LinkedIn to start publishing.'}
          </p>
        </div>

        <Banner message={message} />

        {user && !user.email_verified && (
          <div className="flex flex-col gap-2 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800 sm:flex-row sm:items-center sm:justify-between">
            <span>Please verify your email address to secure your account.</span>
            <button
              type="button"
              onClick={handleResendVerification}
              disabled={resending}
              className="shrink-0 font-medium text-amber-900 underline underline-offset-2 hover:text-amber-950 disabled:opacity-50"
            >
              {resending ? 'Sending...' : 'Resend verification email'}
            </button>
          </div>
        )}
        <Banner message={resendMessage} />

        {!user?.linkedin_connected && (
          <LinkedInCard
            user={user}
            connecting={connecting}
            disconnecting={disconnecting}
            onConnect={connect}
            onDisconnect={disconnect}
          />
        )}

        {/* Quick actions */}
        <section>
          <SectionHeader title="Quick actions" />
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {QUICK_ACTIONS.map((action) => {
              const Icon = action.icon;
              const content = (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-linkedin-light dark:bg-neutral-800 text-linkedin dark:text-neutral-300">
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </span>
                    {action.comingSoon && <Badge tone="slate">Coming Soon</Badge>}
                  </div>
                  <p className="mt-4 text-sm font-semibold text-slate-900 dark:text-neutral-100">{action.title}</p>
                  <p className="mt-1 text-xs text-slate-500 dark:text-neutral-500">{action.description}</p>
                </>
              );

              if (action.comingSoon) {
                return (
                  <Card key={action.title} className="cursor-not-allowed opacity-70">
                    {content}
                  </Card>
                );
              }

              return (
                <Card as={Link} to={action.to} key={action.title} hover>
                  {content}
                </Card>
              );
            })}
          </div>
        </section>

        {/* Statistics */}
        <section>
          <SectionHeader title="Overview" />
          {loadingPosts ? (
            <div className="mt-4 grid grid-cols-2 gap-4 lg:grid-cols-4">
              {Array.from({ length: 4 }).map((_, i) => (
                <SkeletonCard key={i} />
              ))}
            </div>
          ) : (
            <div className="mt-4 grid grid-cols-2 gap-4 lg:grid-cols-4">
              <StatCard icon={CheckCircle2} tone="emerald" label="Published" value={stats.published} />
              <StatCard icon={Clock} tone="blue" label="Scheduled" value={stats.scheduled} />
              <StatCard icon={FileEdit} tone="slate" label="Drafts" value={stats.draft} />
              <StatCard icon={AlertCircle} tone="red" label="Failed" value={stats.failed} />
            </div>
          )}
        </section>

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
          <div className="space-y-8 lg:col-span-2">
            {/* Next scheduled post */}
            <section>
              <SectionHeader title="Next scheduled post" />
              <div className="mt-4">
                {loadingPosts ? (
                  <SkeletonPostCard />
                ) : nextScheduled ? (
                  <Card className="border-linkedin/20 border-neutral-800/40 bg-linkedin-light/40 bg-neutral-900/40">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <Badge tone="blue">{scheduleLabel(nextScheduled.scheduled_for)}</Badge>
                      <Link
                        to={`/compose/${nextScheduled.id}`}
                        className="text-sm font-medium text-linkedin dark:text-neutral-300 hover:underline"
                      >
                        Edit
                      </Link>
                    </div>
                    <div className="mt-3 flex gap-3">
                      {nextScheduled.image_url && (
                        <img
                          src={resolveImageUrl(nextScheduled.image_url)}
                          alt=""
                          className="h-14 w-14 shrink-0 rounded-lg object-cover"
                        />
                      )}
                      <p className="line-clamp-3 whitespace-pre-wrap text-sm text-slate-700 dark:text-neutral-300">
                        {nextScheduled.content}
                      </p>
                    </div>
                  </Card>
                ) : (
                  <EmptyState
                    icon={Clock}
                    title="Nothing scheduled yet"
                    description="Schedule a post so your queue never runs dry."
                    actionLabel="Schedule a post"
                    actionTo="/compose"
                  />
                )}
              </div>
            </section>

            {/* Recent published */}
            <section>
              <SectionHeader
                title="Recent published posts"
                action={
                  <Link to="/my-posts?filter=published" className="inline-flex items-center gap-1 text-sm font-medium text-linkedin dark:text-neutral-300 hover:underline">
                    View all <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                }
              />
              <div className="mt-4 space-y-3">
                {loadingPosts ? (
                  Array.from({ length: 2 }).map((_, i) => <SkeletonPostCard key={i} />)
                ) : recentPublished.length === 0 ? (
                  <EmptyState
                    icon={CheckCircle2}
                    title="Nothing published yet"
                    description="Publish a post to see it show up here."
                    actionLabel="Publish a post"
                    actionTo="/compose"
                  />
                ) : (
                  recentPublished.map((post) => (
                    <Card key={post.id} padding="p-4" hover>
                      <div className="flex items-start gap-3">
                        {post.image_url && (
                          <img
                            src={resolveImageUrl(post.image_url)}
                            alt=""
                            className="h-12 w-12 shrink-0 rounded-lg object-cover"
                          />
                        )}
                        <div className="min-w-0 flex-1">
                          <p className="line-clamp-2 text-sm text-slate-700 dark:text-neutral-300">{post.content}</p>
                          <p className="mt-1 text-xs text-slate-400 dark:text-neutral-600">Published {timeAgo(post.published_at)}</p>
                        </div>
                      </div>
                    </Card>
                  ))
                )}
              </div>
            </section>
          </div>

          <div className="space-y-8">
            {/* AI queue */}
            <section>
              <SectionHeader title="AI queue" />
              <Card className="mt-4 space-y-3" padding="p-5">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-slate-500 dark:text-neutral-500">Publishing Queue</span>
                  <span className="font-semibold text-slate-900 dark:text-neutral-100">0</span>
                </div>
                <ComingSoon compact title="Business hours" description="Restrict publishing to work hours" />
                <ComingSoon compact title="Publishing frequency" description="Cap how often AI posts go out" />
              </Card>
            </section>

            {/* Analytics preview */}
            <section>
              <SectionHeader title="Analytics preview" />
              <div className="mt-4">
                <ComingSoon
                  icon={BarChart3}
                  title="Analytics is on the way"
                  description="Impressions, reach, and engagement will appear here once available."
                />
              </div>
            </section>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
