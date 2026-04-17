import { create } from 'zustand';

interface CmdK {
  open: boolean;
  toggle: () => void;
  close: () => void;
  setOpen: (v: boolean) => void;
}

export const useCommandPalette = create<CmdK>(set => ({
  open: false,
  toggle: () => set(s => ({ open: !s.open })),
  close: () => set({ open: false }),
  setOpen: v => set({ open: v }),
}));
