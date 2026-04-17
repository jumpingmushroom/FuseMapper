import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { SwatchPicker } from './SwatchPicker';

describe('SwatchPicker', () => {
  it('renders 12 swatches', () => {
    render(<SwatchPicker value="#C83E3E" onChange={() => {}} />);
    expect(screen.getAllByRole('radio')).toHaveLength(12);
  });

  it('marks current value as checked', () => {
    render(<SwatchPicker value="#C83E3E" onChange={() => {}} />);
    expect(screen.getByRole('radio', { name: /#C83E3E/ })).toBeChecked();
  });

  it('calls onChange when a swatch is clicked', async () => {
    const onChange = vi.fn();
    render(<SwatchPicker value="#C83E3E" onChange={onChange} />);
    await userEvent.click(screen.getByRole('radio', { name: /#D97706/ }));
    expect(onChange).toHaveBeenCalledWith('#D97706');
  });
});
