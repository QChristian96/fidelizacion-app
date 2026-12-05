# EV-01.1 — Contratos del backend comercial

Fecha: 2026-12-03. Estado: aprobado para el Bloque 1 de EV-01.1. Este documento define únicamente persistencia y RPC del backend comercial; no autoriza frontend, acumulaciones, canjes, empleados, PWA ni reportes.

## Compatibilidad y alcance

- Las cuatro migraciones EV-01 publicadas permanecen inmutables. EV-01.1 se agrega mediante migraciones incrementales.
- Se conservan usuarios, negocios, sucursales, programas, versiones, afiliaciones, códigos y auditoría existentes.
- No se crean recompensas para negocios legados. Un programa legado `ACTIVE` sin recompensa conserva su estado y afiliaciones, pero no admite nuevas incorporaciones ni nuevos QR hasta que el propietario configure expresamente su recompensa inicial.
- Las firmas RPC de EV-01 continúan disponibles. `configure_stamp_program`, `review_business`, `activate_stamp_program`, `regenerate_business_join_code`, `join_business` y `get_business_setup` amplían sus validaciones o respuesta sin eliminar campos previos.
- `authenticated` y `anon` no reciben acceso directo a las tablas nuevas. Toda lectura o escritura de cliente ocurre por RPC `SECURITY DEFINER`, con `search_path = ''`, autorización interna y grants explícitos.

## Persistencia mínima

### `rewards`

- Identifica recompensas del programa y conserva compatibilidad con el catálogo múltiple futuro.
- EV-01.1 crea únicamente una recompensa marcada `is_initial = true` por programa.
- Atributos mínimos: `id`, `business_id`, `program_id`, `is_initial`, `is_active`, `stock_mode = LIMITED`, autor y fechas.
- FK compuesta al programa, unicidad multiempresa y unicidad parcial de recompensa inicial por programa.
- `INACTIVE` es persistido; agotamiento se deriva de inventario cero y no desactiva la recompensa.

### `reward_versions`

- Conserva nombre y costo históricos de la recompensa.
- Una sola versión vigente por recompensa; versiones enteras crecientes.
- Nombre entre 2 y 120 caracteres; costo entero estrictamente positivo.
- Un cambio de nombre o costo cierra la versión vigente y crea la siguiente. Stock no crea versión.

### `reward_inventory`

- Una fila por recompensa limitada, compartida por todas las sucursales.
- `available_quantity` es entero no negativo; cero es válido.
- La actualización usa bloqueo de fila. No existen escrituras directas desde clientes.

## Estados y activación

### Preparación

- Solo un propietario permanente y activo del negocio puede configurar.
- `configure_stamp_program` acepta negocios `PENDING` y `ACTIVE`; rechaza `REJECTED`, `SUSPENDED` y `CLOSED`.
- La configuración en `PENDING` crea o edita únicamente un programa `DRAFT` y sus reglas. No habilita QR, afiliación ni operación.
- `configure_initial_reward` acepta `PENDING` y `ACTIVE`, requiere un programa STAMPS existente y persiste recompensa, versión e inventario en una transacción.

### Precondiciones de activación

Un programa `DRAFT` pasa automáticamente a `ACTIVE` únicamente si, bajo el mismo bloqueo transaccional, coinciden:

1. negocio `ACTIVE` por revisión administrativa;
2. al menos una sucursal activa;
3. programa STAMPS con versión vigente válida;
4. recompensa inicial activa con versión vigente;
5. inventario de esa recompensa existente y no negativo.

La aprobación del negocio sigue siendo exclusiva de `review_business` y de un administrador de plataforma. La activación del programa nunca cambia el estado del negocio ni sustituye esa aprobación.

### Orden y concurrencia

- `review_business(APPROVE)` intenta la activación después de aprobar.
- `configure_stamp_program` y `configure_initial_reward` intentan la activación después de persistir.
- `activate_stamp_program` se conserva para compatibilidad: revalida todas las precondiciones, es idempotente si el programa ya está activo y cumple todas las precondiciones; rechaza P0001 si falta alguna, incluso en programas legados ACTIVE. No altera el estado histórico del programa ni puede forzar una activación incompleta.
- Todas estas rutas bloquean primero negocio y luego programa, recompensa e inventario. Así se resuelven configuración→aprobación, aprobación→configuración y llamadas concurrentes sin doble activación.
- Solo la transición real inserta `program.activated`; los reintentos no duplican auditoría.

