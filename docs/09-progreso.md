# Progreso del proyecto

Última actualización documental: 2026-12-03 (EV-01.1 Bloque 1 backend, pendiente de revisión).

## Estado general

EV-01 está implementada, desplegada y funcionalmente validada según reporte del propietario. El prototipado UX-01 a UX-05 culminó con 10/10 pruebas funcionales reportadas y CD-01 fue integrado mediante PR #1. EV-01.1 Bloque 1 implementa localmente el backend comercial en `feature/ev01-1-commercial`; está pendiente de revisión, sin commit, push, frontend ni operaciones remotas.

## Etapas

| Etapa | Estado | Evidencia |
|---|---|---|
| 1 — Análisis funcional | **Completada** | Alcance y decisiones funcionales aprobadas. |
| 2.1 — Preparación del entorno | **Completada** | Entorno verificado y documentado en `docs/04-arquitectura.md`. |
| 2.2 — Arquitectura tecnológica | **Completada** | Arquitectura inicial aprobada y documentada. |
| 2.3 — Creación del repositorio | **Completada** | Repositorio local en rama `main`. |
| 2.4 — Documentación inicial | **Aprobada y completada** | Cierre documental autorizado el 2026-11-30. |
| 2.5 — Inicialización del frontend | **Aprobada y completada** | Validaciones automáticas y pruebas manuales completadas exitosamente. |
| 2.6 — Supabase y CI/CD de desarrollo | **Aprobada y completada** | Actions exitoso en `960a802`; Pages y rutas remotas validadas. |
| 2.7 — Modelo de datos y seguridad | **Implementada para EV-01** | Modelo lógico cerrado; modelo físico y RLS de EV-01 aplicados localmente. |
| 2.7.1 — Consolidación del modelo lógico | **Aprobada y cerrada** | 25 entidades lógicas, ER, integridad, trazabilidad y reclasificación por entrega. |
| 2.7.2 — Modelo físico, RLS y RPC | **EV-01 publicada; EV-01.1 Bloque 1 local** | Cinco migraciones, 17 tablas públicas, RLS, grants explícitos y RPC protegidas. |
| 2.8 — Validación técnica | **Parcial** | EV-01.1 local: 148 aserciones pgTAP, 36 verificaciones de concurrencia, guard local, Data API, typecheck, lint y build. |
| 3 — Autenticación y negocios | **EV-01 desplegada; EV-01.1 Bloque 1 en revisión** | Backend comercial local; frontend comercial no iniciado. |
| 4 — Motor de fidelización | **Pendiente** | Sin implementación. |
| 5 — Experiencia móvil y reportes | **Pendiente** | Sin implementación. |
| 6 — Pruebas y despliegue | **Pendiente** | Sin implementación. |
| 7 — Piloto comercial | **Pendiente** | Sin ejecución. |

EV-01 está implementada; las próximas entregas requieren autorización expresa y no deben iniciarse automáticamente.

## Trabajo realizado en 2.4

- Visión, alcance, actores, exclusiones y métricas propuestas consolidados.
- Requerimientos y reglas identificados para trazabilidad.
- Arquitectura inicial y decisiones aprobadas/propuestas separadas.
- Modelo conceptual preliminar sin SQL.
- Planes de implementación, pruebas y validación comercial.
- Instrucciones permanentes para agentes y exclusiones básicas de Git.
- Decisiones consolidadas sobre sellos, cierre de programas y negocios, entrega y cambios de recompensas.
- Línea base documental actual: 58 RF, 17 RNF, 63 RN y 71 criterios de aceptación trazables.
- Los 15 RNF originales informados cuentan con cobertura explícita; se conservaron dos RNF adicionales ya aprobados y la descomposición necesaria de seguridad.
- Node.js 24.20.0, npm 11.19.0, lockfile obligatorio, `npm ci` y la base React/TypeScript estricto/Vite/Tailwind/React Router/ESLint quedaron aprobados documentalmente, sin instalar paquetes.

## Trabajo realizado en 2.5

- Proyecto React + TypeScript + Vite inicializado en la raíz sin sobrescribir la documentación.
- TypeScript estricto, Tailwind CSS, React Router y ESLint configurados.
- Estructura modular mínima en `src/app` y `src/features`, sin carpetas vacías.
- Pantallas de inicio, información del proyecto y 404 con navegación responsive y semántica accesible.
- Recursos de ejemplo de Vite omitidos; no se incorporaron datos ficticios ni lógica de negocio.
- Dependencias exactas y `package-lock.json` versionable; instalación reproducible con `npm ci`.

## Estado de la línea base documental

- Trazabilidad consolidada: **correcta**; 58 RF, 17 RNF, 63 RN y 71 criterios de aceptación, sin identificadores duplicados ni referencias huérfanas de RF/RNF/RN/DT.
- Cobertura RNF original: **completa**; los 15 conceptos informados tienen correspondencia explícita, sin afirmar equivalencia de identificadores con una fuente no disponible.
- Decisiones propuestas: **correcto**; React Hook Form, Zod, TanStack Query, Vitest, pgTAP y Playwright permanecen marcadas como propuestas o pendientes de validación.
- Historial preservado: rama `main`, último commit `960a802`, despliegue de desarrollo exitoso.

## Validaciones automáticas de 2.5

- Entorno: Node.js 24.20.0 y npm 11.19.0 confirmados.
- Compatibilidad: Vite 8.4.0, React Router 8.5.3 y ESLint 10.16.0 admiten Node.js 24; TypeScript 6.0.3 está dentro del rango oficial de `typescript-eslint 8.74.0`.
- `npm ci`: **exitoso**, 174 paquetes instalados y 181 auditados; 0 vulnerabilidades reportadas.
- `npm run typecheck`: **exitoso**. La primera ejecución detectó la ausencia de tipos Vite para CSS; se añadió el archivo estándar `src/vite-env.d.ts` y se repitió con éxito.
- `npm run lint`: **exitoso**, sin errores.
- `npm run build`: **exitoso**, 97 módulos transformados y artefactos generados en `dist/`.
- Tailwind CSS: **verificado** mediante generación de utilidades en el CSS de producción.
- Servidor de desarrollo: **exitoso**, Vite 8.4.0 inició y respondió HTTP 200 con la raíz de la SPA en `/`, `/proyecto` y `/ruta-inexistente`; el proceso se cerró después de la comprobación.
- Alcance: sin Supabase, migraciones, datos ficticios, PWA completa o funcionalidades de negocio.

No se instalaron herramientas de pruebas todavía; Vitest y Playwright continúan pendientes de aprobación para etapas posteriores.

## Validaciones manuales de 2.5

El propietario del proyecto confirmó como exitosas las pruebas manuales de:

1. presentación visual y comportamiento responsive en navegador móvil y escritorio;
2. navegación por teclado, foco visible, salto al contenido y navegación principal;
3. funcionamiento interactivo de `/`, `/proyecto` y la vista 404 para una ruta inexistente.

Con esta confirmación, la etapa 2.5 quedó aprobada y completada.

## Trabajo realizado en 2.6

- Supabase CLI 3.4.0 instalado localmente y ayuda de `init`, `config convert`, `start`, `status` y `stop` consultada antes de uso.
- Proyecto local `fidelizacion-app` inicializado y convertido al formato `supabase/config.toml` oficialmente soportado.
- Servicios requeridos activos: PostgreSQL, API gateway, PostgREST, Auth, Storage, Postgres Meta y Studio.
- Realtime, SMTP local, S3, Storage vectorial, Edge Runtime, Analytics, pooler e imágenes quedaron deshabilitados.
- `@supabase/supabase-js` 2.120.0 y cliente frontend configurados con variables públicas locales.
- `.env.example` versionable y sin valores reales; `.env.local` con valores públicos locales e ignorado por Git.
- No se crearon tablas, migraciones, políticas, RPC, usuarios, buckets ni datos de negocio.
- `origin` verificado en `https://github.com/QChristian96/fidelizacion-app.git`; no requirió cambios.
- Wrangler 4.169.1 instalado con versión exacta.
- Workflow de GitHub Actions creado para push a `main` y ejecución manual, con permisos mínimos y control de concurrencia.
- Ambiente remoto configurado para Supabase Cloud y Cloudflare Pages `fidelizacion-dev` mediante variables/secrets existentes.

## Validaciones automáticas de 2.6

