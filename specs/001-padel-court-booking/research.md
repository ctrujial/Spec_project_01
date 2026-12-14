# Research: Reserva de Canchas de Pádel

**Feature**: `001-padel-court-booking` | **Date**: 2026-12-05

La constitución fija el stack (React + Tailwind, Node.js + Express, SQLite con `better-sqlite3`, TypeScript, estructura plana), por lo que no quedan `NEEDS CLARIFICATION` de tecnología. Las decisiones restantes se resuelven aquí.

---

## 1. Prevención de colisiones de reservas

- **Decision**: Crear la reserva dentro de una transacción `BEGIN IMMEDIATE` y respaldar la regla con un índice único parcial en SQLite: `CREATE UNIQUE INDEX ux_reservations_active_slot ON reservations(court_id, slot_date, start_hour) WHERE status = 'active'`. Si el `INSERT` viola la restricción, se responde HTTP 409 con el mensaje "La cancha ya fue reservada en este horario".
- **Rationale**: `better-sqlite3` es síncrono y la transacción inmediata serializa escrituras; el índice único hace imposible el doble booking incluso ante solicitudes simultáneas (SC-003). La comprobación previa dentro de la transacción permite devolver el error amigable en lugar de propagar el error crudo de SQLite.
- **Alternatives considered**: Solo `SELECT` + `INSERT` sin transacción (rechazado: condición de carrera); bloqueo en memoria con un `Map` (rechazado: no sobrevive reinicios ni múltiples procesos); `UNIQUE(court_id, slot_date, start_hour)` total (rechazado: impediría reservar de nuevo un bloque cuya reserva fue cancelada).

## 2. Regla de una sola reserva futura activa por usuario (FR-013)

- **Decision**: Dentro de la misma transacción `BEGIN IMMEDIATE` de creación, consultar si el usuario tiene alguna reserva con `status = 'active'` cuyo inicio sea posterior al instante actual; si existe, responder HTTP 400 con mensaje claro ("Debes cancelar o consumir tu reserva actual antes de reservar otro horario").
- **Rationale**: "Futura" es un estado derivado del tiempo, y una reserva en curso no cuenta como futura, por lo que no puede expresarse con un índice único estático sobre `user_id`. La transacción inmediata evita que dos confirmaciones simultáneas del mismo usuario creen dos reservas futuras.
- **Alternatives considered**: Índice único parcial `(user_id) WHERE status='active'` (rechazado: bloquearía reservar mientras hay una reserva en curso, que la spec permite); validación solo en el frontend (rechazado: el backend es la autoridad).

## 3. Manejo de zona horaria y determinación de "pasado / en curso / futuro"

- **Decision**: Almacenar `slot_date` (`YYYY-MM-DD`) y `start_hour` (7–21, ventana operativa 07:00–22:00). Obtener la hora actual del club con `Intl.DateTimeFormat` en `America/Bogota` y comparar tuplas de fecha+hora (misma zona, comparación lexicográfica), sin conversiones de offset manuales. Un bloque es pasado si su inicio ya ocurrió, en curso si `inicio <= ahora < fin`, y futuro si `inicio > ahora`. El último bloque, 21:00–22:00, termina a las 22:00 del mismo día; no hay bloques de 22:00 a 07:00.
- **Rationale**: América/Bogota no aplica horario de verano (UTC−5 fijo), y comparar la hora de pared en la misma zona evita errores de offset de 5 horas típicos al usar `Date`/UTC directamente. El estado se calcula en el servidor y nunca se confía en el reloj del cliente.
- **Alternatives considered**: Guardar timestamps UTC calculados en el navegador (rechazado: el cliente no es confiable y la hora del club es la referencia); librería completa de zonas horarias (rechazada por YAGNI: una zona fija no lo justifica).

## 4. Sesiones persistentes de 7 días renovadas con el uso

