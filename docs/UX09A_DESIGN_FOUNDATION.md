# UX-09A — Base visual FIDELIA

Estado: base de componentes implementada, pendiente de auditoría, CI y aceptación manual; sin integración.

## Referencia
Prototipo navegable aprobado por el responsable. Incorporado sin modificaciones en `docs/prototypes/FIDELIA_Prototipo_Navegable.html`; hash Git original y remoto idéntico: `236b687cb83ce388e9e0cd7ab6f7cc72ac35cc8e` (59 642 bytes). No reconstruir. Mantener UX-05 histórico.

## Tokens
Brand #07594b, dark #063c34, mint #d9f4e5, gold #ffd875, background #f5f7f3, ink #172b27, muted #53665f, line #dce5de, surface #ffffff. Tipografía de sistema existente; no añadir dependencias.

## Primera entrega
Tokens Tailwind, clases de controles compartidos, marca y colores del layout existente. Se preservan rutas y filtros de sesión. Componentes actuales Alert, PageHeader, StatusBadge, LoadingMessage, FormField e Icon se reutilizan.

## Pendiente de implementación y validación
BottomSheet accesible, ConfirmDialog, Button, Card, Toast, EmptyState, SuccessState, BottomNav, LoyaltyCard y ScannerView: inspeccionar equivalentes existentes y evitar duplicación. No incorporar rutas ficticias. Las adaptaciones por perfil corresponden a UX-09B/C y EV-02B. Validar teclado, foco, safe areas, movimiento reducido, pantallas 360x640, 390x844, 430x932 y escritorio, sin recortar contenido. Acciones principales >=48 px. Validar typecheck, lint, build y CI existente. No afirmar pruebas físicas sin evidencia.

## Límites
No modificar backend, RLS, RPC, migraciones, sesiones, dependencias ni workflows. Mantener visitas sin consumo, saldos reales, permisos, aislamiento y recuperación segura. No introducir precio comercial definitivo ni métricas simuladas.

## Segunda entrega parcial
BottomSheet nativo controlado con cierre por Escape/fondo, foco restaurado y contenido desplazable; primera integración real en QR de cliente, sin cambios de consulta ni generación. DesignPrimitives exporta Button, Card, EmptyState y SuccessState; adopción progresiva, no se afirma uso general. Pendiente validar foco, cierre, QR y responsive en navegador; los demás componentes se mantienen pendientes hasta implementación o identificación de equivalentes.

## Tercera entrega parcial
BottomNav extraído sin alterar rutas ni selección por sesión. LoyaltyCard representa progreso real y conserva excedentes; el contenedor existente conserva nombre y disponibilidad del premio. ScannerView separa presentación de cámara y mantiene el efecto de lectura original. Pendientes ConfirmDialog/Toast, HTML exacto y validaciones. No se cambia lógica de servidor.

## Cuarta entrega parcial
ConfirmDialog controlado y Toast accesible disponibles para adopción posterior. ConfirmDialog conserva foco inicial en cancelación y bloqueo de cierre durante busy; el llamador debe conservar mutex/idempotencia. Toast usa mensajes controlados con identificador, errores/advertencias persistentes y cierre automático informativo; pasar callback estable. Los diálogos críticos existentes de cuenta, inventario e invitación se conservan sin cambios para evitar regresiones de operación y de impresión. HTML original aún pendiente de copia byte a byte. Validación CI y manual pendiente.

## Consolidación de la referencia
Commit 86a4df4 incorpora el HTML original. Los pendientes de copia y de creación de componentes citados en las entregas parciales anteriores quedaron superados; no equivalen a validación. Toast y ConfirmDialog son componentes disponibles aún no utilizados por flujos críticos; LoyaltyCard presenta progreso y se compone con el contenedor de premio y negocio. ScannerView conserva comportamiento actual; pantalla dedicada y cancelación del flujo completo corresponden a EV-02B. Validar el conjunto en rama mediante workflow_dispatch; no desplegar desde la rama. Pendiente revisión de código, aceptación manual y CI.

## Revisión estática
Ajustados contraste de bordes de entrada y botones secundarios, variantes Tailwind v4, porcentaje truncado hasta alcanzar meta, densidad de sellos y ubicación de actualización sin fila adicional. BottomSheet usa margen vertical cero y cálculo de altura explícito. Validación real pendiente; no afirmar accesibilidad completa ni compatibilidad física. Toast y ConfirmDialog aún no se usan en flujos reales.
