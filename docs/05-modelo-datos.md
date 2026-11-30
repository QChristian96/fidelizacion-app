# Modelo de datos conceptual y preliminar

## Alcance

Este documento describe conceptos, responsabilidades y relaciones. No constituye SQL definitivo, no fija nombres físicos salvo los dos componentes ya aprobados (`loyalty_accounts` y `loyalty_transactions`) y no autoriza crear migraciones. Tipos, claves, índices, restricciones y políticas RLS se diseñarán y revisarán posteriormente.

## Principios

- Una identidad global puede asumir roles en distintos contextos.
- La participación de un cliente se separa por negocio.
- Los datos multiempresa se vinculan inequívocamente a un negocio.
- El saldo actual se materializa, pero cada cambio conserva un movimiento inmutable.
- Las reglas y condiciones con impacto histórico se versionan.
- Los importes monetarios requieren representación decimal exacta; los beneficios son enteros.
- Las operaciones críticas usan referencias idempotentes y relaciones explícitas de reversión.

## Áreas y entidades conceptuales

### Identidad y acceso

| Entidad | Propósito | Relaciones principales |
|---|---|---|
| **Identidad** | Referencia a la identidad administrada por Supabase Auth; distingue condición anónima o permanente mediante validaciones explícitas. | Tiene roles y puede representar a un cliente. |
| **Rol de plataforma** | Autoriza capacidades de superadministración SaaS. | Pertenece a una identidad. |
| **Membresía de negocio** | Vincula identidad, negocio y rol contextual de propietario o empleado, con estado. | Pertenece a identidad y negocio. |
| **Autorización de sucursal** | Limita las sucursales en las que puede operar un empleado. | Pertenece a una membresía y una sucursal. |

No se duplicarán credenciales de Auth en tablas de dominio. La forma exacta de representar perfiles opcionales está pendiente.

### Administración SaaS y negocios

| Entidad | Propósito | Relaciones principales |
|---|---|---|
| **Negocio** | Tenant lógico y unidad futura de suscripción; mantiene estado administrativo y RUC opcional. | Tiene solicitudes, sucursales, membresías, programas e inscripciones. |
| **Solicitud de negocio** | Conserva envíos y reenvíos para aprobación, con su estado y datos declarados. | Pertenece a negocio y solicitante. |
| **Decisión administrativa** | Registra aprobación, rechazo, suspensión, reactivación o cierre autorizado, actor y motivo. | Se refiere a negocio y superadministrador. |
| **Sucursal** | Punto operativo con estado propio. | Pertenece a un negocio; recibe autorizaciones y operaciones. |

El modelo físico deberá hacer cumplir las transiciones de `RN-NEG-007`. El cierre será definitivo y conservará historial y auditoría conforme a `RN-NEG-008`.

### Clientes e inscripción

| Entidad | Propósito | Relaciones principales |
|---|---|---|
| **Cliente** | Representación de una identidad como consumidor, sin exigir datos personales adicionales. | Se vincula a una identidad y tiene inscripciones. |
| **Inscripción** | Participación del cliente en un negocio; delimita visibilidad e historial. | Vincula cliente y negocio; posee cuentas de fidelización. |
| **Identificador de cliente** | Referencia opaca, impredecible y revocable para identificación por QR o ingreso manual. | Pertenece a una inscripción o cliente según el diseño posterior. |

La unicidad y cardinalidad exacta de `Cliente` frente a `Identidad` deberán validarse, manteniendo la prohibición de fusión automática.

### Programas y versiones

| Entidad | Propósito | Relaciones principales |
|---|---|---|
| **Programa de fidelización** | Ciclo de vida del programa de puntos o sellos de un negocio. | Pertenece a negocio; tiene versiones, recompensas y cuentas. |
| **Versión de programa** | Configuración histórica prospectiva: tipo, base de cálculo y reglas vigentes. | Pertenece a programa; es referenciada por acumulaciones. |
| **Recompensa** | Beneficio ofrecido dentro de un programa, con estado y modalidad de stock. | Pertenece a programa; tiene versiones y canjes. |
| **Versión de recompensa** | Conserva costo, condiciones, vigencia, nombre, descripción e imagen aplicables en un periodo. | Pertenece a recompensa; es referenciada por solicitudes y confirmaciones. |
| **Stock de recompensa** | Cantidad compartida por el negocio cuando el stock es limitado. | Pertenece a recompensa; cambia atómicamente con confirmaciones y reversiones válidas. |

Las solicitudes pendientes se invalidarán por cambios de costo, condiciones de canje, vigencia o desactivación. Los cambios de nombre, imagen, descripción informativa o stock no las invalidarán; el stock siempre se revalidará al confirmar. Los canjes ya confirmados conservarán su referencia histórica.

### Saldos y operaciones

