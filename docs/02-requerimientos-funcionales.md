# Requerimientos funcionales

## Convenciones

- Identificador: `RF-<MÓDULO>-<NÚMERO>`.
- Prioridad: catálogo objetivo con identificadores históricos; la clasificación comercial vigente está en la tabla CD-01 al final y en [UX-05](UX05_BASELINE.md). No todos los RF pertenecen al piloto.
- Las referencias `RN-*` enlazan con [reglas de negocio](03-reglas-negocio.md).

## Reclasificación por entrega (EV-01)

Registro histórico: EV-01 implementó el subconjunto de identidad, negocios e incorporación con sus contratos originales. Los enunciados ampliados por CD-01 no implican que las ampliaciones estén implementadas.

| Estado | Requerimientos |
|---|---|
| Implementados en EV-01 | RF-AUT-001–006 (roles contextuales y vinculación de correo incluidas), RF-ADM-001, RF-ADM-003–006, RF-NEG-001–004 (configuración inicial y sucursal principal), RF-CLI-001–003, RF-CLI-006, RF-PRG-001 (solo sellos), RF-PRG-003, RF-PRG-004, RF-PWA-003 (códigos de incorporación) |
| Parciales en EV-01 | RF-ADM-002 (solo aprobar/rechazar; suspender, reactivar y cerrar quedan pendientes), RF-NEG-003 (creación de la sucursal inicial; administración múltiple posterior), RF-PER-004 (validación de contexto en las RPC de EV-01; gestión de empleados posterior) |
| Pendientes de próximas entregas | RF-PER-001–003, RF-PRG-002, RF-PRG-005–007, RF-MOV-001–007, RF-CAN-001–009, RF-REP-001–004, RF-PWA-001, RF-PWA-002, RF-PWA-004 |

## M01 — Autenticación

| ID | Requerimiento | Reglas relacionadas |
|---|---|---|
| RF-AUT-001 | Administradores y propietarios se autentican mediante cuenta permanente confirmada; empleados dispondrán de identidad autenticada individual con enlace/PIN de seis dígitos, sin correo obligatorio, sesión revocable y autorización contextual. La modalidad de empleado se implementará en EV-02. | RN-ID-001, RN-SEG-001 |
| RF-AUT-002 | El sistema creará identidades de cliente invitado mediante autenticación anónima de Supabase, sin exigir datos personales. | RN-ID-002, RN-SEG-008 |
| RF-AUT-003 | El cliente invitado podrá vincular un correo verificable conservando su identidad y beneficios. | RN-ID-003 |
| RF-AUT-004 | La interfaz advertirá que una cuenta invitada no vinculada puede perderse al eliminarse la sesión del dispositivo. | RN-ID-004 |
| RF-AUT-005 | El sistema no fusionará automáticamente identidades independientes. | RN-ID-005 |
| RF-AUT-006 | Una identidad podrá tener roles distintos según el negocio o contexto de plataforma. | RN-ID-001, RN-SEG-002 |

Nota EV-01-HF01: RF-AUT-003 implementa la vinculación de correo preservando el UUID de la sesión, pero la recuperación en otro dispositivo requiere un mecanismo de autenticación posterior que aún no se ha verificado. Queda para EV-04 y la interfaz no debe afirmar que la cuenta ya es recuperable.

## M02 — Administración SaaS

| ID | Requerimiento | Reglas relacionadas |
|---|---|---|
| RF-ADM-001 | Un solicitante podrá registrar un negocio para revisión administrativa. | RN-NEG-001, RN-NEG-004 |
| RF-ADM-002 | El superadministrador podrá aprobar, rechazar, suspender, reactivar y cerrar negocios únicamente según las transiciones y precondiciones permitidas; el cierre conservará historial y auditoría. | RN-NEG-001, RN-NEG-002, RN-NEG-007, RN-NEG-008 |
| RF-ADM-003 | El superadministrador registrará el motivo y la auditoría de las decisiones administrativas. | RN-AUD-001 |
| RF-ADM-004 | Un negocio rechazado podrá subsanar información y reenviar su solicitud. | RN-NEG-003 |
| RF-ADM-005 | El propietario no podrá aprobar su propio negocio. | RN-NEG-002 |
| RF-ADM-006 | Durante el piloto, la activación del negocio será manual. | RN-NEG-005 |

