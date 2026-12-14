import cookieParser from 'cookie-parser';
import express from 'express';
import { errorHandler, notFoundHandler } from './middleware/errorHandler';
import { requireAuth } from './middleware/requireAuth';
import authRouter from './routes/auth';
import availabilityRouter from './routes/availability';
import courtsRouter from './routes/courts';
import reservationsRouter from './routes/reservations';

export function createApp(): express.Express {
  const app = express();

  app.use(express.json());
  app.use(cookieParser());

  app.use('/api/auth', authRouter);
  app.use('/api/courts', requireAuth, courtsRouter);
  app.use('/api/availability', requireAuth, availabilityRouter);
  app.use('/api/reservations', requireAuth, reservationsRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
