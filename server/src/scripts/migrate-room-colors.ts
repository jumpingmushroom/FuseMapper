import { PrismaClient } from '@prisma/client';
import { migrateRoomColors } from '@fusemapper/shared';
import { writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';

const LOG_PATH = path.resolve(process.env.ROOM_COLOR_MIGRATION_PATH ?? '/app/server/data/room-color-migration.json');

async function main() {
  const prisma = new PrismaClient();
  try {
    if (existsSync(LOG_PATH)) {
      console.log(`[migrate-room-colors] already ran (${LOG_PATH}). Skipping.`);
      return;
    }
    const rooms = await prisma.room.findMany();
    if (rooms.length === 0) {
      console.log('[migrate-room-colors] no rooms to migrate.');
      return;
    }
    const log = migrateRoomColors(rooms);
    await prisma.$transaction(
      log.updates.map(u => prisma.room.update({ where: { id: u.id }, data: { color: u.after } }))
    );
    await writeFile(LOG_PATH, JSON.stringify(log, null, 2), 'utf8');
    console.log(`[migrate-room-colors] updated ${log.updates.length} rooms; log at ${LOG_PATH}`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch(err => { console.error(err); process.exit(1); });
