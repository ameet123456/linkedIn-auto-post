import { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  Newspaper,
  GraduationCap,
  Lightbulb,
  Briefcase,
  Cpu,
  Plus,
  X,
  Pause,
  Play,
  Power,
  Settings2,
  ShieldCheck,
  Eye,
  Zap,
  Brain,
  LineChart,
} from 'lucide-react';
import AppShell from '../components/layout/AppShell';
import Card from '../components/ui/Card';
import Badge from '../components/ui/Badge';
import Button from '../components/ui/Button';
import Toggle from '../components/ui/Toggle';
import Modal from '../components/ui/Modal';
import SectionHeader from '../components/ui/SectionHeader';
import ComingSoon from '../components/ui/ComingSoon';
import EmptyState from '../components/ui/EmptyState';
import { SkeletonCard } from '../components/ui/Skeleton';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { scheduleLabel, friendlyDateTime } from '../utils/time';

const CONTENT_TYPE_OPTIONS = [
  { key: 'industry_news', label: 'Industry / News', icon: Newspaper },
  { key: 'educational', label: 'Educational', icon: GraduationCap },
  { key: 'insights', label: 'Insights', icon: Lightbulb },
  { key: 'career', label: 'Career / Professional', icon: Briefcase },
  { key: 'ai_technology', label: 'AI & Technology', icon: Cpu },
];

const DAY_OPTIONS = [
  { key: 'monday', label: 'Mon' },
  { key: 'tuesday', label: 'Tue' },
  { key: 'wednesday', label: 'Wed' },
  { key: 'thursday', label: 'Thu' },
  { key: 'friday', label: 'Fri' },
  { key: 'saturday', label: 'Sat' },
  { key: 'sunday', label: 'Sun' },
];

const TIMEZONE_OPTIONS = [
  'Asia/Kolkata',
  'Asia/Dubai',
  'Asia/Singapore',
  'Europe/London',
  'Europe/Berlin',
  'America/New_York',
  'America/Chicago',
  'America/Los_Angeles',
  'Australia/Sydney',
];

const STATUS_META = {
  active: { label: 'ACTIVE', tone: 'emerald' },
  paused: { label: 'PAUSED', tone: 'amber' },
  off: { label: 'OFF', tone: 'slate' },
};

const QUEUE_STATUS_META = {
  pending_approval: { label: 'Needs review', tone: 'amber' },
  scheduled: { label: 'Scheduled', tone: 'blue' },
};

function toggleArrayValue(arr, value) {
  return arr.includes(value) ? arr.filter((v) => v !== value) : [...arr, value];
}

