/**
 * Локальный PostgreSQL без Docker (D-27): PGlite + сокет-сервер на 127.0.0.1:5433.
 * Данные лежат в sharethings/.pglite/ (в .gitignore).
 */
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';
import { btree_gist } from '@electric-sql/pglite/contrib/btree_gist';
import { cube } from '@electric-sql/pglite/contrib/cube';
import { earthdistance } from '@electric-sql/pglite/contrib/earthdistance';
import { pg_trgm } from '@electric-sql/pglite/contrib/pg_trgm';
import { PGLiteSocketServer } from '@electric-sql/pglite-socket';
import { LOCAL_DB_PORT } from '../src/lib/localDb';

const dataDir = fileURLToPath(new URL('../../../.pglite', import.meta.url));

const db = await PGlite.create({
  dataDir,
  extensions: { btree_gist, cube, earthdistance, pg_trgm },
});

const server = new PGLiteSocketServer({ db, host: '127.0.0.1', port: LOCAL_DB_PORT });
await server.start();
console.log(`PGlite слушает 127.0.0.1:${LOCAL_DB_PORT}, данные: ${dataDir}`);

const stop = async () => {
  await server.stop();
  await db.close();
  process.exit(0);
};
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
