import { Router } from 'express';
import { listCourts } from '../services/availabilityService';

const router = Router();

router.get('/', (_req, res) => {
  res.json({ courts: listCourts() });
});

export default router;
