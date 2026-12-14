import { Router } from 'express';
import { getDb } from '../db';
import {
  cancelReservation,
  createReservation,
  listUserReservations,
} from '../services/reservationService';
import { HttpError } from '../utils/errors';
import {
  assertCourtExists,
  assertValidCourtId,
  assertValidDate,
  assertValidHour,
} from '../utils/validation';

const router = Router();

router.post('/', (req, res) => {
  const courtId = assertValidCourtId(req.body?.courtId);
  const date = assertValidDate(req.body?.date);
  const startHour = assertValidHour(req.body?.startHour);
  assertCourtExists(getDb(), courtId);

  const reservation = createReservation(req.user!.id, courtId, date, startHour);
  res.status(201).json({ reservation });
});

router.get('/mine', (req, res) => {
  res.json(listUserReservations(req.user!.id));
});

router.post('/:id/cancel', (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    throw new HttpError(404, 'NOT_FOUND', 'La reserva no existe.');
  }
  res.json({ reservation: cancelReservation(req.user!.id, id) });
});

export default router;
