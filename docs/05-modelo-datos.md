# Modelo lógico de datos consolidado — Etapa 2.7.1

**CD-01:** este catálogo de 25 entidades es el modelo objetivo histórico, no una lista de tablas obligatorias para el piloto. [UX-05](UX05_BASELINE.md) delimita la prioridad y [EV-01.1](EV01_1_IMPLEMENTATION_PLAN.md) define el incremento propuesto. Los contratos físicos EV-01 no cambian por este documento.

## Alcance y estado

Este documento consolida el modelo lógico preliminar del MVP. Define entidades, atributos, tipos lógicos, claves, relaciones, restricciones e índices requeridos, pero **no constituye SQL ni autoriza crear tablas o migraciones**. Las políticas RLS, funciones RPC y detalles físicos se resolverán en etapas posteriores autorizadas.

El modelo contiene **25 entidades lógicas**: `auth.users`, administrada por Supabase Auth, y 24 entidades de aplicación. Se evita duplicar credenciales o datos personales de Auth.

**Estado:** 2.7.1 cerrada documentalmente el 2026-12-01. EV-01 implementó un subconjunto vertical del modelo y EV-01.1 Bloque 1 agregó `rewards`, `reward_versions` y `reward_inventory` mediante una quinta migración local. EV-01-HF01 eliminó `private.bootstrap_settings` y el fingerprint SHA-256 del código manual. El resto permanece como modelo objetivo para entregas posteriores. Los contratos vigentes están en [EV-01](11-permisos-y-rpc-ev01.md) y [EV-01.1](EV01_1_CONTRACTS.md).

### Resultado de la revisión del modelo preliminar

- Se eliminó la ambigüedad entre “Identidad” y “Cliente”: `auth.users` representa la identidad y `customer_enrollments` su participación por negocio.
- Se consolidó el ciclo de solicitud, confirmación, entrega y reversión sin editar movimientos confirmados.
- Se reemplazaron referencias tenant simples por FK compuestas con `business_id`.
- Se separó inventario compartido de la recompensa para permitir bloqueo y control de concurrencia.
- No se detectaron contradicciones con las reglas aprobadas. Se corrigió en el plan de pruebas un conteo histórico que indicaba 63 criterios donde existen 71.
- Los vacíos funcionales encontrados se enumeran al final y no fueron resueltos por inferencia.

## Convenciones de tipos

| Tipo lógico | Uso |
|---|---|
| `uuid` | Identificadores impredecibles. Todos los PK de entidad, salvo tablas puente, usan UUID. |
| `text` | Texto Unicode; los límites físicos se definen en cada migración autorizada. |
| `boolean` | Indicadores binarios cuando no existe un ciclo de estados aprobado. |
| `integer` | Puntos, sellos, costo de recompensas, stock y números de versión; nunca fraccionarios. |
| `bigint` | Secuencias monotónicas o versiones de concurrencia cuando se requieran. |
| `decimal_exact` | Importes PEN sin coma flotante. EV-01 usa `numeric(12, 2)`; el resto conserva la misma precisión salvo decisión posterior. |
| `timestamptz` | Instantes en UTC. |
| `jsonb_restringido` | Metadatos no operativos con esquema/límites definidos; no reemplaza columnas ni relaciones. |
| `enum` | Conjunto cerrado de valores aprobados; se muestra en mayúsculas. |

Reglas generales:

- Todas las entidades multiempresa incluyen `business_id` y timestamps de creación.
- Salvo indicación distinta, atributos terminados en `_id` son `uuid`; timestamps `*_at`, `*_from`, `*_to` y campos `effective_*` son `timestamptz`; nombres, rutas, hashes y motivos son `text`.
- Las referencias tenant a tenant usan FK compuestas con `business_id`; no se admite una FK solo por `id` cuando podría cruzar negocios.
- Los importes incluyen moneda `PEN` en el negocio y no se convierten entre monedas en el MVP.
- Los tokens que autorizan operaciones se almacenan solo como verificadores. EV-01.1 exceptúa el QR público de incorporación: no contiene PII ni autoriza acceso u operaciones, se almacena recuperable y conserva SHA-256 para búsqueda y compatibilidad legacy. El código manual continúa solo en bcrypt.
- Timestamps operativos son del servidor; no se confía en la hora del cliente.

