# Decisiones técnicas

## Estados

- **Aprobada:** forma parte de la arquitectura inicial autorizada.
- **Propuesta:** requiere validación explícita antes de aplicarse o instalarse.
- **Pendiente:** el problema está identificado, pero aún no hay alternativa elegida.
- **Descartada para MVP:** no debe incorporarse durante el MVP.

## Registro

| ID | Estado | Decisión y fundamento |
|---|---|---|
| DT-001 | Aprobada | Un solo repositorio contendrá frontend, migraciones, pruebas y documentación para reducir coordinación durante el MVP. |
| DT-002 | Aprobada | Base inicial con React, TypeScript en modo estricto, Vite, Tailwind CSS, React Router y ESLint. |
| DT-003 | Aprobada | Arquitectura frontend modular por funcionalidades, alineada con M01–M10. |
| DT-004 | Aprobada | Supabase Auth, PostgreSQL y Storage serán los servicios gestionados principales. |
| DT-005 | Aprobada | Una base por ambiente atenderá múltiples negocios con aislamiento lógico, RLS y permisos explícitos. |
| DT-006 | Aprobada | Identidad única con roles contextuales y validación explícita de cuentas anónimas/permanentes. |
| DT-007 | Aprobada | Clientes invitados usarán Supabase Anonymous Sign-Ins y podrán vincular correo conservando identidad. |
| DT-008 | Aprobada | `loyalty_accounts` materializará saldo y `loyalty_transactions` conservará movimientos; ambos cambian en una misma transacción. |
| DT-009 | Aprobada | Acumulaciones, confirmaciones de canje y reversiones usarán RPC PostgreSQL transaccionales; no se permiten escrituras directas de saldo desde clientes. |
| DT-010 | Aprobada | Edge Functions solo se usarán ante una necesidad justificada; no son la opción predeterminada para lógica crítica de datos. |
| DT-011 | Aprobada | La aplicación será responsive e instalable como PWA, pero las operaciones transaccionales serán exclusivamente online. |
| DT-012 | Aprobada | Desarrollo local con Docker y Supabase CLI; futuros ambientes local, staging y producción con bases separadas. |
| DT-013 | Aprobada | Rama principal `main`, migraciones versionadas y dependencias adicionales incorporadas incrementalmente solo cuando sean necesarias. |
| DT-014 | Descartada para MVP | No incorporar microservicios ni backend independiente .NET o Java. |
| DT-015 | Propuesta | React Hook Form para formularios; validar necesidad, compatibilidad y costo antes de instalar. |
| DT-016 | Propuesta | Zod para validación de esquemas en frontend; no sustituirá validaciones del servidor. |
| DT-017 | Propuesta | TanStack Query para estado de servidor, caché y reintentos; revisar especialmente semántica de operaciones críticas. |
| DT-018 | Propuesta | Vitest para pruebas unitarias/de componentes. |
| DT-019 | Propuesta | pgTAP para pruebas de base, RLS y funciones. |
| DT-020 | Propuesta | Playwright para pruebas E2E. |
| DT-021 | Aprobada | Runtime y gestor base: Node.js 24.20.0 y npm 11.19.0. |
| DT-022 | Aprobada | `package-lock.json` será obligatorio y versionado; las instalaciones reproducibles utilizarán `npm ci`. |
| DT-023 | Aprobada | Durante la instalación autorizada se usarán versiones estables y compatibles, verificando la compatibilidad del conjunto antes de aceptar el resultado. |
| DT-024 | Aprobada | Supabase CLI se instala localmente con versión exacta y se ejecuta mediante el gestor del proyecto; no se usa instalación global ni vínculo remoto. |
| DT-025 | Aprobada | El frontend usa únicamente Project URL y Publishable key mediante variables `VITE_*`; claves secretas, `service_role` y contraseñas quedan prohibidas en el cliente. |
| DT-026 | Aprobada | El ambiente remoto de desarrollo usa el repositorio GitHub en `main`, Supabase Cloud `fidelizacion-dev` y Cloudflare Pages Direct Upload `fidelizacion-dev`. |
| DT-027 | Aprobada | GitHub Actions valida instalación, tipos, lint y build antes de desplegar `dist/` con Wrangler local; usa permisos mínimos y control de concurrencia. |
| DT-028 | Aprobada | EV-01 se entrega como vertical de identidad, negocios e incorporación: 14 tablas públicas, RLS, RPC y frontend. No incluye acumulaciones, canjes, inventario, offline ni reportes. |
| DT-029 | Aprobada | Las lecturas y escrituras de pantalla se ejecutan solo mediante RPC `SECURITY DEFINER` con `search_path = ''`, autorización interna y grants explícitos; `authenticated` no tiene privilegios directos de tabla. |
| DT-030 | Aprobada | El primer administrador se asigna una sola vez mediante `private.assign_first_platform_admin(uuid)`, procedimiento privilegiado, manual, transaccional y auditado; nunca existe autoasignación ni RPC pública. |
| DT-031 | Aprobada | El QR usa un token aleatorio de 32 bytes con hash SHA-256; el código manual de seis dígitos usa solo bcrypt, sin fingerprint SHA-256. La rotación revoca el código anterior, comprueba hashes históricos y solo existe uno activo por negocio. |
| DT-032 | Aprobada | `qrcode` 1.5.4 y `@types/qrcode` 1.5.5 se incorporan para generar el QR en el navegador; no se usa un servicio externo ni se envían tokens a terceros. |
| DT-033 | Aprobada | CI/CD de migraciones: pgTAP, guard local, concurrencia y Data API con Supabase efímero; el artefacto compilado se reutiliza. El job de migraciones usa el historial remoto real, coherencia Project ID/URL, dry-run, aplicación y verificación posterior; las credenciales remotas solo existen en ese job y el despliegue depende de su éxito. Sin `reset`, `repair`, `seed` ni `include-all`. |
| DT-034 | Aprobada | Importes PEN con `numeric(12, 2)`; idempotencia por `request_key` y restricciones únicas; aislamiento `READ COMMITTED` y bloqueos negocio → programa → código. |
| DT-035 | Aprobada | Las migraciones publicadas son inmutables. Los cambios se hacen en migraciones nuevas con compatibilidad temporal con el frontend anterior (expandir–migrar–contraer); los cambios destructivos requieren autorización, respaldo y confirmación de que el cliente anterior ya no los usa. |
| DT-036 | Aprobada | El esquema `private` no se expone en el Data API. `authenticated` conserva `USAGE` y `EXECUTE` solo sobre las funciones auxiliares de RLS; no tiene privilegios de tabla y no ejecuta `assign_first_platform_admin`. |