- PostgreSQL 17.12: conexión por el puerto host 54322 y `SELECT 1` exitosos.
- API REST, Auth, Storage y Studio: respuestas HTTP 200.
- Cliente frontend real: `supabase-js` cargado mediante Vite consultó Storage por red y obtuvo 0 buckets sin errores.
- Configuración ausente: el módulo rechazó la falta de variables con mensaje claro y luego se restauró `.env.local`.
- `npm ci`, `npm run typecheck`, `npm run lint` y `npm run build`: exitosos.
- `npm audit`: 272 paquetes auditados después de incorporar Wrangler, 0 vulnerabilidades reportadas.
- Supabase CLI status: API, Studio y Publishable key disponibles; ningún proyecto remoto vinculado.
- Contenedores Supabase requeridos activos; consumo agregado final aproximado de 653 MiB.
- Docker: 7.413 GB en imágenes y 137.3 MB en volúmenes totales del engine; cifras compartidas con otros proyectos.
- Recursos host al cierre: 2.69 GB de RAM libre, 37.54 GB libres en `C:` y 709.04 GB en `D:`; el mínimo temporal observado fue 0.76 GB de RAM libre.
- `finhogar-postgres-1`: continuó `running`/`healthy`, sin reinicios y conservando exclusivamente `127.0.0.1:5433`.
- CI/CD local: sintaxis YAML válida; disparadores, permisos, concurrencia, orden de gates y uso único del secret verificados.
- Wrangler 4.169.1 y opciones `pages deploy`, `project-name`, `branch` y `commit-hash` verificadas mediante ayuda local.
- `npm ci` informó una dependencia transitiva deprecada (`node-domexception`) y scripts no aprobados de `esbuild`/`workerd`; no bloquearon build ni la CLI de Wrangler y no se forzaron aprobaciones.
- Artefacto Pages: `dist/index.html` presente, sin `dist/404.html`; preview respondió 200 en `/`, `/proyecto` y ruta desconocida.
- Cliente Supabase: rechaza claves privilegiadas y produce un mensaje explícito.

## Cierre de 2.6

- GitHub Actions: exitoso, commit `960a802`, duración informada de 37 segundos.
- Cloudflare Pages: `https://fidelizacion-dev.pages.dev` disponible.
- Inicio, `/proyecto` y ruta inexistente: pruebas remotas exitosas confirmadas por el propietario.
- Supabase Cloud DEV: disponible para etapas funcionales posteriores.

## Trabajo realizado en 2.7.1

- Modelo lógico consolidado con 25 entidades, incluidos `auth.users` y 24 componentes de aplicación.
- Atributos, tipos lógicos, PK, FK compuestas, checks, unicidades, índices y estados documentados.
- Integridad multiempresa definida mediante `business_id` y referencias compuestas para impedir cruces tenant.
- Mecanismos de saldo/stock no negativos, idempotencia, inmutabilidad y concurrencia especificados.
- Diagrama ER Mermaid y trazabilidad con RF/RN incorporados.
- Orden de diez unidades incrementales de migración propuesto, sin crear SQL ni archivos de migración.
- Se identificaron decisiones funcionales y técnicas pendientes; no se asumieron respuestas.

## Trabajo realizado en EV-01

- Decisiones aprobadas consolidadas y 2.7.1 cerrada documentalmente; entidades, migraciones y pruebas reclasificadas por entrega.
- Matriz de permisos y contratos RPC de EV-01 documentada en `docs/11-permisos-y-rpc-ev01.md`.
- Cuatro migraciones incrementales: identidad/acceso, dominio de negocios y afiliaciones, RLS/grants y RPC.
- 14 tablas públicas con RLS y grants explícitos; `anon` sin privilegios; `authenticated` sin privilegios directos de tabla y escrituras/lecturas de pantalla solo por RPC.
- Asignación del primer administrador mediante procedimiento privilegiado, manual, transaccional y auditado en `private`; sin RPC pública, pantalla ni tokens.
- Registro y reenvío de negocios idempotentes; aprobación/rechazo manual y advertencia de posibles duplicados sin bloqueo automático.
- Programa mínimo de sellos con versionado, bloqueo de reglas desde la primera afiliación y activación `DRAFT → ACTIVE`.
- Generación de QR y código manual de seis dígitos; rotación revoca el código anterior; solo un código activo por negocio; el código manual se verifica solo con bcrypt y no reutiliza hashes históricos.
- Afiliación idempotente mediante Supabase Anonymous Auth, con advertencia de pérdida de sesión y vinculación de correo; recuperación en otro dispositivo pendiente para EV-04.
- Frontend funcional: registro, confirmación de correo, login, sesión persistente, logout, cuenta, registro de negocio, panel, revisión administrativa y afiliación.
- Dependencia `qrcode` 1.5.4 incorporada para generar el QR localmente, sin servicios externos.

## Validaciones ejecutadas en EV-01/HF02

- Migraciones aplicadas con `supabase db reset --no-seed` en el stack local aislado; sin vínculo ni cambios remotos.
- pgTAP: **83/83 aserciones correctas** (39 de seguridad/RLS y 44 de flujos RPC).
- Concurrencia: **24/24 verificaciones correctas** (registro, afiliación, rotación, código revocado, límite serializado de fallos y escalamiento).
- Guard local: **13/13 casos correctos**; el script de concurrencia rechaza destinos remotos.
- Data API: **1 ruta pública** en la especificación OpenAPI y ninguna ruta o definición del esquema `private`.
- `npm run typecheck`, `npm run lint` y `npm run build`: **exitosos**.
- El build emitió una advertencia de tamaño de chunk superior a 500 kB; no bloqueó la compilación.
- No se ejecutaron pruebas E2E en navegador, Vitest, Playwright ni validaciones contra Supabase Cloud.

## Correcciones EV-01-HF01

- Se eliminó la RPC pública de bootstrap, la tabla `private.bootstrap_settings`, la pantalla `/bootstrap` y el almacenamiento de tokens. La asignación inicial usa `private.assign_first_platform_admin(uuid)`.
- `join_business` serializa intentos por identidad con advisory lock; el límite de 10 fallos/5 minutos es efectivo ante concurrencia. El abuso con múltiples identidades se mitiga con el límite de Anonymous Sign-Ins por IP de Supabase Auth y CAPTCHA recomendado; las limitaciones residuales están documentadas.
- Se eliminó `manual_code_fingerprint`; la verificación manual usa bcrypt y la rotación comprueba hashes históricos para evitar reutilización.
- Se revocaron todos los privilegios directos de tabla a `authenticated`; las pantallas usan exclusivamente RPC.
- El script de concurrencia solo acepta loopback y puede leer credenciales locales desde un archivo de estado sin imprimirlas.
- El workflow incorporó pgTAP, guard local, concurrencia con Supabase efímero y reutilización del artefacto compilado; HF02 reemplazó el manifiesto por el historial remoto real.
- La interfaz ya no afirma que la vinculación de correo permita recuperar la cuenta en otro dispositivo; queda pendiente para EV-04.

## Correcciones EV-01-HF02

- Se eliminó `supabase/remote-applied-migrations.txt` y su script asociado. El control remoto usa el historial real de `supabase migration list --remote --output-format json`.
- El workflow separa `verify`, `database`, `migrations` y `deploy`. Los jobs de pruebas y compilación no reciben credenciales remotas de Supabase; el job de migraciones recibe las credenciales remotas, `SUPABASE_PROJECT_ID` y la URL pública `VITE_SUPABASE_URL`.
- El job de migraciones vincula exclusivamente el project ref configurado, comprueba su coherencia con `VITE_SUPABASE_URL`, valida el historial previo, ejecuta dry-run, aplica pendientes y verifica el historial posterior. El despliegue depende de ese job.
- La concurrencia del pipeline y la del job de migraciones usan `cancel-in-progress: false`; no se cancela una aplicación en curso.
- No se usan `reset`, `repair`, `seed`, `include-all`, roles ni cambios destructivos en remoto. Se usa `--skip-vault`.
- `private.assign_first_platform_admin` ahora bloquea una segunda asignación inicial si existe cualquier fila en `platform_admins`, incluso inactiva. Se añadió la prueba de regresión correspondiente.
- Se documentó con precisión el `USAGE` de `authenticated` sobre `private`, sus funciones auxiliares autorizadas y la ausencia de exposición del esquema en el Data API.
- Se documentó la configuración manual de Auth remoto (URLs, Anonymous Sign-Ins, correo/SMTP y CAPTCHA con su requisito de integración frontend) y la política de migraciones incrementales inmutables y compatibles con el frontend anterior.
- Validaciones ejecutadas: pgTAP **83/83**, concurrencia **24/24**, guard local **13/13**, Data API sin `private`, coherencia Project ID/URL positiva y negativa, historial pre/post con fixtures y bloqueo de pendientes, remotos extra, duplicados y huecos, typecheck, lint, build y sintaxis YAML del workflow.
- No se ejecutaron migraciones remotas, no se accedió a secretos remotos y no se realizaron commit ni push.

## Diagnóstico del workflow de 49ff18f

- Run `46734003149`: `verify` y `database` finalizaron correctamente; `migrations` falló en el paso `Read remote migration history before push` con exit code `1`.
- La reproducción local con Supabase CLI 3.4.0 confirmó que `migration list --remote --output-format json` escribe el error estructurado en **stdout** y solo la línea `Target: ...` en **stderr**. Como el workflow redirigía stdout al archivo JSON, el detalle del error quedó oculto en ese archivo; `test -s` no lo detectaba porque el JSON de error no está vacío.
- El mismo comportamiento se reprodujo en `db push --dry-run --output-format json`.
- Se corrigió el diagnóstico, no la causa remota: `supabase start`, `migration list` previo, `db push --dry-run` y `migration list` posterior capturan stdout y, si el comando falla, `scripts/print-supabase-json-error.mjs` imprime solo código, mensaje y sugerencia saneados. `scripts/check-migration-history.mjs` también rechaza un JSON de error estructurado.
- La causa remota exacta se confirmó en el run posterior `46777900609` como `DbConfigIpv6Error`; ver la sección siguiente.
- Validaciones ejecutadas: `node --check` de los scripts, fixtures de error y éxito, redacción de contraseña/token/correo/URL, historial pre/post con las cuatro migraciones locales, rechazo de error estructurado y parseo YAML del workflow. No se repitieron las pruebas completas de negocio ni se ejecutaron migraciones remotas, `reset`, `repair`, `seed`, commit o push.

