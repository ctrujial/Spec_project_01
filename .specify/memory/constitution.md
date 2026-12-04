<!--
Sync Impact Report
Version change: 1.0.0 → 1.1.0
Bump rationale: MINOR — se añade la sección "Naturaleza del Proyecto", que fija el
propósito y el alcance del sistema como guía de gobernanza materialmente nueva.
Modified principles: Ninguno (los cinco principios se conservan sin cambios).
Added sections:
  - Naturaleza del Proyecto
Removed sections: Ninguna
Deferred TODOs: Ninguno
-->

# Constitución del Sistema de Reservas de Pádel

## Naturaleza del Proyecto

El sistema MUST ser una aplicación de reserva de canchas de pádel cuyo propósito es
permitir a los usuarios autenticarse y gestionar reservas de tiempo en canchas
específicas. El alcance MUST limitarse a autenticación y gestión de reservas; toda
funcionalidad fuera de ese alcance (pasarelas de pago, perfiles complejos,
administración de canchas) MUST NOT implementarse sin una enmienda previa a esta
constitución y a `spec.md`.

**Rationale**: un alcance explícito evita el crecimiento accidental del producto y
alinea cada cambio con el propósito original del sistema.

## Core Principles

### I. Catálogo Cerrado de Canchas
El sistema MUST operar exclusivamente con cinco canchas fijas: Cancha Laureles,
Cancha El Poblado, Cancha Belén, Cancha Robledo y Cancha Envigado. La aplicación
MUST NOT permitir crear, editar ni eliminar canchas. Cualquier solicitud que
referencie una cancha fuera de este catálogo MUST rechazarse con HTTP 400.

**Rationale**: un catálogo cerrado elimina la gestión administrativa de canchas y
mantiene acotada la lógica de reservas.

### II. Bloques de Tiempo en Formato 24 Horas
Toda reserva MUST expresar su horario en formato de 24 horas (00:00–23:59). El
backend MUST rechazar con HTTP 400 cualquier horario en formato de 12 horas,
valores fuera de rango o combinaciones inválidas de hora de inicio y fin.

**Rationale**: un único formato de tiempo evita ambigüedades entre frontend,
backend y base de datos.

### III. Prevención de Colisiones (NON-NEGOTIABLE)
Antes de escribir cualquier reserva, el backend MUST verificar que la cancha
seleccionada esté libre en el horario solicitado. La verificación y la escritura
MUST ejecutarse de forma atómica para evitar condiciones de carrera. Una colisión
MUST responder HTTP 409 con un mensaje amigable para el usuario. La validación en
el frontend nunca reemplaza esta verificación del backend.

**Rationale**: el double-booking es la regla crítica del negocio; una reserva
duplicada invalida la disponibilidad del sistema.

### IV. Autenticación Obligatoria
Todo flujo de reserva MUST exigir una sesión activa. Las solicitudes sin sesión
válida MUST responder HTTP 401. El frontend MUST ocultar o redirigir los flujos de
reserva cuando no exista sesión, pero el backend es la autoridad final de
autenticación.

**Rationale**: las reservas deben atribuirse a un usuario autenticado y no pueden
crearse de forma anónima.

### V. Estructura Plana y Simplicidad
El proyecto MUST mantener una estructura plana: `/frontend`, `/backend` y `/db`.
MUST NOT implementar Clean Architecture ni patrones de sobreingeniería. El código
MUST priorizar la programación funcional y los componentes funcionales con Hooks;
las clases MUST usarse solo cuando sean obligatorias. Solo se implementa lo
documentado en `spec.md` (principio YAGNI).

**Rationale**: la simplicidad reduce el costo de mantenimiento y evita
abstracciones innecesarias para un dominio pequeño.

## Stack Tecnológico y Estructura

- **Frontend / UI**: React con Tailwind CSS para los estilos.
- **Backend**: Node.js con Express.
- **Base de Datos**: SQLite local en el archivo `padel.db`. MUST usar
  `better-sqlite3` o sentencias SQL puras; MUST NOT usar ORMs pesados.
- **Lenguaje**: TypeScript en todo el stack.
- **Estructura de carpetas**: `/frontend`, `/backend` y `/db`.

## Estilo de Código y Manejo de Errores

- **Nomenclatura**: `camelCase` para funciones y variables; `PascalCase` para
  interfaces y tipos.
- **UI**: MUST NOT exponer errores crudos ni stack traces al usuario final. Todo
  error técnico MUST traducirse a un mensaje amigable (ej: "La cancha ya fue
  reservada en este horario").
- **Backend**: MUST retornar códigos de estado HTTP semánticos: 400 para petición
  inválida, 401 para no autenticado y 409 para conflicto de reserva.

## Comportamiento del Agente de IA (Reglas SDD)

- **Cero Código Sombra**: el agente MUST construir estrictamente lo documentado en
  `spec.md`. MUST NOT añadir características "por si acaso" (pasarelas de pago,
  perfiles complejos, etc.).
- **Fuente de la Verdad**: si una instrucción del usuario contradice esta
  constitución o si se detecta una falla lógica, el agente MUST detenerse,
  advertir del problema y solicitar la actualización de `spec.md` antes de tocar
  el código fuente.

## Governance

Esta constitución prevalece sobre cualquier otra práctica o instrucción del
proyecto. Toda adherencia MUST verificarse en cada cambio y revisión; cualquier
desviación MUST justificarse y documentarse o rechazarse.

**Procedimiento de enmienda**: toda modificación MUST documentarse por escrito,
revisarse y registrarse con un incremento de versión. Los cambios en reglas de
dominio MUST reflejarse primero en `spec.md`.

**Política de versiones** (semántica):

- MAJOR: eliminación o redefinición incompatible de principios o gobernanza.
- MINOR: nuevo principio o sección, o ampliación material de la guía existente.
- PATCH: aclaraciones, correcciones de redacción o refinamientos no semánticos.

**Revisión de cumplimiento**: cada PR o revisión MUST verificar que se respetan
los principios, el stack, la estructura plana y las reglas de manejo de errores.
Si una instrucción contradice esta constitución, el trabajo MUST detenerse y
solicitarse la actualización de `spec.md` antes de modificar el código fuente.

**Version**: 1.1.0 | **Ratified**: 2026-12-04 | **Last Amended**: 2026-12-04
