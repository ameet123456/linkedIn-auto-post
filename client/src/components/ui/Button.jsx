import { forwardRef } from 'react';

const VARIANTS = {
  primary:
    'bg-linkedin dark:bg-blue-600 text-white hover:bg-linkedin-dark hover:dark:bg-blue-500 disabled:hover:bg-linkedin disabled:hover:dark:bg-blue-600 shadow-soft',
  secondary:
    'bg-white dark:bg-neutral-950 text-slate-700 dark:text-neutral-300 border border-slate-300 dark:border-neutral-700 hover:bg-slate-50 hover:dark:bg-neutral-900',
  ghost: 'bg-transparent text-slate-600 dark:text-neutral-400 hover:bg-slate-100 hover:dark:bg-neutral-800',
  danger: 'bg-red-600 text-white hover:bg-red-700 disabled:hover:bg-red-600',
  'danger-ghost':
    'bg-red-50 dark:bg-red-950/40 text-red-600 dark:text-red-400 border border-red-200 dark:border-red-900/60 hover:bg-red-100 hover:dark:bg-red-950/50',
};

const SIZES = {
  sm: 'px-3 py-1.5 text-xs gap-1.5',
  md: 'px-4 py-2.5 text-sm gap-2',
  lg: 'px-5 py-3 text-sm gap-2',
};

/**
 * Primary reusable button. Composition-first: pass `icon` / `iconRight`
 * for leading/trailing icons, `loading` for an inline spinner + disabled
 * state, and `fullWidth` to stretch on mobile action bars.
 */
const Button = forwardRef(function Button(
  {
    as: Component = 'button',
    variant = 'primary',
    size = 'md',
    icon: Icon,
    iconRight: IconRight,
    loading = false,
    fullWidth = false,
    className = '',
    children,
    disabled,
    ...props
  },
  ref
) {
  return (
    <Component
      ref={ref}
      disabled={disabled || loading}
      className={`inline-flex items-center justify-center rounded-lg font-semibold transition-all duration-200 ease-out disabled:cursor-not-allowed disabled:opacity-50 active:scale-[0.98] ${
        VARIANTS[variant]
      } ${SIZES[size]} ${fullWidth ? 'w-full' : ''} ${className}`}
      {...props}
    >
      {loading ? (
        <svg
          className="h-4 w-4 animate-spin"
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
        >
          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
          <path
            className="opacity-75"
            fill="currentColor"
            d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z"
          />
        </svg>
      ) : (
        Icon && <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
      )}
      {children}
      {!loading && IconRight && <IconRight className="h-4 w-4 shrink-0" aria-hidden="true" />}
    </Component>
  );
});

export default Button;