## M03 — Negocios y sucursales

| ID | Requerimiento | Reglas relacionadas |
|---|---|---|
| RF-NEG-001 | El propietario podrá mantener la configuración autorizada de su negocio. | RN-NEG-006, RN-SEG-002 |
| RF-NEG-002 | El RUC será opcional durante el piloto. | RN-NEG-004 |
| RF-NEG-003 | Crear automáticamente la sucursal principal; administración de múltiples sucursales queda diferida. | RN-SUC-001 |
| RF-NEG-004 | Solo operar con negocio aprobado y configuración válida. El dueño podrá preparar programa y recompensa en borrador antes de la aprobación, sin habilitar incorporación u operaciones. La activación simplificada requerirá todas las precondiciones. | RN-NEG-006, RN-PRG-006 |
| RF-NEG-005 | Las sucursales compartirán saldo de clientes y stock de recompensas en el ámbito del negocio. | RN-SUC-001 |

## M04 — Personal y permisos

| ID | Requerimiento | Reglas relacionadas |
|---|---|---|
| RF-PER-001 | El propietario podrá crear/revocar acceso individual de caja, generar/regenerar PIN de seis dígitos (visible solo al emitirse), copiar PIN y enlace, y atender directamente; los permisos se validan en servidor. | RN-SEG-002, RN-SEG-003 |
| RF-PER-002 | La autorización de empleado se limita al negocio y sucursal principal en el alcance inicial; gestión granular por múltiples sucursales diferida. | RN-SEG-003 |
| RF-PER-003 | Caja autorizada (empleado o propietario) identifica clientes, registra compras válidas, confirma canjes y entregas en su contexto permitido; el empleado no gestiona recompensas ni reversiones. | RN-SEG-003 |
| RF-PER-004 | El servidor validará el rol, negocio, sucursal y estado aplicables en cada operación protegida. | RN-SEG-001, RN-SEG-002 |

## M05 — Clientes e inscripciones

| ID | Requerimiento | Reglas relacionadas |
|---|---|---|
| RF-CLI-001 | Incorporación por QR de negocio estable, imprimible y revocable expresamente, o alternativa manual, sin exigir datos personales. Afiliación asistida en caja en EV-02 con recepción segura de tarjeta en el dispositivo del cliente, sin compartir sesión. | RN-QR-001, RN-QR-004 |
| RF-CLI-002 | El sistema mantendrá una inscripción independiente del cliente en cada negocio. | RN-ID-001, RN-SAL-003 |
| RF-CLI-003 | El cliente visualizará únicamente los negocios en los que esté inscrito. | RN-SEG-002 |
| RF-CLI-004 | Mostrar la tarjeta directamente después de la afiliación, con saldo real, progreso, excedentes y recompensas cuando estén implementados; consulta limitada al contexto propio. | RN-SEG-002, RN-AUD-002 |
| RF-CLI-005 | QR de cliente y código manual de seis dígitos identifican al cliente, no autorizan acceso a cuenta ni canje. | RN-QR-002 |
| RF-CLI-006 | Los flujos con QR tendrán una alternativa manual. | RN-QR-004 |

## M06 — Programas de fidelización

