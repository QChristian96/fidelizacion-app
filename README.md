# fidelizacion-app

SaaS multiempresa de fidelización para pequeños y medianos negocios de Perú. El repositorio contiene la base estructural del frontend y una instancia local de Supabase; todavía no existen funcionalidades de negocio.

## Alcance del MVP

- Registro de negocios sujeto a aprobación de la plataforma.
- Gestión de sucursales, personal y permisos contextuales.
- Clientes invitados o permanentes inscritos por negocio.
- Un programa operativo por negocio, de puntos o sellos, con múltiples recompensas.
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

En terminales que no bloqueen scripts npm puede usarse `npx` en lugar de `npx.cmd`. No usar `supabase stop --no-backup`, `supabase db reset` ni comandos globales para este flujo.

| Servicio | Dirección local |
|---|---|
| API, Auth y Storage | `http://127.0.0.1:54321` |
| PostgreSQL | `127.0.0.1:54322` |
| Studio | `http://127.0.0.1:54323` |

Variables del frontend:

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_PUBLISHABLE_KEY`

`.env.example` contiene la plantilla sin claves reales. `.env.local` contiene los valores públicos de la instancia local y está ignorado por Git. Usar únicamente **Project URL** y **Publishable key**; nunca copiar `Secret`, `service_role`, JWT secret o contraseña de base de datos al frontend.

## Despliegue de desarrollo

`.github/workflows/deploy-development.yml` se ejecuta con cada push a `main` o manualmente desde GitHub Actions. El pipeline usa Node.js 24.20.0 y Wrangler 4.169.1 para:

1. instalar con `npm ci`;
2. validar TypeScript y ESLint;
3. generar `dist/`;
4. desplegar mediante Pages Direct Upload al proyecto `fidelizacion-dev`.

GitHub debe conservar `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_PROJECT_NAME`, `VITE_SUPABASE_URL` y `VITE_SUPABASE_PUBLISHABLE_KEY` como variables. `CLOUDFLARE_API_TOKEN` es el único secret del workflow y requiere únicamente **Account → Cloudflare Pages → Edit** sobre la cuenta autorizada.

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

## Estado

Las etapas 2.4 y 2.5 están aprobadas y completadas. La etapa 2.6 está implementada y pendiente de validación manual y del primer despliegue remoto. La etapa 2.7 no está iniciada. Consultar [docs/09-progreso.md](docs/09-progreso.md) antes de iniciar cualquier trabajo.

## Colaboración

Las instrucciones obligatorias para agentes y colaboradores están en [AGENTS.md](AGENTS.md). No se deben realizar commits ni avanzar de etapa sin autorización.