| Entidad | Propósito | Relaciones principales |
|---|---|---|
| **`loyalty_accounts`** | Saldo materializado de beneficios de una inscripción dentro de un programa. | Pertenece a inscripción, negocio y programa; tiene movimientos. |
| **`loyalty_transactions`** | Libro inmutable de acumulaciones, canjes y compensaciones, con saldo afectado y contexto histórico. | Pertenece a cuenta; referencia operación de origen, versión de reglas, sucursal y actor cuando aplique. |
| **Operación de acumulación** | Evidencia de una compra o visita válida y su monto exacto cuando corresponda. | Pertenece a negocio, sucursal e inscripción; identifica al personal autorizado y origina como máximo una acumulación efectiva por clave idempotente. |
| **Clave idempotente** | Identifica de manera estable un intento lógico para devolver el mismo resultado ante reintentos. | Se asocia a una operación crítica y a un alcance por definir. |
| **Reversión** | Solicitud autorizada que produce movimientos compensatorios sin modificar el original. | Referencia una operación original, propietario, motivo y resultado. |

El saldo nunca se actualiza sin crear el movimiento en la misma transacción. La suma del libro y el saldo materializado deberán poder reconciliarse.

### Canjes y QR

| Entidad | Propósito | Relaciones principales |
|---|---|---|
| **Solicitud de canje** | Intención temporal con estado; no reserva saldo ni stock. | Pertenece a inscripción, recompensa y versión de recompensa. |
| **Autorización de canje** | Secreto opaco de un solo uso con expiración de cinco minutos y revocación. | Pertenece a solicitud de canje. |
| **Confirmación de canje** | Resultado transaccional que deduce saldo y, si aplica, stock. | Referencia solicitud, cuenta, movimiento, empleado y sucursal. |
| **Entrega de recompensa** | Registra el paso posterior de `CONFIRMED` a `DELIVERED`. | Referencia canje, fecha y empleado responsable; no requiere fotografía ni firma. |
| **Identificador de negocio** | Token opaco y revocable para incorporación al programa. | Pertenece a negocio. |

El QR transportará una referencia opaca o token, no datos personales ni autorización implícita de acceso.

### Auditoría

| Entidad | Propósito | Relaciones principales |
|---|---|---|
| **Evento de auditoría** | Evidencia de acciones administrativas y operativas críticas. | Registra actor, negocio/contexto, acción, momento y metadatos mínimos. |

La auditoría no sustituye al libro de movimientos. Retención, acceso y protección de metadatos requieren definición legal y operativa.

## Relaciones cardinales principales

```text
Identidad 1 ── N Membresía de negocio N ── 1 Negocio
Membresía de negocio 1 ── N Autorización de sucursal N ── 1 Sucursal
Identidad 1 ── 0..1 Cliente 1 ── N Inscripción N ── 1 Negocio
Negocio 1 ── N Sucursal
Negocio 1 ── N Programa (máximo uno ACTIVE)
Programa 1 ── N Versión de programa
Programa 1 ── N Recompensa 1 ── N Versión de recompensa
Inscripción 1 ── N loyalty_accounts (según programas históricos)
loyalty_accounts 1 ── N loyalty_transactions
Solicitud de canje 1 ── 0..1 Confirmación de canje
Confirmación de canje 1 ── 0..1 Entrega de recompensa
Operación confirmada 1 ── 0..1 Reversión
```

## Invariantes conceptuales

| ID | Invariante | Reglas fuente |
|---|---|---|
| INV-001 | Ninguna cuenta de fidelización tiene saldo menor que cero. | RN-SAL-003, RN-REV-003 |
| INV-002 | Saldo y movimiento cambian atómicamente. | RN-SAL-001, RN-OPS-001 |
| INV-003 | Una operación original tiene como máximo una reversión exitosa. | RN-REV-002 |
| INV-004 | Una autorización de canje no se consume más de una vez ni después de cinco minutos. | RN-QR-003 |
| INV-005 | Un stock limitado no queda por debajo de cero. | RN-CAN-002, RN-CAN-003 |
| INV-006 | Una operación crítica repetida con la misma clave y alcance no duplica efectos. | RN-OPS-001 |
| INV-007 | Todo dato multiempresa pertenece a un negocio identificable y solo es accesible en su contexto. | RN-SEG-002 |
| INV-008 | Como máximo existe un programa `ACTIVE` por negocio. | RN-PRG-003 |
| INV-009 | Operaciones confirmadas y movimientos no se editan ni eliminan. | RN-AUD-002 |
| INV-010 | Un negocio suspendido no confirma acumulaciones ni canjes. | RN-NEG-006 |
| INV-011 | Un negocio cerrado no vuelve a otro estado y solo se cierra si cumple todas las precondiciones. | RN-NEG-007, RN-NEG-008 |
| INV-012 | Un canje `DELIVERED` no admite reversión ordinaria. | RN-CAN-004, RN-REV-004 |

## Pendientes para el diseño lógico y físico

- Estrategia física para hacer cumplir las transiciones de estados aprobadas.
- Datos mínimos de perfiles, negocios y sucursales.
- Alcance, formato, retención y respuesta de claves idempotentes.
- Estrategia de bloqueo/concurrencia y reconciliación de saldos.
- Representación exacta de PEN y política de decimales de entrada.
- Política de imágenes, límites y acceso en Storage.
- Retención de auditoría, privacidad y anonimización/eliminación legal.
- Índices y políticas RLS por entidad y rol.
- Traducción de las decisiones funcionales consolidadas a restricciones y permisos, sin definir SQL en esta etapa.
