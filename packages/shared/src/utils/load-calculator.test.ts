import { describe, it, expect } from 'vitest';
import { statusOf, isOverloaded, calculateLoad } from './load-calculator.js';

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
  it('matches the danger threshold (>= 90%)', () => {
    expect(isOverloaded(89.9)).toBe(false);
    expect(isOverloaded(90)).toBe(true);
    expect(isOverloaded(95)).toBe(true);
  });
});

describe('calculateLoad', () => {
  it('reports the same status as statusOf for its computed percentage', () => {
    // 16A * 230V = 3680W max; 3496W ≈ 95% -> danger
    const result = calculateLoad({
      fuseId: 'f1',
      amperage: 16,
      sockets: [{ devices: [{ estimatedWattage: 3496 } as any] } as any],
    });
    expect(Math.round(result.loadPercentage)).toBe(95);
    expect(result.status).toBe('danger');
    expect(result.status).toBe(statusOf(result.loadPercentage));
  });
});