## Catálogo de entidades

### Identidad y acceso

| Entidad | Atributos principales y tipos | Claves, restricciones e índices |
|---|---|---|
| **`auth.users`** (externa) | `id uuid`, `is_anonymous boolean`, correo verificable opcional y metadatos gestionados por Auth. | PK `id`. Supabase Auth es la fuente de verdad. Vincular correo conserva el mismo `id`; no existe fusión automática. |
| **`platform_memberships`** | `user_id uuid`, `role enum(SUPERADMIN)`, `is_active boolean`, `assigned_at timestamptz`, `assigned_by uuid`. | PK/FK `user_id -> auth.users`. Índice por `(role, is_active)`. Solo identidades permanentes pueden asumir este rol. |
| **`business_memberships`** | `id uuid`, `business_id uuid`, `user_id uuid`, `is_active boolean`, `created_at`, `deactivated_at?`. | PK `id`; UQ `(business_id, user_id)`; UQ auxiliar `(business_id, id)`; FK a negocio y Auth. Índices por `user_id` y `(business_id, is_active)`. |
| **`business_membership_roles`** | `business_id uuid`, `membership_id uuid`, `role enum(OWNER, EMPLOYEE)`, `assigned_at`, `assigned_by uuid`. | PK `(business_id, membership_id, role)`; FK compuesta a membresía. Permite más de un rol contextual sin duplicar identidad. |
| **`membership_branches`** | `business_id uuid`, `membership_id uuid`, `branch_id uuid`, `assigned_at`, `assigned_by uuid`. | PK `(business_id, membership_id, branch_id)`; FK compuestas a membresía y sucursal. Índice inverso `(business_id, branch_id, membership_id)`. Solo aplica a empleados. |

### Administración SaaS y estructura empresarial

| Entidad | Atributos principales y tipos | Claves, restricciones e índices |
|---|---|---|
| **`businesses`** | `id uuid`, `name text`, `ruc text?`, `currency enum(PEN)`, `status enum(PENDING, ACTIVE, REJECTED, SUSPENDED, CLOSED)`, `created_by uuid`, `created_at`, `updated_at`, `closed_at?`. | PK `id`; nombre obligatorio; RUC opcional y único global cuando existe (decisión aprobada). Índices por `status`, `created_by` y RUC no nulo. |
| **`business_applications`** | `id uuid`, `business_id uuid`, `revision integer`, `submitted_name text`, `submitted_ruc text?`, `submitted_by uuid`, `submitted_at`, `status enum(PENDING, APPROVED, REJECTED)`, `reviewed_by uuid?`, `reviewed_at?`, `decision_reason text?`. | PK; UQ `(business_id, revision)`; FK a negocio/Auth. Índices `(status, submitted_at)` y `(business_id, submitted_at desc)`. Cada reenvío crea una revisión, no sobrescribe la anterior. |
| **`business_status_events`** | `id uuid`, `business_id uuid`, `sequence bigint`, `from_status enum?`, `to_status enum`, `actor_user_id uuid`, `reason text?`, `occurred_at`. | PK; UQ `(business_id, sequence)`; FK a negocio/Auth. Índice `(business_id, occurred_at desc)`. Append-only; registra las transiciones aprobadas y el cierre definitivo. |
| **`branches`** | `id uuid`, `business_id uuid`, `name text`, `is_active boolean`, `created_at`, `updated_at`. | PK; UQ `(business_id, id)`; índices `(business_id, is_active)` y `(business_id, name)`. No almacena saldos ni stock propios. |

### Clientes, afiliaciones e identificación

| Entidad | Atributos principales y tipos | Claves, restricciones e índices |
|---|---|---|
| **`customer_enrollments`** | `id uuid`, `business_id uuid`, `user_id uuid`, `enrolled_at`, `enrollment_source enum(QR, MANUAL)`. | PK; UQ `(business_id, user_id)` y UQ `(business_id, id)`; FK a negocio/Auth. Índice por `user_id`. La identidad puede ser anónima o permanente. |
| **`business_join_codes`** | `id uuid`, `business_id uuid`, `token_hash text`, `created_at`, `revoked_at?`, `created_by uuid`. | PK; UQ `token_hash`; FK a negocio/Auth. Índice `(business_id, revoked_at)`. El código incorpora al negocio/programa operativo, no autoriza operaciones. |
| **`customer_identifiers`** | `id uuid`, `business_id uuid`, `enrollment_id uuid`, `token_hash text`, `created_at`, `revoked_at?`. | PK; UQ `token_hash`; FK compuesta a afiliación. Índice `(business_id, enrollment_id, revoked_at)`. Identifica al cliente, sin autenticarlo ni autorizar canjes. |

