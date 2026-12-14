import { getDb, isUniqueConstraintError, withImmediateTransaction } from '../db';
import { HttpError } from '../utils/errors';
import {
  FIRST_OPERATING_HOUR,
  LAST_OPERATING_HOUR,
  formatEndHour,
  formatHour,
  getClubNow,
  getSlotTimeState,
  type ClubNow,
} from '../utils/time';

export type ReservationState = 'future' | 'inProgress' | 'past' | 'cancelled';

export interface ReservationRow {
  id: number;
  user_id: number;
  court_id: number;
  court_name: string;
  slot_date: string;
  start_hour: number;
  status: 'active' | 'cancelled';
  cancelled_at: string | null;
}

export interface ReservationDto {
  id: number;
  courtId: number;
  courtName: string;
  date: string;
  startHour: number;
  startTime: string;
  endTime: string;
  state: ReservationState;
}

export function deriveState(
  row: { slot_date: string; start_hour: number; status: string },
  now: ClubNow = getClubNow(),
): ReservationState {
  if (row.status === 'cancelled') return 'cancelled';
  return getSlotTimeState(row.slot_date, row.start_hour, now);
}

function toDto(row: ReservationRow, now: ClubNow = getClubNow()): ReservationDto {
  return {
    id: row.id,
    courtId: row.court_id,
    courtName: row.court_name,
    date: row.slot_date,
    startHour: row.start_hour,
    startTime: formatHour(row.start_hour),
    endTime: formatEndHour(row.start_hour),
    state: deriveState(row, now),
  };
}

/**
 * Crea la reserva de forma atómica: dentro de una transacción IMMEDIATE
 * re-valida el bloque y la ventana 07:00–22:00 (FR-020), rechaza horarios
 * pasados, impone una sola reserva futura por usuario y mapea la colisión
 * del índice único a HTTP 409.
 */
export function createReservation(
  userId: number,
  courtId: number,
  date: string,
  startHour: number,
): ReservationDto {
  if (startHour < FIRST_OPERATING_HOUR || startHour > LAST_OPERATING_HOUR) {
    throw new HttpError(
      400,
      'INVALID_HOUR',
      'La hora debe ser un número entero entre 07:00 y 21:00 (ventana 07:00–22:00).',
    );
  }

  const db = getDb();

  try {
    return withImmediateTransaction(db, () => {
      const now = getClubNow();

      if (getSlotTimeState(date, startHour, now) !== 'future') {
        throw new HttpError(400, 'PAST_SLOT', 'Este horario ya pasó. Elige un bloque futuro.');
      }

      const taken = db
        .prepare(
          "SELECT id FROM reservations WHERE court_id = ? AND slot_date = ? AND start_hour = ? AND status = 'active'",
        )
        .get(courtId, date, startHour);
      if (taken) {
        throw new HttpError(409, 'SLOT_TAKEN', 'La cancha ya fue reservada en este horario.');
      }

      const activeReservations = db
        .prepare(
          "SELECT slot_date, start_hour FROM reservations WHERE user_id = ? AND status = 'active'",
        )
        .all(userId) as unknown as { slot_date: string; start_hour: number }[];
      const hasFutureReservation = activeReservations.some(
        (row) => getSlotTimeState(row.slot_date, row.start_hour, now) === 'future',
      );
      if (hasFutureReservation) {
        throw new HttpError(
          400,
          'ACTIVE_RESERVATION_EXISTS',
          'Debes cancelar o consumir tu reserva actual antes de reservar otro horario.',
        );
      }

      const result = db
        .prepare(
          "INSERT INTO reservations (user_id, court_id, slot_date, start_hour, status, created_at) VALUES (?, ?, ?, ?, 'active', ?)",
        )
        .run(userId, courtId, date, startHour, new Date().toISOString());

      const court = db.prepare('SELECT name FROM courts WHERE id = ?').get(courtId) as {
        name: string;
      };

      return {
        id: Number(result.lastInsertRowid),
        courtId,
        courtName: court.name,
        date,
        startHour,
        startTime: formatHour(startHour),
        endTime: formatEndHour(startHour),
        state: 'future' as ReservationState,
      };
    });
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      throw new HttpError(409, 'SLOT_TAKEN', 'La cancha ya fue reservada en este horario.');
    }
    throw error;
  }
}

const SELECT_RESERVATIONS = `
  SELECT r.id, r.user_id, r.court_id, c.name AS court_name, r.slot_date, r.start_hour, r.status, r.cancelled_at
  FROM reservations r
  JOIN courts c ON c.id = r.court_id
`;

export function listUserReservations(userId: number): {
  upcoming: ReservationDto[];
  history: ReservationDto[];
} {
  const db = getDb();
  const rows = db
    .prepare(`${SELECT_RESERVATIONS} WHERE r.user_id = ? ORDER BY r.slot_date, r.start_hour`)
    .all(userId) as unknown as ReservationRow[];

  const now = getClubNow();
  const upcoming: ReservationDto[] = [];
  const history: ReservationDto[] = [];

  for (const row of rows) {
    const dto = toDto(row, now);
    if (dto.state === 'future') upcoming.push(dto);
    else history.push(dto);
  }

  history.reverse();
  return { upcoming, history };
}

/** Cancela solo reservas futuras del propio usuario (FR-016, FR-018). */
export function cancelReservation(userId: number, reservationId: number): { id: number; state: 'cancelled' } {
  const db = getDb();
  const row = db
    .prepare(`${SELECT_RESERVATIONS} WHERE r.id = ?`)
    .get(reservationId) as ReservationRow | undefined;

  if (!row) {
    throw new HttpError(404, 'NOT_FOUND', 'La reserva no existe.');
  }
  if (row.user_id !== userId) {
    throw new HttpError(403, 'FORBIDDEN', 'No puedes acceder a una reserva de otro usuario.');
  }
  if (deriveState(row) !== 'future') {
    throw new HttpError(400, 'NOT_CANCELLABLE', 'Solo puedes cancelar reservas futuras.');
  }

  db.prepare("UPDATE reservations SET status = 'cancelled', cancelled_at = ? WHERE id = ?").run(
    new Date().toISOString(),
    reservationId,
  );

  return { id: reservationId, state: 'cancelled' };
}
