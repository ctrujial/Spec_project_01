import type { NextFunction, Request, Response } from 'express';
import { getValidSession } from '../services/authService';
import { HttpError } from '../utils/errors';

export const SESSION_COOKIE = 'padel_session';

export const SESSION_DURATION_MS = 7 * 24 * 60 * 60 * 1000;

export const SESSION_COOKIE_OPTIONS = {
  httpOnly: true,
  sameSite: 'lax' as const,
  secure: process.env.NODE_ENV === 'production',
  path: '/',
  maxAge: SESSION_DURATION_MS,
};

/** Exige una sesión activa; renueva la expiración deslizante al usarla. */
export function requireAuth(req: Request, res: Response, next: NextFunction): void {
  const token = req.cookies?.[SESSION_COOKIE] as string | undefined;

  if (!token) {
    next(new HttpError(401, 'UNAUTHENTICATED', 'Debes iniciar sesión para continuar.'));
    return;
  }

  const session = getValidSession(token);
  if (!session) {
    next(new HttpError(401, 'UNAUTHENTICATED', 'Tu sesión expiró. Inicia sesión de nuevo.'));
    return;
  }

  req.user = session.user;
  req.sessionToken = token;
  // Renueva también la cookie del navegador: sin esto su maxAge fijo de
  // login dejaba de coincidir con la expiración deslizante del servidor.
  res.cookie(SESSION_COOKIE, token, SESSION_COOKIE_OPTIONS);
  next();
}
