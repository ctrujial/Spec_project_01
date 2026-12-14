import path from 'node:path';
import { createApp } from './app';
import { openDb, setDb } from './db';

const dbPath = process.env.DB_PATH ?? path.resolve(__dirname, '..', '..', 'db', 'padel.db');
setDb(openDb(dbPath));

const port = Number(process.env.PORT ?? 3001);

createApp().listen(port, () => {
  console.log(`API disponible en http://localhost:${port}/api`);
});