| ID | Requerimiento | Reglas relacionadas |
|---|---|---|
| RF-PRG-001 | Configurar inicialmente un programa de sellos por compra/visita válida con asistente comercial; modalidad de puntos diferida. | RN-PRG-001, RN-ACU-001, RN-ACU-003 |
| RF-PRG-002 | El sistema manejará los estados borrador, activo, en liquidación y cerrado. | RN-PRG-002 |
| RF-PRG-003 | Solo existirá un programa activo u operativo por negocio. | RN-PRG-003 |
| RF-PRG-004 | Conservar versiones históricas y efecto prospectivo; bloquear modalidad, reglas de acumulación y reemplazo desde primera afiliación o acumulación, lo que ocurra primero. Edición cosmética permitida. | RN-PRG-004 |
| RF-PRG-005 | En liquidación se permitirán canjes válidos, pero no acumulaciones. | RN-PRG-005 |
| RF-PRG-006 | Tras la liquidación, el sistema impedirá cerrar un programa con saldos pendientes y activar un sucesor antes del cierre; no eliminará ni modificará directamente saldos para forzar el cierre. | RN-PRG-007, RN-PRG-008 |
| RF-PRG-007 | El sistema no convertirá automáticamente puntos y sellos entre programas. | RN-PRG-009 |

## M07 — Movimientos y acumulaciones

| ID | Requerimiento | Reglas relacionadas |
|---|---|---|
| RF-MOV-001 | Personal de caja autorizado, incluido propietario, podrá registrar consumo válido para cliente inscrito; la incorporación asistida no inventa una compra ni sella automáticamente. | RN-NEG-006, RN-ACU-001, RN-SEG-003 |
| RF-MOV-002 | Para puntos, el sistema calculará `floor(monto_consumido / monto_base) × puntos_configurados`. | RN-ACU-001 |
| RF-MOV-003 | El sistema no acumulará residuos monetarios entre compras. | RN-ACU-002 |
| RF-MOV-004 | Para sellos, el sistema otorgará un sello por cada operación válida registrada por personal autorizado, aplicando el consumo mínimo opcional y la autorización de visitas sin consumo configurados en el programa. | RN-ACU-003, RN-ACU-004 |
| RF-MOV-005 | El saldo materializado y el movimiento auditable se actualizarán en una misma transacción. | RN-SAL-001, RN-OPS-001 |
| RF-MOV-006 | Las operaciones confirmadas no podrán editarse ni eliminarse. | RN-AUD-002 |
| RF-MOV-007 | Las acumulaciones críticas serán idempotentes y resistentes a concurrencia. | RN-OPS-001, RN-OPS-002 |

## M08 — Recompensas y canjes

| ID | Requerimiento | Reglas relacionadas |
|---|---|---|
| RF-CAN-001 | Persistir la primera recompensa (nombre, costo en sellos y stock) durante EV-01.1; EV-03 habilita varias sobre el saldo compartido. Descripción, imagen opcional, condiciones avanzadas y stock ilimitado se conservan como capacidades objetivo diferidas respecto de la UI inicial. | RN-REC-001 |
| RF-CAN-002 | El cliente podrá crear una solicitud de canje pendiente sin reservar saldo ni stock. | RN-CAN-001 |
| RF-CAN-003 | Un QR de canje y alternativa manual autorizan temporalmente una solicitud durante 60 segundos inicialmente, de un solo uso y validados en servidor. | RN-QR-003 |
| RF-CAN-004 | Al confirmar, el servidor revalidará permisos, saldo, stock, vigencia y condiciones. | RN-CAN-002, RN-SEG-001 |
| RF-CAN-005 | La confirmación descontará saldo y stock y registrará el movimiento atómicamente. | RN-CAN-003, RN-OPS-001 |
| RF-CAN-006 | Manejar PENDING, CONFIRMED, DELIVERED, EXPIRED, CANCELLED, REVERSED e INVALIDATED. Entrega posterior registra fecha y actor autorizado sin descuento adicional, foto o firma; permitir diferirla sin bloquear caja, con una sola acción por canje actual. | RN-CAN-004, RN-CAN-006 |
| RF-CAN-007 | El sistema invalidará solicitudes pendientes por cambios de costo, condiciones de canje, vigencia o desactivación; no por nombre, imagen, descripción informativa o stock, que se revalidará al confirmar. | RN-CAN-002, RN-CAN-005 |
| RF-CAN-008 | Solo un propietario autorizado podrá revertir una operación una vez y con motivo. | RN-REV-001, RN-REV-002 |
| RF-CAN-009 | La reversión no podrá generar saldo negativo; un canje solo podrá revertirse ordinariamente desde `CONFIRMED` y antes de pasar a `DELIVERED`. | RN-REV-003, RN-REV-004 |