No se crea una tabla `customers` separada: la identidad global reside en `auth.users` y su participación contextual en `customer_enrollments`. Esto preserva beneficios al vincular correo y evita duplicidad o fusión implícita.

### Programas, versiones y recompensas

| Entidad | Atributos principales y tipos | Claves, restricciones e índices |
|---|---|---|
| **`loyalty_programs`** | `id uuid`, `business_id uuid`, `type enum(POINTS, STAMPS)`, `status enum(DRAFT, ACTIVE, LIQUIDATING, CLOSED)`, `name text`, `created_at`, `activated_at?`, `liquidating_at?`, `closed_at?`. | PK; UQ `(business_id, id)`. Índice `(business_id, status)` y unicidad condicionada de un `ACTIVE` por negocio. El tipo no cambia durante el programa. |
| **`program_versions`** | `id uuid`, `business_id uuid`, `program_id uuid`, `version integer`, `effective_from`, `effective_to?`, `points_base_amount decimal_exact?`, `points_per_base integer?`, `stamps_minimum_amount decimal_exact?`, `allow_zero_amount_visits boolean`, `created_by uuid`, `created_at`. | PK; UQ `(business_id, program_id, version)`; FK compuesta a programa. Intervalos no superpuestos. Checks condicionales según tipo y enteros positivos. Índice de vigencia `(business_id, program_id, effective_from desc)`. |
| **`rewards`** | `id uuid`, `business_id uuid`, `program_id uuid`, `is_active boolean`, `stock_mode enum(UNLIMITED, LIMITED)`, `created_at`, `updated_at`, `deactivated_at?`. | PK; UQ `(business_id, id)`; FK compuesta a programa. Índices `(business_id, program_id, is_active)` y por programa. |
| **`reward_versions`** | `id uuid`, `business_id uuid`, `reward_id uuid`, `version integer`, `name text`, `description text?`, `image_path text?`, `cost integer`, `conditions_text text?`, `valid_from timestamptz?`, `valid_to timestamptz?`, `effective_from`, `effective_to?`, `created_by uuid`, `created_at`. | PK; UQ `(business_id, reward_id, version)`; FK compuesta a recompensa. `cost > 0`; vigencias coherentes; versiones no superpuestas. Índice por recompensa/vigencia. |
| **`reward_inventory`** | `reward_id uuid`, `business_id uuid`, `available_quantity integer`, `updated_at`. | PK/FK compuesta `(business_id, reward_id)`; solo para `LIMITED`; check `available_quantity >= 0`. Una fila por recompensa, compartida por todas las sucursales. |

Las solicitudes pendientes apuntan a una versión de recompensa. Un cambio crítico (costo, condiciones, vigencia o desactivación) las invalida; cambios informativos o de stock no. Los canjes confirmados conservan su versión histórica.

### Saldos, acumulaciones y libro inmutable

| Entidad | Atributos principales y tipos | Claves, restricciones e índices |
|---|---|---|
| **`loyalty_accounts`** | `id uuid`, `business_id uuid`, `enrollment_id uuid`, `program_id uuid`, `balance integer`, `created_at`, `updated_at`. | PK; UQ `(business_id, enrollment_id, program_id)` y UQ `(business_id, id)`; FK compuestas a afiliación/programa. Check `balance >= 0`. Índices por afiliación y `(business_id, program_id, balance)`. |
| **`accumulation_operations`** | `id uuid`, `business_id uuid`, `branch_id uuid`, `enrollment_id uuid`, `account_id uuid`, `program_version_id uuid`, `performed_by_membership_id uuid`, `operation_kind enum(PURCHASE, VISIT)`, `consumption_amount decimal_exact?`, `benefit_awarded integer`, `occurred_at`, `created_at`, `idempotency_record_id uuid`. | PK; UQ `(business_id, idempotency_record_id)`; FK compuestas a todo contexto. `benefit_awarded > 0`; monto requerido para puntos/consumos y visitas sin monto solo si la versión lo permite. Índices por cliente/periodo, sucursal/periodo y programa/periodo. Append-only. |
| **`loyalty_transactions`** | `id uuid`, `business_id uuid`, `account_id uuid`, `program_version_id uuid`, `branch_id uuid?`, `actor_membership_id uuid?`, `kind enum(ACCRUAL, REDEMPTION, REVERSAL)`, `delta integer`, `balance_after integer`, `accumulation_operation_id uuid?`, `redemption_request_id uuid?`, `reversal_id uuid?`, `created_at`. | PK; UQ `(business_id, id)`; exactamente una referencia de origen; signo de `delta` coherente con `kind`; `balance_after >= 0`. FK compuestas. Índices `(business_id, account_id, created_at, id)`, por origen y por periodo. Sin `UPDATE`/`DELETE` operativo. |

