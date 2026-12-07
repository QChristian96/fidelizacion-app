# Plan de pruebas

## Objetivo

Verificar comportamiento funcional, aislamiento multiempresa, autorización e integridad de saldos, movimientos y stock. Este es un plan: no afirma que las pruebas estén implementadas o hayan sido ejecutadas.

Cada fila identificada con `CP-*`, `CN-*` o `CC-*` constituye un criterio de aceptación trazable. Tras la revisión final documental de 2.4 existen 71 criterios: 36 positivos (`CP`), 31 negativos (`CN`) y 4 de concurrencia (`CC`). Las siete condiciones globales del final son criterios de salida propuestos y no se incluyen en ese conteo.

La línea base original informada contemplaba 40 criterios de aceptación, pero sus enunciados e identificadores no están disponibles en el repositorio. No es posible construir una equivalencia exacta ni determinar cuáles se descompusieron o añadieron; los 71 actuales se conservan hasta realizar esa comparación con la fuente original.

## Niveles propuestos

| Nivel | Enfoque | Herramienta |
|---|---|---|
| Unitario frontend | Cálculos puros, estados y presentación | Vitest, pendiente de validación |
| Base de datos | Restricciones, RLS, funciones y transacciones | pgTAP, adoptado en EV-01 |
| Integración | Frontend–Supabase, Auth, Storage y RPC | Por definir |
| E2E | Flujos por actor, PWA y regresión crítica | Playwright, pendiente de validación |
| Concurrencia | Solicitudes simultáneas, bloqueos e idempotencia | Script Node ejecutado en EV-01; estrategia ampliada pendiente |
| Seguridad | Matriz de permisos, aislamiento y abuso | pgTAP y script Node ejecutados en EV-01 |

## Datos y ambientes de prueba

- Usar datos sintéticos claramente identificados, nunca presentados como reales.
- Incluir al menos dos negocios aislados, varias sucursales y usuarios con roles cruzados.
- Cubrir cliente anónimo, cliente vinculado, propietario, empleado autorizado/no autorizado y superadministrador.
- Ejecutar pruebas destructivas solo en ambientes de prueba autorizados.
- No usar producción para pruebas automatizadas.

## Pruebas ejecutadas en EV-01 y EV-01-HF02

Ejecutadas contra el stack Supabase local aislado (`127.0.0.1:54322`), sin ambiente remoto:

| Prueba | Comando | Resultado |
|---|---|---|
| Seguridad y RLS (39 aserciones) | `supabase test db supabase/tests/001_ev01_security_test.sql` | **39/39 correctas.** |
| Flujos RPC (44 aserciones) | `supabase test db supabase/tests/002_ev01_rpc_flows_test.sql` | **44/44 correctas.** |
| Concurrencia e idempotencia (24 verificaciones) | `npm run test:concurrency` con archivo de estado local | **24/24 correctas.** |
| Guard de destino local (13 casos) | `npm run test:local-guard` | **13/13 correctos.** |
| Rechazo de destino remoto | Script de concurrencia con URL remota | **Rechazado con exit 1.** |
| Exposición del esquema `private` | `npm run test:api-exposure` con estado local | **Sin rutas ni definiciones de `private`.** |
| Coherencia Project ID/URL | `npm run check:project-coherence` con valores sintéticos | **Coherente aceptado; incoherente rechazado.** |
| Historial remoto pre/post | `npm run check:migration-history` con fixtures | **Pendientes al final permitidos antes; remotos extra, duplicados, huecos y pendientes después bloqueados.** |
| Sintaxis del workflow | `yaml.safe_load` sobre el workflow | **Válida.** |
| Tipos | `npm run typecheck` | **Exitoso.** |
| Lint | `npm run lint` | **Exitoso, sin errores.** |
| Build | `npm run build` | **Exitoso.** |

Cobertura de EV-01/HF02: creación de las 14 tablas y RLS, denegación a `anon`, ausencia de privilegios directos de tabla para `authenticated`, `SECURITY DEFINER` con `search_path` vacío, asignación administrativa privilegiada sin RPC pública, rechazo de invitados, usuarios sin correo confirmado, autoasignación y segunda asignación tras desactivar al administrador, aislamiento entre negocios, registro idempotente y concurrente, entradas nulas/vacías, aprobación exclusiva del administrador, configuración y activación del programa, bloqueo de reglas, código manual de seis dígitos verificado con bcrypt, revocación/rotación sin reutilización, afiliación idempotente y concurrente, límite serializado de fallos, código inválido, rechazo de escalamiento, permisos reales del esquema `private` y bloqueo de historiales de migración inconsistentes.

