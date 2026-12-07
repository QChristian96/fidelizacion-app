# UX09C — Validación y aceptación de la experiencia cliente
Fecha: 2026-12-07 (hora Perú). Estado: alcance funcional aceptado por el responsable; cierre documental preparado para revisión e integración independiente. No implica conformidad completa de V4 ni autorización de piloto.

## Evidencia y versiones
- Referencia oficial: [V4](prototypes/FIDELIA_Prototipo_V4.html), blob Git 82e3d7bc3d056e66d22667a46ca133da13a5edf9; [línea base](UX09B5_V4_BASELINE.md) y [implementación](UX09C_V4_IMPLEMENTATION.md).
- [PR #16](https://github.com/QChristian96/fidelizacion-app/pull/16): head d670fab6ad46abeba7b4fcd29f248b4e6ca0c536; merge autorizado 344c817f7560f42733b22fefe002a61fc5f0492d. [Run #35](https://github.com/QChristian96/fidelizacion-app/actions/runs/47762093318) rama: verify/database exitosos, migrations/deploy omitidos; [run #36](https://github.com/QChristian96/fidelizacion-app/actions/runs/47856671856) main: cuatro jobs exitosos. P01–P08 corresponden a esta versión.
- [PR #17](https://github.com/QChristian96/fidelizacion-app/pull/17): C.9.1–C.9.4, head 0c803fa6c157704b63beb1322f59d18f09ada7f0; merge autorizado 07a87af1fc221248e9e68714d7103edcd39715e3. [Run #37](https://github.com/QChristian96/fidelizacion-app/actions/runs/47872468996) rama y [run #38](https://github.com/QChristian96/fidelizacion-app/actions/runs/47877018901) main exitosos. Logs de ambos: 6 archivos pgTAP, 275/275; concurrencia 46/46; no sumar ejecuciones repetidas como pruebas distintas. TypeScript, ESLint, build, SPA, guard local y esquema privado correctos. En #38 historial remoto 8/8 antes/después, cero pendientes; despliegue [Cloudflare](https://9273a9e3.fidelizacion-dev.pages.dev), dominio estable https://fidelizacion-dev.pages.dev. Sin nuevas migraciones, RPC, RLS, dependencias ni cambios de workflow en UX09C.9.
- P08A, P09 y P10 reportadas sobre la versión posterior; P11 cotejo estático del HTML oficial y componentes de main, aceptación explícita de diferencias por responsable.

## Resultados declarados por el responsable
| Grupo | Alcance | Confirmadas |
|---|---|---:|
| P01 | Navegación cliente | 12/12 |
| P02 | Billetera, saldo real, actualización | 16/16 |
| P03 | Detalle, recompensa y progreso | 16/16 |
| P04 | QR personal y código manual | 18/18 |
| P05 | Afiliación QR y manual, sesión e idempotencia | 20/20 |
| P06 | Acumulación, mínimo, excedentes y stock | 22/22 |
| P07 | Perfil, ayuda, protección y cancelación de cierre | 19/19 |
| P08 | Fallos offline, recuperación de consulta, tarjeta no existente | 20/20 |
| P08A | Invitación directa, diálogo, impresión/descarga/compartición, lector interno y regresión | 42/42 |
| P09 | 8 vistas x 4 resoluciones (32), 12 criterios básicos de accesibilidad | 44/44 |
| P10 | Regresión propietario y cambio de experiencia cliente | 31/31 |
| Subtotal manual | 11 grupos | 260/260 |
| P11 | 7 criterios visuales/navegación, 5 mejoras, 8 diferencias aceptadas | 20/20 |
| Total aceptación | 12 grupos | 280/280 |

P09: 320x640, 360x640, 390x844, 1280x800; Tab/Escape, retorno de foco, zoom 200%, scroll controlado y legibilidad reportados. P08A y P10: conservación de QR, códigos, saldos, inventario; cancelar acciones destructivas, no ejecutarlas. P08A reporta lectura física y permisos de cámara, rechazo de QR ajeno/personal y detención al salir/ocultar; no es matriz exhaustiva de dispositivos. P07 cancelación de cierre invitado, no pérdida real de sesión. P08 prueba una tarjeta inexistente, no constituye prueba manual de acceso a una tarjeta ajena existente. Offline de consulta no equivale a pérdida de respuesta posterior a commit.

Datos de prueba finales reportados: recompensa Pizza individual gratis, meta 8, mínimo S/15, stock 32, cuatro invitados con 9/1/1/1 sellos (12 total). P06 nueve compras válidas adicionales y nueve sellos; sin canjes. No almacenar códigos, tokens ni identidades de prueba. Las cifras son confirmaciones del responsable, no mediciones independientes, ni resultados comerciales, ni pruebas automatizadas.

## Decisiones y diferencias aceptadas P11
- Aceptados navegación Tarjetas/Actividad, billetera compacta con saldo real y paginación de tres, detalle y recompensa separados, QR personal bajo demanda, perfil separado, navegación propietario de cuatro secciones.
- Aceptadas apertura directa de invitación, hoja inferior con imprimir/descargar/compartir enlace, copiar/compartir manual, Más opciones y escáner interno de invitaciones. QR personal universal expresamente descartado: una tarjeta/saldo por negocio, compartido entre sus sucursales, no por premio. Código manual de incorporación contextual al negocio, sin búsqueda global.
- Vista previa real de negocio, premios y condiciones antes de afiliarse diferida sin eliminarla del alcance futuro; se conserva afiliación automática actual. Estado comercial y reglas de acumulación visibles requieren contrato cliente. No presentar datos inexistentes; servidor sigue aplicando autorización. Su asignación exacta a una entrega queda pendiente.
- EV03: múltiples recompensas sobre saldo único, inventario, canje/reserva/entrega y correcciones auditadas.
- EV04: historial real, filtros, recuperación/vinculación de invitado sin perder UUID/afiliaciones/saldo, PWA y restantes contratos de gestión. No prometer recuperación hoy.
- Pruebas específicas pendientes: afiliación a varios negocios en una sesión, más de tres tarjetas y paginación, sucursales con saldo compartido, acceso ajeno existente y casos de suspensión visibles; incluir en regresión futura. No confundir prueba de cuatro clientes de un negocio con cuatro negocios de un cliente.
- Prepiloto: reconciliación y pérdida de respuesta postcommit en navegador, múltiples pestañas, eliminación de almacenamiento, seguridad integral, privacidad/legal, CAPTCHA/SMTP, respaldos/restauración, autonomía con usuarios nuevos, rendimiento medido en dispositivos físicos económicos y accesibilidad integral. No se acredita equivalencia pixel a pixel, tiempos de respuesta ni preparación de producción.

## Próximo bloque
EV02B: diseño técnico de identidad de empleado, PIN, dispositivo autorizado, activación de un uso, revocación, límites de intentos, roles y asignación de local, auditoría y autorización de identificación/acumulación; conservar idempotencia y aislamiento. Diseñar y aprobar antes de implementar migraciones o ampliar permisos. No iniciar por el cierre documental.

## Registro de ideas comerciales (propuestas, no alcance aprobado)
Conservar para evaluación posterior a EV05/piloto: EV06 identidad/contacto opcional verificado, consentimiento por negocio y recuperación (sin sustituir recuperación básica EV04); EV07 WhatsApp oficial, agradecimientos y avisos, opt-out, plantillas y costes; EV08 campañas configurables, fechas comerciales Perú y reactivación segmentada; EV09 referidos tras compra válida, prevención de abuso y solicitud neutral de reseñas sin incentivos ni filtrado; EV10 analítica comercial e inteligencia; EV11 planes/monetización. Evaluar viabilidad, privacidad, consentimiento separado para marketing, normativa y políticas vigentes, coste y evidencia de valor antes de aprobar. No exigir teléfono al invitado, no fijar tarifa, no enviar mensajes ni habilitar integración ahora.