## Corrección de conectividad IPv6

- Run `46777900609`, commit `820e3fd`: `verify` y `database` exitosos, `supabase link` exitoso y `migration list` falló con `DbConfigIpv6Error: IPv6 is not supported on your current network`.
- Causa confirmada: la conexión directa al proyecto intentaba usar IPv6, no disponible en el runner de GitHub Actions. La corrección usa explícitamente el Session Pooler IPv4.
- `scripts/build-supabase-db-url.mjs` construye en tiempo de ejecución `postgresql://postgres.<project-ref>:<contraseña-percent-encoded>@<SUPABASE_DB_HOST>:5432/postgres?sslmode=require`. Valida el project ref, el host del pooler y la coherencia con `VITE_SUPABASE_URL`; rechaza hosts directos, formatos inválidos y contraseñas vacías.
- La URI completa y la contraseña codificada se enmascaran con `::add-mask::` antes de persistirlas en `GITHUB_ENV`. El saneamiento de diagnósticos también las redacta de forma explícita.
- `migration list` previo, `db push --dry-run`, `db push` y `migration list` posterior usan `--remote="$SUPABASE_DB_URL"`. `supabase link`, el orden de jobs, la concurrencia, el historial, `--skip-vault` y la ausencia de `reset`/`repair`/`seed`/`include-all` se conservan.
- No se modificaron SQL, funcionalidades, dependencias ni permisos del token. No se ejecutaron operaciones remotas, commit ni push.
- Validaciones ejecutadas: `--help` de Supabase CLI 3.4.0 confirma `--remote=<ref|branch|url>` y que `--password` no se usa con una URL; construcción de URI con contraseña que incluye `@ : / ? # % & = ' ( ) * ! ~ [ ] { }`; rechazo de host directo y de URL de proyecto incoherente; redacción de URI/contraseña codificada; historial pre/post con fixtures; `node --check`, ESLint y parseo YAML. No se repitieron pruebas de negocio.

## Configuración manual necesaria

Local:

1. `supabase start` con Docker activo.
2. Confirmaciones de correo y acceso anónimo habilitados en `supabase/config.toml`; correos visibles en Mailpit (`http://127.0.0.1:54324`).
3. Asignar el primer administrador con `select private.assign_first_platform_admin('<uuid>');` usando un rol privilegiado y un usuario permanente confirmado.

Remoto (no ejecutado en esta tarea):

Variables de GitHub: `SUPABASE_PROJECT_ID`, `SUPABASE_DB_HOST` (Session Pooler IPv4), `VITE_SUPABASE_URL`; secrets `SUPABASE_ACCESS_TOKEN` y `SUPABASE_DB_PASSWORD`. No usar el host directo `db.<project-ref>.supabase.co`.

1. Configurar en el Dashboard el Site URL `https://fidelizacion-dev.pages.dev` y el redirect exacto `https://fidelizacion-dev.pages.dev/cuenta`; mantener las URLs locales solo en la configuración local.
2. Habilitar Anonymous Sign-Ins y revisar el límite por IP (valor local: 30/hora).
3. Configurar SMTP propio, confirmación de correo y cambio seguro de correo; revisar manual linking si se convierte un invitado con `updateUser({email})`; el SMTP por defecto no es apto para producción.
4. Habilitar CAPTCHA solo después de integrar y probar el envío de `captchaToken` en el frontend; EV-01 aún no lo envía.
5. Ejecutar el workflow autorizado para aplicar migraciones y verificar el historial remoto; no se ejecutó en esta tarea.
6. Asignar el primer administrador con el procedimiento privilegiado sobre un UUID permanente confirmado.

## Trabajo realizado en EV-01.1 — Bloque 1 backend

- Contratos aprobados registrados primero en `docs/EV01_1_CONTRACTS.md`: estados, precondiciones, bloqueos, idempotencia, compatibilidad legacy, QR y errores.
- Quinta migración incremental `20261203214316_ev01_1_commercial_backend.sql`, creada mediante Supabase CLI; las cuatro migraciones publicadas no se modificaron.
- Tablas `rewards`, `reward_versions` y `reward_inventory` con RLS, grants explícitos, FK multiempresa, recompensa inicial única, versionado y stock entero no negativo.
- `configure_stamp_program` permite preparar `DRAFT` en `PENDING`; `review_business`, configuración y `activate_stamp_program` comparten activación condicionada, idempotente y serializada.
- Nuevas RPC `configure_initial_reward`, `replenish_initial_reward` y `revoke_business_join_code`; reposición con `request_key` y auditoría.
- QR nuevo público, aleatorio, estable y recuperable por propietario/administrador; QR EV-01 hash-only continúa válido sin reconstrucción hasta revocación expresa. Código manual solo bcrypt y límite de intentos conservado.
- Negocios legados no reciben premios sintéticos ni pierden afiliaciones. Sin recompensa no admiten nueva incorporación; el propietario puede configurarla expresamente incluso si ya existen afiliaciones, tras lo cual el costo queda bloqueado.
- Validación local aislada: reset completo y migración correctos; pgTAP **148/148**; concurrencia **36/36**; guard local **13/13**; Data API sin `private`; typecheck, lint y build exitosos. Build conserva advertencia no bloqueante por chunk mayor de 500 kB. `supabase db lint` no detectó advertencias nuevas y conservó dos avisos preexistentes en funciones EV-01 publicadas.
- No se modificaron frontend, workflow ni dependencias. No hubo vínculo remoto, migraciones remotas, commit ni push.

## Pendientes vigentes después de EV-01

1. Revisión e integración autorizada del Bloque 1; frontend EV-01.1 permanece sin iniciar y requiere una tarea separada.
2. Recuperación de cuentas invitadas en otro dispositivo (EV-04), mecanismo que preserve UUID.
3. CAPTCHA integrado antes de exigirlo y SMTP apto para piloto; revisar configuración de Auth.
4. Seguridad integral, suspensión/contención, pruebas de autonomía y preparación del piloto. Los registros anteriores de configuración y validaciones locales son históricos.

## Regla de mantenimiento

Actualizar este archivo al terminar cada tarea autorizada. No anticipar avances, no marcar pruebas no ejecutadas y no avanzar de etapa automáticamente.

## Cierre reportado de EV-01 y etapa UX
- GitHub: run 46781966652, commit b30bed52dc7d39f44618661fd40bf5197210799c; los cuatro jobs verify, database, migrations y deploy concluyeron success (verificado por consulta de GitHub en CD-01).
- Responsable reportó 12/12 pruebas manuales: publicación, cuenta permanente, correo (confirmación no aislada como prueba independiente), administrador inicial, propietario, solicitud, aprobación, activación, QR, afiliación invitada, persistencia/afiliación única y aislamiento (última prueba reportada globalmente). No se afirma cobertura exhaustiva de negativos manuales.
- UX-02: 25% de autonomía (2/8); UX-03/04 mejoras aprobadas cualitativamente. UX-05: 10/10 comprobaciones funcionales exitosas reportadas; no se midió nuevamente autonomía.
- CD-01: documentos y HTML de referencia se prepararon sin cambiar runtime, migraciones, infraestructura ni datos; posteriormente quedaron integrados mediante PR #1. [Línea base](UX05_BASELINE.md), [plan EV-01.1](EV01_1_IMPLEMENTATION_PLAN.md).
- El diseño documental CD-01 quedó integrado. EV-01.1 Bloque 1 backend se implementó posteriormente en rama temporal y debe detenerse para revisión antes de cualquier bloque adicional.

## Revisión independiente EV-01.1 — H-01 a H-04

- Run 47214693219 (n.º 6), commit ce58efd: verify/database exitosos; migrations/deploy omitidos correctamente en rama. Validación independiente previa a las correcciones.
- H-01: comprobar elegibilidad antes de devolver activación idempotente, conservando estado legado. H-02: impedir sobrescribir stock después de reposición, incluso antes de afiliación. H-03/H-04: pruebas concurrentes de costo/afiliación y revocación/afiliación; se aceptan ambos órdenes serializados, no efectos incoherentes.
- Se modifica la quinta migración aún no publicada, sin tocar las cuatro aplicadas. No se cambia frontend ni workflow. Las nuevas pruebas están pendientes de ejecución independiente en rama; no declarar hallazgos cerrados hasta resultado exitoso.
- Run 47223069236 (n.º 7), commit 3d582ce: verify exitoso, database falló por delimitadores SQL incompletos en las nuevas aserciones pgTAP (archivo 003, línea 597). Las suites 001/002 pasaron; 59 aserciones de 003 sin fallos antes del error de parseo. Concurrencia/Data API no ejecutados; migrations/deploy omitidos. Se corrigen exclusivamente los delimitadores de las tres expresiones afectadas; nueva ejecución pendiente.
- Run 47224319952 (n.º 8), commit 169d85a: verify/database success, 150 pgTAP y 46 concurrencia confirmados por logs, guard local exitoso; migrations/deploy skipped. H-01 a H-04 cerrados dentro del alcance probado.

