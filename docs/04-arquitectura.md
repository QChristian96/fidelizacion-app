# Arquitectura inicial

## Estado y objetivos

Arquitectura inicial aprobada. Frontend, Supabase y CI/CD de desarrollo están validados. EV-01 implementa identidad, negocios e incorporación de clientes. EV-01.1 Bloque 1 agrega localmente recompensa inicial, inventario mínimo, activación condicionada y QR estable; acumulaciones, canjes y frontend comercial siguen pendientes.

## Vista de contexto

```text
Usuarios (SaaS admin / propietario / empleado / cliente)
                         |
                 PWA React + TypeScript
                         |
          Supabase Auth / API PostgreSQL / Storage
                         |
       RLS + permisos + RPC transaccionales + auditoría
```

No habrá microservicios ni backend independiente en .NET o Java durante el MVP. Las Edge Functions se incorporarán únicamente ante una necesidad justificada que no pueda resolverse de forma segura y mantenible con PostgreSQL/Supabase.

## Frontend

- React + TypeScript en modo estricto + Vite.
- Tailwind CSS para estilos.
- React Router para navegación.
- ESLint como control estático inicial.
- Arquitectura modular por funcionalidades M01–M10.
- Diseño mobile-first y responsive; PWA con operaciones transaccionales exclusivamente online.
- React Hook Form, Zod, TanStack Query, Vitest y Playwright son propuestas pendientes de validación antes de instalarlas.

Estructura frontend actual:

```text
src/
  app/              # composición, layout y rutas
  features/
    home/           # pantalla inicial
    about/          # información del proyecto
    not-found/      # ruta 404
docs/
```

No se crearon carpetas vacías, capas de integración ni abstracciones sin uso. Las funcionalidades futuras se incorporarán por módulos cuando sean autorizadas.

### Runtime y dependencias aprobados

- Node.js 24.20.0 y npm 11.19.0.
- `package-lock.json` obligatorio y versionado.
- `npm ci` para instalaciones reproducibles basadas en el lockfile.
- Versiones estables y compatibles de la base inicial, verificadas durante la instalación autorizada.
- Dependencias adicionales únicamente cuando exista una necesidad concreta y aprobación correspondiente.

Versiones instaladas y bloqueadas por `package-lock.json` en la etapa 2.5:

| Componente | Versión |
|---|---:|
| React / React DOM | 19.3.1 |
| React Router | 8.5.3 |
| Vite | 8.4.0 |
| TypeScript | 6.0.3 |
| Tailwind CSS / plugin Vite | 4.3.5 |
| ESLint | 10.16.0 |
| typescript-eslint | 8.74.0 |

TypeScript 6.0.3 se eligió por ser la versión estable más reciente dentro del rango oficial soportado por `typescript-eslint 8.74.0` (`>=4.8.4 <6.1.0`). TypeScript 7.0.2 no se instaló para evitar un conflicto de compatibilidad.

## Backend gestionado y datos

- Supabase Auth para identidades permanentes y anónimas.
- PostgreSQL como fuente de verdad.
- Storage para imágenes opcionales de recompensas, sujeto a políticas de acceso.
- Una base de datos por ambiente (`local`, futuro `staging`, futuro `production`).
- Cada base sirve múltiples negocios con aislamiento lógico estricto.
- Los negocios se incorporan mediante configuración, datos y permisos, sin código o despliegues específicos por tenant.
- Identidad única y roles contextuales por plataforma, negocio y sucursal.
- Validaciones explícitas para diferenciar usuarios anónimos y permanentes.
- RLS y privilegios explícitos como controles de acceso a datos.
- Funciones RPC PostgreSQL para acumulaciones, confirmaciones de canje y reversiones.

### Instancia local de la etapa 2.6

