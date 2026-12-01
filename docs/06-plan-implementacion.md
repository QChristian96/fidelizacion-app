# Plan de implementación

## Criterios del plan

- Avance secuencial con autorización explícita entre etapas.
- Seguridad, migraciones y pruebas se diseñan junto con cada módulo, no al final.
- Dependencias se evalúan e instalan incrementalmente.
- Cada entrega actualiza `docs/09-progreso.md` y la trazabilidad afectada.
- “Completada” no implica que exista software cuando la etapa es documental.

## Etapas

| Etapa | Entregable | Estado |
|---|---|---|
| 1 | Análisis funcional | **Completada** |
| 2.1 | Preparación del entorno | **Completada** |
| 2.2 | Arquitectura tecnológica | **Completada** |
| 2.3 | Creación del repositorio | **Completada** |
| 2.4 | Documentación inicial | **Aprobada y completada** |
| 2.5 | Inicialización del frontend | **Aprobada y completada** |
| 2.6 | Configuración de Supabase y CI/CD de desarrollo | **Implementada, pendiente de validación manual y remota** |
| 2.7 | Modelo de datos y seguridad | **Pendiente** |
| 2.8 | Validación técnica | **Pendiente** |
| 3 | Autenticación y negocios | **Pendiente** |
| 4 | Motor de fidelización | **Pendiente** |
| 5 | Experiencia móvil y reportes | **Pendiente** |
| 6 | Pruebas y despliegue | **Pendiente** |
| 7 | Piloto comercial | **Pendiente** |

## Condiciones de salida por etapa futura

### Etapa 2.5 — Inicialización del frontend

- Base React, TypeScript estricto, Vite, Tailwind CSS, React Router y ESLint inicializada.
- `package-lock.json` generado y reproducibilidad comprobada mediante `npm ci`.
- Estructura modular, inicio, vista informativa y ruta 404 implementados sin lógica de negocio.
- Build, lint, tipos y respuesta HTTP local verificados automáticamente.
- Revisión visual, responsive, accesibilidad y navegación interactiva completadas exitosamente según confirmación del propietario del proyecto.

### Etapas 2.6 a 2.8 — Plataforma y validación técnica

- 2.6 configuró Supabase local aislado, cliente para Supabase Cloud y despliegue automatizado a Cloudflare Pages; quedan pendientes la validación manual local y el primer workflow remoto.
- 2.7 definirá el modelo lógico, migraciones iniciales, matriz RLS, permisos y contratos RPC.
- 2.8 validará técnicamente entorno, aislamiento, migraciones y contratos antes de funcionalidad de negocio.

### Etapas 3 a 5 — Entrega funcional incremental

Para cada módulo:

1. confirmar requerimientos y reglas asociados;
2. aprobar diseño y permisos;
3. implementar migración, RLS/RPC y frontend según corresponda;
4. cubrir casos positivos, negativos, aislamiento y concurrencia aplicables;
5. revisar seguridad y actualizar documentación/progreso;
6. solicitar autorización antes del siguiente alcance.

Los módulos pueden agruparse como indica el plan, pero la autorización concreta de una tarea prevalece sobre esta secuencia.

### Etapa 6 — Pruebas y despliegue

- Ejecutar pruebas funcionales, RLS, integración, E2E y concurrencia aprobadas.
- Verificar reconciliación de saldos y stock.
- Probar respaldos y restauración.
- Completar revisión de privacidad, condiciones legales y respuesta a incidentes.
- Configurar observabilidad y procedimientos operativos aún por definir.
- No usar datos reales hasta cumplir estas condiciones.

### Etapa 7 — Piloto comercial

- Activar manualmente los negocios autorizados.
- Medir indicadores propuestos sin presentarlos como resultados anticipados.
- Registrar incidentes, retroalimentación, continuidad e intención de pago.
- Decidir continuidad y siguiente alcance después de evaluar evidencia.

## Dependencias entre entregables

- No iniciar 2.7 sin completar la validación manual y aprobación de 2.6, además de recibir autorización expresa.
- Las decisiones de runtime, lockfile y base inicial ya están aprobadas; cualquier dependencia adicional se evaluará solo cuando sea necesaria.
- El modelo lógico, la matriz RLS y los contratos RPC son dependencias de 2.7 y de la funcionalidad que los use, no de la estructura inicial del frontend en 2.5.
- El motor de fidelización de la etapa 4 depende de contratos de transacción, idempotencia y concurrencia aprobados.
- Los reportes de la etapa 5 dependen de definiciones aprobadas de evento válido y periodo.
- El piloto depende de seguridad, restauración y revisión legal completadas.
- La monetización futura no bloquea el piloto gratuito y permanece fuera del MVP.
