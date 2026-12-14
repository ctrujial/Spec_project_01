---

description: "Task list for feature implementation"
---

# Tasks: Reserva de Canchas de Pádel

**Input**: Design documents from `/specs/001-padel-court-booking/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/api.md, quickstart.md

**Tests**: Included because plan.md and research.md define a Vitest + Supertest + React Testing Library strategy, and SC-003 requires an automated concurrency test.

**Organization**: Tasks are grouped by user story to enable independent implementation and testing of each story.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (US1, US2, US3, US4)
- Exact file paths are included in every task

## Path Conventions

Web application with flat structure: `frontend/`, `backend/` and `db/` at repository root (per plan.md and the constitution).

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Project initialization and workspace structure

- [X] T001 Create the root workspace configuration in `package.json` with npm workspaces (`frontend`, `backend`) and scripts `dev` (concurrently), `build`, `test` and `db:setup`
- [X] T002 Create the backend workspace scaffold in `backend/package.json` and `backend/tsconfig.json` with Express, better-sqlite3, bcryptjs, cookie-parser, tsx, Vitest, Supertest and their TypeScript types
- [X] T003 [P] Create the frontend workspace scaffold in `frontend/package.json`, `frontend/tsconfig.json`, `frontend/vite.config.ts` (proxy `/api` → `http://localhost:3001`), `frontend/tailwind.config.js`, `frontend/postcss.config.js` and `frontend/index.html`, with React, React Router, Tailwind, Vitest, jsdom and React Testing Library dependencies
- [X] T004 [P] Create `.gitignore` covering `node_modules/`, `dist/`, `db/padel.db` and SQLite WAL files (`db/padel.db-wal`, `db/padel.db-shm`)

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Database schema, shared backend utilities, app wiring and test harness needed by every story

**⚠️ CRITICAL**: No user story work can begin until this phase is complete

- [X] T005 Create `db/schema.sql` with the `users`, `sessions`, `courts` and `reservations` tables plus the partial unique index `ux_reservations_active_slot`, encoding every constrained field defined in `data-model.md` for `Usuario.id`, `Usuario.email`, `Usuario.password_hash`, `Usuario.created_at`, `Sesión.token`, `Sesión.user_id`, `Sesión.created_at`, `Sesión.last_used_at`, `Sesión.expires_at`, `Cancha.id`, `Cancha.name`, `Reserva.id`, `Reserva.user_id`, `Reserva.court_id`, `Reserva.slot_date`, `Reserva.start_hour`, `Reserva.status`, `Reserva.created_at` and `Reserva.cancelled_at`
- [X] T006 [P] Create `db/seed.sql` with exactly the five courts listed in `data-model.md` (Cancha Laureles, Cancha El Poblado, Cancha Belén, Cancha Robledo, Cancha Envigado), satisfying `Cancha.name`
- [X] T007 Implement `backend/src/setupDb.ts` and the `db:setup` scripts (backend script plus root delegation) that create `db/padel.db` by applying `db/schema.sql` and `db/seed.sql`
- [X] T008 Implement `backend/src/db.ts` with a better-sqlite3 connection using `PRAGMA journal_mode = WAL`, `PRAGMA foreign_keys = ON` and a busy timeout, as decided in research.md §7
- [X] T009 [P] Implement `backend/src/utils/errors.ts` with the `HttpError` class (`status`, `code`, `message`) and the uniform error shape `{ error: { code, message } }` from `contracts/api.md`
- [X] T010 [P] Implement `backend/src/utils/validation.ts`: court belongs to the catalog, date is a valid `YYYY-MM-DD`, `startHour` per `data-model.md Reserva.start_hour` (adds FR-020 backend rejection with HTTP 400 when `startHour` < 7 or ≥ 22), email format is valid, password length ≥ 8
- [X] T011 [P] Implement `backend/src/utils/time.ts` for America/Bogota wall-clock comparison: block start/end instant, `past`/`inProgress`/`future` state and the last block 21:00 → 22:00 same-day boundary (no 22:00+ blocks), per research.md §3 and §13
- [X] T012 Implement the central error middleware in `backend/src/middleware/errorHandler.ts` translating `HttpError` and SQLite errors into friendly Spanish messages without stack traces
- [X] T013 Implement `backend/src/app.ts` and `backend/src/index.ts` wiring Express, JSON body parsing, `cookie-parser`, route mounting and the central error handler
- [X] T014 Configure Vitest in both workspaces and create `backend/tests/helpers.ts` that builds an isolated test database, seeds the five courts, creates the app instance and exposes a Supertest agent
- [X] T015 [P] Create the frontend base: `frontend/src/main.tsx`, `frontend/src/index.css` (Tailwind directives), `frontend/src/api/client.ts` (fetch with `credentials: 'include'`) and `frontend/src/api/types.ts` mirroring the shared types in `contracts/api.md`