## EV-01.1.D — Frontend de incorporación
- Implementación en rama: landing comercial, navegación simplificada, registro sin nombre para mostrar, sucursal Principal automática, reanudación desde panel por membresía, asistente de tres pasos con RPC reales y preparación PENDING/ACTIVE. Se conserva confirmación de correo /cuenta y protección de sesión invitada.
- Registro guarda únicamente la clave idempotente por usuario mientras la solicitud no se confirma; sin almacenar credenciales ni datos del negocio. Configuración programa/recompensa usa dos RPC existentes; si falla la segunda, el programa persistido se puede completar al volver. No se promete atomicidad conjunta. Stock existente se conserva desde el asistente; reposición corresponde a E.
- Pendiente: motivo de rechazo no incluido en get_business_setup (requiere ajuste backend autorizado y pruebas); QR estable y reposición UI, tarjeta cliente y revisión integral corresponden a E/F. No se simulan funcionalidades. Validación TypeScript/lint/build y manual pendientes; no merge ni despliegue.

## EV-01.1.E — Panel y cliente (implementación inicial)
- Panel propietario: reposición por RPC y clave idempotente persistida por usuario/negocio mientras no se confirme; QR recuperado de get_business_setup, descarga PNG, copia de enlace, código manual solo al emitir y confirmación de rotación/revocación. No se emite automáticamente al recargar.
- Cliente: afiliación real redirige a /tarjetas/:businessId usando negocio devuelto por servidor; listado /tarjetas y recuperación por get_my_context, aviso de pérdida de sesión. No se inventa saldo, premio del cliente, identificación ni canjes. Se conserva alternativa manual y se elimina formulario opcional de correo del flujo inmediato (sigue en Cuenta).
- Pendiente de completar antes de F: motivo de rechazo en get_business_setup y datos comerciales de recompensa para afiliado requieren extensión acotada de lectura y pruebas de autorización; no se amplían permisos de tablas desde cliente. Validación D/E aún no ejecutada. Sin cambios de migraciones, workflow, dependencias ni main.

## Cierre de implementación D/E — lecturas comerciales
- Se complementan get_business_setup y get_my_context en la quinta migración aún no publicada, manteniendo contratos y autorización originales. Motivo real solo en negocio rechazado; premio vigente de afiliación propia con disponibilidad booleana. No se expone stock exacto, QR, credenciales ni saldos a clientes.
- UI muestra motivo y premio/costo/agotamiento sin inventar operaciones. Se añaden nueve comprobaciones pgTAP de lectura, aislamiento y subsanación. Validación integral en rama pendiente; no ejecutar remoto ni integrar main.
- Run 47229164008 (n.º 9), commit 21c1000: database success (159 pgTAP, 46 concurrencia, guard y Data API correctos); verify falló en TypeScript por cierre faltante de useCallback en JoinPage.tsx (TS1005 líneas 58 y 80). Se restaura el paréntesis; lint/build pendientes de nueva ejecución. Migrations/deploy omitidos. Sin cambios SQL ni permisos.

## F.2 — Correcciones preventivas
- Run 47231240091 (n.º 10), 9026e63: verify/database success; 159 pgTAP, 46 concurrencia, guard exitoso; migrations/deploy skipped.
- F-01 remount Cuenta/Admin por UUID y comprobación de contexto. F-02 recuperación de solicitud propia por clave sin escribir; se distingue replay y no se descarta clave incierta. F-03 se conserva SQLSTATE; rechazo de entrada definitivo de primer intento permite corregir cantidad, reintentos ambiguos conservan clave. F-04 mutex compartido de escrituras/actualización en panel. F-05 RPC invoker compuesta con rollback completo.
- Quinta migración no publicada ampliada; 11 nuevas aserciones pgTAP. Pruebas de navegador y nueva CI pendientes; no afirmar cierre definitivo. No se cambian las cuatro migraciones publicadas ni workflow/dependencias/main.

## F.3/F.4 — Integración y despliegue EV-01.1
- Run 47234183926 (n.º 11), commit 5fc69c9: verify/database success, 170 pgTAP + 46 concurrencia + 13 guard local; migrations/deploy omitidos en rama.
- PR #2 integrado con autorización expresa en main (merge 7af5bb2). Run 47247204228 (n.º 12): cuatro jobs exitosos; 229 comprobaciones locales confirmadas, historial remoto 4/5 antes y 5/5 después, quinta migración aplicada, publicación Cloudflare https://d77eca51.fidelizacion-dev.pages.dev. Pruebas manuales y F-03 ambiguo siguen pendientes.

## F.5 — Ajuste UX de prueba manual 01
- Observación del responsable: los tres pasos del inicio no se perciben claramente como proceso; acceso de cliente con código confuso. Propuesta aprobada: lista ordenada con conectores horizontales desde md y verticales en móvil, encabezado y textos breves; acceso de cliente separado, «Obtener mi tarjeta», aclaración de enlace/QR y código contextual de seis dígitos.
- Cambios exclusivamente de presentación y texto en HomePage/JoinPage. Se conservan rutas, lógica QR/manual, sesión, validaciones y RPC. No modificar migraciones ya publicadas, dependencias, workflow ni datos. Validación CI en rama y repetición manual 01 pendientes. No iniciar prueba 02 hasta aceptación.

