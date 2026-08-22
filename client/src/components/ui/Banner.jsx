const TONES = {
  success: 'bg-emerald-50 text-emerald-700 dark:text-emerald-400',
  error: 'bg-red-50 dark:bg-red-950/40 text-red-600 dark:text-red-400',
  warning: 'bg-amber-50 text-amber-700 dark:text-amber-400',
  info: 'bg-blue-50 dark:bg-neutral-900 text-blue-700 dark:text-neutral-300',
};

/**
 * Props: `message` is either null or `{ type: 'success' | 'error' | 'warning' | 'info', text }`.
 * Renders nothing when there's no message, so callers can drop it in unconditionally.
 */
export default function Banner({ message, className = '' }) {
  if (!message) return null;

  return (
    <div role="status" className={`rounded-lg px-4 py-3 text-sm ${TONES[message.type] || TONES.info} ${className}`}>
      {message.text}
    </div>
  );
}
