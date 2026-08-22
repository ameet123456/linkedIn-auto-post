import Card from './Card';

const TONES = {
  slate: 'bg-slate-100 dark:bg-neutral-800 text-slate-600 dark:text-neutral-400',
  blue: 'bg-blue-100 dark:bg-neutral-800 text-blue-700 dark:text-neutral-300',
  amber: 'bg-amber-100 dark:bg-amber-950/50 text-amber-700 dark:text-amber-400',
  emerald: 'bg-emerald-100 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-400',
  red: 'bg-red-100 dark:bg-red-950/50 text-red-600 dark:text-red-400',
  linkedin: 'bg-linkedin-light dark:bg-neutral-800 text-linkedin dark:text-neutral-300',
};

export default function StatCard({ icon: Icon, label, value, tone = 'slate', onClick }) {
  const Component = onClick ? 'button' : 'div';

  return (
    <Card
      as={Component}
      onClick={onClick}
      padding="p-5"
      hover={!!onClick}
      className={onClick ? 'text-left' : ''}
    >
      <div className="flex items-center gap-3">
        {Icon && (
          <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${TONES[tone]}`}>
            <Icon className="h-5 w-5" aria-hidden="true" />
          </span>
        )}
        <div className="min-w-0">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-400 dark:text-neutral-600">{label}</p>
          <p className="mt-0.5 text-2xl font-semibold text-slate-900 dark:text-neutral-100">{value}</p>
        </div>
      </div>
    </Card>
  );
}
