# EV-01.1 — Plan de implementación incremental

Base original: main b30bed52dc7d39f44618661fd40bf5197210799c, EV-01 publicada. UX-05 es referencia de comportamiento y lenguaje; ver [línea base](UX05_BASELINE.md). El Bloque 1 backend fue autorizado e implementado localmente en `feature/ev01-1-commercial`; no autoriza despliegue ni los bloques siguientes.

Estado 2026-12-03: A/B/C validados en rama (run 47224319952, 150 pgTAP + 46 concurrencia). D/E implementados; CI run 47234183926 (229 comprobaciones); PR #2 integrado y desplegado por run 47247204228 (5/5 migraciones remotas). Ajuste de inicio integrado PR #3 y desplegado run 47251852571 (#14); pruebas manuales 01–03 aprobadas por responsable (25 comprobaciones). UX-06 integrado PR #4 y desplegado run 47258609480; pruebas manuales 04 (17/17) y 05 (12/12) aprobadas por responsable, 54 acumuladas. UX-07 integrado PR #5, run #18 publicado (282 comprobaciones automatizadas, 6/6 migraciones); manual 06 18/18 y 07 15/15 reportadas, 87 acumuladas. UX-08 publicado PR #6/run #20, aceptación 18/18; manual 08 14/14 y 09 18/18, total 137 reportadas. Cierre técnico CT-01/02 publicado por PR #7/run #22; F-03 10/10 reportadas, total 147. EV-01.1 cerrada para desarrollo; EV-02 requiere autorización independiente.

## Estado verificado en GitHub

Run 46781966652 (n.º 4): verify, database, migrations y deploy concluyeron success. Existen cuatro migraciones EV-01 de 20261201000100 a 20261201000400, pruebas 001/002 y scripts de seguridad/concurrencia. El contrato vigente de RPC consta en [11-permisos-y-rpc-ev01.md](11-permisos-y-rpc-ev01.md). No hay persistencia de rewards, reward_versions, reward_inventory, saldo o canjes en EV-01. No se consultó directamente el historial de la base remota en CD-01.

## Incrementos propuestos

| Unidad | Trabajo | Dependencia y salida |
|---|---|---|
| A. Diseño de contratos | Revisar SQL/RPC existentes, matriz RLS, estados PENDING/REJECTED/ACTIVE, precondiciones y tipos. Definir persistencia de borrador de tarjeta, recompensa inicial real y política de activación. | Aprobación del contrato, estrategia de compatibilidad y casos negativos antes de SQL. |
| B. Persistencia mínima | Nueva(s) migración(es) incrementales para primera recompensa/versionado/stock según modelo objetivo y RPC de preparación de tarjeta; no saldo/ledger, canje ni catálogo completo. Permitir preparar DRAFT solo al dueño autorizado en estados expresamente permitidos, sin operar. | pgTAP de RLS, grants, valores, idempotencia, edición protegida, concurrencia aprobación/configuración y activación. |
| C. QR de incorporación | Diseñar identificador estable sin PII, visible al dueño y revocable expresamente; revisar incompatibilidad con token actual hash-only y código manual. No exponer hashes ni credenciales. Mantener rate limit, código manual e idempotencia; definir compatibilidad/retirada explícita del código anterior. | Contrato aprobado y pruebas de estabilidad, revocación, abuso, no afiliación antes de elegibilidad, dos tenants y reintentos. |
| D. Frontend de incorporación | Landing comercial, Auth existente y confirmación real, formulario negocio, revisión/subsanación, reanudación del flujo, asistente tarjeta y estado de activación. | Mobile/desktop, accesibilidad, recarga sin duplicar datos, sin botones falsos. |
| E. Panel y cliente | Panel comercial con QR estable, recompensa persistida y navegación por contexto. Cliente afiliado llega a vista de tarjeta; no mostrar sellos/canjes como operativos todavía. Conservar administración separada. | Pruebas de regresión EV-01 y del recorrido UX-05 que sí corresponda a la entrega. |
| F. Validación e integración | Revisar diff y contratos, validar código/DB en rama, aprobar incorporación a main, observar workflow y repetir casos en desarrollo remoto con datos de prueba. | No comenzar EV-02 automáticamente. |

Orden: A → B/C (secuenciar cambios compatibles) → D/E → F. Puede dividirse en PRs si aporta seguridad; no instalar dependencias sin autorización. No copiar localStorage ni códigos ficticios del HTML al runtime.

## Archivos existentes potencialmente afectados (verificados en main)

- src/app/App.tsx, AppLayout.tsx; src/components/ui.tsx; src/index.css.
- src/features/home/HomePage.tsx; src/features/auth/{RegisterPage,LoginPage,AccountPage,SessionProvider}.tsx y session.ts.
- src/features/business/{RegisterBusinessPage,BusinessPanelPage}.tsx; src/features/admin/AdminReviewPage.tsx; src/features/join/JoinPage.tsx.
- src/integrations/supabase/{rpc,types,client}.ts (solo lo necesario).
- supabase/migrations: crear nuevas migraciones si se autoriza, nunca editar las cuatro publicadas.
- supabase/tests/001_ev01_security_test.sql, 002_ev01_rpc_flows_test.sql y scripts/ev01-concurrency-check.mjs: ampliar con pruebas nuevas preservando las regresiones.
- Documentación y contratos de la entrega.

## Riesgos y decisiones revisados en A

