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
| 2.6 | Configuración de Supabase y CI/CD de desarrollo | **Aprobada y completada** |
| 2.7 | Modelo de datos y seguridad | **Implementada para EV-01** |
| 2.7.1 | Consolidación del modelo lógico | **Aprobada y cerrada** |
| 2.7.2 | Modelo físico, RLS y contratos RPC | **Implementada para EV-01** |
| 2.8 | Validación técnica | **Parcial: validaciones de EV-01 ejecutadas** |
| 3 | Autenticación y negocios | **EV-01 desplegada y validada manualmente; adaptación comercial pendiente** |
| 4 | Motor de fidelización | **Pendiente** |
| 5 | Experiencia móvil y reportes | **Pendiente** |
| 6 | Pruebas y despliegue | **Pendiente** |
| 7 | Piloto comercial | **Pendiente** |

## Entregas verticales

| Entrega | Alcance | Estado |
|---|---|---|
| **EV-01 — Identidad, negocios e incorporación** | Migraciones incrementales, RLS/grants, RPC, auth, asignación privilegiada del primer administrador, registro y revisión de negocios, programa mínimo de sellos, QR/código manual y afiliación idempotente. | **Completada; HF01/HF02, pipeline n.º 4 exitoso y 12/12 pruebas manuales reportadas.** |
| UX-01 a UX-05 | Prototipado comercial, recorrido completo y refinamiento de caja. | Validado funcionalmente (UX-05 10/10); autonomía pendiente de nueva medición. |
| CD-01 | Consolidación documental y línea base UX-05. | Integrada en `main` mediante PR #1. |
| EV-01.1 | Adaptación comercial: onboarding, aprobación, borrador preaprobación, primera recompensa/stock reales, activación condicionada, QR estable y afiliación. | **Cerrada para desarrollo (2026-12-05). PR #7/run #22, 306/306 automatizadas, 147 manuales reportadas, 7/7 migraciones. EV-02 requiere aprobación independiente.** |
| EV-02 | Acceso individual de caja, recepción de tarjeta, identificación, acumulación y saldo/ledger. | Validada en desarrollo. |
| EV-03 | Múltiples recompensas, stock, canje, entrega y correcciones auditadas. | Validada en desarrollo (70/70 manuales reportadas). |
| EV-04 | Indicadores básicos, PWA, recuperación de cuenta; evaluar offline. | Diferida; recuperación básica en EV05. |
| EV-05 | Seguridad integral, respaldo/restauración, reconciliación, revisión legal y prueba autónoma previa al piloto. | Siguiente etapa, alcance simplificado. |

EV-01 no implementa acumulaciones, canjes, inventario, offline ni reportes. Su matriz de permisos y contratos está en `docs/11-permisos-y-rpc-ev01.md`.

## Condiciones de salida por etapa futura

### Etapa 2.5 — Inicialización del frontend

- Base React, TypeScript estricto, Vite, Tailwind CSS, React Router y ESLint inicializada.
- `package-lock.json` generado y reproducibilidad comprobada mediante `npm ci`.
- Estructura modular, inicio, vista informativa y ruta 404 implementados sin lógica de negocio.
- Build, lint, tipos y respuesta HTTP local verificados automáticamente.
- Revisión visual, responsive, accesibilidad y navegación interactiva completadas exitosamente según confirmación del propietario del proyecto.

### Etapas 2.6 a 2.8 — Plataforma y validación técnica

- 2.6 configuró y validó Supabase local aislado, cliente Cloud y despliegue automatizado a Cloudflare Pages.
- 2.7.1 cerró el modelo lógico, trazabilidad, integridad multiempresa y orden futuro de migraciones.
- 2.7.2 implementó para EV-01 el modelo físico, RLS, grants y contratos RPC; el resto del modelo sigue pendiente.
- 2.8 ejecutó las validaciones técnicas de EV-01; la validación integral continúa pendiente.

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

- EV-01 se ejecutó con autorización expresa y alcance acotado; las próximas entregas requieren autorización independiente.
- El modelo lógico, la matriz RLS y los contratos RPC son dependencias de cada entrega que los use.
- El motor de fidelización de la etapa 4 depende de contratos de transacción, idempotencia y concurrencia aprobados.
- Los reportes de la etapa 5 dependen de definiciones aprobadas de evento válido y periodo.
- El piloto depende de seguridad, restauración y revisión legal completadas.
- La monetización futura no bloquea el piloto gratuito y permanece fuera del MVP.

