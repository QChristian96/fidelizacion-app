# Arquitectura inicial

## Estado y objetivos

Arquitectura inicial aprobada. La estructura frontend de 2.5 está completada; Supabase local y CI/CD de desarrollo de 2.6 están implementados, pendientes de validación manual y remota. No existen funcionalidades de negocio.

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
- QR de canje temporal, de cinco minutos y de un solo uso.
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

- Repositorio privado `QChristian96/fidelizacion-app`, rama `main` y remoto `origin` verificado.
- Workflow por push a `main` y `workflow_dispatch`, restringido a `main`.
- `GITHUB_TOKEN` con `contents: read`; acciones oficiales `checkout` 7.0.1 y `setup-node` 7.1.0 fijadas por SHA.
- Concurrencia única `fidelizacion-dev-pages` con cancelación de ejecuciones anteriores.
- Gates obligatorios: `npm ci`, TypeScript, ESLint, build y comprobación del artefacto SPA.
- Wrangler 4.169.1 local y exacto despliega `dist/`; el token Cloudflare solo se inyecta en el paso final.
- El build recibe únicamente URL y Publishable key de Supabase Cloud mediante GitHub Variables. El cliente rechaza claves `secret`, `service_role` o `anon` heredadas.
- Pages usa fallback SPA nativo al no existir `dist/404.html`; React Router muestra la página 404 interna.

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