## M09 — Reportes

| ID | Requerimiento | Reglas relacionadas |
|---|---|---|
| RF-REP-001 | El propietario podrá consultar estadísticas operativas limitadas a su negocio. | RN-SEG-002, RN-REP-001 |
| RF-REP-002 | Los reportes identificarán como cliente activo a quien tenga al menos una compra válida en el periodo. | RN-REP-001 |
| RF-REP-003 | Los reportes identificarán como cliente recurrente a quien tenga dos o más compras válidas en el periodo. | RN-REP-002 |
| RF-REP-004 | Los reportes aclararán que el consumo registrado no representa necesariamente la facturación total. | RN-REP-003 |

## M10 — Experiencia móvil y PWA

| ID | Requerimiento | Reglas relacionadas |
|---|---|---|
| RF-PWA-001 | La interfaz será responsive y podrá instalarse como PWA. | RN-OPS-003 |
| RF-PWA-002 | Las acumulaciones, confirmaciones de canje y reversiones requerirán conexión en línea. | RN-OPS-003 |
| RF-PWA-003 | Los identificadores usados por QR no contendrán datos personales, serán impredecibles y revocables según su finalidad. | RN-QR-005 |
| RF-PWA-004 | Diseñar para autonomía y baja fricción: conservar objetivo de compra <15 s del piloto y objetivo UX propuesto de sello <5 s; medir por separado y no presentar metas como resultados. | RN-REP-004 |

## Requerimientos no funcionales transversales

| ID | Requerimiento | Reglas relacionadas |
|---|---|---|
| RNF-SEG-001 | Aislamiento estricto de datos y operaciones entre negocios mediante RLS y permisos explícitos. | RN-SEG-001, RN-SEG-002 |
| RNF-SEG-002 | Ninguna clave privilegiada se expondrá al frontend y se aplicará mínimo privilegio. | RN-SEG-004 |
| RNF-SEG-003 | Las operaciones críticas se validarán en servidor y no permitirán escritura directa de saldos desde clientes. | RN-SEG-001, RN-SAL-001 |
| RNF-SEG-004 | Toda comunicación en ambientes desplegados se realizará mediante HTTPS; las excepciones técnicas del entorno local deberán permanecer limitadas a desarrollo. | — |
| RNF-SEG-005 | Las operaciones sensibles aplicarán límites de intentos y controles de frecuencia validados en servidor, con umbrales definidos antes de su implementación y prueba. | RN-SEG-005 |
| RNF-DAT-001 | Los importes usarán precisión decimal exacta; puntos y sellos serán enteros. | RN-SAL-002 |
| RNF-OPS-001 | Acumulaciones, canjes y reversiones serán transaccionales, idempotentes y seguras ante concurrencia. | RN-OPS-001, RN-OPS-002 |
| RNF-AUD-001 | Las acciones administrativas y operativas críticas dejarán auditoría. | RN-AUD-001, RN-AUD-002 |
| RNF-PRV-001 | Se minimizarán datos personales y se revisarán privacidad y condiciones legales antes del piloto. | RN-SEG-008 |
| RNF-RES-001 | Existirán respaldos y pruebas de restauración antes de operar con datos reales. | RN-SEG-007 |
| RNF-MIG-001 | Todo cambio de base de datos se realizará mediante migraciones versionadas. | RN-SEG-006 |
| RNF-UX-001 | Interfaz mobile-first, responsive, de lenguaje cotidiano y navegación por actor. Tareas críticas utilizables sin asistencia del desarrollador (objetivo 100% de autonomía medido con personas nuevas antes del piloto). | — |
| RNF-REN-001 | Las interacciones medidas deberán responder en menos de 2 segundos bajo condiciones de prueba previamente definidas y documentadas. | — |
| RNF-CMP-001 | La aplicación será compatible con navegadores modernos soportados de Android, iOS y escritorio; la matriz y versiones concretas se definirán antes de la validación técnica. | — |
| RNF-CAL-001 | El frontend mantendrá código modular por funcionalidades y TypeScript en modo estricto. | — |
| RNF-ACC-001 | La interfaz contemplará contraste legible, navegación operable y controles identificables y utilizables; los criterios verificables se definirán antes de la validación técnica. | — |
| RNF-ESC-001 | La incorporación y configuración de nuevos negocios se realizará mediante datos y permisos, sin cambios de código ni despliegues específicos por negocio. | RN-SEG-002 |

