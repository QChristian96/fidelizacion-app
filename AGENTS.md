# Instrucciones permanentes para agentes

Estas instrucciones aplican a todo el repositorio y a toda tarea futura.

## Inicio de cada tarea

1. Leer este archivo y `docs/09-progreso.md`.
2. Leer `docs/UX05_BASELINE.md` y la documentación relevante al módulo o etapa asignada. Para EV-01.1 consultar `docs/EV01_1_IMPLEMENTATION_PLAN.md`.
3. Confirmar el alcance, las restricciones y el estado de las decisiones técnicas.
4. Si existen contradicciones o falta una decisión necesaria, informar y detener esa parte del trabajo; no inventar una solución.

## Alcance y cambios

- Respetar estrictamente el alcance asignado y no avanzar automáticamente a otra etapa.
- No modificar módulos ajenos a la tarea.
- No cambiar reglas de negocio, arquitectura ni decisiones aprobadas sin autorización explícita.
- No convertir propuestas o asuntos pendientes en decisiones aprobadas.
- No inventar funcionalidades adicionales.
- Mantener sincronizada la documentación afectada por cada cambio autorizado, incluida la trazabilidad de requerimientos, reglas y pruebas.
- Instalar dependencias solo cuando hayan sido aprobadas y sean necesarias.

## Seguridad y datos

- No debilitar RLS, permisos, validaciones de servidor, auditoría ni otros controles de seguridad para solucionar errores.
- Aplicar mínimo privilegio y aislamiento estricto entre negocios.
- No exponer claves privilegiadas al frontend ni almacenar secretos, credenciales o archivos `.env` en Git.
- No permitir escrituras directas de saldos desde clientes.
- No realizar operaciones destructivas, borrar datos, reescribir historial o eliminar recursos sin autorización explícita.
- Minimizar los datos personales y nunca incluirlos dentro de identificadores o códigos QR.
- No presentar datos ficticios, semillas o simulaciones como datos reales.

## Calidad y validación

- No declarar una prueba, compilación, migración o validación como exitosa si no fue ejecutada.
- Distinguir claramente entre validaciones ejecutadas, no ejecutadas y no aplicables.
- Las operaciones críticas deben conservar transaccionalidad, idempotencia, control de concurrencia y auditoría.
- No realizar commits, crear recursos remotos ni desplegar sin autorización.

## CI/CD y ambientes remotos

- El despliegue de desarrollo se ejecuta únicamente desde `main` mediante `.github/workflows/deploy-development.yml`.
- Toda modificación del workflow, sus permisos, disparadores o destino requiere autorización explícita.
- Usar `vars.VITE_SUPABASE_URL` y `vars.VITE_SUPABASE_PUBLISHABLE_KEY` como configuración pública del build remoto.
- `CLOUDFLARE_API_TOKEN` debe permanecer exclusivamente en GitHub Secrets; no imprimirlo, copiarlo a variables `VITE_*` ni almacenarlo en archivos.
- No usar claves `secret`, `service_role`, contraseñas o credenciales privilegiadas en el frontend o en variables públicas de GitHub.
- No desplegar si fallan `npm ci`, TypeScript, ESLint o el build.
- No vincular Supabase CLI local con el proyecto remoto ni ejecutar cambios remotos de base de datos sin una tarea autorizada.

## Cierre de cada tarea

Informar de forma concisa:

1. Archivos creados o modificados.
2. Decisiones aplicadas o decisiones aún pendientes.
3. Validaciones y pruebas ejecutadas, con su resultado real.
4. Errores encontrados.
5. Riesgos y pendientes.

Detenerse al completar el alcance solicitado. Mantener respuestas concisas para optimizar el consumo de tokens.

## Colaboración y línea base UX-05 (2026-12-03)
- UX-05 define el comportamiento comercial aprobado; el HTML en docs/prototypes es una simulación, no código para producción. El contrato implementado de cada entrega sigue vigente hasta que se apruebe y pruebe su modificación.
- Conservar requisitos históricos identificados y distinguir objetivo futuro, alcance diferido, implementación real y evidencia de validación. Ante contradicción no resuelta, registrar pendiente.
- GitHub es fuente oficial. ChatGPT como herramienta principal, OpenCode bajo demanda; no trabajar simultáneamente sobre los mismos archivos. Una rama temporal por entrega; sincronizar antes de trabajar localmente. No crear ramas/commits sin autorización del alcance correspondiente ni integrar a main sin aprobación expresa. La aprobación de una tarea documental no autoriza cambios funcionales.
- Mantener tres experiencias comerciales sencillas y consola administrativa separada. No exponer pantallas o datos ficticios como operativos. Validar autonomía, accesibilidad y flujo móvil/escritorio.
- No ejecutar cambios sobre otros repositorios/proyectos, en particular Dinero Libre. No cambiar workflows sin autorización; la validación automática premerge aún debe resolverse.

## UX-09 — Referencia visual aprobada (2026-12-05)
- Consultar `docs/prototypes/FIDELIA_Prototipo_Navegable.html` antes de adaptar vistas; el archivo aprobado está incorporado y su hash Git fue verificado contra el original adjunto. No sustituirlo por una reconstrucción ni retirar prototipos históricos.
- Conservar los contratos reales, permisos y reglas de negocio; la simulación visual no autoriza cambios funcionales. Priorizar móvil, controles principales de 48 px, diálogos accesibles y componentes reutilizables. No trasladar controles de demostración ni datos ficticios al producto.
- Consultar `docs/UX09A_DESIGN_FOUNDATION.md` para el alcance incremental y sus pendientes.
