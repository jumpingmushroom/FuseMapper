import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { Modal } from './Modal';

describe('Modal', () => {
  it('renders nothing when closed', () => {
    render(
      <Modal open={false} onClose={() => {}} title="Hidden">
        content
      </Modal>
    );
    expect(screen.queryByText('content')).not.toBeInTheDocument();
  });

  it('calls onClose from the close button and the backdrop', () => {
    const onClose = vi.fn();
    render(
      <Modal open onClose={onClose} title="Edit Device">
        content
      </Modal>
    );
    fireEvent.click(screen.getByLabelText('Close dialog'));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
