import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { StatusChip } from './StatusChip';

describe('StatusChip', () => {
  it('renders ⚠ for danger status', () => {
    render(<StatusChip percent={95} status="danger" totalKw={3.1} />);
    expect(screen.getByText(/⚠/)).toBeInTheDocument();
    expect(screen.getByText(/95%/)).toBeInTheDocument();
    expect(screen.getByText(/3\.1 kW/)).toBeInTheDocument();
  });

  it('renders ◐ half-moon for warning', () => {
    render(<StatusChip percent={75} status="warning" totalKw={2.5} />);
    expect(screen.getByText('◐')).toBeInTheDocument();
  });

  it('renders no glyph for safe', () => {
    const { container } = render(<StatusChip percent={10} status="safe" totalKw={0.5} />);
    expect(container.textContent).not.toMatch(/⚠|◐/);
  });
});