`loyalty_accounts.balance` y la inserción en `loyalty_transactions` ocurren en la misma transacción. El libro permite reconstruir y reconciliar el saldo, pero no autoriza editarlo directamente.

### Canjes, autorizaciones y reversiones

| Entidad | Atributos principales y tipos | Claves, restricciones e índices |
|---|---|---|
| **`redemption_requests`** | `id uuid`, `business_id uuid`, `enrollment_id uuid`, `account_id uuid`, `reward_id uuid`, `reward_version_id uuid`, `status enum(PENDING, CONFIRMED, DELIVERED, EXPIRED, CANCELLED, REVERSED)`, `requested_at`, `invalidated_at?`, `invalidation_reason?`, `confirmed_at?`, `confirmed_by_membership_id?`, `confirmed_branch_id?`, `confirmation_idempotency_record_id uuid?`, `delivered_at?`, `delivered_by_membership_id?`. | PK; UQ `(business_id, id)` y UQ `(business_id, confirmation_idempotency_record_id)` cuando existe; FK compuestas. Checks de campos obligatorios por estado. Índices cliente/estado, recompensa/estado y negocio/estado/fecha. `PENDING` no reserva saldo ni stock. |
| **`redemption_tokens`** | `id uuid`, `business_id uuid`, `redemption_request_id uuid`, `token_hash text`, `issued_at`, `expires_at`, `used_at?`, `revoked_at?`. | PK; UQ `token_hash`; FK compuesta a canje; `expires_at = issued_at + 60 segundos`; como máximo un consumo. Índice `(business_id, redemption_request_id, expires_at)`. |
| **`reversals`** | `id uuid`, `business_id uuid`, `original_transaction_id uuid`, `requested_by_membership_id uuid`, `reason text`, `redemption_request_id uuid?`, `created_at`, `idempotency_record_id uuid`. | PK; UQ `(business_id, original_transaction_id)` y UQ `(business_id, idempotency_record_id)`; FK compuestas. Solicitante debe tener rol `OWNER`; append-only. La transacción compensatoria referencia esta reversión. |

La confirmación del canje bloquea y revalida cuenta, stock, versión, vigencia, negocio, programa, sucursal y empleado; después debita saldo, stock y registra movimiento atómicamente. La entrega solo agrega fecha y empleado responsable. Una reversión ordinaria se admite desde `CONFIRMED`, nunca desde `DELIVERED`.

### Idempotencia y auditoría

| Entidad | Atributos principales y tipos | Claves, restricciones e índices |
|---|---|---|
| **`idempotency_records`** | `id uuid`, `business_id uuid`, `operation_kind enum(ACCRUAL, REDEMPTION_CONFIRM, REVERSAL)`, `key_hash text`, `request_hash text`, `status enum(PROCESSING, SUCCEEDED, FAILED)`, `result_entity_id uuid?`, `created_at`, `completed_at?`, `expires_at?`. | PK; UQ `(business_id, operation_kind, key_hash)` y UQ `(business_id, id)`; request distinto con misma clave se rechaza. Índice por expiración/estado. Retención pendiente. |
| **`audit_events`** | `id uuid`, `business_id uuid?`, `actor_user_id uuid`, `actor_membership_id uuid?`, `action text`, `entity_type text`, `entity_id uuid`, `reason text?`, `metadata jsonb_restringido?`, `occurred_at`. | PK; FK a Auth y membresía cuando aplica. Índices `(business_id, occurred_at desc)`, actor/fecha y entidad/fecha. Append-only, sin secretos y con metadatos mínimos. |

