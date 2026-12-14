import fs from 'node:fs';
import path from 'node:path';
import { openDb } from './db';

const dbDir = path.resolve(__dirname, '..', '..', 'db');
const dbPath = path.join(dbDir, 'padel.db');

fs.mkdirSync(dbDir, { recursive: true });

const db = openDb(dbPath);
db.exec(fs.readFileSync(path.join(dbDir, 'schema.sql'), 'utf8'));
db.exec(fs.readFileSync(path.join(dbDir, 'seed.sql'), 'utf8'));
db.close();

console.log(`Base de datos lista en ${dbPath}`);
