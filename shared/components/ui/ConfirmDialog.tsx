import { AlertTriangle, X } from 'lucide-react';
import { Button } from './Button';
import { Card } from './Card';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  busy = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  if (!open) return null;

  return (
    <div
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
      aria-describedby="confirm-dialog-desc"
      className="fixed inset-0 z-[60] flex items-center justify-center bg-espresso/55 p-4 backdrop-blur-xs"
    >
      <Card surface="ivory" className="w-full max-w-md space-y-5 p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-linen text-caramel">
              <AlertTriangle className="h-5 w-5" />
            </span>
            <div>
              <h3 id="confirm-dialog-title" className="font-serif text-xl font-semibold text-espresso">
                {title}
              </h3>
              <p id="confirm-dialog-desc" className="mt-1 text-xs leading-relaxed text-espresso/80">
                {description}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            aria-label="Close confirmation dialog"
            className="inline-flex h-8 w-8 items-center justify-center rounded-full text-espresso/60 hover:bg-linen hover:text-espresso cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex justify-end gap-2.5 border-t border-espresso/12 pt-4">
          <Button type="button" variant="outline" size="sm" disabled={busy} onClick={onCancel}>
            {cancelLabel}
          </Button>
          <Button type="button" variant="primary" size="sm" disabled={busy} onClick={onConfirm}>
            {busy ? 'Processing...' : confirmLabel}
          </Button>
        </div>
      </Card>
    </div>
  );
}
