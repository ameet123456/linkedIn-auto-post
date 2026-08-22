import Modal from './ui/Modal';
import Button from './ui/Button';

/**
 * Thin, purpose-built wrapper around the generic Modal for the app's
 * confirm/cancel pattern. Props are unchanged from the previous
 * implementation so every existing call site keeps working as-is.
 */
export default function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = 'Confirm',
  danger,
  onConfirm,
  onCancel,
  loading,
}) {
  return (
    <Modal open={open} onClose={loading ? undefined : onCancel} title={title}>
      {message && <p className="mt-1 text-sm text-slate-600 dark:text-neutral-400">{message}</p>}

      <div className="mt-6 flex justify-end gap-3">
        <Button variant="secondary" onClick={onCancel} disabled={loading}>
          Cancel
        </Button>
        <Button
          variant={danger ? 'danger' : 'primary'}
          onClick={onConfirm}
          loading={loading}
        >
          {confirmLabel}
        </Button>
      </div>
    </Modal>
  );
}