- Supabase CLI 3.4.0 instalado como dependencia de desarrollo exacta; no existe instalación global del proyecto.
- `@supabase/supabase-js` 2.120.0 instalado como dependencia exacta.
- Proyecto local independiente `fidelizacion-app`, sin inicio de sesión, vínculo o recursos remotos.
- Configuración versionable en `supabase/config.toml`. CLI 3.4.0 crea JSONC por defecto; se convirtió a TOML mediante el comando oficial por compatibilidad con la decisión del proyecto.
- Servicios activos necesarios: PostgreSQL, Kong/API, PostgREST, Auth, Storage, Postgres Meta y Studio.
- Servicios deshabilitados: Realtime, SMTP local, protocolo S3, Storage vectorial, Edge Runtime, Analytics, pooler e imágenes. El seed automático también está deshabilitado.
- El cliente frontend se inicializa con `VITE_SUPABASE_URL` y `VITE_SUPABASE_PUBLISHABLE_KEY`; valida presencia y formato sin registrar valores.
- La instancia 3.4.0 proporciona una clave `sb_publishable_*`, utilizada por el frontend. La clave `anon` heredada también aparece por compatibilidad del stack, pero no se usa.

| Servicio | Puerto host |
|---|---:|
| API / Auth / Storage | 54321 |
| PostgreSQL | 54322 |
| Studio | 54323 |
| Shadow database | 54320, reservado pero sin escucha actual |

Los puertos 54324–54329 no están publicados. Docker Desktop publica 54321–54323 como `0.0.0.0`/IPv6; el esquema oficial de configuración de la CLI heredada no ofrece un bind por proyecto. No se alteró la configuración global de Docker ni el firewall. Esta exposición local debe revisarse manualmente según la red del equipo.

## Patrón de consistencia

`loyalty_accounts` mantendrá el saldo materializado y `loyalty_transactions` el historial inmutable y auditable. Toda modificación de saldo deberá ocurrir dentro de la misma transacción que registra el movimiento correspondiente. El frontend no tendrá permiso para escribir saldos directamente.

Las RPC críticas deberán:

1. autenticar y validar rol, negocio, sucursal y estado;
2. validar la versión de reglas aplicable;
3. usar una clave de idempotencia con alcance definido;
4. controlar concurrencia sobre saldo, stock y operación original;
5. aplicar todos los cambios atómicamente;
6. devolver un resultado determinista para reintentos;
7. producir evidencia auditable sin exponer datos de otro negocio.

Los mecanismos SQL concretos, restricciones, niveles de bloqueo y formato de claves se definirán en el diseño físico posterior.

## Seguridad

- Denegación por defecto y mínimo privilegio.
- RLS obligatoria en información multiempresa expuesta por API.
- Validación en servidor incluso cuando el frontend ya haya validado.
- HTTPS obligatorio en ambientes desplegados; cualquier excepción local queda limitada al desarrollo.
- Claves privilegiadas únicamente en entornos de servidor autorizados; nunca en el bundle web.
- Tokens QR opacos, impredecibles, revocables y sin datos personales.
- QR de canje temporal, de 60 segundos y de un solo uso (objetivo UX-05; EV-03).
- Auditoría operativa y administrativa.
- Límites de intentos y controles de frecuencia validados en servidor para operaciones sensibles; sus umbrales se definirán antes de implementación y prueba.
- Secretos fuera de Git y configuración separada por ambiente.
- Respaldo y restauración probados antes de datos reales.

## Calidad de experiencia y compatibilidad

- Objetivo de respuesta inferior a 2 segundos para las interacciones medidas bajo condiciones de prueba documentadas previamente.
- Compatibilidad con navegadores modernos soportados de Android, iOS y escritorio; la matriz concreta se cerrará antes de 2.8.
- Accesibilidad considerada desde el diseño mediante contraste legible, navegación operable y controles identificables y utilizables.
- Los criterios, dispositivos, navegadores, red, volumen de datos y método de medición se definirán antes de ejecutar las validaciones; el objetivo no se declara alcanzado en esta etapa.

## Despliegue y ambientes

