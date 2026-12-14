import { beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import type { Express } from 'express';
import { clubDate, createTestApp, createTestDb, createUserWithSession, insertReservation } from '../helpers';
import type { Db } from '../../src/db';

let app: Express;
let db: Db;
let token: string;
let userId: number;

beforeEach(() => {
  db = createTestDb();
  app = createTestApp();
  ({ token, userId } = createUserWithSession(db, 'ana@example.com'));
});

function withSession(req: request.Test): request.Test {
  return req.set('Cookie', `padel_session=${token}`);
}

function reserve(body: Record<string, unknown>): request.Test {
  return withSession(request(app).post('/api/reservations')).send(body);
}

describe('Creación de reservas (US3)', () => {
  it('crea una reserva (201) y el bloque pasa a reservado', async () => {
    const date = clubDate(2);

    const res = await reserve({ courtId: 1, date, startHour: 14 });

    expect(res.status).toBe(201);
    expect(res.body.reservation).toMatchObject({
      courtId: 1,
      courtName: 'Cancha Laureles',
      date,
      startHour: 14,
      startTime: '14:00',
      endTime: '15:00',
      state: 'future',
    });

    const grid = await withSession(request(app).get(`/api/availability?courtId=1&date=${date}`));
    // Hora 14 → índice 7 en la grilla 07–21.
    expect(grid.body.slots[7].status).toBe('reserved');
  });

  it('rechaza un bloque pasado (400) sin crear la reserva', async () => {
    const res = await reserve({ courtId: 1, date: clubDate(-1), startHour: 10 });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('PAST_SLOT');

    const count = db.prepare('SELECT COUNT(*) AS total FROM reservations').get() as { total: number };
    expect(count.total).toBe(0);
  });

  it('rechaza cancha, fecha y hora inválidas (400)', async () => {
    const date = clubDate(2);

    const court = await reserve({ courtId: 99, date, startHour: 10 });
    expect(court.status).toBe(400);
    expect(court.body.error.code).toBe('INVALID_COURT');

    const badDate = await reserve({ courtId: 1, date: '2026-02-31', startHour: 10 });
    expect(badDate.status).toBe(400);
    expect(badDate.body.error.code).toBe('INVALID_DATE');

    const badHour = await reserve({ courtId: 1, date, startHour: 24 });
    expect(badHour.status).toBe(400);
    expect(badHour.body.error.code).toBe('INVALID_HOUR');

    const fractionalHour = await reserve({ courtId: 1, date, startHour: 10.5 });
    expect(fractionalHour.status).toBe(400);
    expect(fractionalHour.body.error.code).toBe('INVALID_HOUR');
  });

  it('rechaza una segunda reserva futura activa del mismo usuario (400)', async () => {
    const date = clubDate(2);
    await reserve({ courtId: 1, date, startHour: 10 }).expect(201);

    const res = await reserve({ courtId: 1, date, startHour: 12 });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('ACTIVE_RESERVATION_EXISTS');
  });

  it('rechaza horarios fuera de 07:00–22:00 aunque vengan directos a la API (FR-020)', async () => {
    for (const startHour of [22, 6]) {
      const res = await reserve({ courtId: 1, date: clubDate(2), startHour });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('INVALID_HOUR');
    }

    const count = db.prepare('SELECT COUNT(*) AS total FROM reservations').get() as { total: number };
    expect(count.total).toBe(0);
  });

  it('un usuario con reserva en curso puede reservar otro bloque', async () => {
    // Reloj fijo a las 10:30 (America/Bogota): el bloque 10:00–11:00 está en curso.
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.setSystemTime(new Date('2026-01-15T15:30:00.000Z'));
    try {
      insertReservation(db, { userId, courtId: 1, date: '2026-01-15', startHour: 10 });

      const res = await reserve({ courtId: 2, date: '2026-01-17', startHour: 9 });

      expect(res.status).toBe(201);
    } finally {
      vi.useRealTimers();
    }
  });

  it('el bloque de 21:00 termina a las 22:00 del mismo día', async () => {
    const res = await reserve({ courtId: 3, date: clubDate(2), startHour: 21 });

    expect(res.status).toBe(201);
    expect(res.body.reservation).toMatchObject({ startTime: '21:00', endTime: '22:00' });
  });

  it('un bloque cuya reserva fue cancelada se puede reservar de nuevo', async () => {
    const date = clubDate(2);
    insertReservation(db, { userId, courtId: 4, date, startHour: 7, status: 'cancelled' });

    const grid = await withSession(request(app).get(`/api/availability?courtId=4&date=${date}`));
    // Hora 7 → índice 0 en la grilla 07–21.
    expect(grid.body.slots[0].status).toBe('available');

    const res = await reserve({ courtId: 4, date, startHour: 7 });
    expect(res.status).toBe(201);
  });

  it('exige sesión para reservar (401)', async () => {
    const res = await request(app)
      .post('/api/reservations')
      .send({ courtId: 1, date: clubDate(2), startHour: 10 });

    expect(res.status).toBe(401);
  });
});
