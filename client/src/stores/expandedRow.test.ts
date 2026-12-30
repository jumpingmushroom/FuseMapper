import { beforeEach, expect, it } from 'vitest';
import { isRowExpanded, useExpandedRow } from './expandedRow';

const open = (id: string) => isRowExpanded(useExpandedRow.getState(), id);

beforeEach(() => useExpandedRow.setState({ expandedRowId: null, expandAll: false, collapsedRowIds: [] }));

it('opens one row at a time', () => {
  useExpandedRow.getState().toggle('a');
  useExpandedRow.getState().toggle('b');
  expect([open('a'), open('b')]).toEqual([false, true]);
});

it('collapses only the chosen row after Expand All', () => {
  const s = useExpandedRow.getState();
  s.setExpandAll(true);
  s.toggle('a');
  expect([open('a'), open('b')]).toEqual([false, true]);
  s.expand('a');
  expect([open('a'), open('b')]).toEqual([true, true]);
  s.toggle('a');
  s.setExpandAll(true);
  expect(open('a')).toBe(true);
});
