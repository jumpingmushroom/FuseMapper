import { ROOM_SWATCHES } from '@fusemapper/shared';

/** First swatch no room uses yet, else the least used one. */
export function nextRoomColor(rooms: { color: string }[]): string {
  const uses = (swatch: string) => rooms.filter(r => r.color.toUpperCase() === swatch).length;
  return ROOM_SWATCHES.reduce((best, swatch) => (uses(swatch) < uses(best) ? swatch : best));
}