En la ejecución local descrita no se ejecutaron E2E en navegador, Vitest, Playwright ni validaciones contra Supabase Cloud. Posteriormente, el pipeline n.º 4 (run 46781966652) finalizó verify/database/migrations/deploy correctamente; el responsable reportó 12/12 pruebas manuales de EV-01 en remoto. No se repitieron en CD-01.

## Casos funcionales y de seguridad

### Requisitos no funcionales transversales

| ID | Tipo | Caso esperado | Trazabilidad |
|---|---|---|---|
| CN-TRN-001 | Negativo | Un ambiente desplegado no permite comunicación sensible mediante HTTP sin protección HTTPS; las excepciones locales no se propagan al despliegue. | RNF-SEG-004 |
| CN-ABU-001 | Negativo | Al superar el umbral documentado de intentos de una operación sensible, el servidor aplica el límite definido sin ejecutar efectos adicionales. | RNF-SEG-005 |
| CP-UX-001 | Positivo | Los flujos objetivo siguen un diseño mobile-first y se adaptan a los tamaños de pantalla documentados sin perder operación esencial. | RNF-UX-001, RF-PWA-001 |
| CP-REN-001 | Positivo | Las interacciones medidas responden en menos de 2 segundos bajo datos, carga, red, dispositivo y método previamente documentados. | RNF-REN-001 |
| CP-CMP-001 | Positivo | Los flujos críticos funcionan en la matriz aprobada de navegadores modernos de Android, iOS y escritorio. | RNF-CMP-001 |
| CP-CAL-001 | Positivo | La validación técnica confirma TypeScript estricto, modularidad por funcionalidades y controles ESLint aprobados. | RNF-CAL-001, DT-002 |
| CP-ACC-001 | Positivo | Los flujos objetivo cumplen los criterios aprobados de contraste, navegación y uso/identificación de controles. | RNF-ACC-001 |
| CP-ESC-001 | Positivo | Se incorpora y configura un nuevo negocio sin modificar código ni realizar un despliegue específico para ese negocio. | RNF-ESC-001 |

### Identidad, acceso y multiempresa

| ID | Tipo | Caso esperado | Trazabilidad |
|---|---|---|---|
| CP-AUT-001 | Positivo | Crear invitado sin datos personales e inscribirlo en un negocio. | RF-AUT-002, RF-CLI-001 |
| CP-AUT-002 | Positivo | Vincular correo verificable conservando identidad, inscripción, saldo e historial. | RF-AUT-003, RN-ID-003 |
| CN-AUT-001 | Negativo | Rechazar intento de fusión automática de dos cuentas independientes. | RF-AUT-005, RN-ID-005 |
| CP-ISO-001 | Positivo | Una identidad con roles distintos obtiene solo capacidades de su contexto actual. | RF-AUT-006, RF-PER-004 |
| CN-ISO-001 | Negativo | Usuario de negocio A no puede leer registros de negocio B mediante API directa. | RNF-SEG-001, RN-SEG-002 |
| CN-ISO-002 | Negativo | Usuario de negocio A no puede insertar, modificar ni invocar una operación sobre negocio B. | RNF-SEG-001, RN-SEG-001 |
| CN-PER-001 | Negativo | Empleado autorizado en sucursal A no opera en sucursal B no autorizada. | RF-PER-003, RN-SEG-003 |
| CN-PER-002 | Negativo | Propietario no puede aprobar su propio negocio. | RF-ADM-005, RN-NEG-002 |
| CN-PER-003 | Negativo | Cliente no puede escribir directamente su saldo o movimientos. | RNF-SEG-003, RN-SAL-001 |

Nota EV-01-HF01: `CP-AUT-002` cubre la vinculación de correo preservando el UUID en la sesión actual. La recuperación en otro dispositivo requiere un mecanismo de autenticación posterior y queda pendiente para EV-04; no se declara como implementada.

### Negocios y programas

