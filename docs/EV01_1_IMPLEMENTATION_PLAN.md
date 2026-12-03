# EV-01.1 — Plan de implementación incremental (propuesta para revisión)

Base: main b30bed52dc7d39f44618661fd40bf5197210799c, EV-01 publicada. UX-05 es referencia de comportamiento y lenguaje; ver [línea base](UX05_BASELINE.md). Este documento no autoriza implementar ni desplegar.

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

## Riesgos y decisiones a cerrar en A

1. **Primera recompensa y activación:** el contrato actual activa STAMPS sin recompensa y prohíbe configurar negocio inactivo. Diseño futuro debe separar preparación de DRAFT y operación; revalidar elegibilidad atómicamente, preservar aprobación exclusivamente administrativa. Definir transición automática/acción final explícita y caso de rechazo/resubmission; no suponer que UI bloquea operaciones.
2. **Datos existentes:** negocios de prueba ya activos, afiliaciones y reglas bloqueadas, sin premio. No inventar ni asignar premio/stock, ni borrar datos; plan explícito de configuración faltante y transición compatible con frontend anterior. La política de operación de negocios legados y conservación de códigos necesita aprobación.
3. **QR:** el QR actual solo devuelve texto plano al crear/rotar, guarda hash; no puede reconstruirse desde hash. Evaluar identificador de incorporación público opaco, persistente y revocable separado del secreto de canje/autenticación. El diseño físico, forma de mantener alternativa manual sin almacenar PIN/códigos bajos en claro y continuidad de enlaces impresos deben aprobarse.
4. **Reglas:** mantener bloqueo del mínimo/visitas y modalidad desde afiliación; no aplicar cambios retroactivos. Primera recompensa coste/stock reales; definir cambios de costo en EV-03.
5. **Identidades:** evitar duplicados al volver de confirmación de correo, mantener el UUID de invitados. No adelantar recuperación segura, PIN individual ni afiliación asistida hasta su contrato.
6. **CI previo al merge:** workflow actual solo push a main o dispatch; no valida ramas automáticamente. Se puede evaluar dispatch sobre una rama no-main comprobando primero guards de migraciones/despliegue, pruebas locales o un workflow de validación separado. Cualquier cambio de workflow requiere autorización explícita. No ejecutar jobs remotos desde rama de trabajo.
7. **Seguridad y operación:** CAPTCHA y SMTP adecuados pendientes, límites de Auth y cuentas de prueba; no activar CAPTCHA antes de frontend compatible. Antes del piloto, revisar secretos, visibilidad (repositorio actualmente público según metadata observada; privatizar es recomendación pendiente), respaldos, restauración y privacidad.
8. **Secuencia:** EV-01.1 no implementa acumulación, canje ni entrega. El panel comercial mostrará únicamente funcionalidades que tengan persistencia real; no anunciar piloto listo.

## Criterios de salida a verificar (no ejecutados)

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