`business_status_events` conserva el historial de dominio de estados; `audit_events` registra evidencia transversal de seguridad y operación. No son intercambiables.

## Estados y transiciones consolidadas

| Agregado | Estados | Restricciones aprobadas |
|---|---|---|
| Negocio | `PENDING`, `ACTIVE`, `REJECTED`, `SUSPENDED`, `CLOSED` | Transiciones exactas de `RN-NEG-007`; `CLOSED` terminal y condicionado por `RN-NEG-008`. |
| Solicitud de negocio | `PENDING`, `APPROVED`, `REJECTED` | Cada subsanación genera una nueva revisión. |
| Programa | `DRAFT`, `ACTIVE`, `LIQUIDATING`, `CLOSED` | Uno activo; liquidación sin acumulaciones; cierre bloqueado con saldos; sucesor después del cierre. Matriz completa pendiente. |
| Canje | `PENDING`, `CONFIRMED`, `DELIVERED`, `EXPIRED`, `CANCELLED`, `REVERSED` | `CONFIRMED -> DELIVERED/REVERSED`; no reversión ordinaria tras entrega. Causas exactas de expiración/cancelación pendientes. |
| Idempotencia | `PROCESSING`, `SUCCEEDED`, `FAILED` | Un resultado exitoso se reutiliza; una clave con payload diferente se rechaza. |

## Integridad multiempresa y referencial

1. Cada entidad tenant mantiene UQ `(business_id, id)` además de su PK UUID.
2. Toda FK entre entidades tenant incluye `business_id`; ejemplos:
   - autorización de sucursal → membresía y sucursal del mismo negocio;
   - afiliación/cuenta → negocio, programa e identidad contextual coherentes;
   - recompensa/versión/stock/canje → mismo negocio y programa;
   - operación/transacción/reversión → misma cuenta, sucursal y actor contextual.
3. Una referencia cruzada con `business_id` diferente falla por integridad referencial, antes de RLS.
4. `auth.users` es global y constituye la excepción intencional; RLS determina qué contexto de esa identidad puede verse.
5. Los eventos de auditoría globales pueden tener `business_id` nulo solo para acciones de plataforma; los operativos deben incluirlo.
6. RLS será una segunda barrera, no un sustituto de FK, checks y permisos RPC.

## Integridad, idempotencia y concurrencia

| Riesgo | Mecanismo lógico requerido |
|---|---|
| Saldo negativo | Check `balance >= 0`, bloqueo de la cuenta antes del débito y movimiento + saldo en una transacción. |
| Stock negativo | Fila única de inventario por recompensa, check `>= 0`, bloqueo y decremento condicional durante confirmación. |
| Canje duplicado | Idempotencia, estado esperado `PENDING`, token de un uso y unicidad de origen/transacción. |
| Acumulación duplicada | Clave idempotente única por negocio/tipo, hash del request y una operación por registro. |
| Doble reversión | UQ por transacción original, estado validado y bloqueo de la operación original. |
| Carreras saldo/stock | Bloqueo de cuenta e inventario en orden canónico dentro de la RPC; nivel de aislamiento físico a definir. |
| Reintento con payload distinto | Comparación de `request_hash`; misma clave con contenido diferente se rechaza. |
| Edición del historial | Privilegios sin `UPDATE/DELETE` para operaciones confirmadas, más defensa física posterior. |
| Descuadre saldo/libro | `balance_after`, reconciliación periódica y pruebas automáticas de suma de movimientos. |

Las RPC de acumulación, confirmación y reversión serán las únicas vías de escritura de saldo/stock. Su diseño de bloqueos, errores y expiración de idempotencia se definirá en la entrega correspondiente, reutilizando las decisiones de EV-01.

## Diagrama entidad-relación

