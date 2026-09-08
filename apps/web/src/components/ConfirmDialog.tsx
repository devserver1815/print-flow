import { AlertTriangle } from 'lucide-react';
import { Button } from './Button';
import { Modal } from './Modal';

export interface ConfirmDialogProps {
  isOpen: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  isPending?: boolean;
  onConfirm: () => void;
  onClose: () => void;
}

/** A consistent, application-owned replacement for browser confirm dialogs. */
export function ConfirmDialog({
  isOpen,
  title,
  description,
  confirmLabel = 'जारी राख्नुहोस्',
  isPending = false,
  onConfirm,
  onClose,
}: ConfirmDialogProps) {
  return (
    <Modal
      isOpen={isOpen}
      onClose={isPending ? () => undefined : onClose}
      title={title}
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={isPending}>रद्द गर्नुहोस्</Button>
          <Button variant="danger" onClick={onConfirm} disabled={isPending}>
            {isPending ? 'कार्य हुँदैछ...' : confirmLabel}
          </Button>
        </>
      }
    >
      <div className="flex items-start gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center border border-amber-200 bg-amber-50 text-amber-700">
          <AlertTriangle size={18} />
        </span>
        <p className="pt-1 text-sm leading-6 text-stone-700">{description}</p>
      </div>
    </Modal>
  );
}
