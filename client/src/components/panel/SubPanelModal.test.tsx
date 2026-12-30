import { it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { SubPanelModal } from './SubPanelModal';

it('submits the displayed feed size, defaulting to the breaker rating', () => {
  const onSubmit = vi.fn().mockResolvedValue(undefined);
  render(<SubPanelModal open onClose={() => {}} onSubmit={onSubmit} fuseAmperage={16} />);
  const feed = screen.getByLabelText('Feed Amperage') as HTMLSelectElement;
  expect([...feed.options].map((o) => o.text)).toEqual(['6A', '10A', '13A', '16A']);
  expect(feed.value).toBe('16');
  fireEvent.change(screen.getByLabelText('Sub-Panel Name'), { target: { value: 'Garage' } });
  fireEvent.click(screen.getByRole('button', { name: 'Create Sub-Panel' }));
  expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ feedAmperage: 16 }));
});
