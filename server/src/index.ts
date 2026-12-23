import { config } from './config.js';
import { openDatabase } from './db/index.js';
import { createRepo } from './db/repo.js';
import { createApp } from './app.js';

const db = openDatabase();
const app = createApp(createRepo(db));

const server = app.listen(config.port, () => {
  console.log(`[arcen] listening on http://localhost:${config.port}  (db: ${config.databasePath})`);
});

function shutdown(signal: string) {
  console.log(`[arcen] ${signal} received, closing…`);
  server.close(() => { db.close(); process.exit(0); });
  setTimeout(() => process.exit(1), 8000).unref();
}
process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
