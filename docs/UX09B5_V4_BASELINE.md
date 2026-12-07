# FIDELIA V4 — Línea base aprobada (2026-12-06)
El propietario del proyecto aprobó el flujo y funcionamiento de la maqueta V4. Sustituye al prototipo anterior como referencia de experiencia; no sustituye las reglas de seguridad ni los contratos existentes. Base de implementación: main 5708c32e422a0b847cf3838a025c07a31a2d6c4a.

## Artefacto
Archivo esperado: docs/prototypes/FIDELIA_Prototipo_V4.html
Tamaño original: 146174 bytes. SHA-256: 738ef917d5f70dff40940d7b6a95279e4acd8a48203b0ce40efc80315f06f58a.
El HTML aprobado se incorporó byte a byte al repositorio. Blob Git verificado: `82e3d7bc3d056e66d22667a46ca133da13a5edf9`. Se conserva el prototipo anterior como histórico. Integración en main sujeta a autorización expresa.

## Experiencia aprobada
- Propietario: Inicio (atender e invitar), Tarjeta (configuración por etapas, vista previa, selección directa de meta y premios), Actividad (resumen, clientes, movimientos), Negocio (datos, equipo, locales y plan); perfil separado.
- Inicio adaptable: revisión pendiente, negocio activo sin clientes, operación habitual, alertas accionables únicamente cuando correspondan.
- Formularios cortos en diálogos/hojas inferiores, largos por pasos, listas paginadas según altura disponible. Evitar crecimiento vertical y duplicación. Mantener accesibilidad con teclado, texto ampliado y scroll interno cuando sea indispensable.
- Cliente: afiliación sin datos obligatorios, saldo único por negocio, QR/código directo, múltiples recompensas, recuperación opcional.
- Empleado: acceso administrado sin correo obligatorio, activación de un solo uso, PIN personal exclusivamente en dispositivo autorizado; permisos, local, revocación y recuperación por propietario. Caja compartida sujeta a diseño de sesión segura.
- Administrador: aprobación y estados, planes y soporte; auditoría, separación de privilegios.
- No copiar datos, credenciales, métricas ni simulaciones del HTML a producción. Sin tarifa comercial definitiva.

## Secuencia propuesta (cada bloque requiere pruebas y aceptación)
1. UX-09B.5: navegación propietario, inicio contextual, tarjeta/primera configuración y diálogos con RPC existentes. Preservar recuperación, reglas bloqueadas, QR real, reposición, compra idempotente; no fingir capacidades pendientes. Categoría/color y otros datos no persistidos necesitan contrato explícito antes de ofrecer guardado real.
2. UX-09C: cliente, billetera, QR, progreso y afiliación; preservar identidad invitada y protección de acceso.
3. EV-02B: diseño técnico de identidad de empleado, activación, PIN, dispositivos, límites de intentos, revocación, autorización por negocio/local y auditoría; validar modelo antes de migrar. Extender identify_stamp_customer y award_stamp sin debilitar RLS ni idempotencia.
4. EV-03: múltiples recompensas, inventario, canje/reserva/entrega, transacciones atómicas y pruebas de concurrencia.
5. EV-04: actividad real, clientes, movimientos, administración de locales/planes/soporte, recuperación y PWA según alcance. Definir recurrencia y periodos, no atribuir ventas al producto.
6. EV-05: regresión completa, aislamiento, reconciliación, respaldos, legal, accesibilidad, pruebas autónomas y piloto autorizado.

## Criterios de aceptación
Comparación con V4 en 320x640, 360x640, 390x844 y escritorio; sin desbordamiento horizontal, acciones principales visibles, foco y retorno correctos, diálogos sin expansión de página. Medir rendimiento en condiciones documentadas y dispositivo económico; no afirmar resultados reales a partir del HTML. Movimientos en pantallas bajas tiene desplazamiento pendiente de optimización según pruebas previas de maqueta. 
CI de rama y revisión de diferencias; pruebas manuales en Cloudflare tras integración expresamente autorizada. No merge automático, no migraciones ni despliegue en esta consolidación. P05 visual de UX09B se sustituye por nueva validación; P06–P12 pendientes se incorporan a regresión. La aprobación V4 no equivale a aprobación de backend ni de piloto.

## B.5.4 — Actividad y Negocio
- Actividad: navegación por URL entre Resumen, Clientes y Movimientos; estados explícitos de indisponibilidad, sin métricas ni registros simulados. Contratos reales diferidos a EV-04.
- Negocio: cuadrícula 2x2 y vistas independientes. Mis datos y Mis locales consultan el BusinessSetup existente, incluyendo estado real; edición, equipo y plan se difieren. No se presenta un plan activo ni un precio sin datos del servidor. Los accesos pendientes explican la indisponibilidad, no ejecutan operaciones. La lista de locales tiene desplazamiento interno acotado cuando es extensa.
- No se cambian migraciones, RLS, RPC ni dependencias. Validación de compilación y navegador pendiente.

## B.5.5 — Perfil y ajustes responsive
- Perfil personal compacto con accesos a negocios, tarjetas y ayuda independiente. Conserva advertencia de invitado, acceso administrativo condicionado, contexto de usuario y autenticación real. Confirmación de cierre de sesión para todos; retorno al negocio validado contra membresías OWNER del contexto, no URL arbitraria. Recuperación/cambio de contraseña diferidos a EV-04.
- Reduce espacios del panel y navegación, conserva áreas táctiles, permite ancho inferior a 320px sin forzar mínimo global, mantiene zoom y scroll accesible. Sin afirmación de equivalencia visual hasta prueba en navegador.
- CI de rama pendiente; no merge sin autorización expresa.
