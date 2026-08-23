import { forwardRef } from 'react';

const Input = forwardRef(function Input(
  { label, error, helperText, icon: Icon, className = '', id, ...props },
  ref
) {
  const inputId = id || props.name;

  return (
    <div>
      {label && (
        <label htmlFor={inputId} className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-neutral-300">
          {label}
        </label>
      )}
      <div className="relative">
        {Icon && (
          <Icon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400 dark:text-neutral-600" />
        )}
        <input
          ref={ref}
          id={inputId}
          className={`w-full rounded-lg border bg-white dark:bg-neutral-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-neutral-100 placeholder:text-slate-400 dark:placeholder:text-neutral-600 focus:outline-none focus:ring-1 ${
            Icon ? 'pl-9' : ''
          } ${
            error
              ? 'border-red-300 dark:border-red-900/60 focus:border-red-400 focus:ring-red-400'
              : 'border-slate-300 dark:border-neutral-700 focus:border-linkedin focus:dark:border-neutral-700 focus:ring-linkedin focus:dark:ring-neutral-600'
          } ${className}`}
          {...props}
        />
      </div>
      {error ? (
        <p className="mt-1.5 text-xs text-red-500 dark:text-red-400">{error}</p>
      ) : (
        helperText && <p className="mt-1.5 text-xs text-slate-400 dark:text-neutral-600">{helperText}</p>
      )}
    </div>
  );
});

export default Input;
