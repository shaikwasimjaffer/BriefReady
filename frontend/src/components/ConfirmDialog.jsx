import { useEffect, useState } from 'react';
import { AlertTriangle, X } from 'lucide-react';

export default function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  tone = 'warning',
  onConfirm,
  onCancel,
}) {
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) {
      return undefined;
    }
    const handleKeyDown = (event) => {
      if (event.key === 'Escape' && !submitting) {
        onCancel?.();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, submitting, onCancel]);

  if (!open) return null;

  const isDanger = tone === 'danger';

  const handleConfirmClick = async () => {
    if (submitting) return;
    setSubmitting(true);
    try {
      await onConfirm?.();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
      aria-describedby="confirm-dialog-desc"
    >
      <div className="fixed inset-0 bg-[#111111]/40" onClick={() => !submitting && onCancel?.()} />
      <div className="relative z-10 w-full max-w-md rounded-lg border border-[#D2D2CF] bg-[#FFFFFF] p-5 shadow-xl">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-[#E8E8E6] bg-[#F4F4F2] text-[#111111]">
              <AlertTriangle className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            </div>
            <div>
              <h3 id="confirm-dialog-title" className="text-sm font-medium text-[#111111]">
                {title}
              </h3>
              <p id="confirm-dialog-desc" className="mt-1 text-xs leading-relaxed text-[#505050]">
                {message}
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={submitting}
            onClick={onCancel}
            aria-label="Close confirmation dialog"
            className="rounded p-1 text-[#666666] transition hover:bg-[#F4F4F2] hover:text-[#111111] disabled:opacity-50"
          >
            <X className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-end gap-2">
          <button
            type="button"
            disabled={submitting}
            onClick={onCancel}
            className="rounded-md border border-[#E8E8E6] bg-[#FFFFFF] px-3 py-1.5 text-xs font-medium text-[#505050] transition hover:border-[#D2D2CF] hover:bg-[#FAFAFA] hover:text-[#111111] disabled:opacity-50"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            disabled={submitting}
            onClick={handleConfirmClick}
            className={`rounded-md px-3.5 py-1.5 text-xs font-medium text-[#FFFFFF] transition disabled:cursor-not-allowed disabled:opacity-60 ${
              isDanger ? 'bg-[#111111] hover:bg-[#292929]' : 'bg-[#292929] hover:bg-[#111111]'
            }`}
          >
            {submitting ? 'Working...' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
