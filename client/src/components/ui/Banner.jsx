const TONES = {
  success: 'bg-emerald-50 text-emerald-700',
  error: 'bg-red-50 text-red-600',
  warning: 'bg-amber-50 text-amber-700',
  info: 'bg-blue-50 text-blue-700',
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
