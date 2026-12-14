# API Contracts: Reserva de Canchas de Pádel

**Feature**: `001-padel-court-booking` | **Date**: 2026-12-05

Interfaz REST expuesta por el backend Express al frontend React. Base: `/api`. Cuerpo y respuesta en JSON (`Content-Type: application/json`). Autenticación por cookie de sesión (`padel_session`), enviada con `credentials: 'include'`.

---

## Convenciones

### Formato de error

```json
{
  "error": {
    "code": "SLOT_TAKEN",
    "message": "La cancha ya fue reservada en este horario."
  }
}
```

- `message` siempre en español, amigable, sin detalles técnicos ni stack traces.
- Códigos HTTP usados: `400` (petición inválida), `401` (no autenticado/sesión expirada), `403` (sin permiso sobre el recurso), `404` (recurso inexistente), `409` (conflicto de reserva o cancelación no permitida).

### Tipos compartidos

```ts
type User = { id: number; email: string };
type Court = { id: number; name: string };
type SlotStatus = 'available' | 'reserved' | 'past';
type ReservationState = 'future' | 'inProgress' | 'past' | 'cancelled';
type Reservation = {
  id: number;
  courtId: number;
  courtName: string;
  date: string;        // YYYY-MM-DD
  startHour: number;   // 7..21 (ventana operativa 07:00–22:00)
  startTime: string;   // "HH:00"
  endTime: string;     // "HH:00" (21:00 → "22:00")
  state: ReservationState;
};
```

---

## Autenticación

### `POST /api/auth/register`

Crea una cuenta y deja la sesión iniciada (cookie `Set-Cookie`).

**Body**: `{ "email": "user@example.com", "password": "secreto123" }`

**Respuestas**:
- `201 Created` → `{ "user": { "id": 1, "email": "user@example.com" } }`
- `400` → correo inválido o contraseña con menos de 8 caracteres (`VALIDATION_ERROR`)
- `409` → el correo ya está registrado (`EMAIL_TAKEN`)

### `POST /api/auth/login`

**Body**: `{ "email": "user@example.com", "password": "secreto123" }`

**Respuestas**:
- `200 OK` → `{ "user": { "id": 1, "email": "user@example.com" } }`
- `401` → credenciales incorrectas (`INVALID_CREDENTIALS`, mensaje genérico sin revelar si el correo existe)

### `POST /api/auth/logout`

Elimina la sesión y limpia la cookie.

- `204 No Content`

### `GET /api/auth/me`

Devuelve la sesión actual.

- `200 OK` → `{ "user": { "id": 1, "email": "user@example.com" } }`
- `401` → sin sesión o sesión expirada (`UNAUTHENTICATED`)

---

## Canchas y disponibilidad *(requieren sesión)*

### `GET /api/courts`

- `200 OK` → `{ "courts": [ { "id": 1, "name": "Cancha Laureles" }, ... 5 canchas ] }`
- `401` → sin sesión

### `GET /api/availability?courtId=1&date=2026-12-10`

Devuelve la grilla de 15 bloques de una hora (07:00–22:00) para la cancha y fecha indicadas. No se incluyen bloques de 22:00 a 07:00.

**Respuestas**:
- `200 OK`:

```json
{
  "court": { "id": 1, "name": "Cancha Laureles" },
  "date": "2026-12-10",
  "slots": [
    { "startHour": 7, "startTime": "07:00", "endTime": "08:00", "status": "available" },
    { "startHour": 8, "startTime": "08:00", "endTime": "09:00", "status": "reserved" },
    { "startHour": 9, "startTime": "09:00", "endTime": "10:00", "status": "past" }
  ]
}
```

- `400` → `courtId` fuera del catálogo, fecha con formato inválido (`INVALID_COURT`, `INVALID_DATE`)
- `401` → sin sesión

**Reglas**: `slots` siempre contiene exactamente 15 elementos (horas 7–21; el último es 21:00–22:00). Nunca se devuelven bloques con inicio ≥ 22:00 ni < 07:00 (FR-007). Precedencia del estado: `reserved` > `past` > `available`.

---

## Reservas *(requieren sesión)*

### `POST /api/reservations`

Crea una reserva sobre un bloque de una hora. El backend re-valida disponibilidad, ventana operativa 07:00–22:00 (FR-020), hora futura y regla de reserva única dentro de una transacción atómica.

**Body**: `{ "courtId": 1, "date": "2026-12-10", "startHour": 14 }`

**Respuestas**:
- `201 Created` → `{ "reservation": { "id": 7, "courtId": 1, "courtName": "Cancha Laureles", "date": "2026-12-10", "startHour": 14, "startTime": "14:00", "endTime": "15:00", "state": "future" } }`
- `400` → cancha inválida, fecha/hora inválida, horario fuera de 07:00–22:00 (inicio < 07:00 o ≥ 22:00), bloque pasado o usuario con reserva futura activa (`INVALID_COURT`, `INVALID_DATE`, `INVALID_HOUR`, `PAST_SLOT`, `ACTIVE_RESERVATION_EXISTS`)
- `401` → sin sesión
- `409` → el bloque ya fue reservado (`SLOT_TAKEN`, "La cancha ya fue reservada en este horario.")

### `GET /api/reservations/mine`

Panel del usuario autenticado con sus reservas agrupadas.

**Respuesta `200 OK`**:

```json
{
  "upcoming": [ { "id": 7, "courtName": "Cancha Laureles", "date": "2026-12-10", "startTime": "14:00", "endTime": "15:00", "state": "future" } ],
  "history": [
    { "id": 4, "courtName": "Cancha Belén", "date": "2026-12-01", "startTime": "09:00", "endTime": "10:00", "state": "past" },
    { "id": 3, "courtName": "Cancha Envigado", "date": "2026-12-02", "startTime": "18:00", "endTime": "19:00", "state": "cancelled" }
  ]
}
```

- `upcoming`: reservas `active` en estado `future`.
- `history`: reservas `past`, `inProgress` y `cancelled`, cada una con su `state`.
- `401` → sin sesión

### `POST /api/reservations/:id/cancel`

Cancela una reserva futura propia.

**Respuestas**:
- `200 OK` → `{ "reservation": { "id": 7, "state": "cancelled" } }`
- `400` → la reserva ya comenzó o es pasada (`NOT_CANCELLABLE`)
- `401` → sin sesión
- `403` → la reserva pertenece a otro usuario (`FORBIDDEN`)
- `404` → la reserva no existe (`NOT_FOUND`)

---

## Matriz de trazabilidad (requisitos → endpoints)

| Requisito | Endpoint(s) |
|-----------|-------------|
| FR-001, FR-002 | `POST /api/auth/register`, `POST /api/auth/login` |
| FR-003, FR-004 | Middleware de sesión + `GET /api/reservations/mine`, `POST /api/reservations/:id/cancel` |
| FR-005, FR-019 | `GET /api/courts`, `GET /api/availability`, `POST /api/reservations` |
| FR-006, FR-007, FR-008 | `GET /api/availability` |
| FR-009, FR-010, FR-011, FR-012, FR-013, FR-020 | `POST /api/reservations` |
| FR-014, FR-015 | `GET /api/reservations/mine` |
| FR-016, FR-017, FR-018 | `POST /api/reservations/:id/cancel` |
