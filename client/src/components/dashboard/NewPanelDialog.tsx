import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CheckCircle2, ArrowLeft } from 'lucide-react';
import { ALL_TEMPLATES } from '@fusemapper/shared';
import type { PanelTemplate } from '@fusemapper/shared';
import { Modal, Button, Input } from '@/components/ui';
import { useCreatePanelFromTemplate } from '@/hooks/usePanels';

interface NewPanelDialogProps {
  onClose: () => void;
}

type Step = 'template' | 'details';

export function NewPanelDialog({ onClose }: NewPanelDialogProps) {
  const navigate = useNavigate();
  const createFromTemplate = useCreatePanelFromTemplate();
  const [step, setStep] = useState<Step>('template');
  const [selectedTemplate, setSelectedTemplate] = useState<PanelTemplate | null>(null);
  const [name, setName] = useState('');
  const [location, setLocation] = useState('');
  const [error, setError] = useState<string | null>(null);

  const handleSelectTemplate = (t: PanelTemplate) => {
    setSelectedTemplate(t);
    setStep('details');
  };

  const handleBack = () => {
    setStep('template');
    setError(null);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTemplate || !name.trim()) return;
    setError(null);
    try {
      const panel = await createFromTemplate.mutateAsync({
        templateId: selectedTemplate.id,
        name: name.trim(),
        location: location.trim() || undefined,
      });
      onClose();
      navigate(`/panels/${panel.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create panel');
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={step === 'template' ? 'Choose a template' : 'Name your panel'}
    >
      {step === 'template' ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-2">
          {ALL_TEMPLATES.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => handleSelectTemplate(t)}
              className="text-left p-4 rounded card-surface border border-hairline hover:border-ink/30 focus-ring transition-colors"
            >
              <span className="block font-medium text-ink text-sm">{t.label}</span>
              <span className="block text-xs text-ink-muted mt-1 leading-relaxed">{t.description}</span>
              {t.mainBreakerAmperage != null && (
                <span className="mono text-xs text-ink-muted mt-2 block">
                  {t.mainBreakerAmperage}A · {t.mainBreakerPoles}P · {t.rows.length} rows
                </span>
              )}
            </button>
          ))}
        </div>
      ) : (
        <form onSubmit={handleCreate} className="space-y-4 mt-2">
          <div className="flex items-center gap-2 text-sm text-ink-muted mb-2">
            <button type="button" onClick={handleBack} className="btn-ghost btn-sm" aria-label="Back to template selection">
              <ArrowLeft size={16} />
            </button>
            <span>
              Template:{' '}
              <span className="text-ink font-medium">{selectedTemplate?.label}</span>
            </span>
            {selectedTemplate && (
              <CheckCircle2 size={14} className="text-status-safe" />
            )}
          </div>

          <Input
            label="Panel Name"
            placeholder="Main Panel"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            autoFocus
          />
          <Input
            label="Location (optional)"
            placeholder="Garage, Basement, etc."
            value={location}
            onChange={(e) => setLocation(e.target.value)}
          />

          {error && (
            <p className="text-sm text-status-danger">{error}</p>
          )}

          <div className="flex justify-end gap-3 pt-2">
            <Button type="button" variant="secondary" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" loading={createFromTemplate.isPending} disabled={!name.trim()}>
              Create Panel
            </Button>
          </div>
        </form>
      )}
    </Modal>
  );
}
