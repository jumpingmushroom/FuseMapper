import { describe, it, expect } from 'vitest';
import type { PanelWithRows } from '@fusemapper/shared';
import { computePanelLoad } from './panel-summary';

const fuse = (id: string, watts: number, rowId: string | null = 'r1') => ({
  id, rowId, amperage: 10, poles: 1, sockets: [], hardwiredDevices: [{ estimatedWattage: watts }],
});

describe('computePanelLoad', () => {
  it('separates overloaded from near limit and includes unassigned breakers', () => {
    const inRow = [fuse('over', 2400), fuse('near', 2200), fuse('warn', 1800)];
    const load = computePanelLoad({
      mainBreakerAmperage: 63, mainBreakerPoles: 4,
      rows: [{ id: 'r1', fuses: inRow }], fuses: [...inRow, fuse('loose', 100, null)],
    } as unknown as PanelWithRows);
    expect(load).toMatchObject({ overloadedCount: 1, nearLimitCount: 1, warningCount: 1, breakerCount: 4, totalKw: 6.5 });
    expect(load.maxKw).toBeCloseTo(43.47);
  });

  it('uses the feeding breaker poles for a sub-panel', () => {
    const load = computePanelLoad({
      mainBreakerAmperage: null, mainBreakerPoles: 2, feedAmperage: 32, parentFuse: { poles: 3 }, rows: [], fuses: [],
    } as unknown as PanelWithRows);
    expect(load.maxKw).toBeCloseTo(12.75, 1);
  });
});
