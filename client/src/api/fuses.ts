import type {
  FuseWithSockets,
  CreateFuseInput,
  UpdateFuseInput,
  CreateSubPanelInput,
  PanelWithRows,
} from '@fusemapper/shared';
import { post, patch, del } from './client';

export const fusesApi = {
  create: (panelId: string, data: Omit<CreateFuseInput, 'panelId'>) =>
    post<FuseWithSockets>(`/panels/${panelId}/fuses`, data),

  update: (id: string, data: UpdateFuseInput) =>
    patch<FuseWithSockets>(`/fuses/${id}`, data),

  reorder: (id: string, sortOrder: number) =>
    patch<FuseWithSockets>(`/fuses/${id}/reorder`, { sortOrder }),

  /** Returns a full snapshot of the deleted fuse, for `restore`. */
  delete: (id: string) => del<unknown>(`/fuses/${id}`),

  restore: (snapshot: unknown) => post<FuseWithSockets>('/fuses/restore', snapshot),

  createSubPanel: (fuseId: string, data: Omit<CreateSubPanelInput, 'fuseId'>) =>
    post<PanelWithRows>(`/fuses/${fuseId}/subpanel`, data),
};