## Dependencias CD-01
La primera recompensa real y su inventario se adelantan a EV-01.1, sin catálogo completo ni canjes hasta EV-03. EV-02 no debe usar saldos simulados. Ver [plan incremental EV-01.1](EV01_1_IMPLEMENTATION_PLAN.md). Wallet nativo, puntos, gestión múltiple de sucursales, liquidación avanzada y reportes avanzados quedan diferidos. Pruebas de ramas previas a integración requieren una estrategia explícita porque el pipeline actual no se dispara automáticamente en ramas temporales. No comenzar otra entrega por aprobar la documentación.

## Hoja de ruta UX-09 (aprobada 2026-12-05)

Se conserva el historial anterior. Orden de próximas entregas:

1. UX-09A — Consolidación y base visual, sin migraciones.
2. UX-09B — Adaptación del propietario, reutilizando backend.
3. UX-09C — Adaptación del cliente: onboarding, billetera, tarjeta y QR.
4. EV-02B — Caja, empleados con PIN seguro y afiliación asistida.
5. EV-03 — Recompensas múltiples, canjes y entregas auditadas.
6. EV-04 — Historial, indicadores, recuperación, PWA y pagos manuales.
7. EV-05 — Validación integral y preparación de piloto.

Mantener visitas sin consumo cuando proceda, aislamiento multiempresa e idempotencia. S/ 29 es referencial, no tarifa definitiva. No iniciar el siguiente bloque sin aceptación del anterior.

## Estado consolidado UX09C (2026-12-07)
La secuencia V4 de [UX09B5_V4_BASELINE.md](UX09B5_V4_BASELINE.md) prevalece como planificación incremental. EV02A (acumulación por propietario), UX09A, UX09B.5 y UX09C aceptados para desarrollo; EV02B (empleados/caja) es el siguiente bloque, aún no autorizado para implementación. UX09C: [cierre y pendientes](UX09C_VALIDATION.md). EV03–05 conservan sus alcances. Vista previa, estado comercial y condiciones cliente requieren asignación de contrato/entrega; pruebas multiempresa específicas y prepiloto pendientes. Ideas EV06–11 registradas como propuestas posteriores a EV05, sin aprobación de alcance, precio ni integraciones. No alterar reglas aprobadas ni iniciar siguiente bloque por el cierre documental.

## EV02B simplificado — 2026-12-07
Cuatro bloques aprobados: base técnica/Mi equipo, activación/PIN, atención y validación. Ver [plan EV02B](EV02B_SIMPLIFIED_PLAN.md). No gestionar dispositivos, sesiones configurables ni permisos avanzados. Validar identidad antes de modificar permisos; EV03–EV05 conservan alcance.

## Decisión de alcance MVP — 2026-12-08
El responsable aprueba congelar el núcleo funcional (EV01/EV01.1, UX09, EV02 y EV03), diferir EV04 complementaria y avanzar a EV05 simplificada. Historial/indicadores adicionales, PWA avanzada, pagos, offline y otras mejoras se priorizarán por demanda comercial; no se retira funcionalidad existente. Recuperación básica de acceso y protección de datos siguen siendo requisitos de preparación, no ampliaciones comerciales.
- EV05.1: revisión focalizada de seguridad, permisos, aislamiento, recuperación de acceso y riesgos que impidan operar. Reutilizar evidencia; corregir solo bloqueos concretos.
- EV05.2: respaldo y restauración verificada, ambiente y soporte mínimo. Antes del piloto interno: inventario de datos, preservar únicamente cuenta administrativa existente y su permiso, configuraciones/catálogos técnicos necesarios, esquema, RLS, funciones e historial de migraciones. Eliminar solo datos de prueba (negocios, clientes, propietarios, empleados, operaciones e invitaciones), con autorización específica de ejecución, respaldo protegido, ensayo aislado, recuentos antes/después y comprobación del acceso admin. No recrear Supabase ni resetear esquema. No ejecutar limpieza ahora. Segunda limpieza después del piloto solo con autorización independiente.
- EV05.3: privacidad, condiciones de uso, presentación e incorporación de negocios; verificar requisitos aplicables antes de datos reales.
- EV05.4: piloto interno obligatorio desde datos limpios: responsable presenta FIDELIA como proveedor/admin; familiar como dueño del negocio, otro como empleado opcional y cliente en dispositivo/sesión independiente. Recorrido autónomo desde presentación, registro y aprobación hasta tarjeta, afiliación QR, acumulación, canje y entrega. Observar claridad, pasos, rapidez, rendimiento y utilidad; recoger observaciones y resolver únicamente bloqueos. No repetir toda la batería anterior. Aceptación expresa previa a piloto con negocios reales.