## Exclusiones trazables

`EXC-001`: aplicaciones nativas; `EXC-002`: pagos automáticos; `EXC-003`: integración POS; `EXC-004`: Yape/Plin; `EXC-005`: facturación electrónica; `EXC-006`: marketplace; `EXC-007`: geolocalización; `EXC-008`: WhatsApp/SMS; `EXC-009`: notificaciones push; `EXC-010`: cashback; `EXC-011`: referidos; `EXC-012`: inteligencia artificial; `EXC-013`: transferencias de puntos; `EXC-014`: programas simultáneos; `EXC-015`: vencimiento automático; `EXC-016`: operaciones offline; `EXC-017`: fusión de cuentas; `EXC-018`: contabilidad; `EXC-019`: inventario comercial.

## Revisión cuantitativa y de alcance

### Conteo vigente

| Categoría | Cantidad | Desglose |
|---|---:|---|
| RF | 58 | M01: 6; M02: 6; M03: 5; M04: 4; M05: 6; M06: 7; M07: 7; M08: 9; M09: 4; M10: 4. |
| RNF | 17 | Seguridad: 5; datos: 1; operación: 1; auditoría: 1; privacidad: 1; respaldo: 1; migraciones: 1; UX: 1; rendimiento: 1; compatibilidad: 1; calidad de código: 1; accesibilidad: 1; escalabilidad operativa: 1. |
| Total RF + RNF | 75 | 58 funcionales y 17 no funcionales. |

La línea base original informada contenía 45 RF y 15 RNF, pero su catálogo de identificadores y enunciados no está disponible en este repositorio. Por ello no es posible establecer una correspondencia uno a uno ni afirmar cuáles fueron añadidos, divididos, combinados u omitidos. No se eliminan requisitos para ajustar cantidades.

### Cobertura de los 15 RNF originales informados

| # | RNF original | Cobertura actual | Estado |
|---:|---|---|---|
| 1 | Aislamiento estricto entre negocios | `RNF-SEG-001` | Cubierto |
| 2 | Validación de permisos en el servidor | `RNF-SEG-003` | Cubierto |
| 3 | Comunicación HTTPS | `RNF-SEG-004` | Cubierto tras revisión |
| 4 | Prevención de manipulación de saldos | `RNF-SEG-003`, `RNF-OPS-001` | Cubierto |
| 5 | Limitación de intentos en operaciones sensibles | `RNF-SEG-005` | Cubierto tras revisión |
| 6 | Operaciones transaccionales e idempotentes | `RNF-OPS-001` | Cubierto |
| 7 | Interfaz mobile-first y responsive | `RNF-UX-001`, `RF-PWA-001` | Cubierto tras revisión |
| 8 | Respuesta inferior a 2 segundos bajo condiciones definidas | `RNF-REN-001` | Cubierto tras revisión |
| 9 | Navegadores modernos de Android, iOS y escritorio | `RNF-CMP-001` | Cubierto tras revisión |
| 10 | Código modular y TypeScript estricto | `RNF-CAL-001` | Cubierto tras revisión |
| 11 | Trazabilidad de operaciones críticas | `RNF-AUD-001` | Cubierto |
| 12 | Minimización de datos personales | `RNF-PRV-001` | Cubierto |
| 13 | Respaldos y restauración | `RNF-RES-001` | Cubierto |
| 14 | Accesibilidad: contraste, navegación y controles | `RNF-ACC-001` | Cubierto tras revisión |
| 15 | Nuevos negocios sin cambios de código | `RNF-ESC-001` | Cubierto tras revisión |

