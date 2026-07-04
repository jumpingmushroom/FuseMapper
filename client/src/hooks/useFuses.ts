import { useMutation, useQueryClient } from '@tanstack/react-query';
import type {
  CreateFuseInput,
  UpdateFuseInput,
  CreateSubPanelInput,
  PanelWithRows,
  RowWithFuses,
  FuseWithSockets,
} from '@fusemapper/shared';
import { fusesApi } from '@/api';
import { panelKeys } from './usePanels';
import { useLastMutation } from '@/stores/lastMutation';

function findFuseInPanel(panel: PanelWithRows | undefined, fuseId: string): FuseWithSockets | null {
  if (!panel) return null;
  for (const row of panel.rows ?? []) {
    for (const fuse of (row as RowWithFuses).fuses ?? []) {
      if (fuse.id === fuseId) return fuse as FuseWithSockets;
    }
  }
  // Also search fuses not assigned to a row, so they still get an undo offer.
  for (const fuse of panel.fuses ?? []) {
    if (fuse.id === fuseId) return fuse as FuseWithSockets;
  }
  return null;
}

export function useCreateFuse(panelId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: Omit<CreateFuseInput, 'panelId'>) =>
      fusesApi.create(panelId, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: panelKeys.detail(panelId) });
      queryClient.invalidateQueries({ queryKey: panelKeys.lists() });
    },
  });
}

export function useUpdateFuse(panelId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateFuseInput }) =>
      fusesApi.update(id, data),
    onMutate: ({ id, data }) => {
      // Capture previous amperage if this update includes amperage change
      if (data.amperage !== undefined) {
        const panel = queryClient.getQueryData<PanelWithRows>(panelKeys.detail(panelId));
        const prev = findFuseInPanel(panel, id);
        return { prevAmperage: prev?.amperage ?? null, fuseLabel: prev?.label ?? 'fuse' };
      }
      return {};
    },
    onSuccess: (_result, { id, data }, context) => {
      queryClient.invalidateQueries({ queryKey: panelKeys.detail(panelId) });
      queryClient.invalidateQueries({ queryKey: panelKeys.lists() });

      if (data.amperage !== undefined && context && 'prevAmperage' in context) {
        const prevAmperage = context.prevAmperage as number | null;
        if (prevAmperage !== null) {
          useLastMutation.getState().record({
            kind: 'success',
            message: `Changed ${context.fuseLabel as string} to ${data.amperage}A`,
            undo: () =>
              fusesApi.update(id, { amperage: prevAmperage }).then(() => {
                queryClient.invalidateQueries({ queryKey: panelKeys.detail(panelId) });
                queryClient.invalidateQueries({ queryKey: panelKeys.lists() });
              }),
          });
        }
      }
    },
    onError: (_err, { id, data }) => {
      useLastMutation.getState().record({
        kind: 'error',
        message: 'Failed to update circuit',
        retry: () =>
          fusesApi.update(id, data).then(() => {
            queryClient.invalidateQueries({ queryKey: panelKeys.detail(panelId) });
            queryClient.invalidateQueries({ queryKey: panelKeys.lists() });
          }),
      });
    },
  });
}

export function useDeleteFuse(panelId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => fusesApi.delete(id),
    onMutate: (id) => {
      const panel = queryClient.getQueryData<PanelWithRows>(panelKeys.detail(panelId));
      const prev = findFuseInPanel(panel, id);
      return { prev };
    },
    onSuccess: (_result, _id, context) => {
      queryClient.invalidateQueries({ queryKey: panelKeys.detail(panelId) });
      queryClient.invalidateQueries({ queryKey: panelKeys.lists() });

      const prev = context?.prev;
      if (prev) {
        // Deleting a fuse cascades to its sockets, junction boxes and hardwired
        // devices; undo only recreates the breaker itself, so be honest about it.
        const hadChildren =
          (prev.sockets?.length ?? 0) > 0 ||
          (prev.junctionBoxes?.length ?? 0) > 0 ||
          (prev.hardwiredDevices?.length ?? 0) > 0;
        useLastMutation.getState().record({
          kind: 'success',
          message: hadChildren
            ? `Deleted circuit ${prev.label ?? prev.slotNumber ?? ''} — undo restores the breaker only (attached devices are not restored)`
            : `Deleted circuit ${prev.label ?? prev.slotNumber ?? ''}`,
          undo: () =>
            fusesApi.create(panelId, {
              rowId: prev.rowId ?? undefined,
              label: prev.label ?? undefined,
              sortOrder: prev.sortOrder,
              slotNumber: prev.slotNumber ?? undefined,
              poles: prev.poles,
              amperage: prev.amperage ?? undefined,
              type: prev.type,
              curveType: prev.curveType,
              manufacturer: prev.manufacturer ?? undefined,
              model: prev.model ?? undefined,
              isActive: prev.isActive,
              color: prev.color ?? undefined,
              notes: prev.notes ?? undefined,
              deviceUrl: prev.deviceUrl ?? undefined,
              spdVoltageRating: prev.spdVoltageRating ?? undefined,
              spdSurgeCurrentRating: prev.spdSurgeCurrentRating ?? undefined,
              spdClass: prev.spdClass,
              cableCrossSection: prev.cableCrossSection ?? undefined,
              circuitLength: prev.circuitLength ?? undefined,
            }).then(() => {
              queryClient.invalidateQueries({ queryKey: panelKeys.detail(panelId) });
              queryClient.invalidateQueries({ queryKey: panelKeys.lists() });
            }),
        });
      }
    },
    onError: (_err, id) => {
      useLastMutation.getState().record({
        kind: 'error',
        message: 'Failed to delete circuit',
        retry: () =>
          fusesApi.delete(id).then(() => {
            queryClient.invalidateQueries({ queryKey: panelKeys.detail(panelId) });
            queryClient.invalidateQueries({ queryKey: panelKeys.lists() });
          }),
      });
    },
  });
}

export function useCreateSubPanel(panelId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ fuseId, data }: { fuseId: string; data: Omit<CreateSubPanelInput, 'fuseId'> }) =>
      fusesApi.createSubPanel(fuseId, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: panelKeys.detail(panelId) });
      queryClient.invalidateQueries({ queryKey: panelKeys.lists() });
    },
  });
}
