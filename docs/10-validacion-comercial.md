# Plan de validación comercial

## Hipótesis a validar

1. Los negocios objetivo perciben valor en un programa digital simple de puntos o sellos.
2. Propietarios y empleados pueden registrar una compra con baja fricción durante la atención.
3. Los clientes aceptan incorporarse y consultar beneficios desde una PWA, incluso como invitados.
4. Los negocios desean continuar después del piloto y existe disposición a pagar una suscripción futura.

Estas son hipótesis, no hechos demostrados.

## Diseño propuesto del piloto

| Elemento | Propuesta |
|---|---|
| Participantes | Tres negocios reales de rubros objetivo. |
| Duración | 30 días. |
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