## Recompensa inicial y stock

### `configure_initial_reward(target_business_id, reward_name, reward_cost, initial_stock)`

- Requiere propietario permanente y negocio `PENDING` o `ACTIVE`.
- Rechaza nombre inválido, costo no positivo y stock negativo.
- Primera llamada: crea recompensa inicial, versión 1 e inventario.
- Repetir el mismo estado es idempotente y no crea filas ni versiones.
- Antes de la primera afiliación permite corregir nombre y costo; la cantidad disponible solo puede corregirse mientras no exista ninguna reposición registrada. Después de la primera reposición, una configuración obsoleta con stock distinto se rechaza (P0001), incluso sin afiliaciones. Recargar inventario y utilizar reposición para incrementos.
- Desde la primera afiliación permite cambiar el nombre, pero bloquea cualquier cambio de costo. El stock debe mantenerse en esta RPC y las reposiciones se realizan por la RPC específica.
- Un negocio legado con afiliaciones y sin recompensa puede crearla por primera vez; esa creación no es retroactiva ni inventada. Desde ese momento su costo queda protegido.

### `replenish_initial_reward(target_business_id, quantity, request_key)`

- `quantity` debe ser entero positivo y se suma atómicamente al inventario.
- `request_key` UUID es obligatorio y único por negocio para esta operación.
- Un reintento con la misma clave y cantidad devuelve el resultado original sin volver a sumar. Reutilizar la clave con otra cantidad se rechaza.
- La idempotencia se conserva en auditoría mediante índice único del `request_key`; no se crea una tabla genérica anticipada de operaciones o canjes.

## Reglas protegidas

- Modalidad STAMPS, mínimo de compra y visitas sin consumo siguen bloqueándose desde la primera afiliación mediante `rules_locked_at` y la existencia de afiliaciones.
- El costo de la recompensa inicial se bloquea con la misma primera afiliación. No se modifican afiliaciones ni versiones anteriores.
- Nombre del programa y nombre de recompensa son cambios cosméticos permitidos.
- No se implementan acumulaciones, saldos, canjes, descuentos de stock ni múltiples recompensas.

## QR de incorporación y código manual

### Naturaleza del token

- El QR de incorporación contiene un token aleatorio de 32 bytes, sin PII y no constituye autenticación ni autorización de operación.
- Los QR nuevos conservan SHA-256 para búsqueda y además el token público en texto recuperable. Al ser un identificador público revocable y no una credencial, esta persistencia es deliberada.
- Los QR EV-01 hash-only no se reconstruyen ni reciben token inventado. Continúan verificándose por hash hasta revocación expresa y mientras el negocio sea elegible.
- `get_business_setup` devuelve al propietario o administrador el QR público activo cuando sea recuperable; para un QR legado hash-only devuelve `null`.

### Emisión y revocación

- `regenerate_business_join_code` sigue siendo una acción expresa: revoca los códigos activos del negocio y emite un QR estable recuperable más un código manual nuevo.
- Consultar o recargar `get_business_setup` no rota ni revoca el QR.
- `revoke_business_join_code(target_business_id)` revoca expresamente todos los códigos activos y es idempotente cuando ya no existe ninguno. No genera reemplazo.
- Un QR nuevo permanece estable hasta una de esas acciones expresas. Los registros históricos se conservan para auditoría y para impedir reutilización del código manual.

### Elegibilidad e incorporación

`join_business` mantiene respuesta genérica y límite de 10 fallos por identidad en 5 minutos. Un QR nuevo o legado y un código manual solo son válidos si coinciden:

1. código no revocado;
2. negocio `ACTIVE`;
3. sucursal activa;
4. programa `ACTIVE` con versión vigente;
5. recompensa inicial activa con versión vigente e inventario existente.

La afiliación conserva unicidad `(business_id, user_id)`, `ON CONFLICT DO NOTHING`, identidad existente y bloqueo de reglas en la primera creación.

