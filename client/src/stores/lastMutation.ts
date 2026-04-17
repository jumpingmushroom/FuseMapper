import { create } from 'zustand';

export interface PendingInverse {
  message: string;
  undo?: () => void | Promise<void>;
  expiresAt: number;
  kind: 'success' | 'error';
  retry?: () => void | Promise<void>;
}

interface LastMutationState {
  pending: PendingInverse | null;
  record: (p: Omit<PendingInverse, 'expiresAt'>) => void;
  clear: () => void;
}

export const useLastMutation = create<LastMutationState>(set => ({
  pending: null,
  record: p => set({ pending: { ...p, expiresAt: Date.now() + 6000 } }),
  clear: () => set({ pending: null }),
}));
