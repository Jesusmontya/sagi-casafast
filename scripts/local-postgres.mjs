// PostgreSQL local sin Docker (solo desarrollo). Usa binarios oficiales vía embedded-postgres.
// Uso: npm run db:local  (deja el servidor corriendo en el puerto 5432)
import EmbeddedPostgres from 'embedded-postgres';
import fs from 'node:fs';

const port = Number(process.env.PGPORT ?? 5432);
const dataDir = new URL('../.pgdata', import.meta.url).pathname;
const pg = new EmbeddedPostgres({ databaseDir: dataDir, user: 'sagi', password: 'sagi_dev', port, persistent: true });

const fresh = !fs.existsSync(`${dataDir}/PG_VERSION`);
if (fresh) await pg.initialise();
await pg.start();
for (const db of ['sagi', 'sagi_test']) {
  try { await pg.createDatabase(db); } catch { /* ya existe */ }
}
console.log(`PostgreSQL listo en postgresql://sagi:sagi_dev@localhost:${port}/sagi`);
const stop = async () => { await pg.stop(); process.exit(0); };
process.on('SIGINT', stop); process.on('SIGTERM', stop);
setInterval(() => {}, 1 << 30);
