# Feature Specification: Reserva de Canchas de Pádel

**Feature Branch**: `001-padel-court-booking`

**Created**: 2026-12-04

**Status**: Draft

**Input**: User description: "Sistema de reservas de canchas de pádel con autenticación de usuarios, exploración de disponibilidad por fecha, creación de reservas con prevención de colisiones y gestión de reservas propias."

## Clarifications

### Session 2026-12-05

- Q: Cuando un usuario cancela una reserva futura, ¿qué debe pasar con ese registro? → A: Se conserva con estado "Cancelada" y se muestra en el historial del panel del usuario.
- Q: ¿Existe un límite de anticipación para reservar? → A: No; cualquier fecha futura es reservable y solo se rechazan fechas u horas ya transcurridas.
- Q: ¿Cuánto debe durar la sesión de un usuario autenticado? → A: Sesión persistente de 7 días renovada con el uso; termina al cerrar sesión o tras 7 días sin actividad.
- Q: ¿Cómo se trata una reserva en curso (bloque ya iniciado y aún no terminado)? → A: Deja de contar como futura al comenzar: no es cancelable, aparece en el historial y no impide reservar otro bloque.
- Q: ¿La grilla debe mostrar únicamente los bloques de 07:00 a 22:00, siendo el último bloque reservable 21:00–22:00 y sin ningún bloque con inicio a las 22:00 o posterior? → A: Sí (opción A): el último bloque es 21:00–22:00 y los rangos de 22:00 a 06:00 no aparecen en las opciones.
- Q: ¿El backend debe rechazar también cualquier reserva fuera de 07:00–22:00 aunque esos horarios no aparezcan en la grilla, o basta con ocultarlos en la interfaz? → A: Sí (opción A): el backend rechaza con HTTP 400 toda reserva fuera de 07:00–22:00, además de ocultar esos bloques en la grilla.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Autenticación de Usuarios (Priority: P1)

Una persona se registra con su correo electrónico y contraseña, e inicia sesión para acceder al sistema. Sin una sesión activa no puede ver la disponibilidad completa ni reservar.

**Why this priority**: Es la base de todo el producto: las reservas deben atribuirse a un usuario identificado y solo los usuarios autenticados pueden reservar y gestionar sus propias reservas.

**Independent Test**: Se puede probar de forma independiente registrando una cuenta nueva, iniciando sesión y verificando que el estado autenticado se mantiene; luego cerrando sesión y comprobando que se pierde el acceso.

**Acceptance Scenarios**:

1. **Given** un correo no registrado, **When** la persona se registra con correo y contraseña válidos, **Then** la cuenta se crea y la persona queda autenticada.
2. **Given** una cuenta existente, **When** la persona inicia sesión con credenciales correctas, **Then** obtiene una sesión activa y accede a las funciones de reserva.
3. **Given** una cuenta existente, **When** la persona intenta iniciar sesión con contraseña incorrecta, **Then** el acceso es rechazado con un mensaje claro y sin revelar si el correo existe.
4. **Given** un correo ya registrado, **When** otra persona intenta registrar ese mismo correo, **Then** el registro es rechazado con un mensaje claro.
5. **Given** una persona sin sesión activa, **When** intenta acceder a la disponibilidad completa o a reservar, **Then** es redirigida al inicio de sesión y no se crea ninguna reserva.
6. **Given** una sesión iniciada, **When** el usuario reabre el navegador dentro de los 7 días siguientes, **Then** permanece autenticado.
7. **Given** una sesión sin actividad durante más de 7 días, **When** el usuario intenta reservar, **Then** es redirigido al inicio de sesión y debe autenticarse de nuevo.

---

### User Story 2 - Exploración de Disponibilidad de Canchas (Priority: P1)

Un usuario autenticado consulta las cinco canchas disponibles, selecciona una fecha específica en un calendario y ve la grilla de 15 bloques horarios de esa cancha, de 07:00 a 22:00, distinguiendo claramente qué bloques están "Disponibles" y cuáles "Reservados".

**Why this priority**: La disponibilidad es el insumo indispensable para elegir un turno válido y evitar intentos de reserva sobre bloques ocupados.

**Independent Test**: Se puede probar iniciando sesión, eligiendo una cancha y una fecha, y verificando que se muestran exactamente 15 bloques horarios, de 07:00 a 22:00, con su estado correcto de disponibilidad.

**Acceptance Scenarios**:

