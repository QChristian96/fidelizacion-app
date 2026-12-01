# Reglas de negocio

## Convenciones

Cada regla posee un identificador estable `RN-<ÁREA>-<NÚMERO>`. Los estados se muestran en mayúsculas como valores conceptuales; los nombres físicos se definirán al diseñar la base de datos.

## Identidad

| ID | Regla |
|---|---|
| RN-ID-001 | Existe una identidad única por cuenta; puede participar en múltiples negocios y tener roles contextuales distintos. |
| RN-ID-002 | Los clientes invitados usan autenticación anónima de Supabase y no requieren datos personales obligatorios. |
| RN-ID-003 | Un invitado puede vincular un correo verificable y conservar la misma identidad y beneficios. La recuperación en otro dispositivo requiere un mecanismo de autenticación posterior y queda pendiente para EV-04. |
| RN-ID-004 | Debe advertirse que una cuenta invitada sin vinculación puede perderse si se elimina la sesión del dispositivo; la vinculación de correo no debe presentarse como recuperación hasta verificarla. |
| RN-ID-005 | Las cuentas independientes no se fusionan automáticamente. |

## Negocios y sucursales

| ID | Regla |
|---|---|
| RN-NEG-001 | Los estados del negocio son `PENDING`, `ACTIVE`, `REJECTED`, `SUSPENDED` y `CLOSED`. |
| RN-NEG-002 | Solo un superadministrador autorizado puede aprobar negocios; un propietario no puede aprobar el suyo. |
| RN-NEG-003 | Un negocio rechazado puede subsanar y reenviar su solicitud. |
| RN-NEG-004 | El RUC es opcional durante el piloto. |
| RN-NEG-005 | La activación durante el piloto es manual. |
| RN-NEG-006 | Solo un negocio `ACTIVE` y correctamente configurado puede operar. Un negocio `SUSPENDED` no acumula ni canjea. |
| RN-NEG-007 | Las únicas transiciones de negocio son `PENDING -> ACTIVE/REJECTED`, `REJECTED -> PENDING`, `ACTIVE -> SUSPENDED/CLOSED` y `SUSPENDED -> ACTIVE/CLOSED`; `CLOSED` no tiene transiciones de salida. |
| RN-NEG-008 | `CLOSED` es definitivo y solo un superadministrador puede autorizarlo cuando todos los programas estén cerrados, no existan saldos pendientes ni canjes `CONFIRMED` sin entregar; el historial y la auditoría se conservan. |
| RN-SUC-001 | Las sucursales comparten el saldo de cada cliente y el stock de recompensas en el ámbito del negocio. |

## Programas

| ID | Regla |
|---|---|
| RN-PRG-001 | Un programa es de puntos por consumo o de sellos por compra/visita válida. |
| RN-PRG-002 | Los estados conceptuales del programa son `DRAFT`, `ACTIVE`, `LIQUIDATING` y `CLOSED`. |
| RN-PRG-003 | Un negocio tiene como máximo un programa activo; no se admiten programas simultáneos. |
| RN-PRG-004 | Los cambios de reglas tienen efecto prospectivo y conservan versiones históricas aplicables a cada operación. |
| RN-PRG-005 | Durante `LIQUIDATING` se permiten canjes válidos, pero no acumulaciones. |
| RN-PRG-006 | Para operar normalmente se requiere al menos una sucursal activa, un programa operativo y una recompensa activa; en liquidación solo se permiten canjes válidos. |
| RN-PRG-007 | El cierre requiere liquidación previa y se bloquea mientras existan saldos pendientes. No se eliminan excepcionalmente ni se modifican directamente saldos para cerrar; los casos excepcionales quedan fuera del MVP. |
| RN-PRG-008 | No se activa un programa sucesor hasta que el anterior esté cerrado. |
| RN-PRG-009 | No existe conversión automática entre puntos y sellos. |

## Acumulación y saldos

| ID | Regla |
|---|---|
| RN-ACU-001 | Los puntos otorgados son `floor(monto_consumido / monto_base) × puntos_configurados`. |
| RN-ACU-002 | Los residuos monetarios no se acumulan entre compras. |
| RN-ACU-003 | Se otorga un sello por cada operación válida registrada por personal autorizado. El programa puede exigir un consumo mínimo y solo puede aceptar visitas sin consumo cuando así esté configurado. |
| RN-ACU-004 | En el MVP no existen restricciones diarias para sellos ni validación automática de productos; esto no elimina las demás validaciones de operación, autorización e idempotencia. |
| RN-SAL-001 | El saldo materializado en `loyalty_accounts` y el movimiento en `loyalty_transactions` se actualizan en una misma transacción; el cliente no escribe saldos directamente. |
| RN-SAL-002 | Los importes monetarios usan precisión decimal exacta. Los puntos, sellos y sus saldos son enteros. |
| RN-SAL-003 | No hay saldos negativos, transferencias entre clientes o negocios ni vencimiento automático en el MVP. |

## Recompensas y canjes