### Alternativa manual

- El código manual sigue teniendo seis dígitos aleatorios y se almacena exclusivamente con bcrypt.
- Nunca se almacena en texto plano ni como fingerprint rápido; solo se devuelve al emitir/regenerar.
- La generación compara bcrypt contra hashes históricos para evitar reutilización dentro del negocio.
- La revocación del registro invalida conjuntamente su QR y código manual.

## Auditoría

Se registran, como mínimo, las acciones `reward.configured`, `reward.inventory.replenished`, `program.activated`, `join_code.regenerated` y `join_code.revoked`, con actor, negocio, entidad y metadatos no sensibles. Los tokens públicos y códigos manuales no se copian a auditoría.

## Matriz resumida de permisos

| Objeto/RPC | Propietario | Administrador | Cliente autenticado/invitado | Acceso directo |
|---|---:|---:|---:|---:|
| `rewards`, `reward_versions`, `reward_inventory` | Solo RPC autorizada | Lectura por `get_business_setup` | No | Ninguno para `anon`/`authenticated` |
| `configure_stamp_program` | Sí, PENDING/ACTIVE | No por rol administrativo | No | No |
| `configure_initial_reward` | Sí, PENDING/ACTIVE | No por rol administrativo | No | No |
| `replenish_initial_reward` | Sí | No por rol administrativo | No | No |
| `regenerate_business_join_code` | Sí, solo elegible | No por rol administrativo | No | No |
| `revoke_business_join_code` | Sí, aun si deja de ser elegible | No por rol administrativo | No | No |
| `join_business` | Como cliente | Como cliente | Sí, con sesión y código válido | No |
| `get_business_setup` | Sí | Sí | No | No |

## Errores e idempotencia

- `42501`: identidad o rol no autorizado.
- `22023`: parámetros nulos, formato, costo, stock, cantidad o clave idempotente inválidos.
- `P0001`: estado o precondición comercial inválida, reglas/costo bloqueados o programa/recompensa ausente.
- `P0002`: negocio no encontrado cuando corresponde distinguirlo para un actor autorizado.
- Las respuestas de `join_business` continúan siendo genéricas `{ok:false,error:"unable_to_join"}` para no revelar existencia, estado ni validez de códigos.

## Trazabilidad de pruebas

- RF-NEG-004 / RN-NEG-006 / RN-PRG-006: preparación PENDING, aprobación administrativa y activación condicionada en ambos órdenes y concurrencia.
- RF-CAN-001 / RN-REC-001: recompensa inicial, costo positivo, stock no negativo y cero permitido.
- RN-PRG-003/004 y UX-05: reglas y costo protegidos desde primera afiliación; cosmética y reposición permitidas.
- RF-CLI-001/006 y RN-QR-001/004/005: QR estable, recuperable, sin PII, coexistencia legacy, revocación, alternativa manual bcrypt e idempotencia de afiliación.
- RN-SEG-002/005: aislamiento multiempresa, mínimo privilegio, respuesta genérica y límites de intentos.

## Lecturas comerciales para D/E
- get_business_setup conserva autorización previa y añade business.rejection_reason solo si REJECTED (última revisión rechazada). No se exponen motivos a clientes ni otros propietarios.
- get_my_context conserva identidad, membresías y afiliaciones propias, añade enrollments[].reward con nombre, costo y disponibilidad booleana del premio inicial vigente del programa afiliado. Sin inventario exacto, identificadores adicionales, QR ni saldo; null si no hay premio elegible. La revocación del QR no elimina afiliación ni lectura propia. Sin nuevas RPC públicas ni grants.

## Correcciones de auditoría F-02 y F-05
- recover_business_registration(target_request_key uuid): lectura de solicitud propia por clave exacta, propietario permanente, null si no corresponde. Sin escritura ni datos de terceros.
- configure_initial_card: SECURITY INVOKER, compone configure_stamp_program y configure_initial_reward en una sola transacción. Conserva ambas firmas antiguas, autorización y reglas; rollback completo ante fallo. Grants authenticated exclusivamente frente a clientes.

## UX-07 — Código de incorporación recuperable (publicado, run #18)

