import { Link } from 'react-router-dom';

export default function EmptyState({
  icon: Icon,
  title,
  description,
  actionLabel,
  actionTo,
  onAction,
  secondaryLabel,
  secondaryTo,
  className = '',
}) {
  return (
    <div
      className={`flex flex-col items-center rounded-2xl border border-dashed border-slate-300 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-6 py-14 text-center ${className}`}
    >
      {Icon && (
        <span className="flex h-12 w-12 items-center justify-center rounded-full bg-linkedin-light dark:bg-neutral-800 text-linkedin dark:text-neutral-300">
          <Icon className="h-6 w-6" aria-hidden="true" />
        </span>
      )}
      <p className="mt-4 text-sm font-semibold text-slate-800 dark:text-neutral-200">{title}</p>
      {description && <p className="mt-1 max-w-sm text-sm text-slate-500 dark:text-neutral-500">{description}</p>}

      {(actionLabel || secondaryLabel) && (
        <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
          {actionLabel &&
            (actionTo ? (
              <Link
                to={actionTo}
                className="rounded-lg bg-linkedin dark:bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-linkedin-dark hover:dark:bg-blue-500"
              >
                {actionLabel}
              </Link>
            ) : (
              <button
                onClick={onAction}
                className="rounded-lg bg-linkedin dark:bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-linkedin-dark hover:dark:bg-blue-500"
              >
                {actionLabel}
              </button>
            ))}
          {secondaryLabel && secondaryTo && (
            <Link
              to={secondaryTo}
              className="text-sm font-medium text-slate-600 dark:text-neutral-400 hover:text-slate-900 hover:dark:text-neutral-100 hover:underline"
            >
              {secondaryLabel}
            </Link>
          )}
        </div>
      )}
    </div>
  );
}
