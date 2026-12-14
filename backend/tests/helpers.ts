import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type { Express } from 'express';
import { createApp } from '../src/app';
import { setDb, type Db } from '../src/db';

/** Base de datos aislada en memoria con esquema y las cinco canchas. */
export function createTestDb(): Db {
  const db = new DatabaseSync(':memory:');
  db.exec('PRAGMA foreign_keys = ON');
  const dbDir = path.resolve(__dirname, '..', '..', 'db');
  db.exec(fs.readFileSync(path.join(dbDir, 'schema.sql'), 'utf8'));
  db.exec(fs.readFileSync(path.join(dbDir, 'seed.sql'), 'utf8'));
  setDb(db);
  return db;
}

export function createTestApp(): Express {
  return createApp();
}

/** Crea un usuario y una sesión válida directamente en la base de datos. */
export function createUserWithSession(db: Db, email: string): { userId: number; token: string } {
  const now = new Date().toISOString();
  const user = db
    .prepare('INSERT INTO users (email, password_hash, created_at) VALUES (?, ?, ?)')
    .run(email, 'test-hash', now);
  const userId = Number(user.lastInsertRowid);
  const token = crypto.randomBytes(16).toString('hex');
  db.prepare(
    'INSERT INTO sessions (token, user_id, created_at, last_used_at, expires_at) VALUES (?, ?, ?, ?, ?)',
  ).run(token, userId, now, now, new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString());
  return { userId, token };
}

export function insertReservation(
  db: Db,
  data: {
    userId: number;
    courtId: number;
    date: string;
    startHour: number;
    status?: 'active' | 'cancelled';
  },
): number {
  const now = new Date().toISOString();
  const status = data.status ?? 'active';
  const result = db
    .prepare(
      `INSERT INTO reservations (user_id, court_id, slot_date, start_hour, status, created_at, cancelled_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      data.userId,
      data.courtId,
      data.date,
      data.startHour,
      status,
      now,
      status === 'cancelled' ? now : null,
    );
  return Number(result.lastInsertRowid);
}

/** Fecha del club dentro de `offsetDays` días, como `YYYY-MM-DD`. */
export function clubDate(offsetDays: number): string {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Bogota',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  const base = formatter.format(new Date());
  const [year, month, day] = base.split('-').map(Number);
  const shifted = new Date(Date.UTC(year, month - 1, day + offsetDays));
  return `${shifted.getUTCFullYear()}-${String(shifted.getUTCMonth() + 1).padStart(2, '0')}-${String(
    shifted.getUTCDate(),
  ).padStart(2, '0')}`;
}

/** Hora actual del club (0–23). */
export function clubHour(): number {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Bogota',
    hour: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date());
  return Number(parts.find((part) => part.type === 'hour')?.value ?? '0');
}
