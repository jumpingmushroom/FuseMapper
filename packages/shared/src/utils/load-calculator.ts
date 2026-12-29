import type { Device, FuseWithSockets, LoadCalculation, SocketWithDevices, JunctionBoxWithSockets } from '../types/index.js';

// Norwegian standard voltage
export const VOLTAGE = 230;

/**
 * Rated capacity in watts. 1P/2P are single-phase 230 V. 3P is three-phase
 * 230 V IT (√3), the lower of the two Norwegian three-phase systems, so a load
 * is never understated. 4P implies a neutral, i.e. 400 V TN (3 × 230 V).
 */
export function maxWattageFor(amperage: number | null | undefined, poles: number): number {
  const phaseFactor = poles === 3 ? Math.sqrt(3) : poles === 4 ? 3 : 1;
  return (amperage ?? 0) * VOLTAGE * phaseFactor;
}

/**
 * Single source of truth for load-status thresholds so every view agrees:
 * safe < 70%, warning 70–90%, danger ≥ 90%.
 */
export function statusOf(loadPercentage: number): LoadCalculation['status'] {
  if (loadPercentage < 70) return 'safe';
  if (loadPercentage < 90) return 'warning';
  return 'danger';
}

/** Overloaded means above rated capacity; 90–100% is danger-coloured but only "near limit". */
export function isOverloaded(loadPercentage: number): boolean {
  return loadPercentage > 100;
}

export function isNearLimit(loadPercentage: number): boolean {
  return statusOf(loadPercentage) === 'danger' && !isOverloaded(loadPercentage);
}

export interface LoadCalculatorOptions {
  fuseId: string;
  amperage: number | null;
  poles: number;
  sockets: SocketWithDevices[];
  junctionBoxes?: JunctionBoxWithSockets[];
  hardwiredDevices?: Device[];
}

export function calculateLoad(options: LoadCalculatorOptions): LoadCalculation {
  const { fuseId, amperage, poles, sockets, junctionBoxes, hardwiredDevices } = options;

  // Sum wattage from all devices across all sockets
  const socketWattage = sockets.reduce((sum, socket) => {
    return sum + socket.devices.reduce((socketSum, device) => {
      return socketSum + (device.estimatedWattage ?? 0);
    }, 0);
  }, 0);

  // Sum wattage from junction boxes (including their sockets and devices)
  const junctionBoxWattage = (junctionBoxes || []).reduce((sum, junctionBox) => {
    // Add wattage from devices directly on the junction box
    const jbDeviceWattage = junctionBox.devices.reduce((jbSum, device) => {
      return jbSum + (device.estimatedWattage ?? 0);
    }, 0);

    // Add wattage from sockets connected to the junction box
    const jbSocketWattage = junctionBox.sockets.reduce((socketSum, socket) => {
      return socketSum + socket.devices.reduce((deviceSum, device) => {
        return deviceSum + (device.estimatedWattage ?? 0);
      }, 0);
    }, 0);

    return sum + jbDeviceWattage + jbSocketWattage;
  }, 0);

  // Sum wattage from hardwired devices
  const hardwiredWattage = (hardwiredDevices || []).reduce((sum, device) => {
    return sum + (device.estimatedWattage ?? 0);
  }, 0);

  const totalWattage = socketWattage + junctionBoxWattage + hardwiredWattage;
  const maxWattage = maxWattageFor(amperage, poles);
  const loadPercentage = maxWattage > 0 ? (totalWattage / maxWattage) * 100 : 0;

  const status = statusOf(loadPercentage);

  return {
    fuseId,
    totalWattage,
    maxWattage,
    loadPercentage,
    status,
  };
}

export function calculateFuseLoad(fuse: FuseWithSockets): LoadCalculation {
  return calculateLoad({
    fuseId: fuse.id,
    amperage: fuse.amperage,
    poles: fuse.poles,
    sockets: fuse.sockets ?? [],
    junctionBoxes: fuse.junctionBoxes,
    hardwiredDevices: fuse.hardwiredDevices,
  });
}

export interface LoadIssueCounts {
  overloaded: number;
  nearLimit: number;
  warning: number;
}

/** Single source for the "N overloaded / N near limit" counts shown in every view. */
export function countLoadIssues(fuses: FuseWithSockets[]): LoadIssueCounts {
  const counts: LoadIssueCounts = { overloaded: 0, nearLimit: 0, warning: 0 };
  for (const fuse of fuses) {
    const { loadPercentage, status } = calculateFuseLoad(fuse);
    if (isOverloaded(loadPercentage)) counts.overloaded++;
    else if (isNearLimit(loadPercentage)) counts.nearLimit++;
    else if (status === 'warning') counts.warning++;
  }
  return counts;
}

export function getLoadStatusColor(status: LoadCalculation['status']): string {
  switch (status) {
    case 'safe':
      return '#22C55E'; // Green
    case 'warning':
      return '#EAB308'; // Yellow
    case 'danger':
      return '#EF4444'; // Red
    default:
      return '#6B7280'; // Gray
  }
}

export function formatWattage(wattage: number): string {
  if (wattage >= 1000) {
    return `${(wattage / 1000).toFixed(1)}kW`;
  }
  return `${wattage}W`;
}

export function formatLoadPercentage(percentage: number): string {
  return `${Math.round(percentage)}%`;
}
