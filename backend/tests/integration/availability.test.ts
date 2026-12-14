import { beforeEach, describe, expect, it } from 'vitest';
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

describe('Canchas y disponibilidad (US2)', () => {
  it('exige sesión para consultar canchas y disponibilidad (401)', async () => {
    const courts = await request(app).get('/api/courts');
    expect(courts.status).toBe(401);
    expect(courts.body.error.code).toBe('UNAUTHENTICATED');

    const availability = await request(app).get(`/api/availability?courtId=1&date=${clubDate(3)}`);
    expect(availability.status).toBe(401);
  });

  it('lista exactamente las cinco canchas fijas', async () => {
    const res = await withSession(request(app).get('/api/courts'));

    expect(res.status).toBe(200);
    expect(res.body.courts).toHaveLength(5);
    expect(res.body.courts.map((court: { name: string }) => court.name)).toEqual([
      'Cancha Laureles',
      'Cancha El Poblado',
      'Cancha Belén',
      'Cancha Robledo',
      'Cancha Envigado',
    ]);
  });

  it('devuelve exactamente 15 bloques de una hora (07:00–22:00)', async () => {
    const res = await withSession(request(app).get(`/api/availability?courtId=1&date=${clubDate(3)}`));

    expect(res.status).toBe(200);
    expect(res.body.slots).toHaveLength(15);
    expect(res.body.slots.map((slot: { startHour: number }) => slot.startHour)).toEqual(
      Array.from({ length: 15 }, (_, index) => 7 + index),
    );
    expect(res.body.slots[0]).toMatchObject({ startTime: '07:00', endTime: '08:00' });
    expect(res.body.slots[14]).toMatchObject({ startTime: '21:00', endTime: '22:00' });
    expect(res.body.court.name).toBe('Cancha Laureles');
    expect(res.body.date).toBe(clubDate(3));
  });

  it('rechaza canchas fuera del catálogo y fechas inválidas (400)', async () => {
    const invalidCourt = await withSession(
      request(app).get(`/api/availability?courtId=99&date=${clubDate(3)}`),
    );
    expect(invalidCourt.status).toBe(400);
    expect(invalidCourt.body.error.code).toBe('INVALID_COURT');

    const invalidDate = await withSession(
      request(app).get('/api/availability?courtId=1&date=2026-13-40'),
    );
    expect(invalidDate.status).toBe(400);
    expect(invalidDate.body.error.code).toBe('INVALID_DATE');
  });

  it('aplica la precedencia reserved > past > available', async () => {
    const future = clubDate(5);
    insertReservation(db, { userId, courtId: 1, date: future, startHour: 10 });

    const futureGrid = await withSession(
      request(app).get(`/api/availability?courtId=1&date=${future}`),
    );
    // Índices de la grilla 07–21: hora 10 → [3], hora 9 → [2].
    expect(futureGrid.body.slots[3].status).toBe('reserved');
    expect(futureGrid.body.slots[2].status).toBe('available');

    const past = clubDate(-2);
    insertReservation(db, { userId, courtId: 1, date: past, startHour: 7 });

    const pastGrid = await withSession(request(app).get(`/api/availability?courtId=1&date=${past}`));
    expect(pastGrid.body.slots[0].status).toBe('reserved');
    expect(pastGrid.body.slots[1].status).toBe('past');
  });

  it('un bloque cancelado vuelve a estar disponible', async () => {
    const future = clubDate(5);
    insertReservation(db, { userId, courtId: 2, date: future, startHour: 8, status: 'cancelled' });

    const res = await withSession(request(app).get(`/api/availability?courtId=2&date=${future}`));
    // Hora 8 → índice 1 en la grilla 07–21.
    expect(res.body.slots[1].status).toBe('available');
  });
});
