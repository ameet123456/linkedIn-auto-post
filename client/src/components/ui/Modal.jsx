import { useEffect } from 'react';
import { X } from 'lucide-react';

/**
 * Centered modal with a blurred backdrop. Escape closes it, clicking the
 * backdrop closes it, and body scroll is locked while open.
 */
export default function Modal({ open, onClose, title, children, maxWidth = 'max-w-sm' }) {
  useEffect(() => {
    if (!open) return;
    function handleKey(e) {
      if (e.key === 'Escape') onClose?.();
    }
    document.addEventListener('keydown', handleKey);
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', handleKey);
      document.body.style.overflow = originalOverflow;
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 dark:bg-black/70 px-4 backdrop-blur-sm animate-fade-in"
      onClick={onClose}
      role="presentation"
    >
      <div
        className={`w-full ${maxWidth} animate-scale-in rounded-2xl bg-white dark:bg-neutral-950 p-6 shadow-soft-lg`}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
      >
        {title && (
          <div className="mb-2 flex items-start justify-between gap-3">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-neutral-100">{title}</h2>
            {onClose && (
              <button
                type="button"
                onClick={onClose}
                aria-label="Close"
                className="rounded-md p-1 text-slate-400 dark:text-neutral-600 hover:bg-slate-100 hover:dark:bg-neutral-800 hover:text-slate-600 hover:dark:text-neutral-400"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
        )}
        {children}
      </div>
    </div>
  );
}