El desarrollo local utiliza Docker y Supabase CLI exclusivamente para pruebas aisladas. El ambiente remoto de desarrollo usa Supabase Cloud `fidelizacion-dev` y Cloudflare Pages Direct Upload `fidelizacion-dev`. Producción, dominios, observabilidad y estrategia final de respaldo continúan pendientes.

### CI/CD de desarrollo

- Repositorio `QChristian96/fidelizacion-app`, rama `main` y remoto `origin` verificado. Visibilidad pública observada el 2026-12-03; volver a privado es recomendación pendiente de autorización.
- Workflow por push a `main` y `workflow_dispatch`, restringido a `main`.
- `GITHUB_TOKEN` con `contents: read`; acciones oficiales `checkout` 7.0.1 y `setup-node` 7.1.0 fijadas por SHA.
- Concurrencia única `fidelizacion-dev-pipeline` sin cancelación (`cancel-in-progress: false`). El job de migraciones usa además un grupo propio `fidelizacion-dev-migrations`, también sin cancelación, para no interrumpir una aplicación en curso.
- Los jobs `verify` y `database` no reciben credenciales remotas de Supabase. Gates obligatorios: `npm ci`, TypeScript, ESLint, build, comprobación del artefacto SPA, pgTAP, guard local, rechazo de destinos remotos, verificación de exposición del esquema `private` y pruebas de concurrencia en un job aislado.
- El artefacto `dist` validado se publica como artifact y el job de despliegue lo descarga; no se recompila.
- El job `migrations` depende de `verify` y `database`, se ejecuta solo en `main` y es el único que recibe las credenciales remotas `SUPABASE_ACCESS_TOKEN` y `SUPABASE_DB_PASSWORD`, además de `SUPABASE_PROJECT_ID`, `SUPABASE_DB_HOST` y la URL pública `VITE_SUPABASE_URL`. Valida la coherencia, construye una URI de Session Pooler IPv4, vincula solo el project ref configurado, consulta el historial remoto, ejecuta un dry-run, aplica las migraciones pendientes y vuelve a verificar el historial.
- La conexión de migraciones usa explícitamente Session Pooler IPv4: `SUPABASE_DB_HOST`, usuario `postgres.<project-ref>`, puerto 5432, base `postgres` y `sslmode=require`. La URI se construye en tiempo de ejecución con la contraseña percent-encoded; la URI completa y la contraseña codificada se enmascaran y el saneamiento de diagnósticos las redacta. No se usa el host directo `db.<project-ref>.supabase.co`, que requiere IPv6.
- El job de migraciones no usa `reset`, `repair`, `seed`, `include-all`, roles ni cambios destructivos. Usa `--skip-vault` y no imprime secretos.
- El despliegue depende también de `migrations`: si la aplicación o la verificación del historial fallan, no se publica el frontend. Wrangler 4.169.1 local y exacto despliega el artefacto descargado; el token Cloudflare solo se inyecta en el paso final.
- El build recibe únicamente URL y Publishable key de Supabase Cloud mediante GitHub Variables. El cliente rechaza claves `secret`, `service_role` o `anon` heredadas.
- Pages usa fallback SPA nativo al no existir `dist/404.html`; React Router muestra la página 404 interna.

### Migraciones de base y despliegue

