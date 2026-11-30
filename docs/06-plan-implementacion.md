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
| 2.4 | Documentación inicial | **Implementada, pendiente de aprobación final** |
| 2.5 | Inicialización del frontend | **Pendiente** |
| 2.6 | Configuración de Supabase | **Pendiente** |
| 2.7 | Modelo de datos y seguridad | **Pendiente** |
| 2.8 | Validación técnica | **Pendiente** |
| 3 | Autenticación y negocios | **Pendiente** |
| 4 | Motor de fidelización | **Pendiente** |
| 5 | Experiencia móvil y reportes | **Pendiente** |
| 6 | Pruebas y despliegue | **Pendiente** |
| 7 | Piloto comercial | **Pendiente** |

## Condiciones de salida por etapa futura

### Etapa 2.5 — Inicialización del frontend

- Requiere aprobación final y autorización expresa de cierre de 2.4.
- Usar Node.js 24.20.0, npm 11.19.0, `package-lock.json` versionado y `npm ci` según las decisiones aprobadas.
- Inicializar únicamente React, TypeScript estricto, Vite, Tailwind CSS, React Router y ESLint según el alcance autorizado, con versiones estables y compatibles verificadas durante la instalación.
- Crear la estructura modular base sin implementar funcionalidades de negocio.
- El modelo lógico, la matriz RLS y los contratos RPC no bloquean esta inicialización estructural; se resolverán en sus etapas correspondientes.

### Etapas 2.6 a 2.8 — Plataforma y validación técnica

- 2.6 instalará/configurará Supabase CLI local al proyecto y el entorno local autorizado.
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

- No iniciar 2.5 antes de la aprobación final de 2.4 y su autorización expresa.
- Las decisiones de runtime, lockfile y base inicial ya están aprobadas; cualquier dependencia adicional se evaluará solo cuando sea necesaria.
- El modelo lógico, la matriz RLS y los contratos RPC son dependencias de 2.7 y de la funcionalidad que los use, no de la estructura inicial del frontend en 2.5.
- El motor de fidelización de la etapa 4 depende de contratos de transacción, idempotencia y concurrencia aprobados.
- Los reportes de la etapa 5 dependen de definiciones aprobadas de evento válido y periodo.
- El piloto depende de seguridad, restauración y revisión legal completadas.
- La monetización futura no bloquea el piloto gratuito y permanece fuera del MVP.