1. **Given** un usuario autenticado, **When** accede a la exploración de canchas, **Then** ve las cinco canchas fijas: Cancha Laureles, Cancha El Poblado, Cancha Belén, Cancha Robledo y Cancha Envigado.
2. **Given** una cancha y una fecha seleccionadas, **When** el usuario consulta la disponibilidad, **Then** ve 15 bloques de una hora, con inicio entre las 07:00 y las 21:00 (último bloque 21:00–22:00); no se muestran bloques con inicio a las 22:00 o posterior ni anteriores a las 07:00.
3. **Given** una cancha y fecha con algunos bloques reservados, **When** se muestra la grilla, **Then** cada bloque aparece explícitamente como "Disponible" o "Reservado".
4. **Given** una fecha futura sin reservas, **When** se muestra la grilla, **Then** los 15 bloques aparecen como "Disponibles".
5. **Given** una fecha pasada seleccionada, **When** se muestra la grilla, **Then** los bloques ya transcurridos se indican como no reservables.

---

### User Story 3 - Creación de Reservas con Prevención de Colisiones (Priority: P1)

Un usuario autenticado selecciona un bloque horario disponible y confirma su reserva. Antes de confirmar, el sistema re-valida la disponibilidad: si otra persona tomó el bloque en ese lapso, la reserva se rechaza con un mensaje de error claro y no se crea nada.

**Why this priority**: Es la regla crítica del negocio. Una reserva duplicada invalida la utilidad del sistema, por lo que la validación debe ser confiable incluso ante solicitudes simultáneas.

**Independent Test**: Se puede probar reservando un bloque disponible y verificando que la reserva aparece como confirmada; luego, con dos solicitudes simultáneas sobre el mismo bloque, verificando que solo una tiene éxito y la otra recibe un mensaje claro de que el bloque ya no está disponible.

**Acceptance Scenarios**:

1. **Given** un usuario autenticado y un bloque marcado como "Disponible", **When** confirma la reserva, **Then** la reserva se crea y el bloque pasa a "Reservado".
2. **Given** dos usuarios intentan confirmar el mismo bloque al mismo tiempo, **When** ambos envían su confirmación, **Then** solo una reserva se crea y la otra es rechazada con un mensaje claro de que el bloque ya fue reservado.
3. **Given** un usuario que selecciona un bloque que ya fue reservado por otra persona, **When** intenta confirmarlo, **Then** la reserva es rechazada y el bloque permanece reservado.
4. **Given** un usuario autenticado, **When** intenta reservar un horario que ya transcurrió (fecha u hora pasada), **Then** la reserva es rechazada con un mensaje claro.
5. **Given** un usuario que intenta reservar un rango que no corresponde a una hora completa, **When** confirma, **Then** la reserva es rechazada.
6. **Given** el último bloque visible de 21:00, **When** el usuario lo reserva, **Then** la reserva cubre únicamente de 21:00 a 22:00 y ningún bloque con inicio a las 22:00 o posterior aparece en la grilla.
7. **Given** un usuario que ya posee una reserva futura activa, **When** intenta confirmar otra reserva, **Then** la nueva reserva es rechazada con un mensaje claro que indica que debe cancelar o consumir su reserva actual primero.
8. **Given** una solicitud directa al backend con inicio a las 22:00 o posterior, o anterior a las 07:00, **When** se intenta crear la reserva, **Then** el backend la rechaza con HTTP 400 y un mensaje claro, sin crear ninguna reserva.

---

### User Story 4 - Gestión de Mis Reservas (Priority: P2)

Un usuario autenticado consulta un panel con sus reservas futuras y su historial de reservas pasadas, en curso y canceladas. Cada ítem muestra el nombre de la cancha, la fecha y la hora. El usuario puede cancelar una reserva futura seleccionándola y confirmando la acción.

**Why this priority**: Permite al usuario controlar y liberar sus turnos. Es valiosa, pero depende de que la creación de reservas ya funcione.

**Independent Test**: Se puede probar creando reservas en fechas futuras y pasadas, verificando que cada una aparece en la sección correspondiente con cancha, fecha y hora, y que una reserva futura puede cancelarse con confirmación.

**Acceptance Scenarios**:

