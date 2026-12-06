# UX-09B — Experiencia del propietario

Alcance aprobado: cuatro entregas, sin migraciones ni cambios de contratos. Referencia: docs/prototypes/FIDELIA_Prototipo_Navegable.html (blob 236b687cb83ce388e9e0cd7ab6f7cc72ac35cc8e).

## B.1 — Landing y acceso
- Landing: título y tarjeta ilustrativa de cinco sellos, dos indicadores y acciones principales según `landing`. Precio S/ 29 demo sustituido por piloto sujeto a aprobación, sin tarifa definitiva. Se conserva acceso de cliente por invitación y protección de sesión invitada.
- Registro: `signup` y `verify` con jerarquía compacta, confirmación de contraseña real conservada y correo real; no botón de simulación. Login: `ownerLogin`, sin recuperación hasta EV-04. No alterar funciones de autenticación ni redirecciones existentes.
- Se elimina la sección comercial larga de tres pasos de la landing para ajustarse al prototipo; se conserva acceso de clientes existente. No se implementa selector de rol demo ni marco de teléfono.
- Pendiente CI, comparación visual real móvil/escritorio y validación de acceso y confirmación de correo. No declarar equivalencia completa.

## B.2–B.4
Registro de negocio y tarjeta, estados de revisión, dashboard/gestión, programa/inventario/invitaciones/cuenta. Mantener operaciones existentes y no presentar métricas ficticias. Empleados, canjes, historial, suscripción y recuperación siguen diferidos. Validar por pantalla con HTML oficial y documentar divergencias.