export default function AiAutoPost() {
  const { user } = useAuth();
  const { success, error: showError } = useToast();

  const [loading, setLoading] = useState(true);
  const [summary, setSummary] = useState(null); // { status, automation, queueCount, pendingApprovalCount, nextPost }
  const [queue, setQueue] = useState([]);
  const [queueLoading, setQueueLoading] = useState(true);

  // Form state — mirrors automation config, edited locally then saved explicitly.
  const [contentTypes, setContentTypes] = useState([]);
  const [topics, setTopics] = useState([]);
  const [topicInput, setTopicInput] = useState('');
  const [postsPerDay, setPostsPerDay] = useState(1);
  const [customFrequency, setCustomFrequency] = useState(false);
  const [windowStart, setWindowStart] = useState('09:00');
  const [windowEnd, setWindowEnd] = useState('19:00');
  const [days, setDays] = useState([]);
  const [timezone, setTimezone] = useState('Asia/Kolkata');
  const [publishingMode, setPublishingMode] = useState('review');

  const [saving, setSaving] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [confirmAutoOpen, setConfirmAutoOpen] = useState(false);

  const loadSummary = useCallback(async () => {
    try {
      const { data } = await api.get('/automation');
      setSummary(data);
      const a = data.automation;
      setContentTypes(a.contentTypes || []);
      setTopics(a.topics || []);
      setPostsPerDay(a.frequency?.postsPerDay || 1);
      setCustomFrequency(![1, 2, 3].includes(a.frequency?.postsPerDay));
      setWindowStart(a.postingWindow?.start || '09:00');
      setWindowEnd(a.postingWindow?.end || '19:00');
      setDays(a.days || []);
      setTimezone(a.timezone || 'Asia/Kolkata');
      setPublishingMode(a.publishingMode || 'review');
    } catch (err) {
      showError(err.response?.data?.message || 'Could not load AI Auto Post settings.');
    } finally {
      setLoading(false);
    }
  }, [showError]);

  const loadQueue = useCallback(async () => {
    setQueueLoading(true);
    try {
      const { data } = await api.get('/automation/queue');
      setQueue(data.queue || []);
    } catch {
      // non-fatal — queue section just shows empty
    } finally {
      setQueueLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSummary();
    loadQueue();
  }, [loadSummary, loadQueue]);

  async function saveSettings() {
    setSaving(true);
    try {
      await api.put('/automation/settings', {
        contentTypes,
        topics,
        frequency: { type: 'per_day', postsPerDay: Number(postsPerDay) },
        postingWindow: { start: windowStart, end: windowEnd },
        days,
        timezone,
        publishingMode,
      });
      success('AI Auto Post settings saved.');
      await loadSummary();
    } catch (err) {
      showError(err.response?.data?.message || 'Could not save settings.');
    } finally {
      setSaving(false);
    }
  }

  async function handleTurnOn() {
    if (publishingMode === 'auto') {
      setConfirmAutoOpen(true);
      return;
    }
    await runAction('/automation/enable', {}, 'AI Auto Post is now active.');
  }

  async function handleConfirmAutoPublish() {
    setConfirmAutoOpen(false);
    await runAction('/automation/enable', { confirmed: true }, 'Auto-publish is now active.');
  }

  async function handlePauseResume() {
    const path = summary?.status === 'paused' ? '/automation/resume' : '/automation/pause';
    const message = summary?.status === 'paused' ? 'Automation resumed.' : 'Automation paused. Existing scheduled posts will still publish.';
    await runAction(path, {}, message);
  }

  async function handleTurnOff() {
    await runAction('/automation/disable', {}, 'Automation is off. Existing scheduled posts will remain scheduled.');
  }

  async function runAction(path, body, message) {
    setActionLoading(true);
    try {
      // Settings must be saved first — enabling reads whatever is already
      // persisted, not the unsaved form state.
      if (path === '/automation/enable') await saveSettingsSilently();
      await api.post(path, body);
      success(message);
      await loadSummary();
      await loadQueue();
    } catch (err) {
      showError(err.response?.data?.message || 'Something went wrong.');
    } finally {
      setActionLoading(false);
    }
  }

  async function saveSettingsSilently() {
    await api.put('/automation/settings', {
      contentTypes,
      topics,
      frequency: { type: 'per_day', postsPerDay: Number(postsPerDay) },
      postingWindow: { start: windowStart, end: windowEnd },
      days,
      timezone,
      publishingMode,
    });
  }

  function addTopic() {
    const trimmed = topicInput.trim();
    if (!trimmed) return;
    if (topics.includes(trimmed)) {
      setTopicInput('');
      return;
    }
    setTopics([...topics, trimmed]);
    setTopicInput('');
  }

  async function approvePost(id) {
    try {
      await api.post(`/posts/${id}/approve`);
      success('Post approved and scheduled.');
      loadQueue();
      loadSummary();
    } catch (err) {
      showError(err.response?.data?.message || 'Could not approve this post.');
    }
  }

  async function cancelPost(id) {
    try {
      await api.post(`/posts/${id}/cancel`);
      success('Moved to drafts.');
      loadQueue();
      loadSummary();
    } catch (err) {
      showError(err.response?.data?.message || 'Could not cancel this post.');
    }
  }

  if (loading) {
    return (
      <AppShell title="AI Auto Post">
        <div className="space-y-6">
          <SkeletonCard />
          <SkeletonCard />
        </div>
      </AppShell>
    );
  }

  const status = summary?.status || 'off';
  const statusMeta = STATUS_META[status];
  const frequencyLabel = `${postsPerDay} post${postsPerDay > 1 ? 's' : ''}/day`;
  const daysLabel = days.length === 7 ? 'Every day' : days.length === 0 ? 'No days selected' : DAY_OPTIONS.filter((d) => days.includes(d.key)).map((d) => d.label).join(', ');

  return (
    <AppShell title="AI Auto Post">
      <div className="space-y-8">
        {/* ── Section 1: Status ─────────────────────────────────────── */}
        <Card>
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-2.5">
                <h1 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-neutral-100">AI Auto Post</h1>
                <Badge tone={statusMeta.tone}>{statusMeta.label}</Badge>
              </div>
              <p className="mt-1 text-sm text-slate-500 dark:text-neutral-500">
                Let LINKED create and publish LinkedIn content according to your strategy.
              </p>
            </div>
          </div>

          {status !== 'off' && (
            <div className="mt-5 grid grid-cols-1 gap-4 border-t border-slate-100 dark:border-neutral-800 pt-5 sm:grid-cols-3">
              <div>
                <p className="text-xs font-medium uppercase tracking-wide text-slate-400 dark:text-neutral-600">Schedule</p>
                <p className="mt-1 text-sm text-slate-700 dark:text-neutral-300">{frequencyLabel} · {daysLabel}</p>
                <p className="text-sm text-slate-700 dark:text-neutral-300">{windowStart} – {windowEnd} ({timezone})</p>
                <p className="mt-1 text-sm text-slate-500 dark:text-neutral-500">
                  {publishingMode === 'auto' ? 'Auto-publish' : publishingMode === 'review' ? 'Review before publishing' : 'Smart Mode'}
                </p>
              </div>
              <div>
                <p className="text-xs font-medium uppercase tracking-wide text-slate-400 dark:text-neutral-600">Next post</p>
                <p className="mt-1 text-sm text-slate-700 dark:text-neutral-300">
                  {summary?.nextPost ? scheduleLabel(summary.nextPost.scheduledFor) : 'Nothing scheduled yet'}
                </p>
              </div>
              <div>
                <p className="text-xs font-medium uppercase tracking-wide text-slate-400 dark:text-neutral-600">Queued</p>
                <p className="mt-1 text-sm text-slate-700 dark:text-neutral-300">{summary?.queueCount ?? 0} posts</p>
                {summary?.pendingApprovalCount > 0 && (
                  <p className="text-sm text-amber-600 dark:text-amber-400">{summary.pendingApprovalCount} need review</p>
                )}
              </div>
            </div>
          )}

          <div className="mt-5 flex flex-wrap gap-3 border-t border-slate-100 dark:border-neutral-800 pt-5">
            {status === 'off' ? (
              <Button variant="primary" icon={Power} loading={actionLoading} onClick={handleTurnOn}>
                Turn on AI Auto Post
              </Button>
            ) : (
              <>
                <Button
                  variant="secondary"
                  icon={status === 'paused' ? Play : Pause}
                  loading={actionLoading}
                  onClick={handlePauseResume}
                >
                  {status === 'paused' ? 'Resume' : 'Pause'}
                </Button>
                <Button variant="danger-ghost" icon={Power} loading={actionLoading} onClick={handleTurnOff}>
                  Turn off
                </Button>
              </>
            )}
          </div>
          {!user?.linkedin_connected && (
            <p className="mt-3 text-sm text-amber-600 dark:text-amber-400">
              Connect your LinkedIn account in <Link to="/settings" className="underline">Settings</Link> before turning on AI Auto Post.
            </p>
          )}
        </Card>

        {/* ── Section 2: What should LINKED post? ──────────────────── */}
        <section>
          <SectionHeader title="What should LINKED post?" description="Choose one or more content categories, and add your own topics." />
          <Card className="mt-4">
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {CONTENT_TYPE_OPTIONS.map((opt) => {
                const Icon = opt.icon;
                const selected = contentTypes.includes(opt.key);
                return (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => setContentTypes(toggleArrayValue(contentTypes, opt.key))}
                    className={`flex items-center gap-2.5 rounded-lg border px-3.5 py-2.5 text-left text-sm font-medium transition-colors duration-200 ${
                      selected
                        ? 'border-linkedin dark:border-neutral-700 bg-linkedin-light dark:bg-neutral-800 text-linkedin dark:text-neutral-200'
                        : 'border-slate-200 dark:border-neutral-800 text-slate-600 dark:text-neutral-400 hover:bg-slate-50 hover:dark:bg-neutral-900'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    {opt.label}
                  </button>
                );
              })}
            </div>

            <div className="mt-5 border-t border-slate-100 dark:border-neutral-800 pt-5">
              <p className="mb-2 text-sm font-medium text-slate-700 dark:text-neutral-300">Custom topics</p>
              <div className="flex flex-wrap gap-2">
                {topics.map((t) => (
                  <span
                    key={t}
                    className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 dark:bg-neutral-800 px-3 py-1 text-sm text-slate-700 dark:text-neutral-300"
                  >
                    {t}
                    <button type="button" onClick={() => setTopics(topics.filter((x) => x !== t))} aria-label={`Remove ${t}`}>
                      <X className="h-3.5 w-3.5 text-slate-400 dark:text-neutral-600 hover:text-slate-600 hover:dark:text-neutral-400" />
                    </button>
                  </span>
                ))}
              </div>
              <div className="mt-3 flex gap-2">
                <input
                  value={topicInput}
                  onChange={(e) => setTopicInput(e.target.value.slice(0, 120))}
                  onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addTopic())}
                  placeholder="e.g. AI in education"
                  className="w-full max-w-xs rounded-lg border border-slate-300 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-3.5 py-2 text-sm text-slate-900 dark:text-neutral-100 placeholder:text-slate-400 dark:placeholder:text-neutral-600 focus:border-linkedin focus:dark:border-neutral-700 focus:outline-none focus:ring-1 focus:ring-linkedin focus:dark:ring-neutral-600"
                />
                <Button variant="secondary" size="md" icon={Plus} onClick={addTopic} type="button">
                  Add topic
                </Button>
              </div>
            </div>
          </Card>
        </section>

        {/* ── Section 3+4: Frequency + posting window ──────────────── */}
        <section>
          <SectionHeader title="When and how often?" description="LINKED only posts within this window, on these days, in your timezone." />
          <Card className="mt-4 space-y-6">
            <div>
              <p className="mb-2 text-sm font-medium text-slate-700 dark:text-neutral-300">Posts per day</p>
              <div className="flex flex-wrap gap-2">
                {[1, 2, 3].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => { setPostsPerDay(n); setCustomFrequency(false); }}
                    className={`rounded-lg border px-4 py-2 text-sm font-medium transition-colors duration-200 ${
                      !customFrequency && postsPerDay === n
                        ? 'border-linkedin dark:border-neutral-700 bg-linkedin dark:bg-blue-600 text-white'
                        : 'border-slate-200 dark:border-neutral-800 text-slate-600 dark:text-neutral-400 hover:bg-slate-50 hover:dark:bg-neutral-900'
                    }`}
                  >
                    {n} post{n > 1 ? 's' : ''}/day
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setCustomFrequency(true)}
                  className={`rounded-lg border px-4 py-2 text-sm font-medium transition-colors duration-200 ${
                    customFrequency
                      ? 'border-linkedin dark:border-neutral-700 bg-linkedin dark:bg-blue-600 text-white'
                      : 'border-slate-200 dark:border-neutral-800 text-slate-600 dark:text-neutral-400 hover:bg-slate-50 hover:dark:bg-neutral-900'
                  }`}
                >
                  Custom
                </button>
                {customFrequency && (
                  <input
                    type="number"
                    min={1}
                    max={6}
                    value={postsPerDay}
                    onChange={(e) => setPostsPerDay(Math.min(6, Math.max(1, Number(e.target.value) || 1)))}
                    className="w-20 rounded-lg border border-slate-300 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-3 py-2 text-sm text-slate-900 dark:text-neutral-100 focus:border-linkedin focus:dark:border-neutral-700 focus:outline-none focus:ring-1 focus:ring-linkedin focus:dark:ring-neutral-600"
                  />
                )}
              </div>
            </div>

            <div>
              <p className="mb-2 text-sm font-medium text-slate-700 dark:text-neutral-300">Posting window</p>
              <div className="flex flex-wrap items-center gap-3">
                <input
                  type="time"
                  value={windowStart}
                  onChange={(e) => setWindowStart(e.target.value)}
                  className="rounded-lg border border-slate-300 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-3 py-2 text-sm text-slate-900 dark:text-neutral-100 focus:border-linkedin focus:dark:border-neutral-700 focus:outline-none focus:ring-1 focus:ring-linkedin focus:dark:ring-neutral-600"
                />
                <span className="text-sm text-slate-400 dark:text-neutral-600">to</span>
                <input
                  type="time"
                  value={windowEnd}
                  onChange={(e) => setWindowEnd(e.target.value)}
                  className="rounded-lg border border-slate-300 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-3 py-2 text-sm text-slate-900 dark:text-neutral-100 focus:border-linkedin focus:dark:border-neutral-700 focus:outline-none focus:ring-1 focus:ring-linkedin focus:dark:ring-neutral-600"
                />
              </div>
            </div>

            <div>
              <p className="mb-2 text-sm font-medium text-slate-700 dark:text-neutral-300">Days</p>
              <div className="flex flex-wrap gap-2">
                {DAY_OPTIONS.map((d) => (
                  <button
                    key={d.key}
                    type="button"
                    onClick={() => setDays(toggleArrayValue(days, d.key))}
                    className={`rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors duration-200 ${
                      days.includes(d.key)
                        ? 'border-linkedin dark:border-neutral-700 bg-linkedin dark:bg-blue-600 text-white'
                        : 'border-slate-200 dark:border-neutral-800 text-slate-600 dark:text-neutral-400 hover:bg-slate-50 hover:dark:bg-neutral-900'
                    }`}
                  >
                    {d.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <p className="mb-2 text-sm font-medium text-slate-700 dark:text-neutral-300">Timezone</p>
              <select
                value={timezone}
                onChange={(e) => setTimezone(e.target.value)}
                className="rounded-lg border border-slate-300 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-3.5 py-2 text-sm text-slate-900 dark:text-neutral-100 focus:border-linkedin focus:dark:border-neutral-700 focus:outline-none focus:ring-1 focus:ring-linkedin focus:dark:ring-neutral-600"
              >
                {TIMEZONE_OPTIONS.map((tz) => (
                  <option key={tz} value={tz}>{tz}</option>
                ))}
              </select>
            </div>
          </Card>
        </section>

        {/* ── Section 5: Publishing control ─────────────────────────── */}
        <section>
          <SectionHeader title="Publishing control" description="Decide how much LINKED does on its own." />
          <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-3">
            <ModeCard
              icon={Eye}
              title="Review before publishing"
              description="LINKED creates posts, but you approve each post before it is published."
              selected={publishingMode === 'review'}
              onSelect={() => setPublishingMode('review')}
            />
            <ModeCard
              icon={Zap}
              title="Auto-publish"
              description="LINKED creates and publishes posts automatically according to your schedule."
              selected={publishingMode === 'auto'}
              onSelect={() => setPublishingMode('auto')}
            />
            <ModeCard
              icon={Brain}
              title="Smart Mode"
              description="Let LINKED decide what to post and when based on your strategy and performance."
              selected={false}
              disabled
              badge="Coming Soon — currently in testing"
              onSelect={() => {}}
            />
          </div>
        </section>

        <div className="flex justify-end">
          <Button variant="primary" icon={Settings2} loading={saving} onClick={saveSettings}>
            Save configuration
          </Button>
        </div>

        {/* ── Section 10: AI Queue ──────────────────────────────────── */}
        <section>
          <SectionHeader title="AI Queue" description="What LINKED has generated and what happens next." />
          <div className="mt-4 space-y-3">
            {queueLoading ? (
              <SkeletonCard />
            ) : queue.length === 0 ? (
              <EmptyState
                icon={Newspaper}
                title="Nothing queued yet"
                description="Turn on AI Auto Post to start generating content within your strategy."
              />
            ) : (
              queue.map((post) => {
                const meta = QUEUE_STATUS_META[post.status] || QUEUE_STATUS_META.scheduled;
                return (
                  <Card key={post.id} padding="p-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <Badge tone={meta.tone}>{meta.label}</Badge>
                          {post.scheduled_for && (
                            <span className="text-xs text-slate-400 dark:text-neutral-600">{friendlyDateTime(post.scheduled_for)}</span>
                          )}
                        </div>
                        <p className="mt-1.5 line-clamp-2 text-sm text-slate-700 dark:text-neutral-300">{post.content}</p>
                      </div>
                      <div className="flex shrink-0 gap-2">
                        <Link to={`/compose/${post.id}`} className="rounded-lg border border-slate-300 dark:border-neutral-700 px-3 py-1.5 text-xs font-semibold text-slate-600 dark:text-neutral-400 hover:bg-slate-50 hover:dark:bg-neutral-900">
                          Edit
                        </Link>
                        {post.status === 'pending_approval' && (
                          <button
                            onClick={() => approvePost(post.id)}
                            className="rounded-lg bg-linkedin dark:bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-linkedin-dark hover:dark:bg-blue-500"
                          >
                            Approve
                          </button>
                        )}
                        <button
                          onClick={() => cancelPost(post.id)}
                          className="rounded-lg border border-red-200 dark:border-red-900/60 px-3 py-1.5 text-xs font-semibold text-red-600 dark:text-red-400 hover:bg-red-50 hover:dark:bg-red-950/40"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  </Card>
                );
              })
            )}
          </div>
        </section>

        {/* ── Future features ───────────────────────────────────────── */}
        <section>
          <SectionHeader title="What's next" description="Future capabilities — not active yet." />
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <ComingSoon
              icon={LineChart}
              title="Content Intelligence"
              description="Give LINKED your LinkedIn performance data and let AI recommend what to post, when to post, and how often."
            />
            <ComingSoon
              icon={Brain}
              title="Smart Mode"
              description="LINKED decides what to post and when, based on your strategy and how past posts performed."
            />
          </div>
        </section>
      </div>

      <Modal
        open={confirmAutoOpen}
        onClose={() => setConfirmAutoOpen(false)}
        title="Enable Auto-Publish"
        maxWidth="max-w-md"
      >
        <p className="text-sm text-slate-600 dark:text-neutral-400">
          You are enabling automatic publishing. LINKED will publish posts without asking for approval.
        </p>
        <div className="mt-4 space-y-1.5 rounded-lg bg-slate-50 dark:bg-neutral-900 p-4 text-sm text-slate-700 dark:text-neutral-300">
          <p><span className="text-slate-400 dark:text-neutral-600">Content strategy:</span> {contentTypes.length || topics.length ? [...contentTypes, ...topics].join(', ') : 'None selected'}</p>
          <p><span className="text-slate-400 dark:text-neutral-600">Frequency:</span> {frequencyLabel}</p>
          <p><span className="text-slate-400 dark:text-neutral-600">Posting window:</span> {windowStart} – {windowEnd}</p>
          <p><span className="text-slate-400 dark:text-neutral-600">Days:</span> {daysLabel}</p>
          <p><span className="text-slate-400 dark:text-neutral-600">Timezone:</span> {timezone}</p>
        </div>
        <div className="mt-5 flex justify-end gap-3">
          <Button variant="secondary" onClick={() => setConfirmAutoOpen(false)}>Cancel</Button>
          <Button variant="primary" icon={ShieldCheck} loading={actionLoading} onClick={handleConfirmAutoPublish}>
            Enable Auto-Publish
          </Button>
        </div>
      </Modal>
    </AppShell>
  );
}

function ModeCard({ icon: Icon, title, description, selected, disabled, badge, onSelect }) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onSelect}
      className={`flex h-full flex-col items-start gap-3 rounded-2xl border p-5 text-left transition-colors duration-200 ${
        disabled
          ? 'cursor-not-allowed border-dashed border-slate-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 opacity-70'
          : selected
          ? 'border-linkedin dark:border-neutral-700 bg-linkedin-light dark:bg-neutral-900'
          : 'border-slate-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 hover:bg-slate-50 hover:dark:bg-neutral-900'
      }`}
    >
      <div className="flex w-full items-center justify-between">
        <span className={`flex h-9 w-9 items-center justify-center rounded-lg ${selected ? 'bg-linkedin dark:bg-blue-600 text-white' : 'bg-slate-100 dark:bg-neutral-800 text-slate-500 dark:text-neutral-500'}`}>
          <Icon className="h-5 w-5" aria-hidden="true" />
        </span>
        {badge && <Badge tone="slate">{badge}</Badge>}
      </div>
      <div>
        <p className="text-sm font-semibold text-slate-900 dark:text-neutral-100">{title}</p>
        <p className="mt-1 text-sm text-slate-500 dark:text-neutral-500">{description}</p>
      </div>
    </button>
  );
}
