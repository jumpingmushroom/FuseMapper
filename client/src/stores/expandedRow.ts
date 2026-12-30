import { create } from 'zustand';

interface ExpandedRowState {
  expandedRowId: string | null;
  expandAll: boolean;
  /** Rows closed one by one while expandAll is on. */
  collapsedRowIds: string[];
  toggle: (rowId: string) => void;
  expand: (rowId: string) => void;
  collapse: () => void;
  setExpandAll: (v: boolean) => void;
}

export const isRowExpanded = (
  s: Pick<ExpandedRowState, 'expandedRowId' | 'expandAll' | 'collapsedRowIds'>,
  rowId: string,
) => (s.expandAll ? !s.collapsedRowIds.includes(rowId) : s.expandedRowId === rowId);

export const useExpandedRow = create<ExpandedRowState>(set => ({
  expandedRowId: null,
  expandAll: false,
  collapsedRowIds: [],
  toggle: rowId => set(s => {
    if (!s.expandAll) return { expandedRowId: s.expandedRowId === rowId ? null : rowId };
    return {
      collapsedRowIds: s.collapsedRowIds.includes(rowId)
        ? s.collapsedRowIds.filter(id => id !== rowId)
        : [...s.collapsedRowIds, rowId],
    };
  }),
  expand: rowId => set(s => ({
    expandedRowId: rowId,
    collapsedRowIds: s.collapsedRowIds.filter(id => id !== rowId),
  })),
  collapse: () => set({ expandedRowId: null }),
  setExpandAll: v => set({ expandAll: v, collapsedRowIds: [] }),
}));
