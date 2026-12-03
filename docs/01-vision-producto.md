# Visión del producto

## Propósito

`fidelizacion-app` será una tarjeta digital de sellos para pequeños y medianos negocios de Perú: ayuda a premiar a quienes regresan y a sustituir las tarjetas físicas. La arquitectura SaaS multiempresa queda detrás de experiencias simples de cliente, caja y propietario. La [línea base UX-05](UX05_BASELINE.md) define el recorrido comercial.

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
| Propietario | Registrar negocio, preparar tarjeta, atender clientes, invitar personal, reponer premios y revisar actividad; correcciones autorizadas sin soporte del desarrollador. |
| Empleado | Acceder con enlace/PIN, identificar o incorporar clientes, sellar, canjear y registrar entregas en el contexto autorizado. |
| Cliente | Incorporarse sin registro obligatorio, ver tarjeta, saldo, premio y autorización de canje; proteger opcionalmente sus beneficios. |

Una misma identidad puede participar en varios negocios y tener roles diferentes según el contexto.

## Principios del MVP

1. **Integridad antes que conveniencia:** saldos, stock y movimientos deben ser consistentes y auditables.
2. **Aislamiento multiempresa:** ningún negocio puede acceder a información u operaciones de otro.
3. **Baja fricción:** se permiten clientes invitados sin datos personales obligatorios.
4. **Seguridad en servidor:** el frontend no constituye una frontera de confianza.
5. **Evolución controlada:** reglas versionadas, dependencias incrementales y decisiones registradas.
6. **Alcance mínimo:** no incorporar infraestructura o funcionalidades que no sean necesarias para validar el MVP.
7. **Autonomía:** tareas críticas comprensibles sin ayuda del desarrollador, mediante navegación y lenguaje comercial claros.

## Alcance funcional

- Autenticación e identidades anónimas o permanentes.
- Administración SaaS de negocios.
- Negocio con sucursal principal automática, personal con acceso individual simple y permisos de servidor.
- Inscripciones de clientes por negocio.
- Un programa activo de sellos por negocio; una recompensa inicial y catálogo múltiple en EV-03, con saldo compartido.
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

## Alcance comercial actualizado (CD-01)
Puntos, gestión visible de múltiples sucursales, permisos granulares, liquidación/cierre avanzados, Wallet, directorio y reportes avanzados se difieren. La arquitectura objetivo conserva sus restricciones. Los objetivos UX y el piloto escalonado se detallan en [UX-05](UX05_BASELINE.md) y [validación comercial](10-validacion-comercial.md).
