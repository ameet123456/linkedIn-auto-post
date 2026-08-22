export default function SectionHeader({ title, description, action, className = '' }) {
  return (
    <div className={`flex flex-wrap items-start justify-between gap-3 ${className}`}>
      <div>
        <h2 className="text-lg font-semibold tracking-tight text-slate-900 dark:text-neutral-100 sm:text-xl">{title}</h2>
        {description && <p className="mt-1 text-sm text-slate-500 dark:text-neutral-500">{description}</p>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}