1. **Given** un usuario con reservas futuras, **When** abre su panel, **Then** ve la lista de reservas futuras con cancha, fecha y hora.
2. **Given** un usuario con reservas pasadas, **When** abre su panel, **Then** ve el historial de reservas pasadas con cancha, fecha y hora.
3. **Given** una reserva futura propia, **When** el usuario la selecciona y confirma la cancelación, **Then** la reserva se cancela y su bloque vuelve a estar "Disponible".
4. **Given** una reserva pasada, **When** el usuario intenta cancelarla, **Then** la acción no está disponible y el historial permanece sin cambios.
5. **Given** la reserva de otro usuario, **When** un usuario intenta verla o cancelarla, **Then** el acceso es denegado.
6. **Given** una cancelación solicitada, **When** el usuario no confirma la acción, **Then** la reserva permanece activa.
7. **Given** una reserva futura propia ya cancelada, **When** el usuario abre su panel, **Then** la reserva aparece en el historial marcada como "Cancelada" y su bloque figura como "Disponible".

---

### Edge Cases

- Dos confirmaciones simultáneas sobre el mismo bloque: exactamente una reserva se crea; la otra recibe un mensaje claro de bloque no disponible.
- El usuario pierde la sesión mientras confirma: no se crea la reserva y se le solicita iniciar sesión nuevamente.
- Se selecciona una fecha en la que todos los bloques están reservados: la grilla muestra los 15 bloques como "Reservados".
- Se consulta la disponibilidad: no aparecen bloques fuera de 07:00–22:00, incluidos los de 22:00 a 06:00.
- Una solicitud directa a la API intenta reservar un bloque fuera de 07:00–22:00 (por ejemplo, 22:00–23:00 o 06:00–07:00): el backend la rechaza con HTTP 400 y no se crea la reserva.
- Se selecciona una fecha/hora que acaba de transcurrir entre la carga de la grilla y la confirmación: la reserva se rechaza por ser pasada.
- Se intenta registrar un correo con mayúsculas/minúsculas distintas al ya existente: se trata como el mismo correo y se rechaza el duplicado.
- Se intenta reservar una cancha que no pertenece a las cinco canchas fijas: la solicitud se rechaza.
- Un bloque cancelado por su dueño vuelve a estar "Disponible" para cualquier usuario.
- Un usuario que ya posee una reserva futura activa intenta reservar otro bloque: la nueva reserva se rechaza con un mensaje claro y su reserva existente no cambia.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: El sistema MUST permitir a una persona registrarse con correo electrónico y contraseña.
- **FR-002**: El sistema MUST permitir a un usuario iniciar sesión con correo electrónico y contraseña.
- **FR-003**: El sistema MUST exigir una sesión activa para visualizar la disponibilidad completa y para crear reservas; las solicitudes sin sesión MUST ser rechazadas o redirigidas al inicio de sesión.
- **FR-004**: El sistema MUST permitir a cada usuario gestionar únicamente sus propias reservas, denegando el acceso a las de terceros.
- **FR-005**: El sistema MUST listar de forma estática exactamente cinco canchas: Cancha Laureles, Cancha El Poblado, Cancha Belén, Cancha Robledo y Cancha Envigado, sin permitir crear, editar ni eliminar canchas.
- **FR-006**: El usuario MUST poder seleccionar una fecha específica en un calendario para consultar disponibilidad, sin límite de anticipación.
- **FR-007**: Para la cancha y fecha seleccionadas, el sistema MUST mostrar una grilla de 15 bloques horarios de una hora, con inicio entre las 07:00 y las 21:00 (07:00–22:00 en total), y MUST NOT mostrar bloques con inicio a las 22:00 o posterior ni anteriores a las 07:00.
- **FR-008**: El sistema MUST indicar cada bloque horario como "Disponible" o "Reservado".
- **FR-009**: El usuario MUST poder seleccionar un bloque disponible y confirmar su reserva.
- **FR-010**: Antes de confirmar una reserva, el sistema MUST re-validar que el bloque sigue disponible; si fue tomado, MUST rechazar la reserva con un mensaje de error claro y no MUST crear ninguna reserva.
- **FR-011**: Las reservas MUST hacerse únicamente en bloques enteros de una hora.
- **FR-012**: El sistema MUST rechazar cualquier reserva sobre una fecha u horario que ya haya transcurrido.
- **FR-013**: El sistema MUST impedir que un usuario tenga más de una reserva futura activa a la vez; una reserva en curso no cuenta como futura. Cualquier intento de crear una segunda reserva futura MUST rechazarse con un mensaje claro hasta que la existente sea cancelada o haya transcurrido.
- **FR-014**: El usuario MUST disponer de un panel con la lista de sus reservas futuras y su historial de reservas pasadas, en curso y canceladas, distinguiendo explícitamente las canceladas.
- **FR-015**: Cada reserva del panel MUST mostrar el nombre de la cancha, la fecha y la hora.
- **FR-016**: El usuario MUST poder cancelar una reserva futura propia seleccionándola y confirmando la acción.
- **FR-017**: Al cancelar una reserva futura, el bloque correspondiente MUST volver a estar "Disponible".
- **FR-018**: El sistema MUST impedir la cancelación de reservas pasadas o en curso.
- **FR-019**: El sistema MUST rechazar solicitudes que referencien canchas fuera del catálogo fijo de cinco canchas.
- **FR-020**: El backend MUST rechazar con HTTP 400 y un mensaje claro cualquier reserva con inicio anterior a las 07:00 o a partir de las 22:00 (incluidos los bloques de 22:00 a 06:00), aunque la solicitud no provenga de la grilla; son válidos únicamente los bloques con inicio entre las 07:00 y las 21:00.

