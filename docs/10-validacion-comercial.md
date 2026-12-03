# Plan de validación comercial

## Hipótesis a validar

1. Los negocios objetivo perciben valor en un tarjeta digital simple de sellos.
2. Propietarios y empleados pueden registrar una compra con baja fricción durante la atención.
3. Los clientes aceptan incorporarse y consultar beneficios desde una PWA, incluso como invitados.
4. Los negocios desean continuar después del piloto y existe disposición a pagar una suscripción futura.

Estas son hipótesis, no hechos demostrados.

## Diseño propuesto del piloto

| Elemento | Propuesta |
|---|---|
| Participantes | Un negocio inicial; ampliar a más negocios (referencia histórica: tres) después de validar autonomía. |
| Duración | Primera validación autónoma de 7 días; 30 días es referencia histórica para una ampliación. |
| Activación | Manual y gratuita durante el piloto. |
| Meta de adopción | 30 clientes inscritos por negocio. |
| Meta operativa | Registrar una compra en menos de 15 segundos. |
| Integridad y seguridad | Cero inconsistencias de saldo y cero incidentes críticos de seguridad. |
| Resultado comercial | Evaluar intención de continuar y disposición a pagar. |

Las metas son propuestas y no deben publicarse como resultados obtenidos.

## Definiciones de métricas

| ID | Métrica | Definición |
|---|---|---|
| VC-MET-001 | Cliente inscrito | Inscripción válida de una identidad en el negocio. La deduplicación dentro del negocio deberá seguir el modelo aprobado. |
| VC-MET-002 | Cliente activo | Cliente con al menos una compra válida durante el periodo. |
| VC-MET-003 | Cliente recurrente | Cliente con dos o más compras válidas durante el periodo. |
| VC-MET-004 | Tiempo de registro | Tiempo del flujo operativo de registro de compra; puntos exactos de inicio/fin pendientes de definir. |
| VC-MET-005 | Inconsistencia de saldo | Diferencia no explicada entre saldo materializado y movimientos válidos. |
| VC-MET-006 | Incidente crítico de seguridad | Criterio de severidad pendiente; debe incluir al menos ruptura de aislamiento, acceso privilegiado indebido o alteración no autorizada de saldo. |
| VC-MET-007 | Intención de continuidad | Respuesta cualitativa/cuantitativa del responsable al cierre, instrumento pendiente. |
| VC-MET-008 | Disposición a pagar | Declaración obtenida mediante entrevista u oferta de precio; no equivale a ingreso confirmado. |

El consumo registrado es solo el consumo capturado por la herramienta y no representa necesariamente la facturación total del negocio.

## Evidencia a recopilar

- Negocios activados y días efectivamente operativos.
- Inscripciones, clientes activos y recurrentes por negocio y periodo.
- Compras válidas, acumulaciones, solicitudes y canjes confirmados.
- Tiempos de registro observados sin almacenar datos personales innecesarios.
- Errores, reintentos, inconsistencias, incidentes y solicitudes de soporte.
- Entrevistas de inicio y cierre con propietarios/empleados.
- Motivos para continuar, abandonar o pagar, incluyendo objeciones.

La instrumentación debe aprobarse con criterios de privacidad, acceso y retención antes de recolectar datos reales.

## Criterios de evaluación

- Comparar resultados reales por negocio con las metas propuestas, mostrando numerador, denominador y periodo.
- Separar métricas de producto, operación, seguridad y opinión comercial.
- Documentar negocios/días no operativos para evitar interpretaciones engañosas.
- No extrapolar tres negocios al mercado completo.
- No tratar intención declarada como pago efectivo.
- Registrar evidencia contraria a las hipótesis y no solo resultados favorables.

## Condiciones previas al piloto

1. Pruebas críticas y aislamiento multiempresa aprobados.
2. Respaldo y restauración probados.
3. Revisión de privacidad, términos y condiciones legales completada.
4. Procedimientos de soporte, suspensión y respuesta a incidentes definidos.
5. Consentimientos e información al usuario aprobados cuando correspondan.
6. Definiciones pendientes de métricas e instrumentos de entrevistas cerradas.

## Fuera de la validación inicial

No se validarán pagos automáticos, integraciones POS o financieras, campañas, notificaciones push, marketplace, geolocalización ni otras funcionalidades excluidas del MVP. La suscripción futura se evaluará comercialmente sin implementar cobro automático.

## Validación de autonomía y piloto escalonado (UX-05)
- Resultados observados: UX-02 2/8 tareas sin ayuda (25%); UX-03 y UX-04 aceptación cualitativa; UX-05 10/10 pruebas funcionales, no una nueva medición de autonomía.
- Antes de piloto con datos reales, persona nueva debe entender la propuesta, crear cuenta y negocio, preparar tarjeta, invitar personal/cliente, sellar, canjear, entregar, reponer y revisar stock sin ayuda del desarrollador (100% de tareas críticas). Separar aprobación administrativa, medir inicio/fin, registrar asistencia, abandonos y errores; probar móvil real.
- Objetivos UX propuestos: configuración <1 min, incorporación <15 s, sello <5 s, canje <15 s, entrega una acción. Conservar objetivo de piloto para ≥95% de operaciones rutinarias online <15 s de identificación a confirmación, incluir fallos; objetivos no medidos.
- Primer negocio: 7 días autónomos, al menos 10 operaciones sin intervención y un canje real; cero críticos abiertos o divergencias. Contención inmediata de críticos, recuperación objetivo <24 h; respaldo externo cifrado diario y restauración comprobada antes de datos reales. Evaluar continuidad y ampliar solo con evidencia.
- Inactividad de 14 días se calcula sobre última compra válida individual y periodo definido, no historial global. Invitados no necesariamente tienen datos de contacto; no prometer contacto, campañas ni notificaciones. Definición exacta de periodo/consulta pendiente en EV-04.
