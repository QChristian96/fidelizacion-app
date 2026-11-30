# fidelizacion-app

SaaS multiempresa de fidelización para pequeños y medianos negocios de Perú. El producto se encuentra en etapa de documentación y diseño inicial; todavía no existe una aplicación implementada.

## Alcance del MVP

- Registro de negocios sujeto a aprobación de la plataforma.
- Gestión de sucursales, personal y permisos contextuales.
- Clientes invitados o permanentes inscritos por negocio.
- Un programa operativo por negocio, de puntos o sellos, con múltiples recompensas.
- Acumulaciones, canjes y reversiones auditables.
- Reportes operativos básicos y experiencia web responsive instalable como PWA.

Las exclusiones y reglas completas se encuentran en la documentación enlazada abajo.

## Tecnología aprobada inicialmente

React, TypeScript estricto, Vite, Tailwind CSS, React Router, ESLint y Supabase (Auth, PostgreSQL y Storage). Node.js 24.20.0 y npm 11.19.0 son la base aprobada; `package-lock.json` será obligatorio y las instalaciones reproducibles usarán `npm ci`. Las operaciones críticas se resolverán en PostgreSQL mediante funciones RPC transaccionales, RLS y permisos explícitos. Algunas bibliotecas de formularios, validación, acceso a datos y pruebas continúan pendientes de validación.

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

La documentación inicial está implementada y pendiente de aprobación final. Consultar [docs/09-progreso.md](docs/09-progreso.md) antes de iniciar cualquier trabajo. No se han inicializado el frontend, Supabase ni las dependencias.

## Colaboración

Las instrucciones obligatorias para agentes y colaboradores están en [AGENTS.md](AGENTS.md). No se deben realizar commits ni avanzar de etapa sin autorización.