- **Decision**: Cookie `httpOnly` (`sameSite=lax`, `secure` en producción) con un token opaco aleatorio (32 bytes) almacenado en una tabla `sessions` de SQLite junto a `user_id`, `expires_at` y `last_used_at`. En cada solicitud autenticada válida se renueva `expires_at = ahora + 7 días` (sliding expiration). El logout elimina la fila y limpia la cookie.
- **Rationale**: Cumple la clarificación (7 días renovados con el uso, termina al cerrar sesión) y sobrevive reinicios del servidor, a diferencia de una sesión en memoria. `httpOnly` evita acceso desde JavaScript.
- **Alternatives considered**: `express-session` con MemoryStore (rechazado: pierde sesiones al reiniciar y no es apto para producción); JWT sin estado (rechazado: no permite cierre de sesión ni renovación sencilla sin almacén adicional); cookies firmadas con los datos del usuario (rechazado: más complejo de revocar).

## 5. Hashing de contraseñas

- **Decision**: `bcryptjs` con costo 10; validación de longitud mínima de 8 caracteres antes de hashear.
- **Rationale**: Es puro JavaScript (sin compilación nativa en Windows, relevante en este entorno), estándar y suficiente para la escala del club. La contraseña nunca se almacena ni se devuelve en claro.
- **Alternatives considered**: `bcrypt` nativo (rechazado: fricción de build en Windows); `argon2` (rechazado: dependencia nativa para un dominio pequeño); `crypto.scrypt` (viable, pero bcryptjs es más simple de leer y auditar).

## 6. Normalización del correo electrónico

- **Decision**: Normalizar con `trim().toLowerCase()` antes de validar y almacenar; columna `email TEXT NOT NULL UNIQUE`.
- **Rationale**: Cumple el caso límite de mayúsculas/minúsculas distintas tratadas como el mismo correo. La restricción `UNIQUE` es la autoridad final ante registros simultáneos.
- **Alternatives considered**: Comparación `COLLATE NOCASE` (rechazada: normalizar al escribir es más simple y consistente en toda la aplicación).

## 7. Acceso a datos

- **Decision**: `better-sqlite3` con sentencias preparadas, `PRAGMA journal_mode = WAL`, `PRAGMA foreign_keys = ON` y `busy_timeout`. Esquema en `db/schema.sql` y semilla de las cinco canchas en `db/seed.sql`.
- **Rationale**: Lo exige la constitución (sin ORM pesado). Las sentencias preparadas son síncronas, rápidas y seguras frente a inyección SQL.
- **Alternatives considered**: ORM (rechazado por la constitución); `sqlite3` asíncrono (rechazado: sin ventaja para esta escala y complica las transacciones atómicas).

## 8. Validación de solicitudes

- **Decision**: Funciones de validación explícitas en `backend/src/utils/validation.ts` (cancha perteneciente al catálogo, fecha `YYYY-MM-DD` válida, `startHour` entero 7–21 — fuera de la ventana 07:00–22:00 se rechaza con HTTP 400, FR-020 —, correo con formato válido, contraseña ≥ 8). Los errores se lanzan como `HttpError` con código semántico y mensaje en español.
- **Rationale**: Pocos endpoints y reglas acotadas; mantener cero dependencias innecesarias cumple el principio YAGNI. El middleware central de errores evita filtrar stack traces.
- **Alternatives considered**: Zod (válido pero innecesario para cuatro endpoints); validación ad hoc dispersa (rechazada: duplicación e inconsistencias).

## 9. Frontend: estructura, estado y calendario

- **Decision**: React 18 con Vite + Tailwind CSS y React Router. Cliente `fetch` propio con `credentials: 'include'`; hooks `useSession`, `useAvailability`, `useMyReservations`. Calendario mensual propio (grid de 7 columnas) construido con utilidades de fecha nativas y Tailwind, sin librería de datepicker. Rutas protegidas que redirigen a `/login` si no hay sesión.
- **Rationale**: Componentes funcionales con Hooks (exigido por la constitución), sin introducir un gestor de estado global ni librerías de UI para un producto pequeño. La grilla de 15 bloques (07:00–22:00) se renderiza como botones con los estados "Disponible", "Reservado" o no reservable (pasado); los bloques de 22:00 a 07:00 no se renderizan.
- **Alternatives considered**: Redux/React Query (rechazados: sobreingeniería para esta escala); librería de calendario (rechazada: el requisito es un calendario simple de selección de fecha).

