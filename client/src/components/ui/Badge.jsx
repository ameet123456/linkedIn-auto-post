const TONES = {
  slate: 'bg-slate-100 dark:bg-neutral-800 text-slate-600 dark:text-neutral-400',
  blue: 'bg-blue-100 dark:bg-neutral-800 text-blue-700 dark:text-neutral-300',
  amber: 'bg-amber-100 dark:bg-amber-950/50 text-amber-700 dark:text-amber-400',
  emerald: 'bg-emerald-100 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-400',
  red: 'bg-red-100 dark:bg-red-950/50 text-red-600 dark:text-red-400',
  linkedin: 'bg-linkedin-light dark:bg-neutral-800 text-linkedin dark:text-neutral-300',
};

export default function Badge({ tone = 'slate', icon: Icon, children, className = '' }) {
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${TONES[tone]} ${className}`}
    >
      {Icon && <Icon className="h-3 w-3" aria-hidden="true" />}
      {children}
    </span>
  );
}
