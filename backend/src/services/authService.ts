import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { getDb, isUniqueConstraintError } from '../db';
import { HttpError } from '../utils/errors';
import { normalizeEmail } from '../utils/validation';

export interface User {
  id: number;
  email: string;
}

interface UserRow {
  id: number;
  email: string;
  password_hash: string;
}

interface SessionRow {
  token: string;
  user_id: number;
  created_at: string;
  last_used_at: string;
  expires_at: string;
}

const SESSION_DURATION_MS = 7 * 24 * 60 * 60 * 1000;
const BCRYPT_COST = 10;

export function createSession(userId: number): string {
  const db = getDb();
  const token = crypto.randomBytes(32).toString('hex');
  const now = new Date();
  db.prepare(
    'INSERT INTO sessions (token, user_id, created_at, last_used_at, expires_at) VALUES (?, ?, ?, ?, ?)',
  ).run(
    token,
    userId,
    now.toISOString(),
    now.toISOString(),
    new Date(now.getTime() + SESSION_DURATION_MS).toISOString(),
  );
  return token;
}

export function registerUser(email: string, password: string): { user: User; token: string } {
  const db = getDb();
  const normalized = normalizeEmail(email);

  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(normalized);
  if (existing) {
    throw new HttpError(409, 'EMAIL_TAKEN', 'Ese correo ya está registrado.');
  }

  const passwordHash = bcrypt.hashSync(password, BCRYPT_COST);

  try {
    const result = db
      .prepare('INSERT INTO users (email, password_hash, created_at) VALUES (?, ?, ?)')
      .run(normalized, passwordHash, new Date().toISOString());
    const user: User = { id: Number(result.lastInsertRowid), email: normalized };
    return { user, token: createSession(user.id) };
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      throw new HttpError(409, 'EMAIL_TAKEN', 'Ese correo ya está registrado.');
    }
    throw error;
  }
}

export function loginUser(email: string, password: string): { user: User; token: string } {
  const db = getDb();
  const row = db
    .prepare('SELECT id, email, password_hash FROM users WHERE email = ?')
    .get(normalizeEmail(email)) as UserRow | undefined;

  if (!row || !bcrypt.compareSync(password, row.password_hash)) {
    throw new HttpError(401, 'INVALID_CREDENTIALS', 'Correo o contraseña incorrectos.');
  }

  const user: User = { id: row.id, email: row.email };
  return { user, token: createSession(user.id) };
}

/**
 * Devuelve la sesión válida y renueva su expiración (7 días deslizantes).
 * Una sesión expirada se elimina y se trata como inexistente.
 */
export function getValidSession(token: string): { user: User } | null {
  const db = getDb();
  const session = db.prepare('SELECT * FROM sessions WHERE token = ?').get(token) as
    | SessionRow
    | undefined;

  if (!session) return null;

  const now = new Date();
  if (session.expires_at <= now.toISOString()) {
    db.prepare('DELETE FROM sessions WHERE token = ?').run(token);
    return null;
  }

  db.prepare('UPDATE sessions SET last_used_at = ?, expires_at = ? WHERE token = ?').run(
    now.toISOString(),
    new Date(now.getTime() + SESSION_DURATION_MS).toISOString(),
    token,
  );

  const user = db
    .prepare('SELECT id, email FROM users WHERE id = ?')
    .get(session.user_id) as unknown as User;
  return { user };
}

export function logoutSession(token: string): void {
  getDb().prepare('DELETE FROM sessions WHERE token = ?').run(token);
}
