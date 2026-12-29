import { describe, it, expect, vi } from 'vitest';
import { act, render, screen, fireEvent } from '@testing-library/react';
import { Modal } from './Modal';
import { useLastMutation } from '@/stores/lastMutation';

const form = (onClose = () => {}) => (
  <Modal open onClose={onClose} title="Edit Device">
    <input aria-label="Name" />
    <button>Save</button>
  </Modal>
);

describe('Modal', () => {
  it('renders nothing when closed', () => {
    render(
      <Modal open={false} onClose={() => {}} title="Hidden">
        content
      </Modal>
    );
    expect(screen.queryByText('content')).not.toBeInTheDocument();
  });

  it('closes from the X, the backdrop and Escape when nothing was typed', () => {
    const onClose = vi.fn();
    render(form(onClose));
    fireEvent.click(screen.getByLabelText('Close dialog'));
    fireEvent.click(screen.getByTestId('modal-backdrop'));
    fireEvent.keyDown(screen.getByLabelText('Name'), { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(3);
  });

  it('asks before discarding typed data', () => {
    const onClose = vi.fn();
    render(form(onClose));
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'x' } });
    fireEvent.click(screen.getByTestId('modal-backdrop'));
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText('Discard'));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('takes focus, wraps Tab, and gives focus back', () => {
    const opener = document.createElement('button');
    document.body.append(opener);
    opener.focus();
    const { unmount } = render(form());
    expect(screen.getByLabelText('Name')).toHaveFocus();
    screen.getByText('Save').focus();
    fireEvent.keyDown(screen.getByText('Save'), { key: 'Tab' });
    expect(screen.getByLabelText('Close dialog')).toHaveFocus();
    unmount();
    expect(opener).toHaveFocus();
    opener.remove();
  });

  it('shows failures inside the dialog instead of behind it', () => {
    render(form());
    act(() => useLastMutation.getState().record({ kind: 'error', message: 'Slot 4 is taken' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Slot 4 is taken');
    expect(useLastMutation.getState().pending).toBeNull();
  });
});