- Las migraciones se versionan en `supabase/migrations` y se aplican localmente con `supabase db reset --no-seed` sobre un stack aislado.
- El job de base levanta Supabase efímero, guarda el estado local en un archivo temporal sin imprimir claves, ejecuta `supabase test db`, el guard local, la comprobación de que `private` no aparece en el Data API y `npm run test:concurrency`; no recibe credenciales remotas.
- El historial remoto se obtiene con `supabase migration list --remote=<URI de Session Pooler IPv4> --output-format json`; no existe un manifiesto manual. `scripts/check-migration-history.mjs` bloquea migraciones remotas ausentes localmente, versiones locales ausentes del historial, duplicados y huecos en el orden. Antes del push permite pendientes al final; después del push exige coincidencia completa.
- Los comandos que redirigen salida JSON capturan stdout y, si fallan, `scripts/print-supabase-json-error.mjs` imprime solo el código, mensaje y sugerencia saneados del error de la CLI. No se vuelca el JSON completo ni se exponen credenciales; la URI del Session Pooler y la contraseña codificada se redactan explícitamente.
- Antes de aplicar se ejecuta `supabase db push --dry-run --remote=<URI de Session Pooler IPv4> --skip-vault`. La aplicación real solo ocurre después de superar TypeScript, ESLint, build, pgTAP, guard local, concurrencia y la validación previa del historial.
- Tras aplicar se vuelve a consultar el historial y se exige que todas las migraciones locales figuren en remoto. Cualquier inconsistencia bloquea el despliegue; no se corrige automáticamente con `repair` ni se fuerza con `include-all`.
- El run 46781966652 (commit b30bed5) completó verify, database, migrations y deploy. Las futuras migraciones deben mantener el gate y requieren integración autorizada.
- Un fallo de migración o de pruebas bloquea el despliegue; no se compensa deshabilitando RLS, grants o validaciones.

### Política de migraciones incrementales

- Las migraciones ya publicadas en `main` son inmutables. Cualquier corrección se realiza en una migración nueva; no se edita el archivo aplicado.
- Los cambios deben ser compatibles con el frontend anterior durante la transición. Se prefiere el patrón expandir–migrar–contraer: añadir columnas, tablas o RPC nuevas, mantener las anteriores y retirarlas solo en una migración posterior autorizada.
- Los contratos RPC conservan parámetros y claves de respuesta existentes durante la transición; los cambios incompatibles requieren una RPC nueva y una ventana de coexistencia.
- No se eliminan tablas, columnas, funciones o datos de forma destructiva sin autorización explícita, respaldo y confirmación de que el frontend anterior ya no los usa.
- Toda migración nueva debe pasar pgTAP, concurrencia, guard local, typecheck, lint y build antes de llegar al job remoto.

### Configuración manual de Auth remoto

La configuración remota de Auth no se aplica automáticamente desde `config.toml` ni desde el workflow. Debe realizarse manualmente en el Dashboard de Supabase para `fidelizacion-dev`:

1. **URL Configuration**: Site URL `https://fidelizacion-dev.pages.dev`; añadir como redirect exacto `https://fidelizacion-dev.pages.dev/cuenta`, que es el destino usado por `emailRedirectTo`. Las URLs locales permanecen solo en la configuración local.
2. **Anonymous Sign-Ins**: habilitar; el frontend usa `signInAnonymously()`. Mantener el límite por IP de 30 solicitudes por hora o el valor aprobado.
3. **Email**: habilitar el proveedor, confirmación de correo y cambio seguro de correo. Configurar SMTP propio con remitente verificado; el SMTP por defecto de Supabase solo entrega a miembros del equipo y tiene límites no aptos para producción. Si se convierte una cuenta invitada en permanente con `updateUser({email})`, revisar la opción de manual linking que Supabase exige para vincular identidades; la configuración local actual no la habilita y la prueba automatizada no cubre ese flujo.
4. **CAPTCHA**: habilitar Turnstile o hCaptcha con su secret en el Dashboard. Requisito previo: el frontend debe enviar `captchaToken` en las llamadas de Auth; EV-01 no integra ese token, por lo que no debe activarse la exigencia de CAPTCHA hasta autorizar y probar esa integración.
5. **Rate limits**: revisar los límites de correo, sign-in/sign-up y usuarios anónimos antes del piloto. No se debilitan las confirmaciones de correo para compensar límites.
6. **Primer administrador**: tras aplicar las migraciones, ejecutar `private.assign_first_platform_admin(uuid)` con un rol privilegiado y un usuario permanente confirmado.

