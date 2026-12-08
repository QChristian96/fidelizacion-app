# UX-05 — Línea base comercial y funcional

Fecha de consolidación: 2026-12-03. Referencia aprobada funcionalmente por el responsable del producto: [prototipo UX-05](prototypes/fideliza-ux05.html). El HTML es una simulación local de UX, no código de producción ni fuente de contratos de seguridad.

## Visión

Una tarjeta digital que no se pierde mientras se conserva o protege la identidad, permite premiar compras recurrentes y ayuda al dueño a comprender quién vuelve. La complejidad multiempresa permanece en el backend. Tres experiencias comerciales (propietario, caja, cliente) y una consola administrativa separada. Mobile-first, adaptación a escritorio, lenguaje cotidiano, accesibilidad, una intención principal por pantalla. No exigir capacitación del desarrollador para las tareas críticas.

## Recorrido inicial del propietario — EV-01.1

1. Inicio comercial: explicar el beneficio, ejemplo de tarjeta, crear cuenta o iniciar sesión.
2. Cuenta permanente: correo y contraseña, confirmación de correo real; distinguir registro, confirmación y sesión. Reanudar sin duplicar el negocio.
3. Negocio: nombre, dirección, distrito y RUC opcional; validación en servidor, advertencias de duplicados al administrador; crear sucursal principal automáticamente, sin mostrar gestión de sucursales.
4. Solicitud: estado comprensible; solo administrador de plataforma puede aprobar/rechazar. Si se rechaza, mostrar motivo y permitir subsanación/reenvío.
5. Preparar tarjeta aun con solicitud pendiente: borrador real de programa STAMPS y primera recompensa. Preguntas sencillas: qué regalar, cuántos sellos, cuántos premios disponibles; compra mínima y opción de visita sin consumo según reglas de EV-01, con textos claros. No habilitar operaciones antes de aprobación.
6. Activación simplificada al satisfacer todos los requisitos: negocio aprobado, sucursal activa, programa configurado y recompensa real persistida. La aprobación del negocio permanece manual; el diseño transaccional de la activación del programa debe resolverse en EV-01.1.
7. Panel: premio y unidades disponibles destacados; invitar clientes (QR estable), atención directa por propietario, personal y actividad. Mostrar solamente acciones realmente disponibles en cada entrega; no simular sellos o canjes antes de EV-02/03.

## Cliente — EV-01.1 / EV-02 / EV-03 / EV-04

- El QR estable e imprimible del negocio permite afiliación anónima idempotente sin formularios obligatorios. Volver a abrir o escanear no duplica identidad ni afiliación si se conserva sesión. Rotación/revocación expresa, no cada visita al panel. Mantener alternativa manual y controles antiabuso.
- Tarjeta del negocio al afiliarse, no pantalla de información técnica de Auth. Ocultar roles, estado interno y referencias a etapas. No prometer saldo/recompensa operativos hasta existir backend correspondiente.
- EV-02: saldo entero real, progreso, identificación QR sin autorización y código manual de seis dígitos impredecible, con unicidad contextual y límites de intentos. Una tarjeta/saldo por negocio y programa; excedentes visibles. Una compra válida otorga un sello, no uno por cada múltiplo de importe.
- EV-03: elegir premio disponible (varias recompensas sobre el mismo saldo); si está agotado, explicar que se puede preguntar en caja, sin prometer reposición ni notificaciones. Solicitar canje mediante autorización opaca de un solo uso por 60 segundos (reloj servidor), QR y alternativa manual; ver premio pendiente de recibir y estado de entrega.
- EV-04: guardar en pantalla de inicio como PWA; protección opcional mediante cuenta vinculada; comprobar recuperación en otro dispositivo preservando UUID, afiliación y beneficios antes del piloto. Advertir que perder una sesión invitada sin mecanismo de recuperación puede significar perder el acceso a la tarjeta. No forzar correo al afiliarse.

## Caja — EV-02 / EV-03