## Decisiones pendientes

| ID | Tema | Condición para decidir |
|---|---|---|
| DP-002 | Librería/configuración PWA y estrategia de caché | Antes de M10; no debe habilitar operaciones críticas offline. |
| DP-003 | Modelo físico, precisión/escala monetaria y restricciones SQL a partir del modelo lógico consolidado | Resuelta para EV-01 (DT-028, DT-034); pendiente para el resto del modelo. |
| DP-004 | Contrato de idempotencia, bloqueo y manejo de errores RPC | Resuelta para EV-01 (DT-029, DT-034); ampliar en la entrega de acumulaciones y canjes. |
| DP-005 | Matriz detallada de roles, políticas RLS y acceso a Storage | Resuelta para EV-01 en `docs/11-permisos-y-rpc-ev01.md`; Storage sigue pendiente. |
| DP-006 | Protección antiabuso y límites de frecuencia para invitados y QR | Antes del piloto, idealmente antes de exponer esos flujos. |
| DP-007 | Hosting y CI/CD de producción, observabilidad y manejo de incidentes | Antes de producción. |
| DP-008 | Respaldo, restauración, retención y recuperación | Antes de operar con datos reales. |
| DP-009 | Política legal, privacidad, términos y retención de datos | Antes del piloto. |
| DP-010 | Matriz de navegadores/dispositivos y condiciones medibles de rendimiento, accesibilidad, calidad y carga | Antes de la validación técnica de 2.8. |

## Entorno verificado para la siguiente etapa

- Windows 10, PowerShell 7.7.0 y WSL 2.
- Node.js 24.20.0 y npm 11.19.0.
- Git 2.55.0.windows.5 sobre la rama `main`.
- OpenCode 2.1.2 y VS Code 1.145.2.
- Docker 29.5.3 operativo.
- Repositorio en `D:\PROYECTOS\fidelizacion-app`.
- Supabase CLI 3.4.0 instalado localmente al proyecto.

## Registro técnico de la etapa 2.5

- Base instalada: React 19.3.1, React DOM 19.3.1, React Router 8.5.3, Vite 8.4.0, Tailwind CSS 4.3.5 y ESLint 10.16.0.
- TypeScript 6.0.3 se seleccionó frente a 7.0.2 porque `typescript-eslint 8.74.0` declara soporte hasta versiones menores que 6.1.0.
- El plugin oficial `@tailwindcss/vite` 4.3.5 integra Tailwind con Vite.
- Las versiones instaladas quedaron exactas en `package.json` y bloqueadas en `package-lock.json` versión 3.
- `npm ci` completó una instalación reproducible sin conflictos ni vulnerabilidades reportadas.
- La política de ejecución de PowerShell bloquea `npm.ps1`; se utilizó `npm.cmd` sin cambiar la seguridad del sistema.

