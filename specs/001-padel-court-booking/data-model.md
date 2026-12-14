# Data Model: Reserva de Canchas de Pádel

**Feature**: `001-padel-court-booking` | **Date**: 2026-12-05

Base de datos: SQLite local (`db/padel.db`), SQL puro con `better-sqlite3`. Fechas de calendario como `TEXT` `YYYY-MM-DD`; instantes de auditoría/sesión como `TEXT` ISO-8601 UTC.

---

## Entidades

### Usuario (`users`)

| Campo | Tipo | Restricciones |
|-------|------|---------------|
| `id` | INTEGER | PK autoincremental |
| `email` | TEXT | NOT NULL, UNIQUE, normalizado `trim().toLowerCase()` |
| `password_hash` | TEXT | NOT NULL (bcrypt, nunca texto plano) |
| `created_at` | TEXT | NOT NULL, ISO-8601 UTC |

**Relaciones**: 1 usuario → N reservas; 1 usuario → N sesiones.

**Reglas de validación** (FR-001, FR-002, edge case de correo):
- Correo con formato válido, único sin distinguir mayúsculas/minúsculas.
- Contraseña mínima de 8 caracteres.
- El inicio de sesión con credenciales incorrectas devuelve un mensaje genérico ("Correo o contraseña incorrectos") sin revelar si el correo existe.

### Sesión (`sessions`)

| Campo | Tipo | Restricciones |
|-------|------|---------------|
| `token` | TEXT | PK (32 bytes aleatorios en hex) |
| `user_id` | INTEGER | NOT NULL, FK → `users(id)` ON DELETE CASCADE |
| `created_at` | TEXT | NOT NULL |
| `last_used_at` | TEXT | NOT NULL |
| `expires_at` | TEXT | NOT NULL (última actividad + 7 días) |

**Reglas** (clarificación de sesión):
- Duración de 7 días renovada con cada uso; termina al cerrar sesión.
- Token en cookie `httpOnly`, `sameSite=lax`, `secure` en producción.
- Sesión expirada o inexistente → HTTP 401.

### Cancha (`courts`)

| Campo | Tipo | Restricciones |
|-------|------|---------------|
| `id` | INTEGER | PK |
| `name` | TEXT | NOT NULL, UNIQUE |

**Datos fijos** (FR-005): exactamente cinco filas, sembradas desde `db/seed.sql`:
1. Cancha Laureles
2. Cancha El Poblado
3. Cancha Belén
4. Cancha Robledo
5. Cancha Envigado

**Reglas**: sin endpoints de creación, edición o eliminación. Cualquier `courtId` fuera del catálogo → HTTP 400 (FR-019).

### Reserva (`reservations`)

| Campo | Tipo | Restricciones |
|-------|------|---------------|
| `id` | INTEGER | PK autoincremental |
| `user_id` | INTEGER | NOT NULL, FK → `users(id)` |
| `court_id` | INTEGER | NOT NULL, FK → `courts(id)` |
| `slot_date` | TEXT | NOT NULL, `YYYY-MM-DD` |
| `start_hour` | INTEGER | NOT NULL, CHECK entre 7 y 21 (ventana 07:00–22:00) |
| `status` | TEXT | NOT NULL, CHECK IN ('active', 'cancelled'), default 'active' |
| `created_at` | TEXT | NOT NULL |
| `cancelled_at` | TEXT | NULL, solo si `status = 'cancelled'` |

**Restricciones de integridad**:
- `CHECK (start_hour BETWEEN 7 AND 21)` — solo la ventana operativa 07:00–22:00 (FR-020); el backend además valida el rango y responde HTTP 400 fuera de él.
- Índice único parcial: `UNIQUE (court_id, slot_date, start_hour) WHERE status = 'active'` → impide doble reserva del mismo bloque (Principio III).
- `CHECK ((status = 'cancelled') = (cancelled_at IS NOT NULL))`.
- El bloque dura exactamente una hora: `start_hour` → `start_hour + 1` (07:00→08:00 … 21:00→22:00, todos dentro del mismo día).