### Entorno local verificado

| Componente | Estado |
|---|---|
| Sistema | Windows 10 con WSL 2. |
| Terminal | PowerShell 7.7.0. |
| Node.js | 24.20.0. |
| npm | 11.19.0. |
| Git | 2.55.0.windows.5; rama `main`. |
| OpenCode | 2.1.2. |
| VS Code | 1.145.2. |
| Docker | 29.5.3, operativo. |
| Supabase CLI | 3.4.0, dependencia local del proyecto. |
| Ruta | `D:\PROYECTOS\fidelizacion-app`. |

Durante la validación de 2.6 el stack requerido consumió aproximadamente 653 MiB de memoria. La memoria libre de Windows descendió temporalmente de 6.36 GB a 0.76 GB y finalizó en 2.69 GB; no se observaron errores ni reinicios, pero se recomienda detener Supabase cuando no esté en uso. Docker informó 7.413 GB en imágenes y 137.3 MB en volúmenes totales del engine, cifras que incluyen recursos ajenos al proyecto. El espacio libre observado al finalizar fue 37.54 GB en `C:` y 709.04 GB en `D:`.

## Trazabilidad arquitectónica

| Decisión | Satisface principalmente |
|---|---|
| Base compartida con `business_id`, RLS y permisos | RN-SEG-002, RNF-SEG-001 |
| RPC transaccionales | RN-OPS-001, RN-OPS-002, RN-CAN-003 |
| Saldo materializado + libro de movimientos | RN-SAL-001, RN-AUD-002 |
| Auth anónima | RN-ID-002, RF-AUT-002 |
| PWA online para operaciones críticas | RN-OPS-003, RF-PWA-002 |
| Reglas versionadas | RN-PRG-004, RF-PRG-004 |

## Riesgos arquitectónicos iniciales

- Una política RLS incompleta puede romper el aislamiento multiempresa.
- Confirmaciones concurrentes pueden sobregirar saldo o stock sin bloqueo y restricciones adecuados.
- Auth anónima requiere controles antiabuso y una UX clara de recuperación limitada.
- La implementación futura debe hacer cumplir el cierre/liquidación ya definido sin permitir ajustes directos o excepcionales de saldo.
- El stock compartido aumenta la contención en negocios con varias sucursales.
- La PWA no debe inducir a creer que una operación crítica quedó confirmada estando offline.

## Adaptación comercial y evolución (CD-01)
- Mantener React/Vite/TypeScript/Tailwind y Supabase Auth/PostgreSQL, RLS, RPC y mínimos privilegios. No agregar backend propio ni copiar seguridad del HTML.
- Experiencias separadas por contexto: landing/onboarding y panel del dueño, caja, tarjeta cliente, consola administrativa. Servidor mantiene autorización en cada RPC, no roles de UI.
- EV-01.1 Bloque 1: borrador preaprobación y persistencia mínima de recompensas/versiones/stock; activación transaccional solo con precondiciones. El QR nuevo es un identificador público aleatorio recuperable, mantiene hash para búsqueda y convive con QR EV-01 hash-only hasta revocación expresa. Contratos en `docs/EV01_1_CONTRACTS.md`.
- EV-02: enlace/PIN individual, sesiones revocables, recepción de tarjeta por cliente, códigos manuales; arquitectura de autenticación y antifuerza bruta por aprobar. EV-03: saldo/stock/canje atómicos y entrega idempotente; expiración de token según reloj servidor.
- Un ambiente remoto de desarrollo por ahora; futura separación de producción queda por decidir antes de operar con datos reales. Mantener online-only. Evaluar offline después, sin que cola local represente confirmación real.
- CI actual: push a main o dispatch, sin validación automática de ramas. No cambiar workflow ni ejecutar migraciones desde una rama de trabajo sin aprobación; definir estrategia premerge. Ver [plan EV-01.1](EV01_1_IMPLEMENTATION_PLAN.md).
