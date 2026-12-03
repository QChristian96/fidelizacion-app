# Permisos y contratos RPC — EV-01

**Nota CD-01:** esta matriz describe los contratos realmente publicados en EV-01, no los cambios aprobados de UX que aún están pendientes. La preparación en PENDING, recompensa inicial real, activación condicionada y QR estable requieren nuevos contratos/migraciones en EV-01.1. No cambiar la semántica actual sin autorización y pruebas de regresión; ver [plan](EV01_1_IMPLEMENTATION_PLAN.md).

Documento de la entrega vertical EV-01 (identidad, negocios e incorporación de clientes). Describe únicamente lo implementado; no autoriza nuevas tablas ni funcionalidades. Incluye las correcciones de EV-01-HF01 y EV-01-HF02.

## Principios

- Denegación por defecto: `anon` no tiene privilegios de tabla ni de función.
- `authenticated` **no tiene privilegios directos de tabla**. Las pantallas consumen exclusivamente RPC; así no se exponen columnas internas ni información administrativa.
- Las políticas RLS se conservan como defensa en profundidad para una futura ampliación de grants, pero no habilitan acceso directo por sí mismas.
- `service_role` se reserva para operación local y tareas administrativas; nunca se expone al frontend.
- Toda función `SECURITY DEFINER` fija `search_path = ''`, cualifica objetos y valida autorización dentro de la función.
- La autorización se basa en `auth.users` y tablas propias; nunca en `user_metadata`.

## Matriz de tablas

| Tabla | `anon` | `authenticated` | Observación |
|---|---|---|---|
| `profiles` | — | — | Solo por RPC de contexto; no se expone el perfil directo. |
| `platform_admins` | — | — | Solo operación privilegiada; sin RPC pública de asignación. |
| `businesses` | — | — | Datos y columnas normalizadas solo por RPC. |
| `business_applications` | — | — | Solo por RPC administrativa. |
| `business_status_events` | — | — | Solo por RPC administrativa. |
| `branches` | — | — | Solo por RPC de configuración. |
| `business_memberships` | — | — | Solo por RPC de contexto. |
| `business_membership_roles` | — | — | Solo por RPC de contexto. |
| `membership_branches` | — | — | Sin acceso directo. |
| `loyalty_programs` | — | — | Solo por RPC de configuración/contexto. |
| `program_versions` | — | — | Solo por RPC de configuración. |
| `business_join_codes` | — | — | Sin acceso directo; el token solo se devuelve al generarlo. |
| `customer_enrollments` | — | — | Solo por RPC de contexto. |
| `audit_events` | — | — | Solo operación y RPC administrativa; sin lectura directa. |

## Contratos RPC

Las RPC públicas son `SECURITY DEFINER`, `search_path = ''`, con `EXECUTE` revocado de `public` y `anon`, y concedido solo a `authenticated`.

| RPC | Invocador | Efecto y validaciones | Errores |
|---|---|---|---|
| `register_business(...)` | Cuenta permanente | Crea negocio `PENDING`, solicitud, evento, membresía `OWNER`, rol y sucursal inicial; idempotente por `request_key`; valida entradas nulas/vacías; cuenta posibles duplicados sin bloquear. | `22023` datos inválidos; `23505` RUC duplicado. |
| `review_business(id, decision, motivo)` | Administrador de plataforma | Aprueba o rechaza una solicitud `PENDING`; un propietario no puede aprobar su negocio; valida decisión nula o inválida; registra evento y auditoría. | `42501` no autorizado; `22023` decisión inválida; `P0001` estado inválido. |
| `resubmit_business(...)` | Propietario del negocio | Reenvía un negocio `REJECTED` creando una nueva revisión; idempotente por `request_key`; valida entradas nulas/vacías. | `42501`; `22023`; `P0001` estado inválido. |
| `configure_stamp_program(...)` | Propietario | Crea o actualiza el programa `STAMPS`; versiona reglas; bloquea modalidad y reglas desde la primera afiliación; permite edición cosmética; valida nombre nulo. | `42501`; `22023`; `P0001` reglas bloqueadas o negocio inactivo. |
| `activate_stamp_program(id)` | Propietario | `DRAFT → ACTIVE` con negocio y sucursal activos; registra auditoría. | `42501`; `P0001`. |
| `regenerate_business_join_code(id)` | Propietario | Revoca el código activo y genera token QR (32 bytes) y código manual de 6 dígitos. Guarda SHA-256 del QR y bcrypt del código manual; comprueba los hashes históricos para no reutilizar un código anterior; devuelve el texto plano una sola vez. | `42501`; `P0001` programa inactivo o imposibilidad de generar código único. |
| `join_business(qr_token / business_id + manual_code)` | Cualquier sesión autenticada, incluida invitada | Valida negocio y programa activos; afiliación idempotente por negocio; bloquea reglas en la primera afiliación; serializa intentos por identidad y limita a 10 fallos por 5 minutos. | `42501` sin sesión; respuesta `{ok:false}` sin revelar detalles. |
| `get_my_context()` | Autenticado | Devuelve identidad, rol de plataforma, membresías y afiliaciones propias. | — |
| `list_business_review_queue()` | Administrador de plataforma | Lista solicitudes `PENDING` con conteo de posibles duplicados. | `42501`. |
| `get_business_setup(id)` | Administrador o propietario | Devuelve negocio, sucursales y programa vigente. | `42501`; `P0002` no encontrado. |

