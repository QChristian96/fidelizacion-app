# Progreso del proyecto

Última actualización documental: 2026-11-29.

## Estado general

El repositorio contiene exclusivamente la documentación inicial y `.gitignore`. No hay código fuente, dependencias, inicialización Vite/Supabase, migraciones, recursos externos ni commits.

## Etapas

| Etapa | Estado | Evidencia |
|---|---|---|
| 1 — Análisis funcional | **Completada** | Alcance y decisiones funcionales aprobadas. |
| 2.1 — Preparación del entorno | **Completada** | Entorno verificado y documentado en `docs/04-arquitectura.md`. |
| 2.2 — Arquitectura tecnológica | **Completada** | Arquitectura inicial aprobada y documentada. |
| 2.3 — Creación del repositorio | **Completada** | Repositorio local en rama `main`. |
| 2.4 — Documentación inicial | **Implementada, pendiente de aprobación final** | Documentación consolidada, pendientes funcionales resueltos y RNF originales cubiertos. |
| 2.5 — Inicialización del frontend | **Pendiente; no iniciada** | Requiere autorización expresa después de 2.4. |
| 2.6 — Configuración de Supabase | **Pendiente** | Supabase CLI aún no está instalado localmente al proyecto. |
| 2.7 — Modelo de datos y seguridad | **Pendiente** | Modelo lógico, matriz RLS y contratos RPC se resolverán aquí. |
| 2.8 — Validación técnica | **Pendiente** | Depende de 2.5–2.7 según el alcance validado. |
| 3 — Autenticación y negocios | **Pendiente** | Sin implementación. |
| 4 — Motor de fidelización | **Pendiente** | Sin implementación. |
| 5 — Experiencia móvil y reportes | **Pendiente** | Sin implementación. |
| 6 — Pruebas y despliegue | **Pendiente** | Sin implementación. |
| 7 — Piloto comercial | **Pendiente** | Sin ejecución. |

No se debe cambiar 2.4 a “completada” ni iniciar 2.5 sin aprobación final y autorización expresa.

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

## Validaciones documentales ejecutadas

- Presencia y alcance: **correctos**; existen exactamente los 13 archivos solicitados fuera de `.git`, sin archivos adicionales.
- Enlaces Markdown locales: **correctos**; no se detectaron destinos inexistentes.
- Trazabilidad consolidada: **correcta**; 58 RF, 17 RNF, 63 RN y 71 criterios de aceptación, sin identificadores duplicados ni referencias huérfanas de RF/RNF/RN/DT.
- Cobertura RNF original: **completa**; los 15 conceptos informados tienen correspondencia explícita, sin afirmar equivalencia de identificadores con una fuente no disponible.
- Formato documental: **correcto**; no se detectaron espacios finales. No se usa `git diff --check` como evidencia porque los archivos aún no tienen seguimiento.
- Consistencia: **correcta**; no permanecen estados antiguos de canje ni denominaciones anteriores del roadmap en la documentación.
- Artefactos excluidos: **correcto**; no se encontraron archivos de código, SQL, paquetes o configuración YAML/JSON/TOML.
- Decisiones propuestas: **correcto**; React Hook Form, Zod, TanStack Query, Vitest, pgTAP y Playwright permanecen marcadas como propuestas o pendientes de validación.
- Estado Git: rama `main` sin commits; únicamente los archivos documentales solicitados aparecen sin seguimiento.

No se ejecutaron pruebas de software porque no existe implementación.

## Pendientes y bloqueos antes del frontend

1. Aprobar formalmente la etapa 2.4.
2. Autorizar expresamente el inicio de 2.5.

No quedan decisiones técnicas bloqueantes para comenzar el alcance estructural definido de 2.5 una vez autorizado. La compatibilidad de versiones se verificará durante la instalación, no antes. El modelo lógico, la matriz RLS y los contratos RPC son pendientes de 2.7; Supabase CLI es pendiente de 2.6 y tampoco bloquea esa estructura.

## Regla de mantenimiento

Actualizar este archivo al terminar cada tarea autorizada. No anticipar avances, no marcar pruebas no ejecutadas y no avanzar de etapa automáticamente.