- El dueño puede atender directamente. Empleado individual mediante enlace y PIN de seis dígitos, sin correo obligatorio. El PIN se muestra solo al generar/regenerar, con copiar PIN/enlace; guardar verificador seguro, no PIN recuperable. Sesión autenticada, expiración, revocación, validación de contexto y límites de intentos en servidor; mecanismo técnico y umbrales pendientes.
- Identificar cliente por cámara o código manual; respuesta genérica ante código inexistente/inválido. Nuevo cliente: facilitar entrega/recepción de tarjeta en el dispositivo del consumidor con consentimiento e identidad propia. No crear tarjeta que quede ligada a la sesión de caja. Afiliación asistida no sella automáticamente ni inventa el importe; registrar compra real y validar mínimo antes de otorgar sello.
- Separar visualmente nueva compra y canje. Limpiar formulario tras atender; confirmación breve; evitar doble toque y duplicidad real mediante idempotencia. Escanear QR de canje debe abrir directamente su pantalla exclusiva.
- Canje: el consumidor autoriza, caja confirma; revalidar permiso, tenant, programa, recompensa/versión, token, vigencia, saldo y stock. Solicitud pendiente no reserva saldo/stock. Descontar saldo y stock, consumir token y escribir movimiento en una transacción.
- Entrega: mostrar una sola acción «Ya lo entregué» para el canje actual. «Entregar más tarde» vuelve a caja y permite otras atenciones; lista de premios pendientes accesible sin duplicar la acción actual. Confirmar entrega cambia estado y registra actor/fecha, no vuelve a descontar. Reintentos/concurrencia sin duplicación.
- Correcciones: solo propietario autorizado con motivo, movimiento compensatorio e historial inmutable; canje ordinariamente reversible solo desde CONFIRMED antes de DELIVERED. No SQL manual ni saldos negativos. Conservar la invalidación de solicitudes pendientes ante cambios críticos.

## Recompensas y reglas protegidas

Una recompensa inicial real (nombre, costo entero positivo en sellos, stock entero no negativo). EV-03 permite agregar más sobre el mismo programa y saldo; cada una con su costo e inventario. No confundir meta/costo de recompensa con reglas de acumulación: modalidad, mínimo, visitas sin consumo y reemplazo del programa quedan bloqueados desde primera afiliación o acumulación (lo que ocurra primero). UX-05 también bloquea la meta de su recompensa inicial tras afiliación. El contrato exacto de edición de costos en el catálogo múltiple y protección de expectativas adquiridas debe cerrarse antes de EV-03, sin contradecir las reglas de invalidación ni cambiar beneficios retroactivamente. La visualización del stock en caja/dueño no sustituye la comprobación transaccional del servidor.

## Clasificación de alcance

| Entrega | Alcance vigente |
|---|---|
| EV-01 (histórica, completada) | Auth, solicitud/aprobación, programa mínimo, QR rotatorio, afiliación, RLS/RPC; no saldos ni recompensas. |
| EV-01.1 | Adaptación comercial, borrador preaprobación, persistencia mínima de primera recompensa y stock, activación condicionada, QR estable, afiliación simplificada. |
| EV-02 | Acceso individual de caja, afiliación asistida, identificación, saldo/ledger y acumulación real. |
| EV-03 | Catálogo múltiple, stock/canjes/entregas, reversión auditada. |
| EV-04 | Indicadores comerciales por cliente y periodo, PWA y recuperación; evaluar offline, no asumir su implementación. |
| EV-05 | Seguridad integral, respaldo/restauración, reconciliación, legal y usabilidad autónoma previa al piloto. |

Diferido: puntos y sus cálculos, gestión visible de múltiples sucursales y permisos granulares, liquidación y cierre avanzados, Wallet nativo, reportes avanzados, marketing y directorio público. Conservar modelo objetivo, restricciones e IDs históricos; online-only para transacciones hasta aprobación específica de una estrategia offline. No añadir módulos por el solo hecho de estar diseñados.

## Evidencia y aceptación

