# fidelizacion-app

Tarjeta digital de fidelización para pequeños y medianos negocios de Perú, con arquitectura SaaS multiempresa. EV-01 implementa identidad, negocios e incorporación; EV-01.1 está implementada y desplegada en desarrollo: onboarding comercial, recompensa inicial, inventario y reposición recuperable, activación condicionada, QR estable y tarjeta digital del cliente. Acumulaciones reales, caja, canjes y reportes permanecen pendientes.

## Alcance del MVP

- Registro de negocios sujeto a aprobación de la plataforma.
- Sucursal principal automática; acceso individual de caja mediante enlace/PIN y permisos contextuales (previstos para EV-02). Gestión múltiple de sucursales diferida.
- Clientes invitados o permanentes inscritos por negocio.
- Un programa operativo de sellos por negocio, una recompensa inicial persistida en EV-01.1 y catálogo múltiple en EV-03. Puntos diferidos.
- Acumulaciones, canjes y reversiones auditables.
- Reportes operativos básicos y experiencia web responsive instalable como PWA.

Las exclusiones y reglas completas se encuentran en la documentación enlazada abajo.

## Tecnología aprobada inicialmente

React, TypeScript estricto, Vite, Tailwind CSS, React Router, ESLint y Supabase (Auth, PostgreSQL y Storage). Node.js 24.20.0 y npm 11.19.0 son la base aprobada; `package-lock.json` es obligatorio y las instalaciones reproducibles usan `npm ci`. Supabase CLI 3.4.0 está instalado localmente como dependencia de desarrollo y `@supabase/supabase-js` 2.120.0 configura el cliente público. Las operaciones críticas futuras se resolverán mediante RPC transaccionales, RLS y permisos explícitos.

## Desarrollo local

Requisitos: Node.js 24.20.0 y npm 11.19.0.

```powershell
npm ci
npm run dev
```

En PowerShell con ejecución de scripts restringida se puede usar `npm.cmd ci` y `npm.cmd run dev` sin modificar la política del sistema.

Comandos de validación:

```powershell
npm run typecheck
npm run lint
npm run build
```

## Supabase local

La instancia local requiere Docker y usa exclusivamente configuración del repositorio. No está vinculada a un proyecto remoto.

```powershell
# Iniciar
npx.cmd supabase start

# Consultar estado
npx.cmd supabase status

# Detener conservando los datos locales
npx.cmd supabase stop
```

En terminales que no bloqueen scripts npm puede usarse `npx` en lugar de `npx.cmd`. No usar comandos globales para este flujo. `supabase db reset --no-seed` está permitido únicamente sobre el stack local aislado para reaplicar migraciones; nunca contra un proyecto remoto.

| Servicio | Dirección local |
|---|---|
| API, Auth y Storage | `http://127.0.0.1:54321` |
| PostgreSQL | `127.0.0.1:54322` |
| Studio | `http://127.0.0.1:54323` |
| Mailpit (correos de confirmación) | `http://127.0.0.1:54324` |

Variables del frontend:

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_PUBLISHABLE_KEY`

`.env.example` contiene la plantilla sin claves reales. `.env.local` contiene los valores públicos de la instancia local y está ignorado por Git. Usar únicamente **Project URL** y **Publishable key**; nunca copiar `Secret`, `service_role`, JWT secret o contraseña de base de datos al frontend.

## Base de datos y pruebas

Las migraciones versionadas están en `supabase/migrations`. EV-01 aplica identidad, negocios, programa mínimo de sellos, códigos de incorporación, afiliaciones y auditoría, con RLS y RPC.

```powershell
# Reaplicar migraciones en el stack local aislado
npx.cmd supabase db reset --no-seed

# Pruebas pgTAP de seguridad, RLS y flujos RPC
npx.cmd supabase test db

# Verificación del guard de destino local
npm.cmd run test:local-guard