**Relaciones**: N reservas → 1 usuario; N reservas → 1 cancha. Un usuario solo puede ver/cancelar sus propias reservas (FR-004).

## Estados de una reserva (derivados del tiempo, no almacenados)

Sea `inicio` = fecha+hora del bloque y `fin` = inicio + 1 hora, en America/Bogota:

| Estado | Condición | Dónde aparece | ¿Cancelable? |
|--------|-----------|---------------|--------------|
| `future` | `inicio > ahora` y `status = 'active'` | Panel: futuras | Sí |
| `inProgress` | `inicio <= ahora < fin` y `status = 'active'` | Panel: historial | No |
| `past` | `fin <= ahora` y `status = 'active'` | Panel: historial | No |
| `cancelled` | `status = 'cancelled'` | Panel: historial (marcada "Cancelada") | No |

**Transiciones**:
- `active` → `cancelled` solo si el estado derivado es `future` (FR-016, FR-018); se registra `cancelled_at` y el bloque vuelve a estar disponible (FR-017).
- No hay transición de `cancelled` a `active`; para volver a reservar se crea una nueva reserva.

## Reglas de negocio sobre las entidades

| Regla | Requisito | Implementación conceptual |
|-------|-----------|---------------------------|
| Una sola reserva futura activa por usuario | FR-013 | Dentro de la transacción de creación: si existe reserva `active` con `inicio > ahora`, rechazar con HTTP 400 |
| Sin reservas en el pasado | FR-012 | Comparar inicio del bloque con la hora actual del club antes de insertar; HTTP 400 |
| Solo bloques enteros de una hora | FR-011 | `startHour` entero 7–21; no se aceptan rangos ni minutos |
| Ventana operativa 07:00–22:00 | FR-007, FR-020 | Grilla de 15 bloques (inicios 07:00–21:00); backend rechaza con HTTP 400 inicios < 07:00 o ≥ 22:00 y `CHECK` en BD entre 7 y 21 |
| Solo canchas del catálogo | FR-019 | Verificar `court_id` contra `courts`; HTTP 400 |
| Re-validación antes de confirmar | FR-010 | La transacción re-verifica el bloque e inserta atómicamente; colisión → HTTP 409 |
| Propiedad de la reserva | FR-004, SC-008 | Filtrar por `user_id` de la sesión; acceso ajeno → HTTP 403 (o 404 si no se desea revelar existencia) |

## Esqueleto de esquema (referencia, no implementación final)

```sql
CREATE TABLE users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE sessions (
  token TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL,
  last_used_at TEXT NOT NULL,
  expires_at TEXT NOT NULL
);

CREATE TABLE courts (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL UNIQUE
);

CREATE TABLE reservations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id),
  court_id INTEGER NOT NULL REFERENCES courts(id),
  slot_date TEXT NOT NULL,
  start_hour INTEGER NOT NULL CHECK (start_hour BETWEEN 7 AND 21),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'cancelled')),
  created_at TEXT NOT NULL,
  cancelled_at TEXT,
  CHECK ((status = 'cancelled') = (cancelled_at IS NOT NULL))
);

CREATE UNIQUE INDEX ux_reservations_active_slot
  ON reservations (court_id, slot_date, start_hour)
  WHERE status = 'active';
```

## Disponibilidad (vista derivada)

Para una cancha y fecha, la grilla contiene exactamente 15 entradas (horas 7 a 21; 07:00–22:00). Los horarios de 22:00 a 07:00 no aparecen en las opciones (FR-007). Estado de cada bloque, con precedencia:

1. `reserved`: existe reserva `active` para esa cancha, fecha y hora.
2. `past`: el inicio del bloque ya ocurrió (no reservable).
3. `available`: en otro caso.

Una fecha futura sin reservas muestra 15 bloques `available`; una fecha pasada muestra bloques `past` (o `reserved` si hubiera reservas históricas activas no canceladas).