| ID | Tipo | Caso esperado | Trazabilidad |
|---|---|---|---|
| CP-NEG-001 | Positivo | Negocio rechazado subsana y reenvía su solicitud conservando auditoría. | RF-ADM-004, RN-NEG-003 |
| CP-NEG-002 | Positivo | Se aceptan exactamente las transiciones `PENDING -> ACTIVE/REJECTED`, `REJECTED -> PENDING`, `ACTIVE -> SUSPENDED/CLOSED` y `SUSPENDED -> ACTIVE/CLOSED`. | RN-NEG-007 |
| CN-NEG-003 | Negativo | Se rechaza cualquier transición no enumerada y cualquier salida desde `CLOSED`. | RN-NEG-007 |
| CP-NEG-003 | Positivo | Un superadministrador cierra definitivamente un negocio elegible y se conservan historial y auditoría. | RF-ADM-002, RN-NEG-008 |
| CN-NEG-004 | Negativo | Se rechaza el cierre por otro actor o si algún programa no está cerrado, existe saldo pendiente o hay canjes confirmados sin entregar. | RN-NEG-008 |
| CN-NEG-001 | Negativo | Negocio `PENDING`, `REJECTED` o `CLOSED` no opera. | RF-NEG-004, RN-NEG-006 |
| CN-NEG-002 | Negativo | Negocio `SUSPENDED` no acumula ni confirma canjes. | RN-NEG-006, INV-010 |
| CN-PRG-001 | Negativo | No activar segundo programa mientras exista uno activo o anterior sin cerrar. | RF-PRG-003, RF-PRG-006 |
| CP-PRG-001 | Positivo | Programa en liquidación permite canje válido. | RF-PRG-005, RN-PRG-005 |
| CN-PRG-002 | Negativo | Programa en liquidación rechaza acumulación. | RF-PRG-005, RN-PRG-005 |
| CN-PRG-003 | Negativo | Cierre ordinario se rechaza con saldos pendientes. | RF-PRG-006, RN-PRG-007 |
| CN-PRG-004 | Negativo | No existe una vía excepcional que elimine o modifique directamente saldos para forzar el cierre del programa. | RF-PRG-006, RN-PRG-007 |
| CP-PRG-002 | Positivo | Operación histórica conserva la versión de reglas aplicada tras un cambio prospectivo. | RF-PRG-004, RN-PRG-004 |

### Precisión, acumulación y saldo

| ID | Tipo | Caso esperado | Trazabilidad |
|---|---|---|---|
| CP-MON-001 | Positivo | Monto exactamente múltiplo de la base calcula puntos correctos. | RF-MOV-002, RN-ACU-001 |
| CP-MON-002 | Positivo | Monto con residuo aplica `floor` y no conserva el residuo. | RF-MOV-002, RF-MOV-003 |
| CP-MON-003 | Positivo | Valores decimales de PEN no sufren errores binarios de coma flotante. | RNF-DAT-001, RN-SAL-002 |
| CN-MON-001 | Negativo | Entradas monetarias fuera de la escala o rango aprobados son rechazadas; escala/rango aún por definir. | RNF-DAT-001 |
| CP-SEL-001 | Positivo | Una operación válida registrada por personal autorizado otorga exactamente un sello. | RF-MOV-004, RN-ACU-003 |
| CP-SEL-002 | Positivo | Una operación que alcanza el consumo mínimo opcional configurado otorga un sello. | RF-MOV-004, RN-ACU-003 |
| CN-SEL-001 | Negativo | Una operación por debajo del consumo mínimo configurado no otorga sello ni altera el saldo. | RF-MOV-004, RN-ACU-003 |
| CP-SEL-003 | Positivo | Una visita sin consumo otorga un sello cuando el programa la permite. | RF-MOV-004, RN-ACU-003 |
| CN-SEL-002 | Negativo | Una visita sin consumo no otorga sello cuando el programa no la permite. | RF-MOV-004, RN-ACU-003 |
| CP-SEL-004 | Positivo | Operaciones válidas independientes del mismo día pueden otorgar un sello cada una; no se aplica límite diario. | RN-ACU-004, RN-OPS-001 |
| CP-SEL-005 | Positivo | Una operación de sellos que cumple las reglas se registra sin validación automática de productos. | RN-ACU-004 |
| CN-SAL-001 | Negativo | Cualquier débito o reversión que deje saldo negativo es rechazado atómicamente. | RN-SAL-003, RN-REV-003 |
| CP-SAL-001 | Positivo | Saldo materializado coincide con el libro después de acumulación y canje. | RF-MOV-005, INV-002 |