# Verificación de concurrencia contra el stack local sin imprimir claves
$statusFile = Join-Path $env:TEMP 'supabase-status.json'
npx.cmd supabase start --output-format json > $statusFile
$env:SUPABASE_STATUS_FILE = $statusFile
npm.cmd run test:concurrency

# Verificación de que el esquema private no se expone en el Data API
npm.cmd run test:api-exposure
```

El script de concurrencia solo acepta `localhost`, `127.0.0.1` o `::1`; rechaza cualquier destino remoto. Lee las claves locales desde el archivo de estado y no las imprime. Usa la clave secreta local únicamente para crear usuarios de prueba; no se versiona ni se usa en el frontend. Las pruebas crean datos sintéticos identificables.

El primer administrador se asigna manualmente con un rol privilegiado y un UUID de usuario permanente confirmado:

```sql
select private.assign_first_platform_admin('<uuid-de-usuario-permanente-confirmado>');
```

No existe RPC pública, pantalla `/bootstrap` ni token de bootstrap. El procedimiento valida la cuenta, impide dos asignaciones simultáneas, exige que no exista ninguna fila en `platform_admins` —aunque el administrador anterior esté inactivo— y registra auditoría. Su ejecución está revocada para `anon` y `authenticated`. `authenticated` conserva `USAGE` en `private` solo para las funciones auxiliares de RLS; el esquema no se publica en el Data API.

## Despliegue de desarrollo

`.github/workflows/deploy-development.yml` se ejecuta con cada push a `main` o manualmente desde GitHub Actions. El pipeline usa Node.js 24.20.0 y Wrangler 4.169.1 para:

1. instalar con `npm ci`;
2. validar TypeScript, ESLint y el build, y publicar el artefacto `dist` verificado;
3. levantar un Supabase efímero, ejecutar pgTAP, el guard local, la verificación del Data API y las pruebas de concurrencia sin imprimir claves;
4. en un job separado y solo en `main`, vincular exclusivamente `SUPABASE_PROJECT_ID`, comprobar su coherencia con `VITE_SUPABASE_URL`, consultar el historial remoto, validar que no haya inconsistencias, ejecutar dry-run, aplicar migraciones pendientes y verificar el historial posterior;
5. descargar el artefacto ya compilado y desplegarlo mediante Pages Direct Upload al proyecto `fidelizacion-dev` únicamente si las migraciones finalizaron correctamente.

Los jobs de pruebas y compilación no reciben credenciales remotas de Supabase. El job de migraciones recibe `SUPABASE_ACCESS_TOKEN`, `SUPABASE_DB_PASSWORD`, `SUPABASE_PROJECT_ID`, `SUPABASE_DB_HOST` y `VITE_SUPABASE_URL`. La conexión remota usa explícitamente Session Pooler IPv4: construye en tiempo de ejecución `postgresql://postgres.<project-ref>:<contraseña-codificada>@<SUPABASE_DB_HOST>:5432/postgres?sslmode=require`, enmascara la URI y la contraseña codificada y no usa la conexión directa que requiere IPv6. No imprime secretos y no ejecuta `reset`, `repair`, `seed` ni `include-all`. La concurrencia usa `cancel-in-progress: false` para no interrumpir una aplicación en curso. La primera aplicación remota de migraciones y despliegue finalizó exitosamente en el run 46781966652 (commit b30bed5). Futuras publicaciones requieren integración autorizada.

Los pasos que redirigen salida JSON (`supabase start`, `migration list` y `db push --dry-run`) capturan el error estructurado de la CLI. Si fallan, imprimen únicamente código, mensaje y sugerencia saneados; no vuelcan el JSON completo ni secretos. El saneamiento también redacta la URI del Session Pooler y la contraseña codificada.

GitHub debe conservar como variables `SUPABASE_PROJECT_ID`, `SUPABASE_DB_HOST`, `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_PROJECT_NAME`, `VITE_SUPABASE_URL` y `VITE_SUPABASE_PUBLISHABLE_KEY`. `SUPABASE_DB_HOST` debe ser el host del Session Pooler IPv4 (`aws-<n>-<región>.pooler.supabase.com`), no el host directo `db.<project-ref>.supabase.co`. Los secrets son `SUPABASE_ACCESS_TOKEN` (restringido al proyecto `fidelizacion-dev`), `SUPABASE_DB_PASSWORD` y `CLOUDFLARE_API_TOKEN` (solo **Account → Cloudflare Pages → Edit**).