**Checkpoint**: Foundation ready — user story implementation can now begin

---

## Phase 3: User Story 1 - Autenticación de Usuarios (Priority: P1) 🎯 MVP

**Goal**: Register, log in, keep a 7-day sliding session and log out, protecting booking flows from unauthenticated access.

**Independent Test**: Register a new account, log in, verify the authenticated state persists across reloads; log out and verify access is lost. Duplicate emails (any casing) are rejected and wrong credentials return a generic message.

### Tests for User Story 1 (write first, ensure they FAIL) ⚠️

- [X] T016 [P] [US1] Integration tests for auth endpoints in `backend/tests/integration/auth.test.ts`: register 201, duplicate email 409 (case-insensitive), login 200 / generic 401, `GET /me` 200 and 401, logout 204, 7-day sliding expiration
- [X] T017 [P] [US1] Component tests for auth flows in `frontend/tests/LoginPage.test.tsx` and `frontend/tests/RegisterPage.test.tsx`: validation messages, generic credential error and redirect when already authenticated

### Implementation for User Story 1

- [X] T018 [P] [US1] Implement `backend/src/services/authService.ts`: register with normalized email and bcrypt hash (see `Usuario.email` and `Usuario.password_hash` in `data-model.md`), login, session creation with a 32-byte hex token (`Sesión.token`), logout and sliding renewal of `Sesión.expires_at` to last activity + 7 days
- [X] T019 [US1] Implement `backend/src/middleware/requireAuth.ts`: read the `padel_session` cookie, validate and renew the session (`Sesión.expires_at`), return 401 with `UNAUTHENTICATED` when missing or expired
- [X] T020 [US1] Implement `backend/src/routes/auth.ts` (`POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`) and mount it in `backend/src/app.ts`
- [X] T021 [P] [US1] Implement `frontend/src/hooks/useSession.ts` and the auth API functions in `frontend/src/api/auth.ts`
- [X] T022 [US1] Implement `frontend/src/pages/LoginPage.tsx` and `frontend/src/pages/RegisterPage.tsx` with Spanish error messages and no technical details
- [X] T023 [US1] Implement `frontend/src/components/ProtectedRoute.tsx`, `frontend/src/components/Navbar.tsx` and the router in `frontend/src/App.tsx` (routes `/login`, `/register`, `/availability`, `/my-reservations`), redirecting unauthenticated users to `/login`

**Checkpoint**: User Story 1 is fully functional and testable independently

---

## Phase 4: User Story 2 - Exploración de Disponibilidad de Canchas (Priority: P1)

**Goal**: Authenticated users see the five fixed courts and a 15-slot grid (07:00–22:00) per court and date, with each slot marked available, reserved or past.

**Independent Test**: Log in, pick a court and a date, and verify exactly 15 slots (starts 07:00–21:00, last block 21:00–22:00) render with the correct status and no 22:00–07:00 slots appear; a future date without reservations shows all 15 available.

### Tests for User Story 2 (write first, ensure they FAIL) ⚠️

- [X] T024 [P] [US2] Integration tests for courts and availability in `backend/tests/integration/availability.test.ts`: 401 without session, exactly five courts, 15 slots from hour 7 to 21 with none ≥ 22 or < 7, invalid court 400, invalid date 400, and `reserved` > `past` > `available` precedence
- [X] T025 [P] [US2] Component tests for the availability UI in `frontend/tests/AvailabilityPage.test.tsx`: 15 rendered slots (07:00–22:00), available/reserved labels, past slots not bookable and court/date selection

