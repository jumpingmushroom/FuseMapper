import { describe, it, expect } from 'vitest';
import { statusOf, isOverloaded, isNearLimit, maxWattageFor, countLoadIssues, calculateLoad } from './load-calculator.js';

describe('statusOf', () => {
  it('is safe below 70%', () => {
    expect(statusOf(0)).toBe('safe');
    expect(statusOf(69.9)).toBe('safe');
  });
  it('is warning in 70–90%', () => {
    expect(statusOf(70)).toBe('warning');
    expect(statusOf(89.9)).toBe('warning');
  });
  it('is danger at/above 90%', () => {
    expect(statusOf(90)).toBe('danger');
    expect(statusOf(150)).toBe('danger');
  });
});

describe('isOverloaded', () => {
  it('is only above 100%; 90–100% is near limit', () => {
    expect([95, 100, 100.1].map(isOverloaded)).toEqual([false, false, true]);
    expect([89.9, 90, 100, 101].map(isNearLimit)).toEqual([false, true, true, false]);
  });
});

describe('maxWattageFor', () => {
  it('accounts for phases', () => {
    expect(maxWattageFor(16, 1)).toBe(3680);
    expect(maxWattageFor(16, 2)).toBe(3680);
    expect(Math.round(maxWattageFor(32, 3))).toBe(12748);
    expect(maxWattageFor(32, 4)).toBe(22080);
    expect(maxWattageFor(null, 1)).toBe(0);
  });
});

describe('countLoadIssues', () => {
  it('puts each fuse in exactly one bucket', () => {
    const fuse = (w: number) => ({ id: 'f', amperage: 10, poles: 1, sockets: [], hardwiredDevices: [{ estimatedWattage: w }] }) as any;
    expect(countLoadIssues([fuse(100), fuse(1840), fuse(2200), fuse(2400)])).toEqual({ overloaded: 1, nearLimit: 1, warning: 1 });
  });
});

describe('calculateLoad', () => {
  it('reports the same status as statusOf for its computed percentage', () => {
    // 16A * 230V = 3680W max; 3496W ≈ 95% -> danger
    const result = calculateLoad({
      fuseId: 'f1',
      amperage: 16,
      poles: 1,
      sockets: [{ devices: [{ estimatedWattage: 3496 } as any] } as any],
    });
    expect(Math.round(result.loadPercentage)).toBe(95);
    expect(result.status).toBe('danger');
    expect(result.status).toBe(statusOf(result.loadPercentage));
  });
});
