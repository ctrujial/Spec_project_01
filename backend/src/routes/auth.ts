import { Router } from 'express';
import {
  requireAuth,
  SESSION_COOKIE,
  SESSION_COOKIE_OPTIONS as COOKIE_OPTIONS,
} from '../middleware/requireAuth';
import { loginUser, logoutSession, registerUser } from '../services/authService';
import { HttpError } from '../utils/errors';
import { assertValidEmail, assertValidPassword } from '../utils/validation';

const router = Router();

router.post('/register', (req, res) => {
  const email = assertValidEmail(req.body?.email);
  const password = assertValidPassword(req.body?.password);
  const { user, token } = registerUser(email, password);
  res.cookie(SESSION_COOKIE, token, COOKIE_OPTIONS);
  res.status(201).json({ user });
});

router.post('/login', (req, res) => {
  const { email, password } = (req.body ?? {}) as { email?: unknown; password?: unknown };
  if (typeof email !== 'string' || typeof password !== 'string' || !email || !password) {
    throw new HttpError(401, 'INVALID_CREDENTIALS', 'Correo o contraseña incorrectos.');
  }
  const { user, token } = loginUser(email, password);
  res.cookie(SESSION_COOKIE, token, COOKIE_OPTIONS);
  res.json({ user });
});

router.post('/logout', (req, res) => {
  const token = req.cookies?.[SESSION_COOKIE] as string | undefined;
  if (token) logoutSession(token);
  res.clearCookie(SESSION_COOKIE, { ...COOKIE_OPTIONS, maxAge: undefined });
  res.status(204).end();
});

router.get('/me', requireAuth, (req, res) => {
  res.json({ user: req.user });
});

export default router;