El modelo lógico, la matriz RLS y los contratos RPC se resolverán en 2.7. La etapa 2.5 fue aprobada y completada tras la validación manual confirmada por el propietario.

## Registro técnico de la etapa 2.6

- Supabase CLI 3.4.0 y `@supabase/supabase-js` 2.120.0 instalados con versiones exactas.
- El changelog 3.4.0 cambia el formato generado por `init` a JSONC; se aplicó la conversión oficial a `supabase/config.toml`.
- Stack independiente `fidelizacion-app`, sin autenticación del CLI ni vínculo a proyecto remoto.
- Servicios opcionales no requeridos deshabilitados para reducir consumo.
- Clave pública moderna `sb_publishable_*` usada en `.env.local`; clave `anon` heredada disponible por compatibilidad del stack, pero no utilizada.
- Conectividad real comprobada desde el módulo frontend mediante `supabase-js` contra Storage, sin crear buckets, tablas o usuarios.
- Etapa 2.6 aprobada y completada tras validación local y remota. Etapa 2.7.1 autorizada.

## Registro CI/CD de desarrollo

- Wrangler 4.169.1 exacto, compatible con Node.js 24.20.0.
- GitHub Actions oficiales fijadas por SHA: checkout 7.0.1, setup-node 7.1.0, upload-artifact v4 y download-artifact v4.
- `GITHUB_TOKEN` limitado a lectura de contenido; Cloudflare usa un token separado con Pages Edit.
- Variables públicas del build separadas de `CLOUDFLARE_API_TOKEN`, almacenado exclusivamente como repository secret.
- Workflow de 2.6 restringido a `main`, con una sola ejecución de despliegue concurrente y cancelación de la anterior. HF02 cambió a `cancel-in-progress: false` y añadió un job de migraciones serializado.
- Primer despliegue exitoso: GitHub Actions en el commit `960a802` y Cloudflare Pages `fidelizacion-dev`; rutas remotas validadas por el propietario.

## Registro técnico de EV-01

- Cuatro migraciones incrementales aplicadas y probadas en el stack local aislado; ninguna migración se aplicó al proyecto remoto.
- 14 tablas públicas con RLS y grants explícitos; `anon` sin privilegios de tabla ni de función; `authenticated` sin privilegios directos de tabla.
- Asignación del primer administrador mediante `private.assign_first_platform_admin(uuid)`, procedimiento privilegiado, manual, transaccional y auditado; sin RPC pública, pantalla ni tokens.
- Registro, reenvío, programa y afiliación idempotentes mediante `request_key`, claves únicas y reintento con `idempotent_replay`.
- Código QR y manual generados en el servidor; solo se devuelve el texto plano al propietario en el momento de generación; el código manual se verifica solo con bcrypt.
- Frontend funcional con sesión persistente, registro, confirmación de correo, login, logout, cuenta invitada, vinculación de correo, panel del propietario, revisión administrativa y afiliación.
- Pruebas: 83 aserciones pgTAP (79 de EV-01 y 4 de HF02), 24 verificaciones de concurrencia y 13 casos de guard local ejecutados con resultado correcto; typecheck, lint y build exitosos.
- CI/CD original de EV-01: pgTAP y concurrencia con Supabase efímero, reutilización del artefacto compilado y bloqueo por migraciones remotas pendientes. HF02 sustituyó el manifiesto por historial remoto real y añadió el job automatizado de migraciones.
- EV-01-HF01: bootstrap privilegiado sin RPC/pantalla/token; límite de incorporación serializado; código manual solo bcrypt; sin grants directos de tabla; script local estricto; recuperación de invitado pendiente para EV-04.
- EV-01-HF02: historial remoto real con Supabase CLI, jobs separados y credenciales remotas solo en migraciones, coherencia Project ID/URL, dry-run y verificación posterior, concurrencia sin cancelación, bloqueo de historial inconsistente, asignación inicial única aunque el administrador esté inactivo, permisos reales de `private` y política de migraciones incrementales. No se ejecutaron migraciones remotas.

## Regla de actualización

Una decisión propuesta o pendiente solo cambia de estado con aprobación explícita. El cambio debe registrar fecha, contexto, consecuencias y documentos afectados; no basta con instalar o usar de hecho una herramienta.

