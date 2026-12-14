import { beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import type { Express } from 'express';
import { createTestApp, createTestDb } from '../helpers';
import type { Db } from '../../src/db';

let app: Express;
let db: Db;

const credentials = { email: 'ana@example.com', password: 'secreto123' };

beforeEach(() => {
  db = createTestDb();
  app = createTestApp();
});

describe('Autenticación (US1)', () => {
  it('registra una cuenta, normaliza el correo y crea la sesión', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ email: ' Ana@Example.com ', password: credentials.password });

    expect(res.status).toBe(201);
    expect(res.body.user).toEqual({ id: 1, email: 'ana@example.com' });

    const cookies = res.headers['set-cookie'] as unknown as string[];
    expect(cookies.some((cookie) => cookie.startsWith('padel_session='))).toBe(true);
    expect(cookies.some((cookie) => cookie.includes('HttpOnly'))).toBe(true);
  });

  it('rechaza un correo duplicado sin distinguir mayúsculas (409)', async () => {
    await request(app).post('/api/auth/register').send(credentials).expect(201);

    const res = await request(app)
      .post('/api/auth/register')
      .send({ email: 'ANA@EXAMPLE.COM', password: credentials.password });

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('EMAIL_TAKEN');
  });

  it('rechaza correos inválidos y contraseñas cortas (400)', async () => {
    const shortPassword = await request(app)
      .post('/api/auth/register')
      .send({ email: 'a@b.com', password: 'corta' });
    expect(shortPassword.status).toBe(400);
    expect(shortPassword.body.error.code).toBe('VALIDATION_ERROR');

    const invalidEmail = await request(app)
      .post('/api/auth/register')
      .send({ email: 'no-es-correo', password: credentials.password });
    expect(invalidEmail.status).toBe(400);
  });

  it('inicia sesión con credenciales correctas (200)', async () => {
    await request(app).post('/api/auth/register').send(credentials).expect(201);

    const res = await request(app).post('/api/auth/login').send(credentials);

    expect(res.status).toBe(200);
    expect(res.body.user).toEqual({ id: 1, email: 'ana@example.com' });
  });

  it('rechaza credenciales incorrectas con mensaje genérico (401)', async () => {
    await request(app).post('/api/auth/register').send(credentials).expect(201);

    const wrongPassword = await request(app)
      .post('/api/auth/login')
      .send({ ...credentials, password: 'incorrecta' });
    expect(wrongPassword.status).toBe(401);
    expect(wrongPassword.body.error.code).toBe('INVALID_CREDENTIALS');
    expect(wrongPassword.body.error.message).toBe('Correo o contraseña incorrectos.');

    const unknownEmail = await request(app)
      .post('/api/auth/login')
      .send({ email: 'nadie@example.com', password: credentials.password });
    expect(unknownEmail.status).toBe(401);
    expect(unknownEmail.body.error.message).toBe(wrongPassword.body.error.message);
  });

  it('mantiene la sesión entre solicitudes y la devuelve en /me', async () => {
    const agent = request.agent(app);
    await agent.post('/api/auth/register').send(credentials).expect(201);

    const me = await agent.get('/api/auth/me');

    expect(me.status).toBe(200);
    expect(me.body.user.email).toBe('ana@example.com');
  });

  it('responde 401 en /me sin sesión', async () => {
    const res = await request(app).get('/api/auth/me');

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHENTICATED');
  });

  it('cierra la sesión (204) y deja de autenticar', async () => {
    const agent = request.agent(app);
    await agent.post('/api/auth/register').send(credentials).expect(201);

    await agent.post('/api/auth/logout').expect(204);

    await agent.get('/api/auth/me').expect(401);
  });

  it('renueva la expiración de la sesión con el uso (7 días deslizantes)', async () => {
    const agent = request.agent(app);
    await agent.post('/api/auth/register').send(credentials).expect(201);

    const row = db.prepare('SELECT token FROM sessions').get() as { token: string };
    const soon = new Date(Date.now() + 60 * 60 * 1000).toISOString();
    db.prepare('UPDATE sessions SET expires_at = ? WHERE token = ?').run(soon, row.token);

    const me = await agent.get('/api/auth/me').expect(200);

    const renewed = db.prepare('SELECT expires_at FROM sessions WHERE token = ?').get(row.token) as {
      expires_at: string;
    };
    const daysLeft = (new Date(renewed.expires_at).getTime() - Date.now()) / (24 * 60 * 60 * 1000);
    expect(daysLeft).toBeGreaterThan(6.9);

    // La cookie del navegador también se renueva al usar la sesión (T047).
    const setCookie = (me.headers['set-cookie'] as unknown as string[]) ?? [];
    expect(setCookie.some((cookie) => cookie.startsWith('padel_session='))).toBe(true);
    expect(setCookie.some((cookie) => cookie.includes('Max-Age=604800'))).toBe(true);
  });

  it('rechaza una sesión expirada (401)', async () => {
    const agent = request.agent(app);
    await agent.post('/api/auth/register').send(credentials).expect(201);

    db.prepare("UPDATE sessions SET expires_at = '2000-01-01T00:00:00.000Z'").run();

    await agent.get('/api/auth/me').expect(401);
  });
});
