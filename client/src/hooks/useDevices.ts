import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import type {
  CreateDeviceInput,
  UpdateDeviceInput,
  MoveDeviceInput,
  PanelWithRows,
  DeviceWithRoom,
  FuseWithSockets,
  RowWithFuses,
} from '@fusemapper/shared';
import { devicesApi } from '@/api';
import { panelKeys } from './usePanels';
import { useLastMutation } from '@/stores/lastMutation';

export const deviceKeys = {
  all: ['devices'] as const,
  lists: () => [...deviceKeys.all, 'list'] as const,
  list: (options?: { socketId?: string; unassigned?: boolean }) =>
    [...deviceKeys.lists(), options] as const,
  unassigned: () => [...deviceKeys.lists(), { unassigned: true }] as const,
};

/** Search for a device by id in a panel detail cache entry. */
function findDeviceInPanel(panel: PanelWithRows | undefined, deviceId: string): DeviceWithRoom | null {
  if (!panel) return null;
  for (const row of panel.rows ?? []) {
    for (const fuse of (row as RowWithFuses).fuses ?? []) {
      const fs = fuse as FuseWithSockets;
      for (const hw of fs.hardwiredDevices ?? []) {
        if (hw.id === deviceId) return hw;
      }
      for (const socket of fs.sockets ?? []) {
        for (const dev of socket.devices ?? []) {
          if (dev.id === deviceId) return dev;
        }
      }
      for (const jb of fs.junctionBoxes ?? []) {
        for (const dev of jb.devices ?? []) {
          if (dev.id === deviceId) return dev;
        }
        for (const socket of jb.sockets ?? []) {
          for (const dev of socket.devices ?? []) {
            if (dev.id === deviceId) return dev;
          }
        }
      }
    }
  }
  return null;
}

export function useDevices(options?: { socketId?: string; unassigned?: boolean }) {
  return useQuery({
    queryKey: deviceKeys.list(options),
    queryFn: () => devicesApi.list(options),
  });
}

export function useUnassignedDevices() {
  return useDevices({ unassigned: true });
}

export function useCreateDevice(panelId?: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: CreateDeviceInput) => devicesApi.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: deviceKeys.lists() });
      if (panelId) {
        queryClient.invalidateQueries({ queryKey: panelKeys.detail(panelId) });
      }
      queryClient.invalidateQueries({ queryKey: panelKeys.lists() });
    },
  });
}

export function useUpdateDevice(panelId?: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateDeviceInput }) =>
      devicesApi.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: deviceKeys.lists() });
      if (panelId) {
        queryClient.invalidateQueries({ queryKey: panelKeys.detail(panelId) });
      }
      queryClient.invalidateQueries({ queryKey: panelKeys.lists() });
    },
  });
}

export function useMoveDevice(panelId?: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: MoveDeviceInput }) =>
      devicesApi.move(id, data),
    onMutate: ({ id }) => {
      const panel = panelId
        ? queryClient.getQueryData<PanelWithRows>(panelKeys.detail(panelId))
        : undefined;
      const prev = findDeviceInPanel(panel, id);
      return { prev };
    },
    onSuccess: (_result, { id }, context) => {
      queryClient.invalidateQueries({ queryKey: deviceKeys.lists() });
      if (panelId) {
        queryClient.invalidateQueries({ queryKey: panelKeys.detail(panelId) });
      }
      queryClient.invalidateQueries({ queryKey: panelKeys.lists() });

      const prev = context?.prev;
      const deviceName = prev?.name ?? 'device';
      useLastMutation.getState().record({
        kind: 'success',
        message: `Moved ${deviceName}`,
        undo: () =>
          devicesApi.move(id, {
            socketId: prev?.socketId ?? null,
            fuseId: prev?.fuseId ?? null,
            junctionBoxId: prev?.junctionBoxId ?? null,
            isHardwired: prev?.isHardwired ?? false,
            sortOrder: prev?.sortOrder,
          }).then(() => {
            queryClient.invalidateQueries({ queryKey: deviceKeys.lists() });
            if (panelId) queryClient.invalidateQueries({ queryKey: panelKeys.detail(panelId) });
            queryClient.invalidateQueries({ queryKey: panelKeys.lists() });
          }),
      });
    },
    onError: (_err, { id, data }) => {
      useLastMutation.getState().record({
        kind: 'error',
        message: 'Failed to move device',
        retry: () =>
          devicesApi.move(id, data).then(() => {
            queryClient.invalidateQueries({ queryKey: deviceKeys.lists() });
            if (panelId) queryClient.invalidateQueries({ queryKey: panelKeys.detail(panelId) });
            queryClient.invalidateQueries({ queryKey: panelKeys.lists() });
          }),
      });
    },
  });
}

export function useDeleteDevice(panelId?: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => devicesApi.delete(id),
    onMutate: (id) => {
      const panel = panelId
        ? queryClient.getQueryData<PanelWithRows>(panelKeys.detail(panelId))
        : undefined;
      const prev = findDeviceInPanel(panel, id);
      return { prev };
    },
    onSuccess: (_result, _id, context) => {
      queryClient.invalidateQueries({ queryKey: deviceKeys.lists() });
      if (panelId) {
        queryClient.invalidateQueries({ queryKey: panelKeys.detail(panelId) });
      }
      queryClient.invalidateQueries({ queryKey: panelKeys.lists() });

      const prev = context?.prev;
      if (prev) {
        useLastMutation.getState().record({
          kind: 'success',
          message: `Deleted ${prev.name}`,
          undo: () =>
            devicesApi.create({
              socketId: prev.socketId ?? undefined,
              fuseId: prev.fuseId ?? undefined,
              junctionBoxId: prev.junctionBoxId ?? undefined,
              name: prev.name,
              icon: prev.icon,
              category: prev.category,
              roomId: prev.roomId ?? undefined,
              estimatedWattage: prev.estimatedWattage ?? undefined,
              isHardwired: prev.isHardwired,
              notes: prev.notes ?? undefined,
              sortOrder: prev.sortOrder,
            }).then(() => {
              queryClient.invalidateQueries({ queryKey: deviceKeys.lists() });
              if (panelId) queryClient.invalidateQueries({ queryKey: panelKeys.detail(panelId) });
              queryClient.invalidateQueries({ queryKey: panelKeys.lists() });
            }),
        });
      }
    },
    onError: (_err, id) => {
      useLastMutation.getState().record({
        kind: 'error',
        message: 'Failed to delete device',
        retry: () =>
          devicesApi.delete(id).then(() => {
            queryClient.invalidateQueries({ queryKey: deviceKeys.lists() });
            if (panelId) queryClient.invalidateQueries({ queryKey: panelKeys.detail(panelId) });
            queryClient.invalidateQueries({ queryKey: panelKeys.lists() });
          }),
      });
    },
  });
}