| ID | Regla |
|---|---|
| RN-REC-001 | Un programa admite múltiples recompensas con nombre, descripción, imagen opcional, costo, condiciones, estado y stock limitado o ilimitado. |
| RN-CAN-001 | Una solicitud pendiente no reserva saldo ni stock. |
| RN-CAN-002 | En la confirmación se revalidan permisos, saldo, stock, vigencia y condiciones. |
| RN-CAN-003 | La deducción de saldo y stock y el registro del movimiento son atómicos; deben evitar duplicados y condiciones de carrera. |
| RN-CAN-004 | Los estados de canje son `PENDING`, `CONFIRMED`, `DELIVERED`, `EXPIRED`, `CANCELLED` y `REVERSED`. `DELIVERED` ocurre después de `CONFIRMED`; la reversión ordinaria solo parte de `CONFIRMED` antes de la entrega. |
| RN-CAN-005 | Se invalidan solicitudes pendientes por cambios de costo, condiciones de canje, vigencia o desactivación. No se invalidan por nombre, imagen, descripción informativa o stock; el stock se revalida al confirmar. Los cambios no afectan retroactivamente canjes confirmados. |
| RN-CAN-006 | Al pasar a `DELIVERED` se registran la fecha y el empleado responsable. No se requieren fotografías ni firmas en el MVP. |

## Correcciones y reversiones

| ID | Regla |
|---|---|
| RN-AUD-001 | Toda acción crítica administrativa u operativa deja evidencia auditable del actor, contexto, momento y motivo cuando corresponda. |
| RN-AUD-002 | Las operaciones confirmadas no se editan ni eliminan; las correcciones usan movimientos compensatorios auditables. |
| RN-REV-001 | Solo un propietario autorizado puede realizar una reversión e indicar un motivo. |
| RN-REV-002 | Una operación no puede revertirse dos veces. |
| RN-REV-003 | Una reversión no puede generar saldo negativo. |
| RN-REV-004 | Un canje solo puede revertirse ordinariamente desde `CONFIRMED` y mientras el premio no haya pasado a `DELIVERED`. |

## QR e identificadores

| ID | Regla |
|---|---|
| RN-QR-001 | El QR de negocio permite incorporarse al programa del negocio. |
| RN-QR-002 | El QR de cliente identifica al consumidor, pero no autoriza acceso a la cuenta ni canjes. |
| RN-QR-003 | El QR de canje autoriza por cinco minutos, es de un solo uso y no sustituye las validaciones de confirmación. |
| RN-QR-004 | Todo flujo de escaneo tiene una alternativa manual. |
| RN-QR-005 | Los identificadores no contienen información personal, son impredecibles y revocables según su finalidad. |

## Seguridad y operación

| ID | Regla |
|---|---|
| RN-SEG-001 | Los permisos y precondiciones críticas se validan en el servidor; nunca se confía exclusivamente en el frontend. |
| RN-SEG-002 | Los datos y operaciones se aíslan estrictamente por negocio mediante RLS y permisos explícitos. |
| RN-SEG-003 | Un empleado opera únicamente en las sucursales que tiene autorizadas. |
| RN-SEG-004 | Se aplica mínimo privilegio y ninguna clave privilegiada se expone al frontend. |
| RN-SEG-005 | Deben existir controles contra abuso de cuentas invitadas y códigos QR. |
| RN-SEG-006 | Los cambios de base de datos se distribuyen como migraciones versionadas. |
| RN-SEG-007 | Antes de datos reales deben existir respaldos y pruebas de restauración. |
| RN-SEG-008 | Se minimizan datos personales y se revisan privacidad y condiciones legales antes del piloto. |
| RN-OPS-001 | Acumulaciones, canjes y reversiones son transaccionales e idempotentes. |
| RN-OPS-002 | Las operaciones críticas controlan concurrencia y duplicidad. |
| RN-OPS-003 | La PWA no ejecuta operaciones transaccionales críticas sin conexión. |

## Reportes y métricas

| ID | Regla |
|---|---|
| RN-REP-001 | Cliente activo: al menos una compra válida durante el periodo consultado. |
| RN-REP-002 | Cliente recurrente: dos o más compras válidas durante el periodo consultado. |
| RN-REP-003 | El consumo registrado no representa necesariamente la facturación total del negocio. |
| RN-REP-004 | Registrar una compra en menos de 15 segundos es un objetivo propuesto de validación, no un resultado alcanzado. |

## Pendientes funcionales resueltos en la revisión 2.4

- `PEN-DOM-001`: resuelto por `RN-ACU-003` y `RN-ACU-004`.
- `PEN-DOM-002`: resuelto por `RN-PRG-007`; no habrá mecanismo excepcional en el MVP.
- `PEN-DOM-003`: resuelto por `RN-CAN-004`, `RN-CAN-006` y `RN-REV-004`.
- `PEN-DOM-004`: resuelto por `RN-NEG-007` y `RN-NEG-008`.
- `PEN-DOM-005`: resuelto por `RN-CAN-005`.

La implementación física y los permisos concretos se diseñarán en las etapas correspondientes, sin reabrir estas decisiones funcionales salvo aprobación explícita.
