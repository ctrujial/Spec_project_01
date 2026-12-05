# Implementation Plan: Reserva de Canchas de Pádel

**Branch**: `001-padel-court-booking` | **Date**: 2026-12-05 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/001-padel-court-booking/spec.md`

## Summary

Aplicación web de reservas de canchas de pádel con autenticación de usuarios, exploración de disponibilidad por cancha y fecha (24 bloques horarios), creación de reservas con prevención atómica de colisiones, regla de una sola reserva futura activa por usuario y panel de gestión de reservas propias (futuras, en curso, pasadas y canceladas).

Enfoque técnico: frontend React + Tailwind CSS, backend Node.js + Express y base de datos SQLite local (`padel.db`) mediante `better-sqlite3`, todo en TypeScript y con la estructura plana `/frontend`, `/backend`, `/db` que exige la constitución. La integridad de las reservas se garantiza en la base de datos con transacciones `BEGIN IMMEDIATE` y un índice único parcial sobre el bloque activo, mapeando la colisión a HTTP 409.

## Technical Context

**Language/Version**: TypeScript 5.x; Node.js 20 LTS; React 18

**Primary Dependencies**: Backend: Express 4, `better-sqlite3`, `bcryptjs`, `cookie-parser`. Frontend: React 18, React Router, Tailwind CSS. Tooling: Vite, `tsx`, `concurrently`, npm workspaces.

**Storage**: SQLite local en `db/padel.db` con `better-sqlite3`; esquema y datos semilla en `/db` (`schema.sql`, `seed.sql`). Sin ORM.

**Testing**: Vitest + Supertest para integración de API; Vitest + React Testing Library + jsdom para componentes; prueba de concurrencia con 50 solicitudes simultáneas.

**Target Platform**: Servidor Node.js y navegador web moderno.

**Project Type**: Web application (frontend + backend + base de datos).

**Performance Goals**: Grilla de disponibilidad servida en menos de 2 s (SC-002); 50 intentos simultáneos sobre el mismo bloque producen exactamente 1 reserva (SC-003).

**Constraints**: Estructura plana `/frontend`, `/backend`, `/db`; códigos HTTP semánticos (400, 401, 409); sin ORMs pesados; zona horaria America/Bogota; bloques enteros de una hora (00:00–23:00); sesión persistente de 7 días renovada con el uso; sin exponer errores crudos al usuario.

**Scale/Scope**: Un club, cinco canchas fijas, 24 bloques por cancha y día; base de usuarios pequeña.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principio / Regla | Cumplimiento en el plan | Estado |
|-------------------|-------------------------|--------|
| I. Catálogo Cerrado de Canchas | Tabla `courts` sembrada con exactamente 5 canchas, sin endpoints de escritura; cancha desconocida → HTTP 400 | PASS |
| II. Bloques de Tiempo en Formato 24 Horas | `startHour` entero 0–23; validación de rango, hora entera y fecha `YYYY-MM-DD`; inválidos → HTTP 400 | PASS |
| III. Prevención de Colisiones (NON-NEGOTIABLE) | Transacción `BEGIN IMMEDIATE` + índice único parcial `(court_id, slot_date, start_hour) WHERE status='active'`; colisión → HTTP 409 con mensaje amigable | PASS |
| IV. Autenticación Obligatoria | Middleware de sesión en todas las rutas de canchas/disponibilidad/reservas; sin sesión → HTTP 401 y redirección en frontend | PASS |
| V. Estructura Plana y Simplicidad | Carpetas `/frontend`, `/backend`, `/db`; componentes funcionales con Hooks; sin Clean Architecture ni ORM; solo lo documentado en `spec.md` | PASS |
| Stack Tecnológico | React + Tailwind, Node.js + Express, SQLite con `better-sqlite3`, TypeScript en todo el stack | PASS |
| Estilo y Manejo de Errores | Errores centralizados en middleware, mensajes amigables en español, 400/401/409 semánticos, sin stack traces al usuario | PASS |
| Alcance (Naturaleza del Proyecto) | Solo autenticación y gestión de reservas; sin pagos, perfiles complejos ni administración de canchas | PASS |

**Resultado**: sin violaciones. No se requiere justificación en Complexity Tracking.

## Project Structure

### Documentation (this feature)

```text
specs/001-padel-court-booking/
├── plan.md              # This file (/speckit.plan command output)
├── research.md          # Phase 0 output (/speckit.plan command)
├── data-model.md        # Phase 1 output (/speckit.plan command)
├── quickstart.md        # Phase 1 output (/speckit.plan command)
├── contracts/           # Phase 1 output (/speckit.plan command)
│   └── api.md
├── checklists/
│   └── requirements.md
└── spec.md
```

### Source Code (repository root)

```text
frontend/
├── src/
│   ├── api/                 # Cliente HTTP (fetch) y tipos compartidos de la API
│   ├── components/          # Componentes funcionales (CourtSelector, Calendar, SlotGrid, ReservationCard, ConfirmDialog, Navbar, ProtectedRoute)
│   ├── hooks/               # Hooks de sesión, disponibilidad y reservas
│   ├── pages/               # LoginPage, RegisterPage, AvailabilityPage, MyReservationsPage
│   ├── utils/               # Utilidades de fecha/calendario
│   ├── App.tsx
│   ├── main.tsx
│   └── index.css
├── tests/                   # Pruebas de componentes y flujos con React Testing Library
├── index.html
├── tailwind.config.js
├── vite.config.ts
├── tsconfig.json
└── package.json

backend/
├── src/
│   ├── middleware/          # requireAuth, manejador central de errores
│   ├── routes/              # auth, courts, availability, reservations
│   ├── services/            # authService, availabilityService, reservationService
│   ├── utils/               # tiempo (America/Bogota), validación, errores HTTP
│   ├── app.ts               # Configuración de Express
│   ├── db.ts                # Conexión better-sqlite3
│   └── index.ts             # Punto de entrada
├── tests/
│   ├── integration/         # API con Supertest (auth, disponibilidad, reservas, concurrencia)
│   └── unit/                # Validación de tiempo y reglas de negocio
├── tsconfig.json
└── package.json

db/
├── schema.sql               # Tablas, restricciones e índices únicos parciales
├── seed.sql                 # Las cinco canchas fijas
└── padel.db                 # Generado localmente (ignorado por git)

package.json                 # Workspaces y scripts raíz (dev, test, db:setup)
```

**Structure Decision**: Aplicación web con backend y frontend separados más una carpeta de base de datos, respetando la estructura plana obligatoria `/frontend`, `/backend` y `/db` de la constitución. Sin capas adicionales ni patrones de sobreingeniería.

## Complexity Tracking

> **Fill ONLY if Constitution Check has violations that must be justified**

| Violation | Why Needed | Simpler Alternative Rejected Because |
|-----------|------------|-------------------------------------|
| Ninguna | — | — |
