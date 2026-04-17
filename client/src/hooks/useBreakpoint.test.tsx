import { describe, it, expect, beforeEach, vi } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useBreakpoint } from './useBreakpoint';

function resizeTo(w: number) {
  Object.defineProperty(window, 'innerWidth', { configurable: true, writable: true, value: w });
  window.dispatchEvent(new Event('resize'));
}

describe('useBreakpoint', () => {
  beforeEach(() => { resizeTo(1280); });

  it('reports desktop at ≥ 1024', () => {
    const { result } = renderHook(() => useBreakpoint());
    expect(result.current).toBe('desktop');
  });

  it('reports tablet between 600 and 1023', () => {
    resizeTo(1023);
    const { result } = renderHook(() => useBreakpoint());
    expect(result.current).toBe('tablet');
  });

  it('reports phone under 600', () => {
    resizeTo(500);
    const { result } = renderHook(() => useBreakpoint());
    expect(result.current).toBe('phone');
  });

  it('reacts to resize', () => {
    const { result } = renderHook(() => useBreakpoint());
    expect(result.current).toBe('desktop');
    act(() => resizeTo(800));
    expect(result.current).toBe('tablet');
  });
});