- EV-01: 12/12 pruebas manuales reportadas por el responsable; la confirmación de correo no tuvo evidencia independiente de cada paso y la última prueba de aislamiento fue reportada globalmente. Pipeline run 46781966652, commit b30bed5, exitoso en verify/database/migrations/deploy; 83 pgTAP + 24 concurrencia + 13 guard reportados previamente. No equivalen a prueba integral de producción.
- UX-02: 2/8 tareas sin ayuda (25%), 6 con ayuda.
- UX-03 y UX-04: aceptación cualitativa del responsable, no nueva medición de autonomía.
- UX-05: 10/10 comprobaciones manuales reportadas: crear empleado/copiar PIN, copiar enlace, completar tarjeta, sello excedente, canje exclusivo, única acción de entrega, diferir entrega, atender a otro cliente, entregar posteriormente y descuento único de stock.
- El prototipo solo simula autenticación, aprobación, QR, persistencia compartida y operaciones en un navegador; no prueba cámara, sincronización entre teléfonos, seguridad ni transaccionalidad del servidor. No tratar PIN ni datos ficticios como credenciales reales.
- Objetivos propuestos, pendientes de medición: configurar recompensa <1 min; incorporación <15 s; sello <5 s; canje <15 s; confirmar entrega una acción. Antes del piloto, 100% de tareas críticas sin ayuda del desarrollador con personas nuevas. Documentar tiempos, dudas, errores, abandonos y ayuda recibida, separando intervención administrativa obligatoria. No confundir pruebas funcionales 10/10 con autonomía 100%.

## Decisiones técnicas no cerradas

El QR estable/legacy, la activación atómica, los negocios EV-01 sin premio y el costo de la recompensa inicial quedaron resueltos para el Bloque 1 en [contratos EV-01.1](EV01_1_CONTRACTS.md). Siguen pendientes acceso PIN/sesión, recepción de tarjeta, política de costos del catálogo múltiple EV-03, CAPTCHA/SMTP, recuperación, métricas y estrategia preintegración. Ninguna decisión de UX autoriza relajar RLS, permisos, auditoría ni protección del saldo.

## UX-06 y UX-07 — Criterios visuales complementarios
UX-06 fue aceptado por el responsable en prueba manual 04 (17/17 reportadas, run #16 publicado). Priorizar formularios de una pantalla cuando sea viable, controles táctiles legibles, iconos con texto breve, navegación móvil compacta, detalles bajo demanda, zoom manual permitido y acciones frecuentes visibles. UX-07 aprobado como corrección de prueba 06: confirmaciones propias de la aplicación, invitación centrada en QR, imprimir/descargar/compartir/copiar, gestión de acceso separada y código manual de incorporación recuperable para nuevas emisiones sin modificar autenticación de empleados ni canjes. UX-07 aceptado en manual 06 (18/18 reportadas), publicado run #18; ver contrato EV01_1_CONTRACTS.md.

## UX-08 — Cliente
Aprobado tras manual 07 (15/15 reportadas, móvil independiente). Tarjeta y lista compactas con premio/meta reales, sin sellos/saldo ficticios, cuenta con lenguaje cotidiano y ayuda contextual; advertencia visible de sesión invitada y confirmación propia para cerrar sesión. Formulario de vinculación preservado pero no montado hasta recuperación efectiva en EV-04. Conservar acceso de propietario/admin y navegación móvil sin cubrir contenido final. No adelantar acumulación, identificación de caja, historial ni canje. Run #19 y #20 exitosos, UX-08 aceptado 18/18 reportadas; manual 08 y 09 aprobadas. Cierre técnico publicado por PR #7/run #22, F-03 10/10 reportadas; 147 comprobaciones manuales acumuladas. Autonomía y objetivos temporales pendientes de medir antes del piloto. EV-01.1 cerrada para desarrollo.

## Ajuste EV02B aprobado (2026-12-07)
En sustitución de la emisión de PIN por propietario: este comparte invitación individual y empleado crea su PIN en activación. Local principal por defecto, rol operativo fijo, restablecimiento/revocación por propietario, identidad dedicada y controles de sesión internos; sin módulo de dispositivos ni caja compartida. Ver [plan simplificado](EV02B_SIMPLIFIED_PLAN.md); mecanismo técnico aún pendiente de validación.

## EV03 — Reglas aprobadas
Ver [contrato EV03](EV03_IMPLEMENTATION_PLAN.md). Autorización explícita de cliente de 60 segundos prevalece sobre simulación de identificación ordinaria V4; costo protegido desde primera afiliación, saldo compartido, entrega diferida y reversión OWNER antes de entrega.