## Asignación del primer administrador

No existe RPC pública, pantalla `/bootstrap` ni almacenamiento de tokens. El operador privilegiado ejecuta manualmente, en una transacción, el procedimiento del esquema privado:

```sql
select private.assign_first_platform_admin('<uuid-de-usuario-permanente-confirmado>');
```

Validaciones y garantías:

- El UUID debe existir en `auth.users`, no ser anónimo, tener correo y correo confirmado, y no estar eliminado.
- Un advisory lock transaccional impide dos asignaciones simultáneas.
- Solo se permite si no existe ninguna fila en `platform_admins`, aunque el administrador anterior esté inactivo.
- Inserta en `platform_admins` y registra `platform_admin.assigned` en `audit_events` con método `manual_privileged_procedure`.
- `EXECUTE` está revocado de `public`, `anon` y `authenticated`.

### Esquema `private` y Data API

El esquema `private` no se publica en el Data API: `supabase/config.toml` expone únicamente `public` y `graphql_public`. El job de base verifica además que la especificación OpenAPI de PostgREST no contenga rutas ni definiciones de `private`.

Los permisos reales del esquema son:

- `anon`: sin `USAGE` y sin `EXECUTE`.
- `authenticated`: `USAGE` sobre `private` y `EXECUTE` únicamente sobre las funciones auxiliares de RLS (`is_current_user_permanent`, `is_platform_admin`, `has_business_role`, `is_business_member`, `is_business_customer`). No tiene privilegios sobre tablas ni secuencias de `private`, ni ejecuta `assign_first_platform_admin`.
- `public`: sin `USAGE`; los privilegios por defecto fueron revocados.
- `service_role`: sin `USAGE` ni `EXECUTE` en `private`; no se usa desde el frontend.
- `postgres`: conserva el acceso administrativo y es el rol con el que se ejecuta el procedimiento privilegiado.

El `USAGE` de `authenticated` es necesario para evaluar las políticas RLS como defensa en profundidad. No convierte a `private` en un esquema expuesto ni permite acceso directo a sus objetos.

## Idempotencia y concurrencia

- `request_key` UUID por operación en registro y reenvío; la clave única impide duplicados y el reintento devuelve `idempotent_replay: true`.
- La afiliación usa la clave única `(business_id, user_id)` y `ON CONFLICT DO NOTHING`.
- `join_business` toma un advisory lock por identidad antes de contar fallos y registrar el intento. Así el umbral es efectivo ante solicitudes concurrentes de la misma identidad.
- La regeneración de códigos revoca el código anterior dentro del bucle para garantizar un único código activo por negocio.
- El código manual se verifica solo con bcrypt. No se almacena fingerprint SHA-256 del código de seis dígitos. La generación comprueba los hashes históricos del negocio y reintenta si el candidato ya fue usado.
- Los bloqueos de fila se aplican en orden negocio → programa → código. El nivel de aislamiento es `READ COMMITTED`.
- Los contadores de secuencia de eventos se calculan bajo bloqueo del negocio.

## Límites antiabuso y limitaciones

- El límite de `join_business` es por identidad: 10 fallos en 5 minutos.
- Supabase Auth limita los Anonymous Sign-Ins por IP (valor local: 30/hora) y recomienda CAPTCHA. Esa es la mitigación principal contra múltiples identidades anónimas; activar CAPTCHA requiere integrar `captchaToken` en el frontend, todavía pendiente.
- No se añade un bloqueo global ni por negocio: un atacante podría agotarlo y bloquear a clientes legítimos.
- Limitaciones residuales: redes distribuidas, NAT compartido, múltiples IP y automatización con CAPTCHA resuelto. Deben monitorearse los fallos y evaluarse controles adicionales antes del piloto.
- La recuperación de una cuenta invitada en otro dispositivo queda pendiente para EV-04. La vinculación de correo conserva el UUID, pero todavía no se ha verificado un mecanismo de autenticación posterior; la interfaz no promete recuperación.

## Fuera de EV-01

Acumulaciones, canjes, inventario, reversiones, recompensas, reportes, offline y Storage no forman parte de esta matriz y conservarán las decisiones pendientes del modelo lógico hasta su entrega.