```mermaid
erDiagram
    AUTH_USERS ||--o| PLATFORM_MEMBERSHIPS : "rol SaaS"
    AUTH_USERS ||--o{ BUSINESS_MEMBERSHIPS : participa
    AUTH_USERS ||--o{ CUSTOMER_ENROLLMENTS : se_afilia
    AUTH_USERS ||--o{ BUSINESS_APPLICATIONS : solicita

    BUSINESSES ||--o{ BUSINESS_APPLICATIONS : recibe
    BUSINESSES ||--o{ BUSINESS_STATUS_EVENTS : historial
    BUSINESSES ||--o{ BRANCHES : contiene
    BUSINESSES ||--o{ BUSINESS_MEMBERSHIPS : incorpora
    BUSINESS_MEMBERSHIPS ||--o{ BUSINESS_MEMBERSHIP_ROLES : tiene
    BUSINESS_MEMBERSHIPS ||--o{ MEMBERSHIP_BRANCHES : autorizado
    BRANCHES ||--o{ MEMBERSHIP_BRANCHES : habilita

    BUSINESSES ||--o{ CUSTOMER_ENROLLMENTS : afilia
    BUSINESSES ||--o{ BUSINESS_JOIN_CODES : publica
    CUSTOMER_ENROLLMENTS ||--o{ CUSTOMER_IDENTIFIERS : identifica

    BUSINESSES ||--o{ LOYALTY_PROGRAMS : configura
    LOYALTY_PROGRAMS ||--o{ PROGRAM_VERSIONS : versiona
    LOYALTY_PROGRAMS ||--o{ REWARDS : ofrece
    REWARDS ||--o{ REWARD_VERSIONS : versiona
    REWARDS ||--o| REWARD_INVENTORY : comparte

    CUSTOMER_ENROLLMENTS ||--o{ LOYALTY_ACCOUNTS : posee
    LOYALTY_PROGRAMS ||--o{ LOYALTY_ACCOUNTS : denomina
    LOYALTY_ACCOUNTS ||--o{ LOYALTY_TRANSACTIONS : registra
    LOYALTY_ACCOUNTS ||--o{ ACCUMULATION_OPERATIONS : acumula
    PROGRAM_VERSIONS ||--o{ ACCUMULATION_OPERATIONS : aplica
    ACCUMULATION_OPERATIONS ||--|| LOYALTY_TRANSACTIONS : origina

    CUSTOMER_ENROLLMENTS ||--o{ REDEMPTION_REQUESTS : solicita
    REWARDS ||--o{ REDEMPTION_REQUESTS : canjea
    REWARD_VERSIONS ||--o{ REDEMPTION_REQUESTS : conserva
    LOYALTY_ACCOUNTS ||--o{ REDEMPTION_REQUESTS : debita
    REDEMPTION_REQUESTS ||--o{ REDEMPTION_TOKENS : autoriza
    REDEMPTION_REQUESTS ||--o| LOYALTY_TRANSACTIONS : origina

    LOYALTY_TRANSACTIONS ||--o| REVERSALS : revierte
    REVERSALS ||--|| LOYALTY_TRANSACTIONS : compensa
    IDEMPOTENCY_RECORDS ||--o| ACCUMULATION_OPERATIONS : protege
    IDEMPOTENCY_RECORDS ||--o| REDEMPTION_REQUESTS : confirma
    IDEMPOTENCY_RECORDS ||--o| REVERSALS : protege
    BUSINESSES ||--o{ IDEMPOTENCY_RECORDS : aisla
    BUSINESSES ||--o{ AUDIT_EVENTS : audita
    AUTH_USERS ||--o{ AUDIT_EVENTS : actua
```

## Trazabilidad funcional

