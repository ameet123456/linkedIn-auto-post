/**
 * Reusable ON/OFF switch. Shares the same brand-blue-for-active convention
 * as the rest of the app (dark:bg-blue-600, never a raw arbitrary hex).
 */
export default function Toggle({ checked, onChange, disabled = false, label, id }) {
  return (
    <label
      htmlFor={id}
      className={`inline-flex items-center gap-2.5 ${disabled ? 'cursor-not-allowed opacity-50' : 'cursor-pointer'}`}
    >
      <span className="relative inline-flex h-6 w-11 shrink-0 items-center">
        <input
          id={id}
          type="checkbox"
          className="peer sr-only"
          checked={checked}
          disabled={disabled}
          onChange={(e) => onChange?.(e.target.checked)}
        />
        <span
          className={`absolute inset-0 rounded-full transition-colors duration-200 ${
            checked ? 'bg-linkedin dark:bg-blue-600' : 'bg-slate-200 dark:bg-neutral-800'
          }`}
        />
        <span
          className={`absolute left-0.5 h-5 w-5 rounded-full bg-white shadow-soft transition-transform duration-200 ${
            checked ? 'translate-x-5' : 'translate-x-0'
          }`}
        />
      </span>
      {label && <span className="text-sm font-medium text-slate-700 dark:text-neutral-300">{label}</span>}
    </label>
  );
}
