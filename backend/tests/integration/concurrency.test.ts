import { beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import type { Express } from 'express';
import { clubDate, createTestApp, createTestDb, createUserWithSession } from '../helpers';
import type { Db } from '../../src/db';

let app: Express;
let db: Db;

beforeEach(() => {
  db = createTestDb();
  app = createTestApp();
});

describe('Concurrencia de reservas (SC-003)', () => {
  it('50 intentos simultáneos sobre el mismo bloque producen exactamente 1 reserva', async () => {
    const date = clubDate(3);
    const users = Array.from({ length: 50 }, (_, index) =>
      createUserWithSession(db, `jugador${index}@example.com`),
    );

    const responses = await Promise.all(
      users.map(({ token }) =>
        request(app)
          .post('/api/reservations')
          .set('Cookie', `padel_session=${token}`)
          .send({ courtId: 2, date, startHour: 18 }),
      ),
    );

    const created = responses.filter((response) => response.status === 201);
    const conflicts = responses.filter((response) => response.status === 409);

    expect(created).toHaveLength(1);
    expect(conflicts).toHaveLength(49);
    conflicts.forEach((response) => {
      expect(response.body.error.code).toBe('SLOT_TAKEN');
    });

    const count = db
      .prepare("SELECT COUNT(*) AS total FROM reservations WHERE status = 'active'")
      .get() as { total: number };
    expect(count.total).toBe(1);
  });
});
