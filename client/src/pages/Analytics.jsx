import { BarChart3, TrendingUp, Users, Eye, Clock3, Trophy } from 'lucide-react';
import AppShell from '../components/layout/AppShell';
import SectionHeader from '../components/ui/SectionHeader';
import Card from '../components/ui/Card';
import Badge from '../components/ui/Badge';

const OVERVIEW = [
  { icon: Eye, label: 'Impressions' },
  { icon: TrendingUp, label: 'Engagement rate' },
  { icon: Users, label: 'New followers' },
  { icon: Trophy, label: 'Top post reach' },
];

function PlaceholderBars() {
  const heights = [30, 55, 40, 70, 50, 85, 60];
  return (
    <div className="flex h-40 items-end gap-2.5">
      {heights.map((h, i) => (
        <div key={i} className="flex-1 rounded-t-md bg-slate-100 dark:bg-neutral-800" style={{ height: `${h}%` }} />
      ))}
    </div>
  );
}

function PlaceholderLine() {
  return (
    <svg viewBox="0 0 300 100" className="h-40 w-full" preserveAspectRatio="none" aria-hidden="true">
      <polyline
        points="0,80 40,60 80,65 120,40 160,50 200,20 240,35 300,15"
        fill="none"
        stroke="#CBD5E1"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export default function Analytics() {
  return (
    <AppShell title="Analytics">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-neutral-100">Analytics</h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-neutral-500">
            A preview of what's coming — this page isn't connected to live data yet.
          </p>
        </div>
        <Badge tone="slate" icon={BarChart3}>
          Coming Soon
        </Badge>
      </div>

      {/* Overview */}
      <section className="mt-8">
        <SectionHeader title="Overview" />
        <div className="mt-4 grid grid-cols-2 gap-4 lg:grid-cols-4">
          {OVERVIEW.map((stat) => (
            <Card key={stat.label} padding="p-5">
              <div className="flex items-center gap-3">
                <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-100 dark:bg-neutral-800 text-slate-400 dark:text-neutral-600">
                  <stat.icon className="h-5 w-5" />
                </span>
                <div>
                  <p className="text-xs font-medium uppercase tracking-wide text-slate-400 dark:text-neutral-600">{stat.label}</p>
                  <p className="mt-0.5 text-lg font-semibold text-slate-300 dark:text-neutral-700">—</p>
                </div>
              </div>
            </Card>
          ))}
        </div>
      </section>

      <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Engagement */}
        <section>
          <SectionHeader title="Engagement" />
          <Card className="mt-4">
            <PlaceholderBars />
            <p className="mt-4 text-center text-xs text-slate-400 dark:text-neutral-600">Engagement over time will appear here</p>
          </Card>
        </section>

        {/* Reach */}
        <section>
          <SectionHeader title="Reach" />
          <Card className="mt-4">
            <PlaceholderLine />
            <p className="mt-4 text-center text-xs text-slate-400 dark:text-neutral-600">Reach trend will appear here</p>
          </Card>
        </section>
      </div>

      <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Top posts */}
        <section>
          <SectionHeader title="Top posts" />
          <Card className="mt-4 space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="flex items-center gap-3 border-b border-slate-100 dark:border-neutral-800 pb-3 last:border-0 last:pb-0">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 dark:bg-neutral-800 text-xs font-semibold text-slate-400 dark:text-neutral-600">
                  {i}
                </span>
                <div className="h-3 flex-1 rounded bg-slate-100 dark:bg-neutral-800" />
              </div>
            ))}
          </Card>
        </section>

        {/* Posting times */}
        <section>
          <SectionHeader title="Posting times" />
          <Card className="mt-4">
            <div className="flex items-center gap-2 text-slate-400 dark:text-neutral-600">
              <Clock3 className="h-4 w-4" />
              <p className="text-sm">Your best times to post will show up once analytics is live.</p>
            </div>
          </Card>
        </section>
      </div>
    </AppShell>
  );
}