### Idempotencia y concurrencia

| ID | Tipo | Caso esperado | Trazabilidad |
|---|---|---|---|
| CP-IDM-001 | Positivo | Repetir una acumulación con igual clave retorna el mismo resultado sin duplicar saldo. | RF-MOV-007, INV-006 |
| CN-IDM-001 | Negativo | Reutilizar una clave con contenido incompatible se rechaza según contrato pendiente. | RN-OPS-001 |
| CP-IDM-002 | Positivo | Reintentar confirmación de canje no duplica débito, stock ni movimiento. | RF-CAN-005, RN-OPS-001 |
| CC-CON-001 | Concurrencia | Dos canjes simultáneos contra saldo suficiente para uno producen una sola confirmación. | RN-CAN-003, RN-OPS-002 |
| CC-CON-002 | Concurrencia | Dos canjes simultáneos por la última unidad producen una sola confirmación y stock cero. | RN-CAN-003, INV-005 |
| CC-CON-003 | Concurrencia | Acumulación y canje simultáneos dejan libro y saldo consistentes según orden serializable definido. | RN-SAL-001, RN-OPS-002 |
| CC-CON-004 | Concurrencia | Dos reversiones simultáneas de la misma operación generan una sola reversión. | RN-REV-002, INV-003 |

### Recompensas, canjes y QR

| ID | Tipo | Caso esperado | Trazabilidad |
|---|---|---|---|
| CP-CAN-001 | Positivo | Solicitud pendiente no modifica saldo ni stock. | RF-CAN-002, RN-CAN-001 |
| CP-CAN-002 | Positivo | Confirmación válida deduce saldo y stock y crea movimiento en una transacción. | RF-CAN-004, RF-CAN-005 |
| CN-CAN-001 | Negativo | Confirmación rechaza saldo insuficiente, stock agotado, recompensa inactiva o condición incumplida sin efecto parcial. | RF-CAN-004, RN-CAN-002 |
| CN-CAN-002 | Negativo | Una solicitud pendiente queda inválida al cambiar costo, condiciones de canje, vigencia o al desactivar la recompensa. | RF-CAN-007, RN-CAN-005 |
| CP-CAN-003 | Positivo | Cambiar nombre, imagen, descripción informativa o stock no invalida una solicitud pendiente; el stock se revalida al confirmar. | RF-CAN-004, RF-CAN-007, RN-CAN-005 |
| CP-CAN-004 | Positivo | Los cambios posteriores de recompensa no alteran retroactivamente un canje ya confirmado. | RN-CAN-005 |
| CP-CAN-005 | Positivo | El paso de `CONFIRMED` a `DELIVERED` registra fecha y empleado responsable sin requerir fotografía ni firma. | RF-CAN-006, RN-CAN-006 |
| CP-QR-001 | Positivo | QR de canje vigente se consume una sola vez dentro de 60 segundos, según reloj servidor. | RF-CAN-003, RN-QR-003 |
| CN-QR-001 | Negativo | QR expirado, consumido, revocado o alterado no confirma un canje. | RN-QR-003, RN-QR-005 |
| CN-QR-002 | Negativo | QR de cliente no permite iniciar sesión, consultar cuenta ni autorizar canje. | RF-CLI-005, RN-QR-002 |
| CP-QR-002 | Positivo | Alternativa manual completa identificación/incorporación sin escaneo. | RF-CLI-006, RN-QR-004 |

### Reversiones y auditoría

| ID | Tipo | Caso esperado | Trazabilidad |
|---|---|---|---|
| CP-REV-001 | Positivo | Propietario autorizado revierte una operación una vez, con motivo y movimiento compensatorio. | RF-CAN-008, RN-REV-001 |
| CN-REV-001 | Negativo | Empleado, cliente o propietario de otro negocio no puede revertir. | RN-REV-001, RN-SEG-002 |
| CN-REV-002 | Negativo | Segunda reversión de la misma operación es rechazada. | RN-REV-002, INV-003 |
| CN-REV-003 | Negativo | La reversión ordinaria de un canje en estado `DELIVERED` es rechazada. | RF-CAN-009, RN-REV-004 |
| CN-REV-004 | Negativo | Reversión que produciría saldo negativo no deja cambios parciales. | RN-REV-003, RN-OPS-001 |
| CP-AUD-001 | Positivo | Operación original permanece inmutable y la corrección es trazable por separado. | RF-MOV-006, RN-AUD-002 |

