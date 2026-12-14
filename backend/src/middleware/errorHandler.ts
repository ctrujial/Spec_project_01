import type { NextFunction, Request, Response } from 'express';
import { HttpError } from '../utils/errors';

export function notFoundHandler(_req: Request, res: Response): void {
  res.status(404).json({ error: { code: 'NOT_FOUND', message: 'El recurso solicitado no existe.' } });
}

/**
 * Traduce errores internos a respuestas amigables en español, sin stack traces
 * ni detalles técnicos (constitución, manejo de errores).
 */
export function errorHandler(err: unknown, _req: Request, res: Response, next: NextFunction): void {
  if (res.headersSent) {
    next(err);
    return;
  }

  if (err instanceof HttpError) {
    res.status(err.status).json({ error: { code: err.code, message: err.message } });
    return;
  }

  if (err instanceof SyntaxError && 'body' in err) {
    res
      .status(400)
      .json({ error: { code: 'INVALID_JSON', message: 'El cuerpo de la solicitud no es un JSON válido.' } });
    return;
  }

  console.error('Error inesperado:', err);
  res
    .status(500)
    .json({ error: { code: 'INTERNAL_ERROR', message: 'Ocurrió un error inesperado. Intenta de nuevo.' } });
}