1. **Primera recompensa y activación — resuelto para Bloque 1:** preparación `DRAFT` en `PENDING`, operación separada y transición automática idempotente al coincidir aprobación, sucursal, programa, recompensa e inventario.
2. **Datos existentes — resuelto para Bloque 1:** no se sintetizan premios ni se eliminan afiliaciones; un legado sin premio conserva datos y debe configurarse expresamente antes de nuevas incorporaciones.
3. **QR — resuelto para Bloque 1:** identificador público opaco recuperable para emisiones nuevas, SHA-256 para búsqueda/legacy, revocación expresa y alternativa manual solo bcrypt. No se reconstruyen hashes históricos.
4. **Reglas — resuelto parcialmente:** mínimo/visitas y costo inicial se bloquean desde afiliación; nombre y reposición permanecen permitidos. Costos del catálogo múltiple siguen pendientes para EV-03.
5. **Identidades:** evitar duplicados al volver de confirmación de correo, mantener el UUID de invitados. No adelantar recuperación segura, PIN individual ni afiliación asistida hasta su contrato.
6. **CI previo al merge:** workflow actual solo push a main o dispatch; no valida ramas automáticamente. Se puede evaluar dispatch sobre una rama no-main comprobando primero guards de migraciones/despliegue, pruebas locales o un workflow de validación separado. Cualquier cambio de workflow requiere autorización explícita. No ejecutar jobs remotos desde rama de trabajo.
7. **Seguridad y operación:** CAPTCHA y SMTP adecuados pendientes, límites de Auth y cuentas de prueba; no activar CAPTCHA antes de frontend compatible. Antes del piloto, revisar secretos, visibilidad (repositorio actualmente público según metadata observada; privatizar es recomendación pendiente), respaldos, restauración y privacidad.
8. **Secuencia:** EV-01.1 no implementa acumulación, canje ni entrega. El panel comercial mostrará únicamente funcionalidades que tengan persistencia real; no anunciar piloto listo.

## Criterios de salida originales y evidencia de cierre

- Registro y confirmación reales; recuperación de navegación después de recarga, sin negocios duplicados.
- Negocio nuevo con/sin RUC, sucursal principal automática, revisión solo por administrador, rechazo/subsanación.
- Dueño prepara borrador real mientras PENDING; otro tenant/invitado no accede; PENDING, REJECTED, SUSPENDED, CLOSED no pueden incorporar ni operar. Aprobación y activación no eluden precondiciones.
- Recompensa inicial persistida con nombre/costo/stock válidos; sin efectos parciales, datos ficticios ni pérdida de afiliaciones legadas.
- QR permanece al recargar/reabrir panel; escaneo real y alternativa manual; revocación explícita invalida el anterior; controles antiabuso; afiliación repetida conserva identidad/una afiliación por tenant.
- Primera afiliación mantiene reglas protegidas; edición permitida de información cosmética.
- Regresiones de contratos EV-01, RLS, grants, esquema private y concurrencia; build, lint, typecheck.
- Prueba manual de recorrido inicial en móvil/escritorio sin intervención salvo aprobación administrativa; registrar ayuda/tiempos y no afirmar autonomía sin medir.

## Colaboración

ChatGPT revisa/diseña e implementa cambios acotados en rama separada; OpenCode se usa bajo demanda para modificaciones grandes o pruebas locales que falten. GitHub es fuente oficial. El responsable aprueba alcance e integración. main es la versión desplegada: el push/merge autorizado activa pipeline, que valida, migra incrementalmente y despliega; ningún push directo no autorizado. Trabajar con un agente a la vez sobre cada archivo; sincronizar rama antes de trabajo local. No tocar Dinero Libre.

## Cierre formal — 2026-12-05

Run #21 (47568174100) y run #22 (47568544945) exitosos: 247 pgTAP (incluidas 24 de F-03), 46 concurrencia y 13 guard local, total 306/306. PR #7 integrado en 645116f8499ee8cb56756a161293af3ae52e879e. Run #22 verificó remoto 6/7 antes, dry-run y aplicación exclusivamente de 20261205205025_fix_replenishment_recovery.sql, 7/7 después; publicación https://bb8e6aad.fidelizacion-dev.pages.dev. Responsable aprobó F-03 10/10 tras simular red offline y recuperar solicitud. Total 147/147 comprobaciones manuales reportadas: 119 en nueve pruebas numeradas, 18 UX-08 y 10 F-03. No equivale a evidencia independiente de todos los pasos ni medición de autonomía.

Los criterios funcionales fueron aceptados por el responsable mediante pruebas manuales y regresiones automatizadas. La confirmación de correo y todos los casos de navegador no tienen evidencia independiente individual; la autonomía no se considera medida ni aprobada. Pendientes antes del piloto: pérdida de respuesta posterior a commit reproducida en navegador (replay cubierto en SQL), coordinación de nuevas solicitudes entre pestañas, recuperación tras borrar almacenamiento, resolución de solicitudes inciertas sin abandono automático, medición de autonomía con personas nuevas, CAPTCHA/SMTP, revisión legal, respaldo/restauración, seguridad integral y estrategia premerge. Advertencias de scripts esbuild/workerd, node-domexception y bundle quedan registradas; no aprobar scripts automáticamente. Cierre de EV-01.1 limitado a desarrollo; no autoriza piloto, datos reales ni inicio de EV-02.