## F.5 — Evidencia del ajuste inicial
- Run 47251064911 (#13): 229/229 en rama; PR #3 integrado (27b475d). Run 47251852571 (#14): cuatro jobs success, 229/229, 5/5 migraciones antes/después, cero pendientes; publicación https://b0bc64e5.fidelizacion-dev.pages.dev.
- Pruebas manuales reportadas por responsable: 01 9/9 (aceptación escritorio/móvil/acceso cliente), 02 8/8 (cuenta y correo), 03 8/8 (negocio y persistencia). No evidencia independiente de navegador. En 04 se observó zoom involuntario, scroll excesivo y campos bloqueados; se reutilizó una cuenta previa, no se confirmó historial del negocio.

## UX-06 — Mobile-first (alcance aprobado)
- Una pantalla de preparación con vista previa explícitamente ilustrativa, meta editable con botones +/- y campo numérico, compra mínima, stock y visita; guardar atómico mediante RPC existente. Cancelar restaura valores persistidos. Campos bloqueados según rules_locked; no se permite sobrescribir stock existente desde edición, reposición conserva RPC y clave idempotente. No se cambia SQL/RLS ni reglas.
- Panel compacto, datos secundarios bajo demanda, resumen meta/mínimo/stock, accesos a reposición e invitación mediante diálogos nativos; conservar estado de QR/manual al cerrar, elegibilidad existente. SVG reutilizable sin paquetes. Navegación móvil inferior autenticada con espacio reservado, inicio accesible por marca; escritorio mantiene enlaces. Campos de texto >=16px móvil, sin bloquear zoom manual. No garantizar ausencia total de scroll/zoom sin prueba real.
- Criterios permanentes: legibilidad, controles táctiles, mínima interacción, información prioritaria, iconos con texto, evitar márgenes/scroll innecesarios, accesibilidad y seguridad. F-03 ambiguo no resuelto por cambios visuales. CI y pruebas manuales pendientes; probar negocio nuevo sin afiliación y legado bloqueado, teclado/zoom real, cancelación, reposición y QR. No avanzar EV-02.

## UX-06 — Cierre de validación
- Run 47258145770 (#15): verify/database success, 229 comprobaciones; PR #4 integrado con autorización (b3456e5). Run 47258609480 (#16): verify/database/migrations/deploy success; 229/229, historial remoto 5/5 antes/después sin pendientes, publicación https://0abfaa47.fidelizacion-dev.pages.dev.
- Responsable aprobó prueba manual 04 (17/17, UX-06) y 05 (12/12, rechazo, subsanación, aprobación y activación). Total acumulado 54 comprobaciones reportadas; no evidencia independiente ni medición de autonomía. En prueba 06 observó confirmación nativa, modal extensa, acciones textuales y código manual no recuperable. No aprobar 06 hasta reprueba.

## UX-07 — Invitaciones compactas (alcance aprobado)
- Confirmaciones internas con cancelación y advertencia de invalidación; primera emisión sin advertencia redundante solo si backend confirma ausencia de acceso. Modal compacta con QR centrado, imprimir mediante hoja pública aislada, descargar PNG, compartir nativo con alternativa copiar, código manual/copiar/compartir contextual, enlaces completos bajo demanda y gestión de reemplazo/revocación separada. No se cambia lógica de afiliación ni se rota al consultar.
- El acceso de incorporación es público y no autentica al personal ni autoriza canjes. Nueva emisión deriva código manual de seis dígitos del token QR público aleatorio mediante digest con dominio/versión, conserva exclusivamente bcrypt como verificador y marcador de derivación (no código en claro ni fingerprint del código), evita reuso histórico y conserva validaciones/bloqueos/auditoría. Se amplía get_business_setup con has_active_join_code y manual_code para propietario permanente de negocio activo con emisión v1; legacy no recupera manual, conserva validez hasta reemplazo/revocación expresa. El QR ya era visible al administrador autorizado; derivación de QR público no implica nueva capacidad. No cambia PIN de personal.
- Bloqueo local: CLI no disponible/descarga fallida. Preparados SQL y regresiones en docs/ux07; generar sexta migración vía CLI y mover prueba a supabase/tests antes de CI o integración. No modificar cinco migraciones publicadas ni permisos de tablas, workflow, dependencias, main o remoto. Sin pruebas ejecutadas aún; F-03 ambiguo pendiente.

## UX-07 — CI, despliegue y aceptación
- CLI local generó 20261204040235_ux07_recoverable_invitation_code.sql; commit 222b4d9 movió SQL y prueba 004 sin alterar contenido. Run 47263878118 (#17): verify/database success, 223 pgTAP + 46 concurrencia + 13 guard = 282. PR #5 integrado con autorización (e1d15fd). Run 47265785591 (#18): cuatro jobs success, 282/282; remoto 5/6 antes, dry-run y aplicación únicamente sexta migración, 6/6 después; publicación https://a3a8ed7f.fidelizacion-dev.pages.dev. Responsable aprobó manual 06 (18/18).
- Manual 07: 15/15 reportadas desde móvil independiente; capturas aportadas muestran tarjeta Pizzería Demo, premio Pizza personal, 10 sellos requeridos, sesión invitada y afiliación en cuenta. Las capturas no prueban todos los casos, no medir autonomía. Total manual 87. Se observó repetición, exceso de espacio, textos técnicos y botones parcialmente detrás de barra inferior en captura; no se confirmó imposibilidad de alcanzarlos.

## UX-08 — Cliente mobile-first (aprobado)
- Tarjeta centrada en premio real, nombre de negocio una vez, meta sin saldo ficticio, estado tarjeta registrada, nota breve de acumulación/canje no disponibles, lista compacta, volver y obtener otra tarjeta. Mantener advertencia de invitado visible y breve. EV-02 añadirá progreso real en CardReward; EV-03 canje.
- Cuenta sin roles técnicos, identidad sencilla, tarjetas y negocios separados (negocios/admin accesibles a usuarios permanentes autorizados), ayuda contextual, confirmación propia de cierre de sesión invitado con foco inicial en conservar sesión y manejo de error. No montar formulario de vinculación hasta recuperación EV-04; se conserva implementación en GuestEmailLinkForm.tsx sin cambios de Auth/servidor. No se promete recuperación actual.
- Barra móvil sticky al final del layout flex en flujo normal (en vez de fixed con padding estimado), respeta safe area; verificar contenido alcanzable, teclado y desplazamiento real en móvil, escritorio y propietario. Conservar rutas, RPC, seis migraciones, RLS, afiliación, permisos, dependencias y workflow. CI y reprueba UX-08 pendientes. F-03 ambiguo y tres vulnerabilidades npm altas reportadas en npm ci siguen pendientes de evaluación; no aplicar audit fix --force. No avanzar EV-02.

## Cierre técnico EV-01.1 (2026-12-05)
- UX-08: run #19 47553786112, 282/282; PR #6 integrado (9b2b7e5), run #20 47563961388 cuatro jobs success, 6/6 antes/después, cero pendientes, publicación https://01504381.fidelizacion-dev.pages.dev. Responsable reportó UX-08 18/18, manual 08 14/14, manual 09 18/18. Total 137 comprobaciones manuales reportadas (9 pruebas y complemento UX-08), sin medición de autonomía ni evidencia independiente de todos los casos.
- CT-02: commit 5ee3e42; wrangler 4.171.0, miniflare 5.20261201.0-beta, ws 8.23.1, minimatch 11.0.10; npm audit y omit dev 0 reportados localmente; typecheck/lint/build exitosos. Advertencias scripts esbuild/workerd sin aprobación automática, node-domexception obsoleto y bundle 588.46 kB quedan registradas. No actualizar CLI 3.4.0.
- CT-01: séptima migración generada por CLI 20261205205025_fix_replenishment_recovery.sql; replay autorizado antes de elegibilidad actual y RPC de consulta por negocio/clave/cantidad sin escrituras, conserva bloqueos y grants. UI conserva solicitud en localStorage por usuario/negocio, permite consulta incluso si negocio no elegible, reintento misma clave, no descarta resultado incierto por ausencia de evento. Limitación: no se garantiza coordinación de nuevas solicitudes entre pestañas ni recuperación tras borrar almacenamiento; no se ofrece abandono automático de solicitudes inciertas. CI y pruebas de navegador pendientes, no aplicar remoto ni integrar sin aprobación.

## EV-01.1 — Acta de cierre (2026-12-05)

Run #21 (47568174100) y run #22 (47568544945) exitosos: 247 pgTAP (incluidas 24 de F-03), 46 concurrencia y 13 guard local, total 306/306. PR #7 integrado en 645116f8499ee8cb56756a161293af3ae52e879e. Run #22 verificó remoto 6/7 antes, dry-run y aplicación exclusivamente de 20261205205025_fix_replenishment_recovery.sql, 7/7 después; publicación https://bb8e6aad.fidelizacion-dev.pages.dev. Responsable aprobó F-03 10/10 tras simular red offline y recuperar solicitud. Total 147/147 comprobaciones manuales reportadas: 119 en nueve pruebas numeradas, 18 UX-08 y 10 F-03. No equivale a evidencia independiente de todos los pasos ni medición de autonomía.

CT-01 aprobado dentro del alcance probado; CT-02 corregido y CI compatible; CT-03 consolidación documental; CT-04 integración y despliegue verificados. El responsable autorizó expresamente cierre formal y PR exclusivamente documental. Sin cambios funcionales posteriores a 645116f en esta entrega documental. Sincronización local del responsable pendiente de confirmar.

Pendientes antes del piloto: pérdida de respuesta posterior a commit reproducida en navegador (replay cubierto en SQL), coordinación de nuevas solicitudes entre pestañas, recuperación tras borrar almacenamiento, resolución de solicitudes inciertas sin abandono automático, medición de autonomía con personas nuevas, CAPTCHA/SMTP, revisión legal, respaldo/restauración, seguridad integral y estrategia premerge. Advertencias de scripts esbuild/workerd, node-domexception y bundle quedan registradas; no aprobar scripts automáticamente. Cierre de EV-01.1 limitado a desarrollo; no autoriza piloto, datos reales ni inicio de EV-02.

## EV-02A — Inicio de implementación (2026-12-05)
- Alcance aprobado: propietario atiende directamente, cámara como ruta principal, código manual de seis dígitos como respaldo, sello por operación válida, progreso real; personal PIN y afiliación asistida en siguiente bloque. MVP comercial: UX atractiva, pruebas esenciales, sin sobreingeniería.
- Migración 20261205212830_ev02_stamp_accrual.sql: cuatro tablas de fidelización y contador privado de consultas; RPC get_my_stamp_card, identify_stamp_customer y award_stamp. Identificadores públicos recuperables sin PII ni autoridad de autenticación; límite 60 consultas/minuto por propietario/negocio (decisión técnica inicial a validar). Cuenta creada en primera acumulación; saldo cero cuando no existe cuenta. Clave única por negocio, payload y actor comprobados en replay. Transacción serializada por negocio; stock intacto. RF-CLI-004/005/006, RF-MOV-001/004–007, RN-ACU-003, RN-SAL-001–003, RN-OPS-001/002. Sin cambios de siete migraciones anteriores.
- Primera prueba 006 de permisos está escrita, no ejecutada. Faltan pruebas funcionales de compra/idempotencia/aislamiento, frontend y lector QR, revisión técnica de identificadores y concurrencia; no integrar ni aplicar remoto. El diseño conserva identificadores de seis dígitos en tabla restringida, no son PIN ni credenciales. No se declara compatibilidad móvil sin pruebas.

- EV-02A frontend: jsqr 1.4.0 exacta (9469a41, auditoría npm local 0 reportada), import dinámico, cámara trasera preferida, lectura local de frames y cierre de tracks, formato fideliza:customer:<64 hex>, código manual alternativo, atención directa del dueño y progreso real en detalle con actualización manual y al volver a la pestaña. Solicitud persistida por usuario/negocio antes del envío, reintento con clave original; no se afirma coordinación perfecta entre pestañas. Sin historial avanzado, canje, PIN ni afiliación asistida aún. Pruebas y compatibilidad física pendientes. No integrar ni aplicar remoto.

- Revisión de integración EV-02A: registro EV-01 no crea membership_branches para OWNER; se utiliza sucursal activa principal del negocio bajo autorización OWNER (no aplica a empleados). Prueba 006 ampliada con flujo real de afiliación, identificación, importe mínimo, rechazo de visita, tres compras, replay, excedente, aislamiento, reconciliación y stock intacto. Pendiente ejecución CI; no afirmar resultados. Se conservan limitaciones de recuperación entre pestañas y compatibilidad física de cámara.

## UX-09A — Inicio de consolidación (2026-12-05)
- Base main d6bd335, run #25 exitoso verificado; auditoría previa reportó 334 comprobaciones y 8 migraciones. Nueva rama feature/ux09a-design-foundation autorizada.
- Primera entrega parcial: tokens FIDELIA, estilos de controles compartidos, identidad del layout y metadatos, hoja de ruta y reglas documentales. Se conservan rutas, navegación según sesión y CSS de impresión.
- Pendiente: incorporar HTML exacto aprobado, completar componentes reutilizables y pruebas. No se declara UX-09A cerrada ni se autoriza integración, despliegue o cambios de base de datos.

- UX-09A segunda entrega parcial: BottomSheet nativo aplicado al QR de cliente, primitivas Button/Card/EmptyState/SuccessState. Se conserva lógica de saldo y QR. No se han ejecutado pruebas nuevas; workflow existente admite ejecución manual en rama, sin migraciones ni deploy. HTML exacto y componentes restantes pendientes.

- UX-09A tercera entrega parcial: BottomNav, LoyaltyCard y ScannerView integrados; se mantienen rutas y lógica de cámara/RPC. Validación pendiente; no integración ni despliegue.

- UX-09A cuarta entrega: ConfirmDialog/Toast disponibles, animación de BottomSheet con movimiento reducido. No se migran aún los diálogos críticos existentes. Pendiente HTML original exacto, revisión y CI/manual.

- UX-09A: HTML original incorporado en 86a4df4; blob 236b687cb83ce388e9e0cd7ab6f7cc72ac35cc8e coincide con el archivo adjunto (59 642 bytes). Se mantienen prototipos históricos. Componentes previstos disponibles o reutilizados, adopción gradual de los no utilizados; no afirmar aceptación ni CI. Se actualizará el estado tras auditoría y validación de la rama.

- Auditoría estática UX-09A: corregidos contraste de bordes de controles, sintaxis de variantes Tailwind v4, porcentaje redondeado prematuramente, separación de sellos para metas altas y fila de actualización compacta; ajuste de margen y altura CSS del diálogo. No se ejecutó compilación ni prueba de navegador. Pendiente workflow_dispatch en rama y aceptación manual.

## Cierre UX-09A — 2026-12-05 (hora Perú)
- PR #10 integrado con autorización del responsable; main 835d7ec. Run #26 en rama 3f6e24f exitoso, sin migraciones ni deploy; Run #27 en main exitoso en verify/database/migrations/deploy. 275 pgTAP y 46 comprobaciones de concurrencia exitosas, guard local y exposición de esquema privado correctos. Historial remoto 8/8 antes y después, cero migraciones pendientes. Despliegue https://c20d5b50.fidelizacion-dev.pages.dev.
- Validación manual reportada por responsable: P01 5/5, P02 6/6 (localhost preliminar), P03 6/6, P04 10/10, P05 9/9, P06 9/9 y P07 16/16 (Cloudflare); total 61/61. P07 reconfirma acceso y navegación básicos, acumulación de un sello e inventario intacto según reporte. No constituye auditoría independiente, prueba física exhaustiva ni conformidad integral de accesibilidad.
- Base visual aceptada para desarrollo. ConfirmDialog y Toast disponibles, sin adopción ni prueba manual específica en flujos críticos. No se declara equivalencia visual completa con el prototipo: UX-09B/C y siguientes deben comparar cada pantalla y flujo con HTML oficial. Mantener advertencias npm, bundle 610.24 kB en run #26, Node 20 de action y pendientes comerciales/seguridad anteriores. No autoriza piloto ni datos reales.
- Próximo bloque UX-09B: adaptación de propietario; no habilitar funcionalidades diferidas ni indicadores ficticios. Alcance detallado sujeto a aprobación.

## UX-09B — Inicio autorizado (2026-12-05 hora Perú)
- Base de4d928, cierre documental UX-09A integrado PR #11. Rama feature/ux09b-owner-experience. B.1 adapta landing, login, registro y pantalla de correo enviado al HTML oficial; conserva lógica auth y acceso por invitación, precio demo no trasladado. Pendientes B.2–B.4, CI y validación visual/funcional; no integrar sin autorización.

- UX-09B.2: registro, confirmación, formulario inicial de tarjeta y estado pendiente adaptados; se conservan operaciones independientes, idempotencia, restricciones y reenvío de rechazados. Pendientes B.3/B.4, CI y pruebas manuales. No integrar ni desplegar.

- UX-09B.3: hero de atención y acceso manual, resumen real de recompensa, navegación contextual Inicio/Actividad/Gestión, historial diferido explícito, conservación de sesión y solicitudes. Pendiente B.4, CI y pruebas; no integrar ni desplegar.

- UX-09B.4: menú Gestión, subvistas independientes programa/premios/invitaciones, cuenta adaptada y retorno a gestión. Conserva RPC, diálogos, operaciones pendientes y protección de invitados. Cuatro bloques implementados; auditoría, CI y pruebas pendientes. No integrar ni desplegar.

- UX-09B auditoría estática pre-CI: comparación con HTML oficial y base de4d928; correcciones de cámara, cierre de diálogos al navegar, bloqueo de reintento, estado duplicado y aviso de solicitud. Pendiente workflow_dispatch y pruebas reales; sin merge ni despliegue de UX-09B.

## UX09C.9 — Simplificación autorizada
- Base main 344c817, run #36 exitoso; P01–P08 reportados 143/143, observaciones de usabilidad de invitación y afiliación. QR personal universal descartado expresamente. C.9.1 apertura directa desde Inicio, compatibilidad de URL histórica, cámara de atención desactivada al abrir diálogo, operaciones existentes intactas. C.9.2–C.9.4 y P09–P11 pendientes. No integrar sin autorización.

- C.9.2: ventana inferior compacta de invitación, QR y tres acciones principales, código manual con iconos, enlaces y administración agrupados, alternativa de copia manual ante error. Sin cambios de contrato ni operaciones críticas; CI pendiente.

- C.9.3: escáner interno de invitación reutiliza lector existente con validación de origen, ruta y token; alternativa manual contextual, sin nuevos RPC ni dependencias. QR personal por negocio intacto. CI y pruebas físicas pendientes.

- C.9.4 auditoría previa a CI: cierre de opciones del diálogo y manejo de excepciones/visibilidad del lector. PR y CI pendientes; sin merge.

## Cierre funcional UX09C — 2026-12-07 (hora Perú)
- PR #16/#17 integrados con autorización; main funcional 07a87af1fc221248e9e68714d7103edcd39715e3, runs #35–38 exitosos. Run #38: 275 pgTAP + 46 concurrencia, 8/8 migraciones, 0 pendientes, Cloudflare https://9273a9e3.fidelizacion-dev.pages.dev.
- 260/260 comprobaciones manuales reportadas y 20/20 criterios P11 aceptados: 280/280 en 12 grupos. Ver [UX09C_VALIDATION.md](UX09C_VALIDATION.md) para evidencia, diferencias, limitaciones y propuestas comerciales no aprobadas. Se acepta alcance incremental, no piloto ni V4 completo. Siguiente EV02B requiere autorización independiente y diseño técnico previo. Cierre documental sujeto a merge explícito.

## EV02B — Inicio simplificado autorizado (2026-12-07)
- PR #18 integrado 8255144, run #39 exitoso. Alcance simplificado en [EV02B_SIMPLIFIED_PLAN.md](EV02B_SIMPLIFIED_PLAN.md). Primera entrega agrega 12 comprobaciones reales de infraestructura Auth en runner local existente; CI pendiente. Sin migraciones ni ampliación de permisos, no merge.

## EV02B.1 — Registro de equipo (incremento candidato)
- Run #40 verificado, 275 pgTAP y 58/58 comprobaciones runner (12 nuevas Auth), verify/database success y migrations/deploy skipped. Base de identidad comprobada; no acredita activación ni PIN.
- DDL candidato dentro de `supabase/tests/007_ev02b_employee_candidate_test.sql` (transacción rollback): tabla privada employees, lista/alta idempotente/desactivación pendiente exclusivamente OWNER permanente, auditoría y local original más antiguo (sin fallback si inactivo). Ningún usuario o membresía se crea al agregar. ACTIVE se rechaza al desactivar hasta implementar revocación. TeamPanel y contratos frontend preparados, no funcionales en entorno desplegado hasta promover DDL a migración y completar activación. Sin CLI/Docker en entorno de edición: no inventar nombre de migración; validar candidato en CI aislado, generar migración con CLI antes de integrar. No merge/deploy. Pendientes invitación/PIN, relación histórica, revocación real, seguridad integral y pruebas UI. Clave de alta retenida mientras componente montado; recuperación tras recarga/navegación pendiente; no declarar garantía completa.

## EV02B.1 — Migración versionada
- Run #41 (47935750884), commit ecf1247: verify/database success; migrations/deploy skipped; 7 archivos pgTAP 302/302 y runner 58/58. El candidato aislado superó 27 aserciones.
- Archivo generado mediante CLI por el responsable: `supabase/migrations/20261207224237_ev02b_employee_management.sql`. Se traslada exactamente el DDL validado (sin cambios funcionales) desde la prueba 007; esta ahora verifica el esquema instalado por migraciones. Validación de instalación limpia, advisors y CI pendientes. No se aplicó a remoto. Mantener rama sin merge hasta completar activación y permisos de empleado.

## EV02B.2 — Invitación individual (primer incremento)
- Run #42 (47937403093), commit 743d2e0: instalación limpia de 9 migraciones, 302/302 pgTAP y 58/58 runner; verify/database success, remoto omitido. Usuario sincronizado.
- Migración CLI 20261207225543_ev02b_employee_activation.sql: tabla privada de invitaciones, emisión por OWNER permanente, token 256 bits generado criptográficamente por frontend futuro, solo hash persistido, vigencia 24h, reemplazo explícito, replay del mismo token sin rotar, revocación al desactivar registro. Reactivación de registro desactivado exige nueva invitación. 13 aserciones adicionales en 007; CI pendiente. No se consume token ni se habilita identidad/PIN/membresía todavía; ACTIVE sigue rechazado hasta revocación completa. Antes de habilitar activación: coordinar exclusión de afiliación cliente y roles permanentes, session_id real, PIN y trazabilidad histórica. No cambiar RPC de sellos ni desplegar. El token de prueba fijo es solo fixture rollback.

## EV02B.2 — Activación y PIN (backend)
- Run #43 (47940241897), commit 688a595: 10 migraciones instaladas, 315/315 pgTAP, 58/58 runner; verify/database success, remoto omitido.
- Migración CLI 20261207230835_ev02b_employee_pin_access.sql: consumo único asociado a identidad Auth, sesión real, PIN bcrypt sobre digest con secreto aleatorio local independiente (no persistido en DB), token operativo aleatorio hash y vigencia máxima 12h, cinco intentos/15 min, bloqueo manual y revocación. Historial de identidades conservado en invitaciones consumidas; identidad anterior no se reutiliza. Bloqueo de afiliación con mismo advisory lock y exclusión de cuenta permanente/admin. Reutiliza dos tablas privadas. No crea membresías ni amplía permisos comerciales; interfaz y pruebas navegador pendientes. Restablecer activo exige desactivar y emitir nueva invitación (UI deberá orquestar de forma segura). Propuesta técnica interna: secreto local perdido requiere nueva invitación; token operativo en memoria, no confiar en estado UI. Inactividad de 15 min no implementada aún; expiración máxima y revocación sí en código. Pruebas reales Auth añadidas al runner, pendientes CI; prueba de afiliación con código inválido no demuestra aislamiento ante invitación válida, ampliar antes de cierre. Advisors, concurrencia de activación/revocación, expiración, recuperación, almacenamiento y permisos pendientes. No merge/deploy.

## EV02B.2 — Interfaz de activación y acceso
- Run #44 (47944699326) commit 70f363d: 11 migraciones instaladas, 315/315 pgTAP, 85/85 runner, 27 nuevas comprobaciones; verify/database success, remoto omitido.
- Ruta /empleado fuera de AppLayout, cliente Auth perezoso con storageKey propio, código de invitación en fragmento retirado al montar, PIN y confirmación, secreto aleatorio por uid en localStorage, token operativo solo en estado de pantalla, bloqueo manual, verificación periódica/visibilidad, inactividad UI 15 min (no garantía servidor), formulario manual y entrada desde inicio. Mi equipo: emisión, copia, reactivación, reset fail-closed desactivar+emitir, sin mostrar PIN. No se implementa atención simulada. Se conserva el contrato de propietario/cliente.
- CI y pruebas navegador pendientes. Invitación copiable por enlace/manual (sin QR en este incremento); token no recuperable tras cerrar hoja, nueva emisión explícita. Reemplazo del acceso local es explícito. Reset de dos RPC no es atómico: si falla la red tras desactivar, refrescar estado y emitir desde desactivado; no repetir baja indiscriminadamente. Alta tras recarga, control de carreras entre pestañas, bloqueo servidor por inactividad, revocación durante operación, advisors y separación real de almacenamiento pendientes. No integrar ni desplegar hasta EV02B.4.

## EV02B.2 — Corrección de compilación
- Run #45 (47948873537), commit cbf8564: database success, verify failure en TypeScript (TS2345/TS2339). El ReturnType de createClient genérico perdió la inferencia del esquema RPC. Se reutiliza typeof supabase para el cliente separado, sin cambiar opciones Auth, permisos ni contratos. Pendiente reejecutar CI; lint/build no ejecutados en run #45. EV02B.3 no iniciado hasta verificar corrección.

## EV02B.3 — Motor compartido de acumulación
- Run #46 (47949491187), b780b64: verify/database success, TypeScript/lint/build correctos, 315/315 pgTAP y 85/85 runner. Remoto omitido.
- Migración CLI 20261208000928_ev02b_employee_stamp_operations.sql: motor privado compartido, wrappers OWNER conservados, RPC explícitas para empleado verifican token/sesión/tenant bajo bloqueo negocio; sucursal fija, replay ligado al actor y sucursal. Decisión técnica: membresía histórica contable inactiva creada en primera compra, rol EMPLOYEE y local asignado, FK a invitación consumida; autorización comercial exclusivamente por acceso operativo, no por membresía genérica. Historial no se reasigna. Lectura limitada de recompensa e invitación vigente sin rotar. 14 comprobaciones nuevas de runner pendientes CI. Interfaz aún no conectada, sin despliegue. Pendientes expiración por inactividad servidor, auditoría de carreras y advisors.

## EV02B.3 — Interfaz de atención
- Run #47 (47951789792), 813effe: verify/database success, 12 migraciones instaladas, 315/315 pgTAP, 99/99 runner, 14 comprobaciones nuevas; remoto omitido.
- EmployeeOperations conecta RPC de empleado con StampCheckout compartido (inyección de funciones por defecto OWNER), identidad técnica para separar solicitudes pendientes, revocación 42501 cierra acceso, recompensa real, invitación vigente QR/enlace/código en BottomSheet, lectura fresca al abrir y compartir, sin regeneración. No se simula actividad ni canje. CI y pruebas navegador pendientes. La interfaz conserva límites conocidos: código de invitación manual debe acompañarse de enlace contextual; QR visible puede quedar obsoleto si dueño rota simultáneamente (servidor rechaza); no existe recuperación cruzada entre operadores; inactividad servidor, concurrencia integral y advisors pendientes. No merge/deploy.

## EV02B.3 — Corrección de compilación de atención
- Run #48 (47956023724), f90a6ca: database success, 315/315 pgTAP y 99/99 runner; verify failure por TS2339 en EmployeeOperations.tsx (PromiseLike no expone catch). Se sustituye la cadena por async/await con try/catch y se conserva cancelación lógica, validación de acceso y tratamiento de errores. Lint/build omitidos por fallo de typecheck. Corrección pendiente CI; no merge/deploy. EV02B.4 sigue pendiente: expiración servidor, carreras de revocación/activación, aislamiento, QR de activación, confirmaciones y recuperación, pruebas navegador y advisors.

## EV02B.4 — Ajustes UX y recuperación de estado
- Run #49 (47956786807), 8d773ea: verify/database success, 315/315 pgTAP, 99/99 runner, Data API sin esquema private; remoto omitido.
- QR de activación individual generado localmente mediante dependencia qrcode existente; enlace disponible si falla QR. ConfirmDialog propio sustituye confirmaciones nativas de equipo y reemplazo de acceso. Ante baja/reset activo incierto se cierra detalle, se bloquean cambios y se exige actualizar estado antes de continuar; se evita repetir automáticamente la baja. No constituye reset atómico ni garantiza recuperación entre pestañas. CI y pruebas navegador pendientes. Siguiente incremento: migración versionada de inactividad servidor y reset atómico, pruebas de carreras/aislamiento y revisión de permisos. No merge/deploy.

## EV02B.4 — Seguridad de sesión y reset transaccional
- Run #50 (47958451897) cdc328d: verify/database success, 315/315 pgTAP, 99/99 runner; remoto omitido.
- Migración CLI 20261208010135_ev02b_employee_security_hardening.sql: inactividad 15 min medida desde desbloqueo/última RPC comercial exitosa; polling get_employee_access no renueva actividad. Máximo 12h intacto. Sesiones operativas existentes se bloquean al migrar por ausencia de timestamp confiable. Reset explícito atómico con validación previa y replay del token antes de revocar; conserva identidad histórica y no revive invitaciones consumidas. UI reintenta mismo token en memoria y no llama disable+issue. 11 nuevas comprobaciones de Auth/carreras pendientes CI. No prueba aún expiración mediante reloj simulado ni auditoría completa; se requieren pgTAP y advisors locales. Sin merge/deploy.

## EV02B.4 — Auditoría temporal y permisos
- Run #51 (47965642089), eb285c9: verify/database success, 13 migraciones, 315/315 pgTAP, 110/110 runner, 425 comprobaciones, Data API sin esquema private; remoto omitido.
- Se agregan 25 pruebas pgTAP en 007 para vigencia de invitación, expiración por inactividad y absoluta, polling sin renovación, consulta comercial con renovación, nuevo PIN, session_id inexistente y Auth expirado, permisos privados y anon. Pruebas usan timestamps controlados y fila Auth local, no esperan 15 min ni modifican producción. Pendiente CI. Los advisors locales no han sido ejecutados. La aceptación manual debe validar sesiones separadas, QR, PIN, atención, revocación/reset, solicitudes inciertas y regresión de propietario/cliente. Sin merge/deploy.

## EV02B-UX — Alcance aprobado y activación
- PR #19 integrado ab941c3; run #53 (47968987662) success verify/database/migrations/deploy; 450/450, 13/13 remoto. Advisors locales reportados 0 ERROR, 0 WARN, 9 INFO RLS sin política intencional. P01 14/14, P02 16/16, P03 16/16, P04 18/18 (0→2), P05 16/16, P06 exitoso, P07–P10 reportados exitosos; no asignar totales a paquetes sin checklist. P02 observaciones de claridad PIN, token visible y regeneración innecesaria.
- Aprobado mantener lista seleccionable y detalle bajo demanda, alta con invitación automática y recuperación vigente. Activación directa oculta token, PIN explícito seis dígitos, errores separados, reglas existentes intactas, entrada manual conservada, sin nuevas dependencias. CI pendiente.
- Diseño candidato recuperación: derivación HMAC-SHA256 con clave aleatoria privada y nonce individual persistido, hash existente para verificación, RPC OWNER exclusiva bajo bloqueo negocio; no guardar token en claro ni derivar de UUID público sin secreto. Alta+emisión atómica idempotente; invitaciones legacy no recuperables, renovación explícita sin invalidación automática; no retornar tokens en listado. Migración y pruebas pendientes; no merge/deploy.

## EV02B-UX — Implementación integrada en rama
- Migración 20261208030106: clave HMAC privada generada en instalación, nonce único, recuperación OWNER con comprobación hash y vigencia, alta+invitación atómica, compatibilidad legacy (renovación explícita), listado con estado sin token. TeamPanel conserva lista y detalle, alta automática, recuperación y renovación, reset transaccional. 7 nuevas pruebas pgTAP; CI y advisors pendientes. No merge ni despliegue. Limitaciones: respuesta incierta se reintenta en memoria; no se añade persistencia de solicitudes entre recargas. Compartir por copia de enlace, QR existente.

## Cierre EV02B-UX — 2026-12-07 (hora Perú)
- PR #20 integrado en 637c8ef0e15dd00c9ae248d1ec9a11bca2e0c866. Run #55 de rama y #56 (47977648846) main exitosos; 347 pgTAP + 110 runner = 457 comprobaciones. Run #56 aplicó exclusivamente 20261208030106_ev02b_ux_recoverable_invitations.sql, historial remoto 13/14 antes y 14/14 después, Data API sin esquema private; deploy https://4a3c7dc4.fidelizacion-dev.pages.dev.
- Advisors locales del esquema actualizado reportados: 0 ERROR, 0 WARN, 10 INFO RLS sin política intencional, incluida private.employee_invitation_keys sin grants directos. Responsable reporta 15/15 comprobaciones UX y aprueba cierre. EV02B P01–P10 reportados exitosos; sin totales inventados para paquetes no detallados. No equivale a auditoría integral ni piloto autorizado.
- Limitaciones conservadas: invitaciones legacy requieren renovación expresa; reintentos alta/reset en memoria, no persistentes entre recargas. Inactividad servidor desde última RPC comercial. Autonomía con usuarios nuevos y pruebas físicas exhaustivas pendientes EV05.

## EV03.1 — Catálogo candidato
- Migración CLI 20261208034611_ev03_reward_catalog.sql: cinco RPC nuevas, helpers privados revocados, bloqueo negocio/programa, journal idempotente en auditoría existente, historial de versiones y stock independiente. Cambios de visibilidad crean versión para impedir reuso futuro de autorizaciones. Premio inicial conserva reposición anterior y permanece visible. Consulta cliente devuelve saldo compartido y solo premios visibles. Sin nuevos grants de tablas ni nuevas dependencias.
- Prueba 008 con fixture aislado y comprobaciones de permisos, replay, costo protegido, visibilidad y stock. CI/advisors pendientes; no se han ejecutado estas pruebas. No merge/deploy. Migraciones de canje y entrega pendientes; no habilitar UI aún.

## EV03.2 — Motor de canjes candidato
- Migración CLI 20261208034617_ev03_redemption_operations.sql: autorizaciones y canjes privados con RLS, sin acceso directo. QR aleatorio 256 bits y manual hexadecimal 48 bits (12 caracteres, decisión técnica para alternativa con mayor entropía), hashes SHA256, vigencia exacta 60 s, una autorización abierta por afiliación; nueva emisión revoca anterior. Máximo 10 emisiones por minuto por afiliación; inspección/confirmación comparte límite existente de 60 búsquedas por minuto por actor/negocio. Cancelación del cliente no afecta saldo/stock. No recuperar código en claro tras perder respuesta: nueva emisión explícita.
- Propietario y empleado usan RPC separadas y motor privado; permisos existentes, bloqueo negocio, revalidación versión/estado/saldo/stock, idempotencia por solicitud y actor, ledger extendido sin cambiar filas históricas, descuento atómico, entrega inmediata o CONFIRMED. Replay exige código original y devuelve saldo/stock históricos; UI debe refrescar. Pendientes: EV03.3 entrega posterior y reversión, UI, carreras reales de canje y validación CI/advisors. Prueba 009 añadida, no ejecutada. Sin merge/deploy.

## EV03.3 — Entregas y correcciones candidato
- Migración CLI 20261208034622_ev03_delivery_and_reversal.sql: estados CONFIRMED/DELIVERED/REVERSED con restricciones, consulta de pendientes OWNER negocio y empleado local asignado, historial del propio cliente sin códigos de autorización. Referencia corta de recibo solo visual, no credencial. Entrega idempotente por estado, sin movimientos de saldo/stock; actor y fecha auditados. Reversión exclusivamente OWNER con motivo 3–500 caracteres y clave idempotente, bloqueo negocio/canje, compensación ledger REDEMPTION_REVERSAL única y devolución costo histórico + una unidad; no revierte entregados ni revive autorización. Se permite corregir un pendiente aun si negocio no activo, para proteger beneficio del cliente; no permite nuevas entregas si negocio no activo. Decisión técnica: entrega posterior por empleado limitada a sucursal de origen, propietario en todo negocio.
- Prueba 010 añadida; verifica entrega, corrección, permisos, replay, conciliación, historial y auditoría. No ejecutada aún. Pruebas reales de carreras, UI y advisors pendientes. No merge/deploy.

## EV03.4A — Interfaz propietaria candidata
- RPC tipadas de catálogo, inventario, entrega y reversión en rpc.ts; OwnerRewardCatalog.tsx integrado en Tarjeta → Premios de BusinessPanelPage. Formularios BottomSheet, catálogo bajo demanda, costo protegido, premio inicial no ocultable y reposición histórica conservada. Entregas pendientes y reversión con motivo.
- Solicitudes nuevas persistidas por usuario/negocio, replay con mismo payload y clave, eventos storage/focus y Web Locks cuando disponible; fallback sin exclusión garantizada entre pestañas. La reposición inicial mantiene su journal anterior. Refresco del catálogo ante cambios de stock o versión inicial. Commits cbadfa920, e858f033, 006834af, f03899a y aa0b515.
- Candidato no validado: pendientes typecheck, lint, build, pruebas de recuperación (incluidas pestañas y respuestas inciertas), accesibilidad y responsive. Sin nuevas dependencias, cambios de migraciones, merge ni despliegue.

## Cierre EV03 — 2026-12-08
- PR #21 integrado en a6fdac7f0d57c301d082d9aa451f3a40cb81ae97. Run #58 (47995448632) y #59 (47997160936) exitosos: 464/464 pgTAP en 10 archivos, typecheck, lint, build, exposición API y runner de concurrencia existente. Run #59 aplicó las tres migraciones EV03 y publicó https://8ece079f.fidelizacion-dev.pages.dev. Run #57 falló por ambigüedad de request_key, corregida en 70cbd677.
- Aceptación manual reportada por responsable: P01 10/10, P02 10/10, P03 12/12, P04 12/12, P05 14/14, P06 12/12; total 70/70. No equivale a prueba de todos los escenarios de recuperación o carreras; consulta sin resultado y recuperación entre pestañas siguen siendo riesgos a revisar de forma focalizada. Advisors actuales no verificados. EV03 cerrada funcionalmente para desarrollo, no autorización comercial.

## Decisión de alcance MVP — 2026-12-08
El responsable aprueba congelar el núcleo funcional (EV01/EV01.1, UX09, EV02 y EV03), diferir EV04 complementaria y avanzar a EV05 simplificada. Historial/indicadores adicionales, PWA avanzada, pagos, offline y otras mejoras se priorizarán por demanda comercial; no se retira funcionalidad existente. Recuperación básica de acceso y protección de datos siguen siendo requisitos de preparación, no ampliaciones comerciales.
- EV05.1: revisión focalizada de seguridad, permisos, aislamiento, recuperación de acceso y riesgos que impidan operar. Reutilizar evidencia; corregir solo bloqueos concretos.
- EV05.2: respaldo y restauración verificada, ambiente y soporte mínimo. Antes del piloto interno: inventario de datos, preservar únicamente cuenta administrativa existente y su permiso, configuraciones/catálogos técnicos necesarios, esquema, RLS, funciones e historial de migraciones. Eliminar solo datos de prueba (negocios, clientes, propietarios, empleados, operaciones e invitaciones), con autorización específica de ejecución, respaldo protegido, ensayo aislado, recuentos antes/después y comprobación del acceso admin. No recrear Supabase ni resetear esquema. No ejecutar limpieza ahora. Segunda limpieza después del piloto solo con autorización independiente.
- EV05.3: privacidad, condiciones de uso, presentación e incorporación de negocios; verificar requisitos aplicables antes de datos reales.
- EV05.4: piloto interno obligatorio desde datos limpios: responsable presenta FIDELIA como proveedor/admin; familiar como dueño del negocio, otro como empleado opcional y cliente en dispositivo/sesión independiente. Recorrido autónomo desde presentación, registro y aprobación hasta tarjeta, afiliación QR, acumulación, canje y entrega. Observar claridad, pasos, rapidez, rendimiento y utilidad; recoger observaciones y resolver únicamente bloqueos. No repetir toda la batería anterior. Aceptación expresa previa a piloto con negocios reales.