## Decisiones CD-01 (2026-12-03)
| ID | Estado | Decisión |
|---|---|---|
| DT-037 | Aprobada comercialmente | UX-05 es referencia de UX: tres experiencias comerciales simples, autonomía y recorrido guiado. No copiar lógica ficticia ni debilitar seguridad. |
| DT-038 | Aprobada comercialmente | Solo sellos inicialmente; sucursal principal automática, un premio inicial persistido y catálogo múltiple EV-03, acceso simple individual de caja; capacidades avanzadas diferidas. |
| DT-039 | Aprobada e implementada parcialmente | QR de incorporación estable y revocable expresamente implementado en EV-01.1 Bloque 1; autorización de canje temporal, entrega y correcciones siguen diferidas. |
| DT-040 | Aprobada | GitHub fuente oficial, rama temporal por entrega, ChatGPT principal/OpenCode bajo demanda, integración a main autorizada y despliegue por pipeline. |
| DT-041 | Aprobada comercialmente | Preparar tarjeta en borrador mientras se revisa negocio; activación condicionada a aprobación manual y configuración real. EV-01.1 antecede a EV-02. |
| DT-042 | Aprobada e implementada localmente | Activación interna idempotente, serializada por negocio e invocada tras aprobación o configuración; requiere negocio/sucursal/programa/recompensa/inventario elegibles. |
| DT-043 | Aprobada e implementada localmente | QR de incorporación nuevo persistido como identificador público aleatorio recuperable y con hash SHA-256; QR EV-01 hash-only conservado sin reconstrucción hasta revocación expresa. El código manual permanece solo en bcrypt. |
| DT-044 | Aprobada e implementada localmente | Una recompensa inicial limitada por programa; costo bloqueado desde primera afiliación, nombre versionable y reposición positiva idempotente por `request_key`. Negocios legados no reciben premio sintético. |

DP-011 y DP-012 quedan resueltos para EV-01.1 por DT-042/043/044. DP-014 queda resuelto solo para la recompensa inicial; la política de catálogo múltiple continúa pendiente para EV-03. Siguen pendientes DP-013 identidad/sesión/PIN, revocación y recepción de tarjeta, y DP-015 validación de ramas premerge (workflow actual solo main/dispatch). Visibilidad pública observada: recomendación de privatizar, no cambio autorizado. Ver [contratos EV-01.1](EV01_1_CONTRACTS.md).

## Consolidación de decisiones implementadas EV-01.1 (2026-12-05)

- DT-039/042/043/044: publicadas y validadas en desarrollo, con alcance incremental. DT-043 se complementa con UX-07: token público aleatorio recuperable y código manual derivable v1, verificador bcrypt; acceso legacy válido hasta revocación/reemplazo explícito. No se usa para autenticación de caja ni canje.
- DT-044 se complementa con CT-01: replay histórico autorizado antes de elegibilidad actual; nueva escritura conserva condiciones. Consulta por negocio/clave/cantidad no modifica stock. Ausencia de evento no autoriza descartar solicitud incierta. Clave persistida por usuario/negocio en navegador.
- UX-08: tarjeta y cuenta compactas, sesión invitada con advertencia y confirmación; formulario de vinculación no montado hasta recuperación efectiva EV-04. Sin progreso ficticio.
- CT-02: actualización aprobada y validada de Wrangler 4.171.0, Miniflare 5.20261201.0-beta, ws 8.23.1 y minimatch 11.0.10; auditorías npm local completas y producción sin vulnerabilidades detectadas. CLI 3.4.0 preservado. No aprobar scripts automáticamente ni ampliar dependencias.

Run #21 (47568174100) y run #22 (47568544945) exitosos: 247 pgTAP (incluidas 24 de F-03), 46 concurrencia y 13 guard local, total 306/306. PR #7 integrado en 645116f8499ee8cb56756a161293af3ae52e879e. Run #22 verificó remoto 6/7 antes, dry-run y aplicación exclusivamente de 20261205205025_fix_replenishment_recovery.sql, 7/7 después; publicación https://bb8e6aad.fidelizacion-dev.pages.dev. Responsable aprobó F-03 10/10 tras simular red offline y recuperar solicitud. Total 147/147 comprobaciones manuales reportadas: 119 en nueve pruebas numeradas, 18 UX-08 y 10 F-03. No equivale a evidencia independiente de todos los pasos ni medición de autonomía.

Pendientes antes del piloto: pérdida de respuesta posterior a commit reproducida en navegador (replay cubierto en SQL), coordinación de nuevas solicitudes entre pestañas, recuperación tras borrar almacenamiento, resolución de solicitudes inciertas sin abandono automático, medición de autonomía con personas nuevas, CAPTCHA/SMTP, revisión legal, respaldo/restauración, seguridad integral y estrategia premerge. Advertencias de scripts esbuild/workerd, node-domexception y bundle quedan registradas; no aprobar scripts automáticamente. Cierre de EV-01.1 limitado a desarrollo; no autoriza piloto, datos reales ni inicio de EV-02.

Documentos afectados: README, plan de implementación/pruebas, progreso, línea base UX-05 y contratos/plan EV-01.1. Las notas anteriores son históricas; prevalece el estado de cierre aquí registrado. No se aprueban decisiones nuevas de EV-02.
