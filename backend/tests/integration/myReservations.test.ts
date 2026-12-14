import { beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import type { Express } from 'express';
import {
  clubDate,
  createTestApp,
  createTestDb,
  createUserWithSession,
  insertReservation,
} from '../helpers';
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

describe('Panel y cancelación de reservas (US4)', () => {
  it('agrupa futuras en upcoming y pasadas, en curso y canceladas en history', async () => {
    // Reloj fijo a las 10:30 (America/Bogota) para un bloque en curso dentro de ventana.
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.setSystemTime(new Date('2026-01-15T15:30:00.000Z'));
    try {
      const future = '2026-01-18';
      insertReservation(db, { userId, courtId: 1, date: future, startHour: 10 });
      insertReservation(db, { userId, courtId: 2, date: '2026-01-12', startHour: 10 });
      insertReservation(db, { userId, courtId: 3, date: '2026-01-15', startHour: 10 });
      insertReservation(db, { userId, courtId: 4, date: future, startHour: 12, status: 'cancelled' });

      const res = await withSession(request(app).get('/api/reservations/mine'));

      expect(res.status).toBe(200);
      expect(res.body.upcoming).toHaveLength(1);
      expect(res.body.upcoming[0]).toMatchObject({
        courtName: 'Cancha Laureles',
        date: future,
        startHour: 10,
        startTime: '10:00',
        endTime: '11:00',
        state: 'future',
      });
      expect(res.body.history.map((item: { state: string }) => item.state).sort()).toEqual([
        'cancelled',
        'inProgress',
        'past',
      ]);
    } finally {
      vi.useRealTimers();
    }
  });

  it('exige sesión para ver el panel (401)', async () => {
    await request(app).get('/api/reservations/mine').expect(401);
  });

  it('cancela una reserva futura (200): pasa al historial y el bloque queda disponible', async () => {
    const future = clubDate(3);
    const id = insertReservation(db, { userId, courtId: 1, date: future, startHour: 15 });

    const res = await withSession(request(app).post(`/api/reservations/${id}/cancel`));

    expect(res.status).toBe(200);
    expect(res.body.reservation).toEqual({ id, state: 'cancelled' });

    const panel = await withSession(request(app).get('/api/reservations/mine'));
    expect(panel.body.upcoming).toHaveLength(0);
    expect(panel.body.history[0]).toMatchObject({ id, state: 'cancelled' });

    const grid = await withSession(request(app).get(`/api/availability?courtId=1&date=${future}`));
    // Hora 15 → índice 8 en la grilla 07–21.
    expect(grid.body.slots[8].status).toBe('available');
  });

  it('rechaza cancelar una reserva pasada o en curso (400)', async () => {
    // Reloj fijo a las 10:30 (America/Bogota): 10:00–11:00 hoy está en curso.
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.setSystemTime(new Date('2026-01-15T15:30:00.000Z'));
    try {
      const pastId = insertReservation(db, {
        userId,
        courtId: 1,
        date: '2026-01-13',
        startHour: 8,
      });
      const inProgressId = insertReservation(db, {
        userId,
        courtId: 2,
        date: '2026-01-15',
        startHour: 10,
      });

      const past = await withSession(request(app).post(`/api/reservations/${pastId}/cancel`));
      expect(past.status).toBe(400);
      expect(past.body.error.code).toBe('NOT_CANCELLABLE');

      const inProgress = await withSession(
        request(app).post(`/api/reservations/${inProgressId}/cancel`),
      );
      expect(inProgress.status).toBe(400);
      expect(inProgress.body.error.code).toBe('NOT_CANCELLABLE');
    } finally {
      vi.useRealTimers();
    }
  });

  it("rechaza cancelar la reserva de otro usuario (403)", async () => {
    const other = createUserWithSession(db, 'otro@example.com');
    const id = insertReservation(db, {
      userId: other.userId,
      courtId: 1,
      date: clubDate(3),
      startHour: 9,
    });

    const res = await withSession(request(app).post(`/api/reservations/${id}/cancel`));

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });

  it('responde 404 si la reserva no existe', async () => {
    const res = await withSession(request(app).post('/api/reservations/9999/cancel'));

    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });
});