### Key Entities *(include if feature involves data)*

- **Usuario**: Persona registrada. Atributos clave: correo electrónico (único), contraseña (almacenada de forma segura), estado de sesión (persistente, expira tras 7 días sin actividad). Se relaciona con sus reservas.
- **Cancha**: Instalación reservable. Atributos clave: nombre. Existen exactamente cinco canchas fijas e inmutables.
- **Reserva**: Bloque de tiempo reservado por un usuario en una cancha y fecha. Atributos clave: cancha, fecha, hora de inicio, hora de fin, estado (futura, en curso, pasada o cancelada; las no futuras se muestran en el historial y las canceladas se conservan). Se relaciona con un único usuario y una única cancha.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Un usuario nuevo puede completar el registro y el inicio de sesión en menos de 2 minutos.
- **SC-002**: Tras seleccionar cancha y fecha, el usuario ve la grilla de 15 bloques en menos de 2 segundos.
- **SC-003**: En pruebas con 50 intentos simultáneos sobre el mismo bloque, exactamente 1 reserva se crea y 49 son rechazadas con un mensaje claro (cero dobles reservas).
- **SC-004**: Un usuario autenticado completa una reserva en menos de 3 minutos desde que inicia sesión.
- **SC-005**: Al menos el 95% de los usuarios completa una reserva en su primer intento sin asistencia.
- **SC-006**: Un usuario encuentra y cancela una reserva futura en menos de 1 minuto.
- **SC-007**: En pruebas, el 100% de los intentos de reservar fechas u horas pasadas son rechazados y no generan reservas.
- **SC-008**: El 100% de los intentos de acceder o modificar reservas de otro usuario son denegados.
- **SC-009**: El 100% de los intentos de reservar bloques fuera de 07:00–22:00, incluidos los realizados directamente contra el backend, son rechazados con HTTP 400 y no generan reservas.

## Assumptions

- La zona horaria del club es America/Bogota (Medellín); todas las fechas y horas se interpretan en esa zona.
- La grilla operativa se divide en 15 bloques de una hora entre las 07:00 y las 22:00: el primero es 07:00–08:00 y el último 21:00–22:00; los rangos de 22:00 a 07:00 no aparecen en las opciones.
- "Horario transcurrido" incluye los bloques del día actual cuya hora de inicio ya pasó. Una reserva en curso (inicio ya pasado, fin no) deja de contar como futura, no es cancelable y se muestra en el historial.
- El correo electrónico es único y se normaliza (sin distinguir mayúsculas/minúsculas) para evitar cuentas duplicadas.
- Se aplican reglas básicas de seguridad de contraseña (longitud mínima de 8 caracteres); no se exige verificación por correo en esta iteración.
- La autenticación se basa en sesiones estándar de aplicación web; no se especifica un proveedor externo. La sesión es persistente: se renueva con el uso, expira tras 7 días sin actividad y termina al cerrar sesión.
- Las reservas canceladas dejan de ser activas y no cuentan para el límite de reserva activa; su bloque vuelve a estar disponible y la reserva permanece visible en el historial con estado "Cancelada".
- El sistema corresponde a un único club con las cinco canchas fijas y opera en navegador web.
- La regla de una sola reserva futura activa (FR-013) prevalece sobre el escenario de reservar 2 horas seguidas como dos reservas independientes: mientras la primera reserva siga siendo futura, el usuario deberá cancelarla o esperar a que comience para crear la segunda; una vez iniciada (en curso), ya puede reservar el siguiente bloque.
- Están fuera de alcance en esta iteración: pagos en línea, panel de administración de canchas, notificaciones externas (correo/SMS/WhatsApp), reservas de más de una hora en un solo clic y matchmaking.
