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
| DT-026 | Aprobada | El ambiente remoto de desarrollo usa el repositorio privado GitHub en `main`, Supabase Cloud `fidelizacion-dev` y Cloudflare Pages Direct Upload `fidelizacion-dev`. |
| DT-027 | Aprobada | GitHub Actions valida instalación, tipos, lint y build antes de desplegar `dist/` con Wrangler local; usa permisos mínimos y control de concurrencia. |

## Decisiones pendientes

| ID | Tema | Condición para decidir |
|---|---|---|
| DP-002 | Librería/configuración PWA y estrategia de caché | Antes de M10; no debe habilitar operaciones críticas offline. |
| DP-003 | Modelado lógico, precisión/escala monetaria y restricciones | Antes de la primera migración de dominio. |
| DP-004 | Contrato de idempotencia, bloqueo y manejo de errores RPC | Antes de M07/M08. |
| DP-005 | Matriz detallada de roles, políticas RLS y acceso a Storage | Antes de implementar datos expuestos. |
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
- Etapa 2.6 implementada y pendiente de validación manual y remota. Etapa 2.7 no iniciada.

## Registro CI/CD de desarrollo

- Wrangler 4.169.1 exacto, compatible con Node.js 24.20.0.
- GitHub Actions oficiales fijadas por SHA: checkout 7.0.1 y setup-node 7.1.0.
- `GITHUB_TOKEN` limitado a lectura de contenido; Cloudflare usa un token separado con Pages Edit.
- Variables públicas del build separadas de `CLOUDFLARE_API_TOKEN`, almacenado exclusivamente como repository secret.
- Workflow restringido a `main`, con una sola ejecución de despliegue concurrente y cancelación de la anterior.
- Primer despliegue no ejecutado por la restricción de no realizar commit ni push; etapa 2.7 no iniciada.

## Regla de actualización

Una decisión propuesta o pendiente solo cambia de estado con aprobación explícita. El cambio debe registrar fecha, contexto, consecuencias y documentos afectados; no basta con instalar o usar de hecho una herramienta.
