import type { Db } from '../db';
import { HttpError } from './errors';
import { FIRST_OPERATING_HOUR, LAST_OPERATING_HOUR } from './time';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function isValidEmail(email: string): boolean {
  return EMAIL_REGEX.test(email);
}

export function assertValidEmail(value: unknown): string {
  if (typeof value !== 'string' || !isValidEmail(normalizeEmail(value))) {
    throw new HttpError(400, 'VALIDATION_ERROR', 'Ingresa un correo electrónico válido.');
  }
  return normalizeEmail(value);
}

export function assertValidPassword(value: unknown): string {
  if (typeof value !== 'string' || value.length < 8) {
    throw new HttpError(400, 'VALIDATION_ERROR', 'La contraseña debe tener al menos 8 caracteres.');
  }
  return value;
}

export function isValidDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

export function assertValidDate(value: unknown): string {
  if (typeof value !== 'string' || !isValidDate(value)) {
    throw new HttpError(400, 'INVALID_DATE', 'La fecha no es válida. Usa el formato AAAA-MM-DD.');
  }
  return value;
}

export function assertValidHour(value: unknown): number {
  const hour = typeof value === 'string' && value.trim() !== '' ? Number(value) : value;
  if (
    typeof hour !== 'number' ||
    !Number.isInteger(hour) ||
    hour < FIRST_OPERATING_HOUR ||
    hour > LAST_OPERATING_HOUR
  ) {
    throw new HttpError(
      400,
      'INVALID_HOUR',
      'La hora debe ser un número entero entre 07:00 y 21:00 (ventana 07:00–22:00).',
    );
  }
  return hour;
}

export function assertValidCourtId(value: unknown): number {
  const courtId = typeof value === 'string' && value.trim() !== '' ? Number(value) : value;
  if (typeof courtId !== 'number' || !Number.isInteger(courtId) || courtId <= 0) {
    throw new HttpError(400, 'INVALID_COURT', 'La cancha seleccionada no existe en el catálogo.');
  }
  return courtId;
}

export function assertCourtExists(db: Db, courtId: number): { id: number; name: string } {
  const court = db
    .prepare('SELECT id, name FROM courts WHERE id = ?')
    .get(courtId) as { id: number; name: string } | undefined;
  if (!court) {
    throw new HttpError(400, 'INVALID_COURT', 'La cancha seleccionada no existe en el catálogo.');
  }
  return court;
}
