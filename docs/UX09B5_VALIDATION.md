# UX09B.5 — Validación y aceptación del propietario
## Evidencias
- Prototipo oficial: docs/prototypes/FIDELIA_Prototipo_V4.html; línea base UX09B5_V4_BASELINE.md.
- PR funcional #14, commit validado 436bfd32fb117c235faa45712b92970bd903cd95, merge autorizado bc1cc2547ea3b5c0311cdbd134999798296893e7.
- CI rama #32 https://github.com/QChristian96/fidelizacion-app/actions/runs/47735579674: verify/database success, migrations/deploy skipped por diseño.
- CI main #33 https://github.com/QChristian96/fidelizacion-app/actions/runs/47738787218: cuatro jobs success; 275 pgTAP + 46 concurrencia; guardas y exposición API correctas; BD remota actualizada, sin migraciones nuevas.
- Despliegue evaluado: https://dbf766a2.fidelizacion-dev.pages.dev

## Validación manual
Resultados declarados por el propietario del proyecto en conversación; no son pruebas automatizadas ni evidencia de rendimiento físico.
| Grupo | Alcance | Correctas |
|---|---|---:|
| P01 | Navegación principal | 12/12 |
| P02 | Inicio y estados | 12/12 |
| P03 | Creación de tarjetas | 16/16 |
| P04 | Premios e inventario | 14/14 |
| P05 | Invitación QR | 14/14 |
| P06 | Atención y acumulación | 16/16 |
| P07 | Estructura Actividad | 10/10 |
| P08 | Mi negocio | 12/12 |
| P09 | Perfil y sesión | 18/18 |
| P10 | Responsive y accesibilidad | 34/34 |
| P11 | Regresión funcional | 20/20 |
| P12 | Comparación V4 | 15/15 |
| Total | | 193/193 |

P10: inicialmente 10/34 marcadas; el propietario confirmó expresamente las 24 restantes exitosas (320x640, 360x640, 390x844, 1280x800). P12 sin observaciones adicionales. Línea base de prueba declarada: meta 8, compra mínima S/15, inventario 32, dos clientes con 2 y 1 sellos, tres compras S/70; negocio reactivado tras regresión. No se guardan códigos ni identidades de clientes.

## Alcance aceptado y pendientes
Se acepta UX09B.5 dentro de las capacidades existentes, no V4 completo ni preparación para producción/piloto. Actividad, equipo y plan incluyen vistas explícitas de capacidades pendientes, no datos simulados. Pendientes: inicio sin clientes con dato real, categoría/sugerencias y color persistente; UX09C cliente; EV02B identidad, PIN/dispositivos/empleados; EV03 múltiples premios/canje; EV04 actividad real, edición comercial/locales, planes, soporte y recuperación; EV05 rendimiento en dispositivos físicos, seguridad, respaldo y piloto. P11 offline no prueba pérdida de respuesta posterior al commit, multiventana ni eliminación de almacenamiento: reconciliación controlada sigue pendiente. No atribuir resultados de negocio a la aplicación. No se autoriza ningún merge adicional por esta aceptación.

## Próximo bloque
UX09C: cotejar HTML aprobado con código cliente y contratos actuales; preservar afiliación anónima, saldo real, QR personal, separación de negocios y advertencia de pérdida de sesión. No simular canjes ni recuperación. Cambios en rama independiente, CI, revisión, autorización de merge y validación en Cloudflare.
