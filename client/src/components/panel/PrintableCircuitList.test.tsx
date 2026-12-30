import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import type { FuseWithSockets, PanelWithRows } from '@fusemapper/shared';
import { PrintableCircuitList } from './PrintableCircuitList';

const dev = (name: string) => ({ id: name, name });
const fuse = {
  id: 'f1', rowId: 'r1', label: 'Kitchen', slotNumber: 11, poles: 1, amperage: 16, type: 'MCB', isActive: true,
  sockets: [{ id: 's1', devices: [dev('Kettle')] }],
  hardwiredDevices: [dev('Oven')],
  junctionBoxes: [{ id: 'j1', devices: [dev('Lamp')], sockets: [{ id: 's2', devices: [dev('Fridge')] }] }],
  subPanel: { id: 'p2', name: 'Garage' },
} as unknown as FuseWithSockets;
const panel = {
  id: 'p1', name: 'Main', mainBreakerPoles: 1, rows: [{ id: 'r1', fuses: [fuse] }], fuses: [fuse],
} as unknown as PanelWithRows;
const printedAt = new Date(2026, 0, 31);

describe('PrintableCircuitList', () => {
  it('lists devices from sockets, hardwiring and junction boxes, plus the fed sub-panel', () => {
    render(<PrintableCircuitList panel={panel} language="en" printedAt={printedAt} />);
    expect(screen.getByText('Kitchen (Kettle, Oven, Lamp, Fridge) → Sub-panel: Garage')).toBeInTheDocument();
    expect(screen.getByText('31/01/2026')).toBeInTheDocument();
  });

  it('translates text and date to Norwegian', () => {
    render(<PrintableCircuitList panel={panel} language="no" printedAt={printedAt} />);
    expect(screen.getByText(/→ Undertavle: Garage/)).toBeInTheDocument();
    expect(screen.getByText('31.1.2026')).toBeInTheDocument();
  });
});
