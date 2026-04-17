import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { DinPill } from './DinPill';

describe('DinPill', () => {
  it('renders circuit number for a fuse pill', () => {
    render(<DinPill kind="fuse" circuitNumber={5} slotWidth={1} railColor="rail-mcb" status="safe" label="Test" />);
    expect(screen.getByText('5')).toBeInTheDocument();
  });

  it('shows ⚠ icon for danger status', () => {
    render(<DinPill kind="fuse" circuitNumber={3} slotWidth={1} railColor="rail-rcbo" status="danger" label="Overload" />);
    expect(screen.getByText('⚠')).toBeInTheDocument();
  });

  it('renders empty pill with dashed style', () => {
    const { container } = render(<DinPill kind="empty" circuitNumber={7} slotWidth={1} />);
    expect(container.firstChild).toHaveClass('border-dashed');
  });

  it('applies slotWidth as flex basis', () => {
    const { container } = render(<DinPill kind="fuse" circuitNumber={1} slotWidth={3} railColor="rail-main" status="safe" label="Main" />);
    expect((container.firstChild as HTMLElement).style.flexGrow).toBe('3');
  });
});
