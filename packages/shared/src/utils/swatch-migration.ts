export const ROOM_SWATCHES = [
  '#C83E3E',
  '#D97706',
  '#CA8A04',
  '#65A30D',
  '#0F766E',
  '#0891B2',
  '#2563EB',
  '#6D28D9',
  '#BE185D',
  '#525252',
  '#78716C',
  '#44403C',
] as const;

export type RoomSwatch = (typeof ROOM_SWATCHES)[number];

const HEX_RE = /^#?([0-9a-fA-F]{6})$/;

function parseHex(hex: string): [number, number, number] | null {
  const match = HEX_RE.exec(hex.trim());
  if (!match) return null;
  const n = parseInt(match[1], 16);
  return [(n >> 16) & 0xff, (n >> 8) & 0xff, n & 0xff];
}

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  const rn = r / 255, gn = g / 255, bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case rn: h = (gn - bn) / d + (gn < bn ? 6 : 0); break;
      case gn: h = (bn - rn) / d + 2; break;
      default: h = (rn - gn) / d + 4; break;
    }
    h *= 60;
  }
  return [h, s, l];
}

function distance(a: [number, number, number], b: [number, number, number]): number {
  const [ha, sa, la] = a;
  const [hb, sb, lb] = b;
  const grayA = sa < 0.15;
  const grayB = sb < 0.15;
  if (grayA && grayB) return Math.abs(la - lb) * 10;
  if (grayA || grayB) return 100 + Math.abs(la - lb) * 10;
  let dh = Math.abs(ha - hb);
  if (dh > 180) dh = 360 - dh;
  return dh * 3 + Math.abs(sa - sb) * 50 + Math.abs(la - lb) * 30;
}

export function nearestSwatch(hex: string): RoomSwatch {
  const rgb = parseHex(hex);
  if (!rgb) return ROOM_SWATCHES[0];
  const hsl = rgbToHsl(...rgb);
  let best: RoomSwatch = ROOM_SWATCHES[0];
  let bestDist = Infinity;
  for (const swatch of ROOM_SWATCHES) {
    const srgb = parseHex(swatch)!;
    const shsl = rgbToHsl(...srgb);
    const d = distance(hsl, shsl);
    if (d < bestDist) {
      bestDist = d;
      best = swatch;
    }
  }
  return best;
}

export interface RoomColorUpdate {
  id: string;
  name: string;
  before: string;
  after: RoomSwatch;
}

export interface RoomColorMigrationLog {
  migratedAt: string;
  updates: RoomColorUpdate[];
  dismissedAt?: string;
}

export function migrateRoomColors(
  rooms: { id: string; name: string; color: string }[],
): RoomColorMigrationLog {
  return {
    migratedAt: new Date().toISOString(),
    updates: rooms.map(r => ({
      id: r.id,
      name: r.name,
      before: r.color,
      after: nearestSwatch(r.color),
    })),
  };
}
