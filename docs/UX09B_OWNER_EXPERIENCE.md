# UX-09B — Experiencia del propietario

Alcance aprobado: cuatro entregas, sin migraciones ni cambios de contratos. Referencia: docs/prototypes/FIDELIA_Prototipo_Navegable.html (blob 236b687cb83ce388e9e0cd7ab6f7cc72ac35cc8e).

## B.1 — Landing y acceso
- Landing: título y tarjeta ilustrativa de cinco sellos, dos indicadores y acciones principales según `landing`. Precio S/ 29 demo sustituido por piloto sujeto a aprobación, sin tarifa definitiva. Se conserva acceso de cliente por invitación y protección de sesión invitada.
- Registro: `signup` y `verify` con jerarquía compacta, confirmación de contraseña real conservada y correo real; no botón de simulación. Login: `ownerLogin`, sin recuperación hasta EV-04. No alterar funciones de autenticación ni redirecciones existentes.
- Se elimina la sección comercial larga de tres pasos de la landing para ajustarse al prototipo; se conserva acceso de clientes existente. No se implementa selector de rol demo ni marco de teléfono.
- Pendiente CI, comparación visual real móvil/escritorio y validación de acceso y confirmación de correo. No declarar equivalencia completa.

## B.2–B.4
Registro de negocio y tarjeta, estados de revisión, dashboard/gestión, programa/inventario/invitaciones/cuenta. Mantener operaciones existentes y no presentar métricas ficticias. Empleados, canjes, historial, suscripción y recuperación siguen diferidos. Validar por pantalla con HTML oficial y documentar divergencias.

## B.2 — Registro de negocio, tarjeta y revisión
- `setup`: orden nombre/dirección/distrito/RUC, encabezado y acciones compactas; se mantiene el RPC de registro idempotente y recuperación. El botón Continuar registra la solicitud real; se explica antes de enviarla. La confirmación dirige a la tarjeta, incluso si recupera solicitud anterior. No se cambia el límite de longitud ni validaciones del backend.
- `programSetup`: encabezado 2 de 2, campos y acción Crear tarjeta. Se conserva vista previa, controles +/- y reglas bloqueadas, mínimos opcionales, inventario real y opción de visita existente. El prototipo simula envío conjunto; la aplicación registra negocio y configura tarjeta mediante operaciones separadas. No se implementa edición retroactiva de datos del negocio desde Volver.
- `dashboard` pendiente: tarjeta de revisión con estado real, título ¡Ya casi estás!, actualización real; rechazo/reenvío, suspensión y cierre preservados. Se evita duplicar el botón de actualización para PENDING. No se alteran condiciones de elegibilidad ni RPC. 
- B.1 auditoría estática: Icon mail/check/gift y tokens fidelia existentes; pendiente compilación. B.2 pendiente CI y pruebas de registro/recuperación/estados. Sin migraciones, cambios de RPC ni despliegue.

## B.3 — Dashboard y navegación
- `dashboard`: encabezado Tu negocio, hoy, hero de atención y acción dorada, entrada manual directa, recompensa real (meta/mínimo/stock). Canjes no operativos; no inventar métricas de clientes/sellos. Gestión accesible desde navegación contextual del negocio mediante ?vista=gestion, Actividad ?vista=actividad con aviso honesto de historial diferido. Acceso a cuenta y tarjetas personales conservado. Selector de negocio y permisos OWNER existentes no modificados.
- Checkout permanece montado al cambiar vistas para no perder solicitudes; cámara desmontada fuera de inicio. Componentes de programa, inventario e invitación permanecen montados en gestión para conservar estado. Validar navegación, foco, permisos, recuperación y cámara. Registro continúa hacia gestión. B.4 completará separación y orden de gestión; pendiente CI y comparación visual.

## B.4 — Gestión y pantallas independientes
- Gestión ordenada según `manage`: programa, premios, empleados diferidos, suscripción diferida, cuenta, invitaciones y canjes diferidos; datos del negocio y tarjetas personales conservados. Subvistas por query `vista=gestion&seccion=programa|premios|invitaciones`; navegación mantiene Gestión activa, sin nuevas rutas ni permisos. Registro inicial lleva al programa.
- Programa: formulario/edición existente, reglas reales y enlace a premios. Premios: meta y stock reales, reposición y recuperación sin cambios; no declarar canjes disponibles. Invitaciones: acceso a diálogo existente, con generación/revocación/reemplazo/impresión/compartir preservados. Cuenta: título y jerarquía adaptados, retorno a gestión, conserva advertencia invitado y cierre de sesión. No cambia autenticación.
- Se mantienen componentes operativos montados entre subvistas; se requiere validar recuperación, diálogos, cámara, navegación atrás/adelante y foco. Diferencias: edición e invitación conservan controles existentes; actividades/empleados/canje/suscripción/recuperación diferidos. Pendiente auditoría estática, CI, comparación visual real y aceptación. No se integra ni despliega.

## Auditoría estática UX-09B (pre-CI)
- Se comparó la rama 051d994 con de4d928 y las pantallas `landing`, `signup`, `verify`, `ownerLogin`, `setup`, `programSetup`, `dashboard`, `manage`, `program`, `rewards`, `ownerAccount` y `activity` del HTML oficial. Correspondencia estructural revisada en código, no capturas ni comparación pixel a pixel. Pendientes métricas, canjes, empleados, suscripción y recuperación según roadmap; divergencias de formulario, invitación y diálogos documentadas arriba.
- Comparación textual de cuerpos de registro, configuración, compra, reposición, cambio de invitaciones, login y signup contra base: register=idéntico, stamp=idéntico, configure=idéntico, inventory=idéntico, invite=idéntico, login=idéntico, signup=idéntico. Correcciones posteriores limitadas a controles frontend: reintento de compra respeta bloqueo de operaciones, cámara no se reactiva automáticamente al volver de otra pestaña interna, diálogos de reposición/invitación cierran al abandonar su subvista (incluido Atrás/Adelante), sin cancelar la petición ya enviada; quitar estado duplicado, aclaración de envío antes del botón, gradiente Tailwind v4. Mantener recuperación persistida. Validar en navegador; no afirmar que la concurrencia entre pestañas esté resuelta.
- Sin cambios en migraciones/RLS/RPC/dependencias/workflow. CI en rama mediante workflow_dispatch; migraciones y deploy excluidos por condición main. Pendiente verificar TypeScript, lint, build, 275 pgTAP, 46 concurrencia y guardas. No merge hasta aprobación expresa; no piloto.