Este incremento sustituye únicamente la restricción histórica de mostrar el código manual de **incorporación** una sola vez. No cambia el PIN de personal, la autenticación ni autorización de operaciones.

- Emisiones nuevas: código manual de seis dígitos derivado de un digest con dominio explícito y versión 1 del token QR público aleatorio. El QR por sí mismo ya permite la misma incorporación; no otorga permisos de negocio ni de caja. Se conserva bcrypt para validar el manual y el marcador de versión, sin guardar texto plano ni fingerprint rápido del código manual. No se intenta invertir bcrypt.
- Regeneración mantiene propietario permanente, elegibilidad, bloqueo negocio/programa, verificación de hashes históricos para evitar reuso, transacción, revocación y auditoría sin valores de acceso. Las colisiones de código obligan a generar un token nuevo; máximo 50 intentos, rollback ante fallo. La revocación invalida ambos accesos y conserva afiliaciones.
- get_business_setup conserva campos y autorización histórica y añade has_active_join_code (registro vigente no revocado, aun si es hash-only); join_code.manual_code es recuperable para propietario permanente de negocio ACTIVE con derivación v1. El administrador sin membresía no recibe ese campo; el QR público sigue siendo legible por la autorización anterior. El conocimiento de un QR permite la misma afiliación; no es secreto de autenticación.
- Legacy: no se modifica ni regenera automáticamente; un QR hash-only conserva join_code null, con has_active_join_code true. Un QR público anterior conserva su enlace pero manual_code null; el código manual guardado sigue válido. Para disponer de código recuperable, el dueño debe reemplazar expresamente el acceso, invalidando el material anterior.
- Sin acceso directo a tablas, sin cambios de RLS, rate limit, join_business, revocación, permisos de operación ni dependencias. El helper privado no es invocable por anon/authenticated.
- Sexta migración 20261204040235_ux07_recoverable_invitation_code.sql generada por CLI y prueba 004 registradas en commit 222b4d9. Run #17 y #18 exitosos (282 comprobaciones); únicamente sexta aplicada en remoto, 6/6. Las cinco anteriores permanecen inmutables.

## CT-01 — Recuperación de reposición (publicada y aceptada en alcance probado)
Repetición de clave registrada con cantidad idéntica devuelve resultado histórico después de autorizar propietario permanente y bloquear negocio, antes de validar elegibilidad para nueva escritura. Nueva clave conserva todas las precondiciones originales. recover_reward_replenishment(uuid,integer,uuid) consulta exclusivamente evento de reposición del negocio autorizado bajo bloqueo de negocio, devuelve null si no existe y 22023 si cantidad difiere; no escribe ni reactiva. Null no constituye prueba de cancelación ni autoriza descartar clave incierta. El frontend consulta, conserva clave y reintenta misma solicitud; refresca stock real, no usa cantidad histórica como stock actual. No se amplían grants de tablas ni acceso invitado/administrador/tenant ajeno. Séptima migración incremental, seis previas inmutables.

Run #21 (47568174100) y run #22 (47568544945) exitosos: 247 pgTAP (incluidas 24 de F-03), 46 concurrencia y 13 guard local, total 306/306. PR #7 integrado en 645116f8499ee8cb56756a161293af3ae52e879e. Run #22 verificó remoto 6/7 antes, dry-run y aplicación exclusivamente de 20261205205025_fix_replenishment_recovery.sql, 7/7 después; publicación https://bb8e6aad.fidelizacion-dev.pages.dev. Responsable aprobó F-03 10/10 tras simular red offline y recuperar solicitud. Total 147/147 comprobaciones manuales reportadas: 119 en nueve pruebas numeradas, 18 UX-08 y 10 F-03. No equivale a evidencia independiente de todos los pasos ni medición de autonomía.

La consulta de recuperación requiere propietario permanente con membresía vigente; no otorga permiso administrativo por sí solo. Se preserva el bloqueo de negocio y la clave original. Limitaciones: pérdida de respuesta posterior a commit no reproducida en navegador, coordinación de pestañas y pérdida de almacenamiento no resueltas, ausencia de evento no implica cancelación. No se modifican contratos de sellado o canje todavía no implementados.
