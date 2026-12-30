import { useState } from 'react';
import { Trash2 } from 'lucide-react';
import { Button, ModalActions } from '@/components/ui';

interface EntityActionsProps {
  onClose: () => void;
  onDelete?: () => Promise<void>;
  /** When set, Delete first asks this question, for deletions that cannot be undone. */
  deleteQuestion?: string;
  deleteLoading?: boolean;
  loading?: boolean;
  submitLabel: string;
}

/** Delete / Cancel / Submit footer shared by the edit dialogs. */
export function EntityActions({ onClose, onDelete, deleteQuestion, deleteLoading, loading, submitLabel }: EntityActionsProps) {
  const [confirming, setConfirming] = useState(false);

  // The Modal shows a failed delete's error.
  const handleDelete = () => { onDelete?.().catch(() => {}); };

  if (confirming) {
    return (
      <ModalActions>
        <p role="alert" className="mr-auto text-sm">{deleteQuestion}</p>
        <Button key="keep" type="button" variant="secondary" autoFocus onClick={() => setConfirming(false)}>
          Keep
        </Button>
        <Button key="confirm" type="button" variant="danger" onClick={handleDelete} loading={deleteLoading}>
          Delete
        </Button>
      </ModalActions>
    );
  }

  return (
    <ModalActions>
      {onDelete && (
        <Button
          type="button"
          variant="danger"
          size="sm"
          className="mr-auto"
          onClick={deleteQuestion ? () => setConfirming(true) : handleDelete}
          loading={deleteLoading}
          icon={<Trash2 size={16} />}
        >
          Delete
        </Button>
      )}
      <Button type="button" variant="secondary" onClick={onClose}>
        Cancel
      </Button>
      <Button type="submit" loading={loading}>
        {submitLabel}
      </Button>
    </ModalActions>
  );
}