La configuración manual de Auth remoto (URLs, Anonymous Sign-Ins, correo/SMTP y CAPTCHA) y la política de migraciones incrementales están documentadas en `docs/04-arquitectura.md`. Las migraciones publicadas no se modifican; los cambios se hacen en migraciones nuevas y conservan compatibilidad temporal con el frontend anterior.

Cloudflare Pages aplica su fallback nativo de SPA porque el build contiene `index.html` y no genera un `404.html` raíz. React Router resuelve `/`, `/proyecto` y la vista 404 de rutas desconocidas.

## Documentación

1. [Visión del producto](docs/01-vision-producto.md)
2. [Requerimientos funcionales](docs/02-requerimientos-funcionales.md)
3. [Reglas de negocio](docs/03-reglas-negocio.md)
4. [Arquitectura](docs/04-arquitectura.md)
5. [Modelo de datos conceptual](docs/05-modelo-datos.md)
6. [Plan de implementación](docs/06-plan-implementacion.md)
7. [Plan de pruebas](docs/07-plan-pruebas.md)
8. [Decisiones técnicas](docs/08-decisiones-tecnicas.md)
9. [Progreso](docs/09-progreso.md)
10. [Validación comercial](docs/10-validacion-comercial.md)
11. [Permisos y RPC de EV-01](docs/11-permisos-y-rpc-ev01.md)
12. [Línea base comercial UX-05](docs/UX05_BASELINE.md)
13. [Plan EV-01.1](docs/EV01_1_IMPLEMENTATION_PLAN.md)
14. [Contratos backend EV-01.1](docs/EV01_1_CONTRACTS.md)
15. [Prototipo UX-05 (simulación local)](docs/prototypes/fideliza-ux05.html)

## Estado

EV-01 y EV-01.1 cerradas para desarrollo (2026-12-05). Línea base funcional: PR #7, commit `645116f`, [run #22](https://github.com/QChristian96/fidelizacion-app/actions/runs/47568544945), 306/306 comprobaciones automatizadas, siete migraciones remotas sincronizadas y 147 comprobaciones manuales reportadas de EV-01.1. Auditoría npm local completa y de producción: cero vulnerabilidades detectadas en esa ejecución. Aplicación: https://fidelizacion-dev.pages.dev. EV-02 pendiente de autorización independiente. El piloto comercial no está autorizado. Ver [progreso](docs/09-progreso.md), [plan de pruebas](docs/07-plan-pruebas.md) y [contratos](docs/EV01_1_CONTRACTS.md).

## Colaboración

Las instrucciones obligatorias para agentes y colaboradores están en [AGENTS.md](AGENTS.md). No se deben realizar commits ni avanzar de etapa sin autorización.

El flujo de colaboración acordado utiliza ramas temporales, ChatGPT para cambios acotados y OpenCode bajo demanda. El workflow existente se dispara solo por push a `main` o manualmente; no hay validación automática de cada push de rama. No integrar a `main` hasta aprobar el alcance, revisar el diff y completar las pruebas preintegración aplicables.

## Estado actualizado — 2026-12-08
EV01/EV01.1, UX09, EV02 y EV03 validadas en desarrollo. EV03: PR #21, [run #59](https://github.com/QChristian96/fidelizacion-app/actions/runs/47997160936), 464 pruebas pgTAP y 70/70 manuales reportadas. EV04 complementaria diferida por decisión del responsable. EV05 focalizada y piloto interno con datos limpios (conservar administrador) preceden a cualquier piloto comercial. Ver [plan vigente](docs/06-plan-implementacion.md) y [progreso](docs/09-progreso.md). No se ha ejecutado limpieza ni autorizado uso comercial.