### Reportes y PWA

| ID | Tipo | Caso esperado | Trazabilidad |
|---|---|---|---|
| CP-REP-001 | Positivo | Una compra válida clasifica activo; dos clasifican recurrente en el mismo periodo. | RF-REP-002, RF-REP-003 |
| CN-REP-001 | Negativo | Operaciones inválidas, canceladas o revertidas no se cuentan como compras válidas según definición pendiente. | RN-REP-001, RN-REP-002 |
| CP-PWA-001 | Positivo | Aplicación cumple criterios de instalación PWA en plataformas objetivo por definir. | RF-PWA-001 |
| CN-PWA-001 | Negativo | Sin conexión, una operación crítica no se presenta como confirmada ni se encola para confirmación automática. | RF-PWA-002, RN-OPS-003 |

## Criterios de aceptación de calidad antes del piloto

- Cero defectos conocidos que permitan inconsistencia de saldo o stock.
- Cero vulnerabilidades conocidas que rompan aislamiento multiempresa o privilegios críticos.
- Matriz RLS y permisos ejecutada para cada rol y entidad expuesta.
- Pruebas de idempotencia y concurrencia ejecutadas de forma repetible.
- Reconciliación de cuentas sin diferencias.
- Restauración desde respaldo ejecutada y documentada.
- Flujos críticos E2E aprobados en navegadores/dispositivos objetivo por definir.

“Cero” es un criterio de salida propuesto; no es evidencia actual. Los umbrales de cobertura, carga y navegadores soportados permanecen pendientes.

## Casos complementarios UX-05 (fuera del conteo histórico de 71)
| ID | Entrega | Criterio | Trazabilidad |
|---|---|---|---|
| UX-AC-001 | EV-01.1 | Registro/confirmación, negocio y reanudación sin ayuda ni duplicados; aprobación administrativa exclusiva; rechazo y subsanación comprensibles. | RF-AUT-001, RF-ADM-001–006 |
| UX-AC-002 | EV-01.1 | Preparación real de DRAFT y premio antes de aprobación; sin acceso ajeno, afiliación ni operaciones prematuras; activación válida con premio persistido. | RF-NEG-004, RF-CAN-001, RN-NEG-006 |
| UX-AC-003 | EV-01.1 | QR estable al recargar, imprimir y reabrir; revocación explícita, alternativa manual, rechazo de inactivos y afiliación idempotente. | RF-CLI-001/006, RN-QR-001/005 |
| UX-AC-004 | EV-02 | PIN visible solo al emitir y copiable con enlace; PIN incorrecto limitado, acceso revocado bloqueado, aislamiento entre negocios. | RF-AUT-001, RF-PER-001–004, RNF-SEG-005 |
| UX-AC-005 | EV-02 | Alta asistida entrega tarjeta a sesión propia del consumidor; no sella sin compra/visita válida; valida importe, excedentes y reintentos. | RF-CLI-001, RF-MOV-004–007 |
| UX-AC-006 | EV-03 | Canje separado de sellar; QR/manual de un uso y 60 s; saldo/stock se descuentan una vez; premio agotado explicado. | RF-CAN-002–005 |
| UX-AC-007 | EV-03 | Una sola acción para entrega actual; diferir permite atender otros; confirmar/reintentar entrega no debita y registra actor/fecha. | RF-CAN-006, RN-OPS-001/002 |
| UX-AC-008 | EV-03 | Reversión por propietario con motivo, una vez, movimiento compensatorio; rechazar empleado y canje entregado. | RF-CAN-008/009 |
| UX-AC-009 | EV-04 | Instalar/guardar tarjeta y recuperar invitado vinculado en otro dispositivo con mismo UUID/beneficios; indicadores por cliente, periodo y compras válidas. | RF-AUT-003/004, RF-PWA-001, RF-REP-001–004 |

### Evidencia EV-01.1 Bloque 1 — 2026-12-03

