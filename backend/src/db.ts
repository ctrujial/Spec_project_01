import { DatabaseSync } from 'node:sqlite';

/**
 * Conexión SQLite síncrona basada en el módulo nativo `node:sqlite`.
 * La constitución permite SQL puro sin ORM; esta capa aísla el motor de la
 * aplicación para poder sustituirlo sin tocar servicios ni rutas.
 */
export type Db = DatabaseSync;

let instance: Db | null = null;

export function openDb(path: string): Db {
  const db = new DatabaseSync(path);
  db.exec('PRAGMA foreign_keys = ON');
  db.exec('PRAGMA busy_timeout = 5000');
  if (path !== ':memory:') {
    db.exec('PRAGMA journal_mode = WAL');
  }
  return db;
}

export function setDb(db: Db): void {
  instance = db;
}

export function getDb(): Db {
  if (!instance) {
    throw new Error('La base de datos no ha sido inicializada.');
  }
  return instance;
}

/**
 * Ejecuta `fn` dentro de una transacción IMMEDIATE: serializa las escrituras
 * y garantiza atomicidad entre la re-validación y el INSERT de la reserva.
 */
export function withImmediateTransaction<T>(db: Db, fn: () => T): T {
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = fn();
    db.exec('COMMIT');
    return result;
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

export function isUniqueConstraintError(error: unknown): boolean {
  const err = error as { errcode?: number; code?: string; message?: string } | null;
  if (!err) return false;
  // SQLITE_CONSTRAINT_UNIQUE = 2067; SQLITE_CONSTRAINT_PRIMARYKEY = 1555
  if (err.errcode === 2067 || err.errcode === 1555) return true;
  return typeof err.message === 'string' && err.message.includes('UNIQUE constraint failed');
}
