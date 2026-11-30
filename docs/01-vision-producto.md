# Visión del producto

## Propósito

`fidelizacion-app` será una plataforma SaaS multiempresa para que pequeños y medianos negocios de Perú administren programas de fidelización sencillos, y para que sus clientes acumulen y canjeen beneficios desde una experiencia web móvil.

El MVP busca validar el problema, la facilidad operativa y la disposición de pago con negocios reales. El piloto será gratuito y la activación de cada negocio será manual. Una futura suscripción por negocio queda fuera de la implementación inicial.

## Mercado y contexto inicial

- Mercado: Perú.
- Rubros iniciales: pizzerías, barberías, peluquerías, LAN centers, cafeterías y otros establecimientos.
- Moneda inicial: PEN.
- Canal: aplicación web responsive e instalable como PWA.
- Operación crítica: exclusivamente en línea.

## Actores y resultados esperados

| Actor | Resultado esperado |
|---|---|
| Superadministrador SaaS | Revisar, aprobar, rechazar, suspender y administrar negocios. |
| Propietario | Configurar negocio, sucursales, personal, programa, recompensas, estadísticas y reversiones autorizadas. |
| Empleado | Identificar clientes y registrar operaciones en sucursales autorizadas. |
| Cliente | Incorporarse, consultar su tarjeta e historial y solicitar canjes. |

Una misma identidad puede participar en varios negocios y tener roles diferentes según el contexto.

## Principios del MVP

1. **Integridad antes que conveniencia:** saldos, stock y movimientos deben ser consistentes y auditables.
2. **Aislamiento multiempresa:** ningún negocio puede acceder a información u operaciones de otro.
3. **Baja fricción:** se permiten clientes invitados sin datos personales obligatorios.
4. **Seguridad en servidor:** el frontend no constituye una frontera de confianza.
5. **Evolución controlada:** reglas versionadas, dependencias incrementales y decisiones registradas.
6. **Alcance mínimo:** no incorporar infraestructura o funcionalidades que no sean necesarias para validar el MVP.

## Alcance funcional

- Autenticación e identidades anónimas o permanentes.
- Administración SaaS de negocios.
- Negocios, sucursales, personal y permisos.
- Inscripciones de clientes por negocio.
- Un programa activo por negocio, de puntos o sellos, con múltiples recompensas.
- Acumulaciones, canjes y reversiones compensatorias.
- Reportes básicos de actividad y recurrencia.
- Experiencia móvil y PWA.

## Fuera de alcance

Aplicaciones nativas, pagos automáticos de suscripciones, integración POS, Yape/Plin, facturación electrónica, marketplace, geolocalización, campañas WhatsApp/SMS, notificaciones push, cashback, referidos, inteligencia artificial, transferencias de puntos, programas simultáneos, vencimiento automático, operaciones offline, fusión de cuentas, contabilidad e inventario comercial.

## Criterios de éxito propuestos

- Piloto con tres negocios durante 30 días.
- Meta de 30 clientes inscritos por negocio.
- Registro de una compra en menos de 15 segundos.
- Cero inconsistencias de saldo y cero incidentes críticos de seguridad.
- Evidencia sobre la intención de continuar y pagar una suscripción.

Estas cifras son metas propuestas para validación, no resultados obtenidos ni compromisos contractuales. El consumo registrado en la plataforma no equivale necesariamente a la facturación total del negocio.
