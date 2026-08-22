import { Sparkles } from 'lucide-react';
import Card from './Card';
import Badge from './Badge';

/**
 * Placeholder for features with no backend yet (Analytics, AI Prompt
 * Builder, Business Hours, etc). Never wires up to an API — purely
 * presentational, per PRD.md / CLAUDE.md ("Coming Soon" requirement).
 */
export default function ComingSoon({ icon: Icon = Sparkles, title, description, compact = false }) {
  if (compact) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-dashed border-slate-200 dark:border-neutral-800 bg-slate-50/60 dark:bg-neutral-900/60 px-4 py-3">
        <div className="flex min-w-0 items-center gap-3">
          <Icon className="h-4 w-4 shrink-0 text-slate-400 dark:text-neutral-600" aria-hidden="true" />
          <div className="min-w-0">
            <p className="truncate text-sm font-medium text-slate-600 dark:text-neutral-400">{title}</p>
            {description && <p className="truncate text-xs text-slate-400 dark:text-neutral-600">{description}</p>}
          </div>
        </div>
        <Badge tone="slate">Coming Soon</Badge>
      </div>
    );
  }

  return (
    <Card className="border-dashed">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 dark:bg-neutral-800 text-slate-400 dark:text-neutral-600">
          <Icon className="h-5 w-5" aria-hidden="true" />
        </span>
        <Badge tone="slate">Coming Soon</Badge>
      </div>
      <p className="mt-4 text-sm font-semibold text-slate-800 dark:text-neutral-200">{title}</p>
      {description && <p className="mt-1 text-sm text-slate-500 dark:text-neutral-500">{description}</p>}
    </Card>
  );
}