Los 17 RNF actuales cubren los 15 conceptos originales y conservan requisitos adicionales ya aprobados sobre precisión monetaria, claves privilegiadas/mínimo privilegio y migraciones versionadas. No se afirma una equivalencia de identificadores con la fuente original no disponible.

### Posibles ampliaciones o descomposición adicional

Los siguientes son **candidatos de revisión**, no ampliaciones confirmadas, porque pueden ser requisitos independientes o detalles derivados de decisiones aprobadas:

- `RF-AUT-004` (advertencia UX), `RF-ADM-003` (auditoría explícita), `RF-ADM-006` (activación manual) y `RF-NEG-002` (RUC opcional).
- `RF-REP-004` (aclaración de alcance de reportes) y `RF-PWA-004` (objetivo de tiempo convertido en requisito de diseño).
- `RF-MOV-005`, `RF-MOV-007` y parte de `RF-CAN-004`/`RF-CAN-005`, que expresan como RF garantías también cubiertas por RNF transversales.
- `RF-PWA-003`, que lleva al módulo PWA controles de identificadores ya definidos en reglas de seguridad/QR.
- La separación detallada de reversiones en `RF-CAN-008` y `RF-CAN-009`.

### Solapamientos identificados

- `RF-CLI-001` ya menciona una alternativa manual y se solapa parcialmente con `RF-CLI-006`, que generaliza la alternativa a todos los flujos QR.
- `RF-MOV-005` se solapa con `RNF-OPS-001` en atomicidad; `RF-MOV-007` se solapa con el mismo RNF en idempotencia y concurrencia.
- `RF-CAN-004` se solapa con `RNF-SEG-003` respecto de validación crítica en servidor.
- `RF-PWA-003` se solapa con controles transversales de privacidad y seguridad, aunque conserva valor como requisito visible de M10.

La revisión 2.4 no detectó contradicciones funcionales activas entonces; CD-01 actualiza alcance y registra las brechas pendientes en UX-05. Los solapamientos se conservan para revisión contra la línea base original.

## Clasificación comercial CD-01
- EV-01.1: ampliaciones RF-AUT-001 (propietario), RF-ADM-001–006 en lo ya soportado, RF-NEG-001–004, RF-CLI-001–003/006, RF-PRG-001/003/004, RF-CAN-001 (primera recompensa), RF-PWA-003. No asumir que todo RF está implementado por EV-01.
- EV-02: RF-AUT-001 (caja), RF-PER-001–004 con alcance simple, RF-CLI-001/004–006, RF-MOV-001/004–007. Saldo y ledger reales.
- EV-03: RF-CAN-001–009 (catálogo, canje, entrega y corrección); RF-CLI-004 (recompensas).
- EV-04: RF-AUT-003/004 (recuperación/advertencia), RF-REP-001–004 básicos, RF-PWA-001/002/004. Offline es una evaluación; no transacciones offline en alcance vigente.
- Diferidos: RF-NEG-003/005 y RF-PER-002 en su parte multisucursal; RF-PRG-001/002/005–007 en su parte puntos/liquidación/cierre; RF-MOV-002/003 para puntos; RF-ADM-002 en su parte de ciclo avanzado (contención/suspensión necesaria antes del piloto a definir). No borrar sus pruebas ni invariantes.
- EV-05 y transversal: todos los RNF, permisos, seguridad, restauración y pruebas críticas de autonomía. Mantener trazabilidad y conteos de 58 RF y 17 RNF.