| Área | Entidades principales | Requerimientos y reglas cubiertos |
|---|---|---|
| Identidad invitada/permanente | `auth.users`, afiliaciones, membresías | RF-AUT-001–006; RN-ID-001–005 |
| Administración SaaS | negocios, solicitudes, eventos de estado, roles plataforma, auditoría | RF-ADM-001–006; RN-NEG-001–005, RN-AUD-001 |
| Negocios/sucursales/personal | negocios, sucursales, membresías, roles, autorizaciones | RF-NEG-001–005, RF-PER-001–004; RN-NEG-006–008, RN-SUC-001, RN-SEG-003 |
| Clientes y QR | afiliaciones, códigos de negocio, identificadores cliente | RF-CLI-001–006; RN-QR-001–002, RN-QR-004–005 |
| Programas y versiones | programas, versiones, cuentas | RF-PRG-001–007; RN-PRG-001–009 |
| Acumulaciones/saldos | cuentas, operaciones, transacciones, idempotencia | RF-MOV-001–007; RN-ACU-001–004, RN-SAL-001–003, RN-OPS-001–002 |
| Recompensas/stock | recompensas, versiones, inventario | RF-CAN-001, 004, 007; RN-REC-001, RN-CAN-002, 005 |
| Canjes/entrega | solicitudes, tokens, transacciones, inventario | RF-CAN-002–007; RN-CAN-001–006, RN-QR-003 |
| Reversiones | reversiones, transacción original/compensatoria, auditoría | RF-CAN-008–009; RN-REV-001–004, RN-AUD-002 |
| Reportes | operaciones, transacciones, afiliaciones | RF-REP-001–004; RN-REP-001–003 |
| Seguridad multiempresa | `business_id` compuesto, auditoría, idempotencia | RNF-SEG-001–003, RNF-OPS-001, RNF-AUD-001; RN-SEG-001–008 |

## Reclasificación por entrega y migraciones

EV-01 quedó implementada en cuatro migraciones incrementales:

| Migración | Contenido |
|---|---|
| `20261201000100_ev01_identity_access.sql` | `profiles`, `platform_admins`, trigger de perfil y utilidades de `updated_at`. |
| `20261201000200_ev01_businesses_enrollments.sql` | Negocios, solicitudes, eventos de estado, sucursales, membresías, roles, sucursales por membresía, programas, versiones, códigos de incorporación, afiliaciones y auditoría. |
| `20261201000300_ev01_rls_and_grants.sql` | RLS, políticas, grants explícitos y funciones auxiliares de autorización. |
| `20261201000400_ev01_rpcs.sql` | Asignación administrativa privilegiada, registro, revisión, reenvío, programa, activación, códigos, afiliación y consultas. |
| `20261203214316_ev01_1_commercial_backend.sql` | Recompensa inicial/versiones/inventario, configuración PENDING, activación condicionada, QR público recuperable, revocación y compatibilidad legacy. |

| Entrega | Entidades | Estado |
|---|---|---|
| **EV-01** | `auth.users`, `profiles` (apoyo), `platform_admins`, `businesses`, `business_applications`, `business_status_events`, `branches`, `business_memberships`, `business_membership_roles`, `membership_branches`, `loyalty_programs`, `program_versions`, `business_join_codes`, `customer_enrollments`, `audit_events` | **Implementada y validada localmente.** |
| **EV-01.1 Bloque 1** | `rewards`, `reward_versions`, `reward_inventory`; ampliación compatible de programas y códigos | **Implementado y validado localmente; pendiente de revisión e integración.** |
| Próximas entregas (por autorizar) | `customer_identifiers`, `loyalty_accounts`, `accumulation_operations`, `loyalty_transactions`, `redemption_requests`, `redemption_tokens`, `reversals`, `idempotency_records` | Pendientes; conservan el orden lógico y las decisiones aprobadas. |

### Desviaciones físicas de EV-01

- `platform_memberships` se implementó como `platform_admins` para el único rol `SUPERADMIN` del MVP.
- `profiles` es una tabla de apoyo para el nombre visible; no participa en autorización y evita depender de `user_metadata`.
- `business_join_codes` incorpora `program_id`, hash bcrypt del código manual y unicidad de un código activo por negocio; no almacena fingerprint SHA-256 del código manual.
- `program_versions` usa `minimum_purchase_amount` y `allow_visit_without_purchase` para el MVP de sellos; los campos de puntos quedan fuera de EV-01.
- `loyalty_programs.status` se restringe a `DRAFT` y `ACTIVE` en EV-01; `LIQUIDATING` y `CLOSED` quedan para entregas posteriores.
- `businesses` agrega campos normalizados y `request_key` para revisión de duplicados e idempotencia.
- `customer_identifiers` se difiere hasta la entrega que requiera identificación operativa del cliente.

### Decisiones físicas de EV-01.1 Bloque 1

