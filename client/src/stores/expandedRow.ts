import { create } from 'zustand';

interface ExpandedRowState {
  expandedRowId: string | null;
  expandAll: boolean;
  toggle: (rowId: string) => void;
  expand: (rowId: string) => void;
  collapse: () => void;
  setExpandAll: (v: boolean) => void;
}

export const useExpandedRow = create<ExpandedRowState>(set => ({
  expandedRowId: null,
  expandAll: false,
  toggle: rowId => set(s => ({
    expandedRowId: s.expandedRowId === rowId ? null : rowId,
    expandAll: false,
  })),
  expand: rowId => set({ expandedRowId: rowId, expandAll: false }),
  collapse: () => set({ expandedRowId: null }),
  setExpandAll: v => set({ expandAll: v }),
}));
