import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import clsx from 'clsx';
import { useCommandPalette } from '@/hooks/useCommandPalette';
import { usePanels } from '@/hooks/usePanels';
import { useRooms } from '@/hooks/useRooms';
import { useCreateDevice } from '@/hooks/useDevices';
import { useExpandedRow } from '@/stores/expandedRow';
import { useLastMutation } from '@/stores/lastMutation';
import { InsertFlow, type InsertFlowResult } from './InsertFlow';
import { searchJump, type JumpHit } from './jumpSearch';
import { LoadError } from './LoadError';
import { Modal } from './Modal';
import { PickList } from './PickList';
import type { PanelWithRows } from '@fusemapper/shared';

interface CommandPaletteProps {
  currentPanel: PanelWithRows | null;
}

/** Scrolls to the first of these ids that exists, waiting for the target page to load. */
function revealWhenReady(ids: string[], triesLeft = 30) {
  setTimeout(() => {
    const target = ids.map(id => document.getElementById(id)).find(Boolean);
    if (target) target.scrollIntoView({ block: 'center' });
    else if (triesLeft > 0) revealWhenReady(ids, triesLeft - 1);
  }, 100);
}

export function CommandPalette({ currentPanel }: CommandPaletteProps) {
  const open = useCommandPalette(s => s.open);
  return open ? <OpenPalette currentPanel={currentPanel} /> : null;
}

function OpenPalette({ currentPanel }: CommandPaletteProps) {
  const close = useCommandPalette(s => s.close);
  const [mode, setMode] = useState<'search' | 'insert'>('search');
  const [pickedPanelId, setPickedPanelId] = useState<string | null>(null);

  const navigate = useNavigate();
  const expand = useExpandedRow(s => s.expand);
  const panelsQuery = usePanels();
  const roomsQuery = useRooms();
  // Cast: server list API returns panels with rows at runtime
  const panels = panelsQuery.data as unknown as PanelWithRows[] | undefined;
  const rooms = roomsQuery.data;

  const insertPanel = currentPanel ?? panels?.find(p => p.id === pickedPanelId);
  const createDevice = useCreateDevice(insertPanel?.id);

  const goToBreaker = (panelId: string, fuseId: string, rowId?: string | null) => {
    if (rowId) expand(rowId);
    if (panelId !== currentPanel?.id) navigate(`/panels/${panelId}`);
    revealWhenReady([`fuse-${fuseId}`, `row-${rowId}`]);
    close();
  };

  const handleJump = (hit: JumpHit) => {
    if (hit.panelId && hit.fuseId) {
      goToBreaker(hit.panelId, hit.fuseId, hit.rowId);
      return;
    }
    if (hit.roomId) {
      navigate('/rooms', { state: { roomId: hit.roomId } });
      revealWhenReady([`room-${hit.roomId}`]);
    } else {
      navigate(`/panels/${hit.panelId}`);
    }
    close();
  };

  const handleInsert = ({ preset, fuseId, breakerName, rowId }: InsertFlowResult) => {
    if (createDevice.isPending) return;
    createDevice.mutate(
      {
        fuseId,
        name: preset.name,
        icon: preset.icon,
        category: preset.category,
        estimatedWattage: preset.estimatedWattage,
      },
      {
        onSuccess: () => {
          useLastMutation.getState().record({ kind: 'success', message: `Added ${preset.name} to "${breakerName}"` });
          goToBreaker(insertPanel!.id, fuseId, rowId);
        },
      },
    );
  };

  const renderBody = () => {
    if (mode === 'insert' && insertPanel) {
      return <InsertFlow panel={insertPanel} onComplete={handleInsert} onCancel={close} />;
    }
    if (panelsQuery.isLoading || roomsQuery.isLoading) {
      return <p role="status" className="text-sm text-ink-muted py-4 text-center">Loading…</p>;
    }
    if (!panels || !rooms) {
      return <LoadError onRetry={() => { panelsQuery.refetch(); roomsQuery.refetch(); }} />;
    }
    if (mode === 'insert') {
      return (
        <PickList
          key="panel"
          label="Choose a panel to add the device to"
          search={q => panels
            .filter(p => p.name.toLowerCase().includes(q.trim().toLowerCase()))
            .map(p => ({ id: p.id, label: p.name, detail: p.location ?? undefined }))}
          onPick={panel => setPickedPanelId(panel.id)}
          emptyText={q => (q ? `No panels match "${q}"` : 'Create a panel before adding devices.')}
        />
      );
    }
    return (
      <PickList
        key="search"
        label="Search panels, breakers, devices and rooms"
        search={q => searchJump(panels, rooms, q)}
        onPick={handleJump}
        emptyText={q => (q.trim() ? `No results for "${q}"` : 'Type to search.')}
      />
    );
  };

  const tab = (value: typeof mode, label: string) => (
    <button
      type="button"
      aria-pressed={mode === value}
      className={clsx('btn-sm', mode === value ? 'btn-primary' : 'btn-ghost')}
      onClick={() => setMode(value)}
    >
      {label}
    </button>
  );

  return (
    <Modal open onClose={close} title="Search or add a device" size="lg">
      {/* Filter text isn't data worth guarding, so keep it from Modal's discard check. */}
      <div className="flex flex-col gap-4" onChange={e => e.stopPropagation()}>
        <div className="flex gap-1">
          {tab('search', 'Search')}
          {tab('insert', 'Add device')}
        </div>
        {renderBody()}
      </div>
    </Modal>
  );
}