- Una recompensa `is_initial` por programa, siempre `LIMITED` en esta entrega; nombre/costo versionados e inventario entero compartido.
- El costo se bloquea desde la primera afiliación. Nombre cosmético y reposición positiva idempotente permanecen permitidos.
- Negocios legados no reciben recompensa automática ni pierden programas/afiliaciones. La elegibilidad de nuevas incorporaciones exige configuración expresa.
- `business_join_codes.qr_public_token` almacena únicamente QR nuevos. Filas hash-only siguen válidas por SHA-256 y nunca se reconstruyen.
- Activación automática serializada en orden negocio → programa → recompensa/inventario; solo la transición real genera auditoría.

Cada migración futura deberá incluir pruebas de aplicación y no mezclará datos ficticios con esquema.

## Decisiones resueltas y pendientes

### Funcionales resueltas (2026-12-01)

1. El RUC es opcional y único globalmente cuando existe; se implementó con índice parcial.
2. El programa inicia en `DRAFT` y se activa a `ACTIVE`. Modalidad, reglas de acumulación y reemplazo se bloquean desde la primera afiliación; la edición cosmética y la gestión de recompensas continúan. EV-01 implementa `DRAFT → ACTIVE`.
3. La expiración de canjes es lógica (60 segundos según UX-05) y `INVALIDATED` es un estado independiente con motivo. Se implementará en la entrega de canjes.
4. Una solicitud pendiente invalidada por cambios de recompensa pasará a `INVALIDATED` con motivo; queda para la entrega de canjes.
5. La reversión de canje restaura saldo y stock de forma atómica, solo para el propietario y antes de la entrega; queda para la entrega de canjes.
6. Las recompensas usan `ACTIVE`/`INACTIVE`; `OUT_OF_STOCK` es derivado del inventario. Queda para la entrega de recompensas.

### Técnicas resueltas para EV-01 y EV-01.1 Bloque 1

- Importes PEN con `numeric(12, 2)`; el mínimo de compra del programa usa esa precisión.
- Token QR aleatorio de 32 bytes y hash SHA-256; código manual de 6 dígitos verificado solo con bcrypt, sin fingerprint SHA-256. La rotación revoca el código anterior, comprueba hashes históricos y solo permite uno activo por negocio.
- Idempotencia mediante `request_key` y restricciones únicas; auditoría append-only. La retención exacta se definirá antes del piloto (DP-008).
- Aislamiento `READ COMMITTED`; bloqueos en orden negocio → programa → código; errores `42501`, `22023`, `23505`, `P0001` y `P0002`; reintento idempotente.
- RLS con denegación por defecto; `authenticated` sin privilegios directos de tabla y acceso a pantallas exclusivamente por RPC.
- Storage no se usa en EV-01; su política de imágenes queda pendiente.
- EV-01.1 conserva un código activo por negocio; consultar el panel no lo rota. Regenerar o revocar son acciones expresas. El QR público es recuperable y el manual sigue únicamente en bcrypt.

### Pendientes antes de las próximas entregas

1. Política de imágenes y rutas de Storage para recompensas.
2. Retención y expiración de idempotencia y auditoría.
3. Matriz completa de transiciones de programa, canjes y recompensas.
4. Límites de frecuencia adicionales para invitados y códigos (DP-006); el límite por identidad ya está serializado y el abuso multiidentidad se apoya en el límite de Anonymous Sign-Ins por IP de Supabase Auth.

## Dependencias de datos UX-05
- EV-01.1 Bloque 1 implementa persistencia de primera recompensa/versionado/inventario, preparación DRAFT, activación condicionada y datos legados sin premios sintéticos. No crea motor de canjes.
- QR estable resuelto como atributo público recuperable adicional del código de incorporación; los hashes EV-01 no se recuperan y continúan verificándose hasta revocación expresa.
- EV-02: diseño de enlace/PIN individual y sesiones, recepción de tarjeta en identidad propia, identificador manual contextual, afiliación, loyalty_accounts, acumulaciones y ledger; no duplicar credenciales Auth ni dar privilegios por user_metadata.
- EV-03: catálogo múltiple y versiones/stock, solicitudes/token/entrega y reversiones; INVALIDATED con motivo y transición CONFIRMED→DELIVERED sin segundo débito. Costos/versiones y conservación de expectativas a cerrar antes de implementar.
- Puntos, multisucursal visible, liquidación/cierre y capacidades avanzadas quedan diferidos; conservar sus restricciones de integridad. No se crean nuevas migraciones en CD-01.
