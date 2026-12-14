import { Router } from 'express';
import { getDb } from '../db';
import { getAvailability } from '../services/availabilityService';
import { assertCourtExists, assertValidCourtId, assertValidDate } from '../utils/validation';

const router = Router();

router.get('/', (req, res) => {
  const courtId = assertValidCourtId(req.query.courtId);
  const date = assertValidDate(req.query.date);
  const court = assertCourtExists(getDb(), courtId);
  res.json(getAvailability(court, date));
});

export default router;