- UX-AC-002 y la porción backend de UX-AC-003: cubiertas por `003_ev01_1_commercial_backend_test.sql` y `ev01-concurrency-check.mjs` sobre Supabase local aislado.
- Cobertura ejecutada: preparación PENDING sin operación, aprobación exclusiva, activación en ambos órdenes y concurrente, recompensa/stock válidos e inválidos, costo/reglas protegidos, aislamiento, QR estable/legacy/revocación, código manual bcrypt, afiliación idempotente y límite de intentos conservado.
- La comprobación visual/mobile/desktop y autonomía no aplica al Bloque 1 porque no modifica frontend; permanece pendiente para el bloque correspondiente.
| UX-AC-010 | EV-05 | Personas nuevas realizan 100% de tareas críticas sin ayuda; registrar resultado, tiempos, errores y necesidad de asistencia; medir objetivos UX-05 por separado. | RNF-UX-001, RF-PWA-004 |

Evidencia prototipo: UX-02 25% de autonomía (2/8); UX-03/04 valoración cualitativa; UX-05 10/10 pruebas manuales funcionales reportadas, no equivalen a autonomía. Los 71 casos originales se conservan, incluidos los de alcance diferido. Los criterios de EV-01.1 tienen evidencia posterior descrita abajo; autonomía y criterios de entregas futuras siguen pendientes.

## Evidencia final EV-01.1 — 2026-12-05

Run #21 (47568174100) y run #22 (47568544945) exitosos: 247 pgTAP (incluidas 24 de F-03), 46 concurrencia y 13 guard local, total 306/306. PR #7 integrado en 645116f8499ee8cb56756a161293af3ae52e879e. Run #22 verificó remoto 6/7 antes, dry-run y aplicación exclusivamente de 20261205205025_fix_replenishment_recovery.sql, 7/7 después; publicación https://bb8e6aad.fidelizacion-dev.pages.dev. Responsable aprobó F-03 10/10 tras simular red offline y recuperar solicitud. Total 147/147 comprobaciones manuales reportadas: 119 en nueve pruebas numeradas, 18 UX-08 y 10 F-03. No equivale a evidencia independiente de todos los pasos ni medición de autonomía.

| Prueba manual | Comprobaciones reportadas |
|---|---:|
| 01 Inicio comercial | 9/9 |
| 02 Registro de cuenta | 8/8 |
| 03 Registro del negocio | 8/8 |
| 04 Preparación de tarjeta UX-06 | 17/17 |
| 05 Revisión y activación | 12/12 |
| 06 Invitaciones UX-07 | 18/18 |
| 07 Afiliación del cliente | 15/15 |
| Complemento UX-08 | 18/18 |
| 08 Inventario/reposición | 14/14 |
| 09 Seguridad/regresiones | 18/18 |
| Complemento F-03 | 10/10 |
| Total | 147/147 |

Evidencia automatizada: `supabase/tests/001–005` (cinco archivos, 247 aserciones), `scripts/ev01-concurrency-check.mjs` (46), guard local (13). La prueba 005 acredita recuperación histórica, autorización, cambio de estado y ausencia de duplicación. La prueba manual F-03 acredita según reporte fallo de envío offline y reintento; no reproduce pérdida de respuesta después de commit. UX-AC-001–003: funcionalidad aceptada dentro del alcance reportado, no autonomía. UX-AC-004–010 pendientes de sus entregas.

Pendientes antes del piloto: pérdida de respuesta posterior a commit reproducida en navegador (replay cubierto en SQL), coordinación de nuevas solicitudes entre pestañas, recuperación tras borrar almacenamiento, resolución de solicitudes inciertas sin abandono automático, medición de autonomía con personas nuevas, CAPTCHA/SMTP, revisión legal, respaldo/restauración, seguridad integral y estrategia premerge. Advertencias de scripts esbuild/workerd, node-domexception y bundle quedan registradas; no aprobar scripts automáticamente. Cierre de EV-01.1 limitado a desarrollo; no autoriza piloto, datos reales ni inicio de EV-02.

## Evidencia UX09C — 2026-12-07
Ver [UX09C_VALIDATION.md](UX09C_VALIDATION.md): 260 comprobaciones manuales reportadas (11 grupos) y 20 criterios de aceptación P11; total 280/280. CI main #38 275 pgTAP y 46 concurrencia, 8/8 migraciones. P08A verifica mejoras de invitación y escáner; P09 44 criterios básicos responsive/accesibilidad; P10 31 regresiones propietario. Pruebas específicas multiempresa, paginación >3 tarjetas, pérdida de respuesta postcommit y mediciones de rendimiento/autonomía siguen pendientes. Los criterios P11 no se contabilizan como pruebas automatizadas. No equivale a cierre de casos UX-AC-004–010 ni autorización de piloto.
