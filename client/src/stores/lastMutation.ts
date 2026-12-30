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

// Undo and Retry need time to notice, decide and reach for the button.
const lifetime = (p: Omit<PendingInverse, 'expiresAt'>) => (p.undo || p.retry ? 15000 : 6000);

export const useLastMutation = create<LastMutationState>(set => ({
  pending: null,
  record: p => set({ pending: { ...p, expiresAt: Date.now() + lifetime(p) } }),
  clear: () => set({ pending: null }),
}));
