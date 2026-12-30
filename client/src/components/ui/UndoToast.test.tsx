import { it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { useLastMutation } from '@/stores/lastMutation';
import { UndoToast } from './UndoToast';

it('shows why an undo failed and offers a retry', async () => {
  const undo = vi.fn().mockRejectedValueOnce(new Error('Slot 3 is taken')).mockResolvedValue(undefined);
  render(<UndoToast />);
  useLastMutation.getState().record({ kind: 'success', message: 'Deleted "Oven"', undo });
  fireEvent.click(await screen.findByRole('button', { name: 'Undo' }));
  expect(await screen.findByText('Slot 3 is taken')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
  expect(undo).toHaveBeenCalledTimes(2);
});
