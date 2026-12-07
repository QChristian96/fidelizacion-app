# UX09C — Adaptación cliente V4
## C.1 Auditoría
Base: UX09B.5 aceptada. V4 oficial docs/prototypes/FIDELIA_Prototipo_V4.html. Contexto devuelve afiliaciones y premio singular, get_my_stamp_card saldo y códigos. No expone condiciones de compra ni estado comercial en el resumen cliente; no simular. Vista previa de invitación, recuperación, múltiples recompensas e historial requieren contratos adicionales. Preservar afiliación automática vigente.
## C.2 Navegación
Tarjetas y Actividad para sesión anónima y rutas cliente autenticadas; perfil independiente con modo cliente explícito, acceso a negocios propios conservado para cuentas permanentes con membresía OWNER. Ruta /actividad explica indisponibilidad de historial, sin datos ficticios. No cambia autorización del servidor ni cierre de sesión. Validación CI y navegador pendiente.

## C.3 Billetera compacta
Filas por negocio con saldo real obtenido mediante get_my_stamp_card, comprobación de enrollment_id y saldo válido. Paginación de tres tarjetas, máximo tres consultas de saldo por carga de página (sin prefetch global), actualización explícita y al recuperar visibilidad. Sin generar imágenes QR ni persistir códigos en la billetera; acceso directo a código se incorpora en C.5. Error explícito, nunca sustituir saldo desconocido por cero. Premio agotado y meta alcanzada sin prometer canje. Preserva detalle previo y aviso invitado. La consulta de contexto aún devuelve todas las afiliaciones; paginación de servidor y estado comercial requieren contrato posterior. CI pendiente.