### Implementation for User Story 2

- [X] T026 [P] [US2] Implement `backend/src/services/availabilityService.ts` building the 15-slot grid (hours 7–21 per `data-model.md Reserva.start_hour`) from active reservations and `backend/src/utils/time.ts`
- [X] T027 [US2] Implement `backend/src/routes/courts.ts` (`GET /api/courts`) and `backend/src/routes/availability.ts` (`GET /api/availability?courtId&date`) and mount both with `requireAuth` in `backend/src/app.ts`
- [X] T028 [P] [US2] Implement `frontend/src/utils/date.ts` (month calendar grid and `YYYY-MM-DD` formatting) and `frontend/src/hooks/useAvailability.ts`
- [X] T029 [US2] Implement `frontend/src/components/CourtSelector.tsx`, `frontend/src/components/Calendar.tsx`, `frontend/src/components/SlotGrid.tsx` and `frontend/src/pages/AvailabilityPage.tsx`

**Checkpoint**: User Stories 1 and 2 work independently

---

## Phase 5: User Story 3 - Creación de Reservas con Prevención de Colisiones (Priority: P1)

**Goal**: Create a reservation atomically: re-validate availability, reject past slots and out-of-window slots (FR-020), enforce one future active reservation per user and map collisions to HTTP 409.

**Independent Test**: Reserve an available slot and see it confirmed and marked reserved; fire 50 simultaneous requests at the same slot and verify exactly one 201 and forty-nine 409 responses.

### Tests for User Story 3 (write first, ensure they FAIL) ⚠️

- [X] T030 [P] [US3] Integration tests for reservation creation in `backend/tests/integration/reservations.test.ts`: 201 and slot becomes reserved, past slot 400, invalid court/date/hour 400, direct-API slots outside 07:00–22:00 (`startHour` 22 and 6) rejected 400 with no reservation created (FR-020/SC-009), second future reservation 400, 21:00 slot ends at 22:00 same day, and cancelled slot becomes available again
- [X] T031 [P] [US3] Concurrency test in `backend/tests/integration/concurrency.test.ts`: 50 simultaneous `POST /api/reservations` on the same slot yield exactly 1 × 201 and 49 × 409 (SC-003)
- [X] T032 [P] [US3] Flow test for reservation confirmation in `frontend/tests/ReserveFlow.test.tsx`: confirm dialog, success refresh and 409/400 error messages

### Implementation for User Story 3

- [X] T033 [US3] Implement `backend/src/services/reservationService.ts` creating reservations inside a `BEGIN IMMEDIATE` transaction: re-check the slot, reject past slots, reject `startHour` outside 07:00–22:00 with HTTP 400 (adds FR-020 enforcement beyond the grid), enforce one future active reservation, insert, and map the partial-index violation to 409. Respects `Reserva.slot_date`, `Reserva.start_hour` and `Reserva.status` from `data-model.md`
- [X] T034 [US3] Implement `POST /api/reservations` in `backend/src/routes/reservations.ts` and mount it with `requireAuth` in `backend/src/app.ts`
- [X] T035 [P] [US3] Implement `frontend/src/hooks/useReservations.ts` and `frontend/src/components/ConfirmDialog.tsx`
- [X] T036 [US3] Wire slot selection and confirmation into `frontend/src/components/SlotGrid.tsx` and `frontend/src/pages/AvailabilityPage.tsx`, refreshing the grid after success and showing 409/400 messages

**Checkpoint**: User Stories 1–3 deliver the first end-to-end bookable product

---

## Phase 6: User Story 4 - Gestión de Mis Reservas (Priority: P2)

**Goal**: The user's panel lists upcoming reservations and the history (past, in progress, cancelled), and allows cancelling future reservations with confirmation.

**Independent Test**: Create future and past reservations, verify each appears in the right section with court, date and time, and cancel a future one with confirmation; the slot returns to available and the record shows as cancelled.

