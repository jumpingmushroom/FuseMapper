import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { LoadBar } from './LoadBar';

describe('LoadBar', () => {
  it('renders width proportional to percent', () => {
    render(<LoadBar percent={42} status="safe" aria-label="load" />);
    const fill = screen.getByLabelText('load').querySelector('[data-role=fill]') as HTMLElement;
    expect(fill.style.width).toBe('42%');
  });

  it('clamps over-100 percent to 100 width (overflow styling on container)', () => {
    render(<LoadBar percent={140} status="danger" aria-label="overload" />);
    const fill = screen.getByLabelText('overload').querySelector('[data-role=fill]') as HTMLElement;
    expect(fill.style.width).toBe('100%');
  });

  it('uses status color class', () => {
    const { rerender } = render(<LoadBar percent={10} status="safe" aria-label="x" />);
    const fill = () => screen.getByLabelText('x').querySelector('[data-role=fill]') as HTMLElement;
    expect(fill().className).toMatch(/bg-status-safe/);
    rerender(<LoadBar percent={95} status="danger" aria-label="x" />);
    expect(fill().className).toMatch(/bg-status-danger/);
  });
});
