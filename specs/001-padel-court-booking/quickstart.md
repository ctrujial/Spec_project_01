# Quickstart: Reserva de Canchas de Pádel

**Feature**: `001-padel-court-booking` | **Date**: 2026-12-05

Guía de validación end-to-end de la feature. Los detalles de modelo y contratos viven en [data-model.md](./data-model.md) y [contracts/api.md](./contracts/api.md); este documento no duplica su contenido.

---

## Prerrequisitos

- Node.js >= 22.5 y npm (el backend usa `node:sqlite`; ver T048 en tasks.md).
- Windows, macOS o Linux.
- Puerto libre para el backend (por defecto `3001`) y para Vite (por defecto `5173`).

## Instalación y arranque

```bash
# Desde la raíz del repositorio
npm install            # instala los workspaces frontend y backend

npm run db:setup       # crea db/padel.db con el esquema y siembra las 5 canchas

npm run dev            # backend Express + frontend Vite en paralelo
```

- Frontend: http://localhost:5173 (proxy `/api` → backend).
- Backend: http://localhost:3001/api.
- La base de datos local es `db/padel.db` (ignorada por git).

### Comandos de prueba

```bash
npm test               # Vitest en backend y frontend
npm run test --workspace backend    # solo API (Supertest)
npm run test --workspace frontend   # solo componentes (React Testing Library)
```

---

## Escenarios de validación

### V1 — Autenticación (User Story 1)

1. Abre http://localhost:5173 → la raíz redirige a `/login` sin sesión.
2. Regístrate con `ana@example.com` / `secreto123` → quedas autenticada y ves la exploración.
3. Cierra sesión, vuelve a entrar con las mismas credenciales → acceso correcto.
4. Intenta iniciar sesión con contraseña errónea → mensaje genérico, sin indicar si el correo existe.
5. Intenta registrar de nuevo `ANA@example.com` → rechazo por correo duplicado (normalización).

**Resultado esperado**: la sesión persiste al recargar, dura 7 días deslizantes y termina al cerrar sesión. Sin sesión no se puede ver la disponibilidad completa ni reservar.

### V2 — Disponibilidad (User Story 2)

1. Autenticado, selecciona una cancha (deben aparecer exactamente 5) y una fecha futura.
2. Observa la grilla: exactamente 15 bloques, con inicio de 07:00 a 21:00 (07:00–22:00 en total), cada uno "Disponible" o "Reservado". No debe aparecer ningún bloque de 22:00 a 07:00.
3. Selecciona una fecha pasada → los bloques transcurridos no son reservables.

**Resultado esperado**: grilla completa y coherente; una fecha futura sin reservas muestra 15 bloques disponibles. La respuesta debe llegar en menos de 2 s (SC-002).

### V3 — Creación de reserva y colisión (User Story 3)

1. Reserva un bloque disponible → la reserva se confirma y el bloque pasa a "Reservado".
2. Abre dos navegadores (o dos sesiones) y confirma el mismo bloque simultáneamente → solo una reserva se crea; la otra recibe "La cancha ya fue reservada en este horario" (HTTP 409).
3. Intenta reservar un bloque pasado → rechazo con mensaje claro (HTTP 400).
4. Crea una segunda reserva futura con el mismo usuario → rechazo indicando que debe cancelar o consumir la actual.
5. Reserva el último bloque, 21:00 → el fin mostrado es 22:00 del mismo día y no se ofrece ningún bloque con inicio a las 22:00.
6. Fuera de la UI, envía `POST /api/reservations` con `startHour` 22 (o 6) → el backend responde HTTP 400 y no se crea ninguna reserva (FR-020 / SC-009).

**Prueba automatizada de concurrencia** (SC-003): la suite de integración dispara 50 `POST /api/reservations` simultáneos sobre el mismo bloque y espera exactamente 1 respuesta `201` y 49 respuestas `409`.

### V4 — Gestión de reservas (User Story 4)

1. En el panel, verifica las reservas futuras con cancha, fecha y hora.
2. Cancela una reserva futura propia (con confirmación) → desaparece de futuras, el bloque vuelve a "Disponible" y aparece en el historial como "Cancelada".
3. Una reserva pasada o en curso no ofrece la acción de cancelar.
4. Con una segunda cuenta, intenta cancelar la reserva de otra persona → acceso denegado (HTTP 403).

### V5 — Casos límite

- Todos los bloques de una fecha reservados → los 15 aparecen "Reservados".
- Solicitud directa a la API con horario de 22:00–23:00 o 06:00–07:00 → HTTP 400, sin crear reserva.
- Sesión eliminada mientras se confirma → no se crea la reserva y se pide iniciar sesión.
- `courtId` fuera del catálogo → HTTP 400.
- Correo con mayúsculas/minúsculas distintas → tratado como duplicado.

---

## Criterios de aceptación

| Criterio | Cómo se valida |
|----------|----------------|
| SC-001 / SC-004 / SC-005 | Registro, login y reserva completados en pocos pasos sin asistencia |
| SC-002 | Tiempo de respuesta de `GET /api/availability` < 2 s |
| SC-003 | Prueba de concurrencia: 50 simultáneos → 1 × 201 y 49 × 409 |
| SC-006 | Cancelación de una reserva futura en pocos clics |
| SC-007 | 100% de reservas en fechas/horas pasadas rechazadas |
| SC-008 | 100% de accesos a reservas ajenas denegados |
| SC-009 | 100% de intentos fuera de 07:00–22:00 (incluidos contra el backend) rechazados con HTTP 400 |