## 10. Testing

- **Decision**: Vitest como runner en ambos workspaces; Supertest para integración de la API; React Testing Library + jsdom para el frontend. La prueba de concurrencia dispara 50 `POST /api/reservations` simultáneos con `Promise.all` sobre el mismo bloque y verifica exactamente 1 × 201 y 49 × 409.
- **Rationale**: Cubre directamente SC-003, SC-007 y SC-008, además de las reglas de autenticación y propiedad de reservas. Vitest comparte configuración TypeScript con Vite.
- **Alternatives considered**: Jest (rechazado: más configuración para TypeScript/Vite); solo pruebas manuales (rechazado: la regla non-negotiable de colisiones exige prueba automatizada).

## 11. Tooling y ejecución local

- **Decision**: npm workspaces en la raíz con scripts `dev` (`concurrently` backend + Vite), `build`, `test` y `db:setup` (aplica `schema.sql` + `seed.sql`). Vite proxya `/api` hacia Express en desarrollo. `tsx` ejecuta el backend TypeScript en desarrollo; `tsc` compila para producción.
- **Rationale**: Un solo `npm install` y comandos homogéneos; estructura plana sin monorepo elaborado.
- **Alternatives considered**: Dos instalaciones separadas (funciona, pero duplica pasos); Docker (fuera de alcance).

## 12. Manejo de errores y mensajes

- **Decision**: Formato uniforme de error `{ "error": { "code": string, "message": string } }` con mensajes en español. Códigos: 400 (validación, fecha pasada, horario fuera de 07:00–22:00, segunda reserva futura, cancha inválida), 401 (sin sesión o sesión expirada), 403 (reserva ajena), 404 (reserva inexistente), 409 (colisión o cancelación no permitida). El frontend muestra `message` y nunca detalles técnicos.
- **Rationale**: Cumple la constitución (400/401/409 semánticos) y el requisito de no exponer errores crudos.
- **Alternatives considered**: Mensajes técnicos crudos (prohibido); errores por campo en formato distinto (innecesario para la UI actual).

## 13. Ventana operativa 07:00–22:00 (FR-007, FR-020)

- **Decision**: La grilla muestra exactamente 15 bloques con inicio entre 07:00 y 21:00 (último bloque 21:00–22:00). El backend valida el mismo rango y rechaza con HTTP 400 cualquier `startHour` anterior a 7 o a partir de 22, aunque la solicitud se haga directamente contra la API y no desde la grilla.
- **Rationale**: Es la clarificación del usuario (solo 7am–10pm; nada de 10pm a 6am en las opciones) reforzada en el backend, que es la autoridad final según los principios II y III de la constitución. Un `CHECK (start_hour BETWEEN 7 AND 21)` en SQLite añade una segunda línea de defensa sin costo.
- **Alternatives considered**: Solo ocultar bloques en el frontend (rechazado: una solicitud directa a la API podría reservar de noche, contra FR-020/SC-009); incluir el bloque de las 22:00 como último inicio (rechazado: terminaría a las 23:00, fuera del cierre a las 22:00); incluir el bloque de las 06:00 (rechazado: la ventana abre a las 07:00).

---

## Resumen de decisiones clave

| Tema | Decisión |
|------|----------|
| Colisiones | Transacción `BEGIN IMMEDIATE` + índice único parcial + HTTP 409 |
| Una reserva futura | Verificación transaccional del estado derivado "futura" |
| Tiempo | Fecha + hora entera 7–21 (07:00–22:00); comparación en hora de pared de America/Bogota; rechazo backend fuera de ventana (FR-020) |
| Sesión | Token opaco en cookie httpOnly + tabla SQLite, 7 días deslizantes |
| Contraseñas | bcryptjs (costo 10), mínimo 8 caracteres |
| Datos | better-sqlite3, SQL puro, WAL, FK activas |
| Frontend | React + Tailwind + Router, fetch y hooks, calendario propio |
| Pruebas | Vitest + Supertest + React Testing Library |