### Tests for User Story 4 (write first, ensure they FAIL) ⚠️

- [X] T037 [P] [US4] Integration tests for the panel and cancellation in `backend/tests/integration/myReservations.test.ts`: `upcoming`/`history` grouping, cancel 200, cancel past or in-progress 400, other user's reservation 403, nonexistent 404, and cancelled slot returns to available
- [X] T038 [P] [US4] Component tests for the panel in `frontend/tests/MyReservationsPage.test.tsx`: list with court/date/hour, cancellation confirmation and history showing "Cancelada"

### Implementation for User Story 4

- [X] T039 [US4] Implement `GET /api/reservations/mine` and `POST /api/reservations/:id/cancel` in `backend/src/routes/reservations.ts` with ownership filtering and future-only cancellation, updating `Reserva.status` and `Reserva.cancelled_at` as defined in `data-model.md`
- [X] T040 [P] [US4] Implement `frontend/src/hooks/useMyReservations.ts` and the reservations API functions in `frontend/src/api/reservations.ts`
- [X] T041 [US4] Implement `frontend/src/components/ReservationCard.tsx` and `frontend/src/pages/MyReservationsPage.tsx`, add the route in `frontend/src/App.tsx` and the link in `frontend/src/components/Navbar.tsx`

**Checkpoint**: All user stories are independently functional

---

## Phase 7: Polish & Cross-Cutting Concerns

**Purpose**: Improvements that affect multiple user stories

- [X] T042 [P] Review every error response in `backend/src/middleware/errorHandler.ts` and the route files against `contracts/api.md`: uniform `{ error: { code, message } }`, Spanish messages, semantic 400/401/403/404/409 and no stack traces
- [X] T043 [P] Validate the V1–V5 scenarios in `specs/001-padel-court-booking/quickstart.md` end to end
- [X] T044 Run the full test suites including `backend/tests/integration/concurrency.test.ts`, confirming 50 simultaneous attempts produce exactly one reservation
- [X] T045 Measure the `GET /api/availability` response time from `backend/src/routes/availability.ts` and confirm SC-002 (< 2 s)
- [X] T046 Code cleanup across `frontend/src` and `backend/src`: remove dead code, keep camelCase/PascalCase naming and confirm no out-of-scope features were added

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: No dependencies — can start immediately
- **Foundational (Phase 2)**: Depends on Setup completion — BLOCKS all user stories
- **User Stories (Phase 3+)**: Depend on Foundational completion
  - US1 must be completed first: every other story requires an authenticated session (FR-003)
  - US2, US3 and US4 can then proceed in parallel at the API level, or sequentially in priority order
- **Polish (Phase 7)**: Depends on all desired user stories being complete

### User Story Dependencies

- **User Story 1 (P1)**: Starts after Foundational — no dependencies on other stories
- **User Story 2 (P1)**: Requires US1 for a session; its UI feeds US3
- **User Story 3 (P1)**: Requires US1; its UI consumes the US2 grid; US4 needs reservations created here to manage
- **User Story 4 (P2)**: Requires US1 and benefits from US3 data, but its API behavior is independently testable with seeded reservations

### Within Each User Story

- Tests MUST be written and FAIL before implementation
- Services before routes/endpoints
- Backend contract before frontend integration
- Story complete before moving to the next priority

### Parallel Opportunities

- T003 and T004 can run in parallel with T001–T002
- T006, T009, T010, T011 and T015 can run in parallel within Phase 2
- Test tasks for each story marked [P] can run in parallel with each other
- Backend and frontend implementation tasks marked [P] can run in parallel (different workspaces)
- Once US1 is done, US2, US3 and US4 can be staffed in parallel

---

## Parallel Example: User Story 1

```bash
# Launch the test tasks together (write-first):
Task: "Integration tests for auth endpoints in backend/tests/integration/auth.test.ts"
Task: "Component tests for auth flows in frontend/tests/LoginPage.test.tsx and frontend/tests/RegisterPage.test.tsx"

# Then run backend and frontend implementation in parallel:
Task: "Implement backend/src/services/authService.ts"
Task: "Implement frontend/src/hooks/useSession.ts and frontend/src/api/auth.ts"
```

