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
      className={`flex flex-col items-center rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center ${className}`}
    >
      {Icon && (
        <span className="flex h-12 w-12 items-center justify-center rounded-full bg-linkedin-light text-linkedin">
          <Icon className="h-6 w-6" aria-hidden="true" />
        </span>
      )}
      <p className="mt-4 text-sm font-semibold text-slate-800">{title}</p>
      {description && <p className="mt-1 max-w-sm text-sm text-slate-500">{description}</p>}

      {(actionLabel || secondaryLabel) && (
        <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
          {actionLabel &&
            (actionTo ? (
              <Link
                to={actionTo}
                className="rounded-lg bg-linkedin px-4 py-2 text-sm font-semibold text-white hover:bg-linkedin-dark"
              >
                {actionLabel}
              </Link>
            ) : (
              <button
                onClick={onAction}
                className="rounded-lg bg-linkedin px-4 py-2 text-sm font-semibold text-white hover:bg-linkedin-dark"
              >
                {actionLabel}
              </button>
            ))}
          {secondaryLabel && secondaryTo && (
            <Link
              to={secondaryTo}
              className="text-sm font-medium text-slate-600 hover:text-slate-900 hover:underline"
            >
              {secondaryLabel}
            </Link>
          )}
        </div>
      )}
    </div>
  );
}
