import { useMutation, useQueryClient } from '@tanstack/react-query';
import type {
  CreateFuseInput,
  UpdateFuseInput,
  CreateSubPanelInput,
  PanelWithRows,
} from '@fusemapper/shared';
import { fusesApi } from '@/api';
import { panelKeys } from './usePanels';
import { useLastMutation } from '@/stores/lastMutation';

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
        const prev = panel?.fuses?.find(f => f.id === id);
        return { prevAmperage: prev?.amperage ?? null, fuseLabel: prev?.label ?? 'breaker' };
      }
      return {};
    },
    onSuccess: (_result, { id, data }, context) => {
      queryClient.invalidateQueries({ queryKey: panelKeys.detail(panelId) });
      queryClient.invalidateQueries({ queryKey: panelKeys.lists() });

      if (data.amperage !== undefined && context && 'prevAmperage' in context) {
        const prevAmperage = context.prevAmperage as number | null;
        if (prevAmperage !== null && prevAmperage !== data.amperage) {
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
  });
}

export function useDeleteFuse(panelId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => fusesApi.delete(id),
    onMutate: (id) => {
      const panel = queryClient.getQueryData<PanelWithRows>(panelKeys.detail(panelId));
      const prev = panel?.fuses?.find(f => f.id === id);
      return { prev };
    },
    onSuccess: (snapshot, _id, context) => {
      const refresh = () => {
        queryClient.invalidateQueries({ queryKey: panelKeys.detail(panelId) });
        queryClient.invalidateQueries({ queryKey: panelKeys.lists() });
        // Devices in its sockets can move in or out of the unassigned list.
        queryClient.invalidateQueries({ queryKey: ['devices'] });
      };
      refresh();

      const label = context?.prev?.label;
      useLastMutation.getState().record({
        kind: 'success',
        message: label ? `Deleted "${label}"` : 'Deleted breaker',
        undo: () => fusesApi.restore(snapshot).then(refresh),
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