## Parallel Example: User Story 2

```bash
Task: "Integration tests for courts and availability in backend/tests/integration/availability.test.ts"
Task: "Component tests for the availability UI in frontend/tests/AvailabilityPage.test.tsx"
Task: "Implement backend/src/services/availabilityService.ts"
Task: "Implement frontend/src/utils/date.ts and frontend/src/hooks/useAvailability.ts"
```

## Parallel Example: User Story 3

```bash
Task: "Integration tests for reservation creation in backend/tests/integration/reservations.test.ts"
Task: "Concurrency test in backend/tests/integration/concurrency.test.ts"
Task: "Flow test for reservation confirmation in frontend/tests/ReserveFlow.test.tsx"
Task: "Implement frontend/src/hooks/useReservations.ts and frontend/src/components/ConfirmDialog.tsx"
```

## Parallel Example: User Story 4

```bash
Task: "Integration tests for the panel and cancellation in backend/tests/integration/myReservations.test.ts"
Task: "Component tests for the panel in frontend/tests/MyReservationsPage.test.tsx"
Task: "Implement frontend/src/hooks/useMyReservations.ts and frontend/src/api/reservations.ts"
```

---

## Implementation Strategy

### MVP First

The first demoable slice is **User Story 1** (authentication). The first end-to-end bookable MVP is **US1 + US2 + US3**, since a reservation cannot exist without availability selection:

1. Complete Phase 1: Setup
2. Complete Phase 2: Foundational (CRITICAL — blocks all stories)
3. Complete Phase 3: User Story 1 → validate auth independently
4. Complete Phase 4: User Story 2 → validate the 15-slot grid (07:00–22:00)
5. Complete Phase 5: User Story 3 → validate booking and the 50-request concurrency test
6. **STOP and VALIDATE** the MVP before starting US4

### Incremental Delivery

1. Setup + Foundational → foundation ready
2. US1 → auth demo
3. US2 → availability demo
4. US3 → booking demo (MVP)
5. US4 → self-service management
6. Polish → quickstart V1–V5 and SC validation

### Parallel Team Strategy

With multiple developers, after Setup + Foundational + US1:

- Developer A: US2 (availability)
- Developer B: US3 (reservations and collision prevention)
- Developer C: US4 (my reservations panel)

---

## Notes

- [P] tasks touch different files and have no dependencies on incomplete tasks
- [Story] labels map each task to its user story for traceability
- Each user story is independently completable and testable
- Verify tests fail before implementing
- Commit after each task or logical group
- Stop at any checkpoint to validate a story independently
- Avoid: vague tasks, same-file conflicts, cross-story dependencies that break independence

---

## Phase 8: Convergence

- [X] T047 Renew the `padel_session` cookie expiry on authenticated requests (or remove its fixed `maxAge`) so the browser-side session slides with use as the server-side `expires_at` already does, per US1/AC6 (partial)
- [X] T048 Align the SQLite runtime with plan.md: use `better-sqlite3` in `backend/src/db.ts` and `backend/tests/helpers.ts` for Node 20 LTS compatibility, or declare Node ≥ 22.5 in `engines` and quickstart prerequisites, and remove the stale `better-sqlite3` entry from the root `package.json` `allowScripts`, per plan: storage decision (contradicts)
- [X] T049 Compute the frontend "today" (default availability date and calendar highlight) in America/Bogota instead of the browser timezone in `frontend/src/utils/date.ts`, per spec: timezone assumption (partial)
- [X] T050 Add the `backend/tests/unit/` tests named in plan.md for `backend/src/utils/time.ts` and `backend/src/utils/validation.ts` (including `startHour` window boundaries 6/7 and 21/22), per plan: project structure (missing)
- [X] T051 Align the TypeScript version with plan.md (5.x) in `backend/package.json`/`backend/tsconfig.json` and `frontend/package.json`/`frontend/tsconfig.json`, or document the approved 7.x upgrade, per plan: technical context (contradicts)
