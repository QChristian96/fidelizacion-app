# UX-07 — Preparación de migración pendiente

El código de frontend y los borradores SQL ya están en la rama `feature/ux07-invitations`. **No integrar ni desplegar la rama con estos dos borradores aún en docs/ux07.** El CLI de Supabase no estaba disponible en el entorno de edición remota; la descarga no fue posible. Se debe generar el archivo incremental con la versión fijada del CLI del proyecto (3.4.0) antes de colocar el SQL en `supabase/migrations`.

Desde la rama de trabajo local sincronizada y limpia, con dependencias instaladas por `npm ci`:

```powershell
npm.cmd exec -- supabase migration new --help
npm.cmd exec -- supabase migration new ux07_recoverable_invitation_code
$files = @(Get-ChildItem supabase/migrations/*_ux07_recoverable_invitation_code.sql)
if ($files.Count -ne 1 -or $files[0].Length -ne 0) { throw 'Se esperaba una única migración nueva vacía.' }
Move-Item -Force docs/ux07/ux07_recoverable_invitation_code.sql $files[0].FullName
Move-Item docs/ux07/004_ux07_invitation_access_test.sql supabase/tests/004_ux07_invitation_access_test.sql
git add -- supabase/migrations supabase/tests/004_ux07_invitation_access_test.sql docs/ux07
git diff --cached --stat
```

No ejecutar `db push`, reset, reparación ni SQL remoto. Commit/push únicamente en la rama autorizada y ejecutar el workflow manual de esa rama; debe validar las seis migraciones localmente, pruebas DB nuevas y anteriores, TypeScript, ESLint y build. El merge/despliegue requiere autorización explícita. Verificar que el dry-run remoto posterior aplique únicamente la sexta migración.

## Diseño

El código manual de incorporación (no autenticación ni autorización de caja/canje) se deriva para nuevas emisiones de un digest con dominio explícito sobre el token QR público aleatorio; el registro conserva solo bcrypt y un marcador de versión, no texto plano ni fingerprint del manual. Quien tiene el QR ya puede afiliarse: derivar el código no otorga una capacidad distinta. No usar este mecanismo para PIN de personal o autorización de canje. Se conserva comprobación bcrypt, no reutilización histórica, límite de intentos, orden de bloqueos, auditoría, revocación, roles y RLS. Los QR previos, incluidos hash-only, siguen válidos cuando elegibles; códigos antiguos no se reconstruyen. `get_business_setup` conserva el contrato anterior, añade `has_active_join_code` y `join_code.manual_code` solo para propietario permanente de negocio ACTIVE, versión 1; administrador sin membresía no recibe ese campo. El QR público ya era visible a admin autorizado. No se amplían grants de tablas.

Pruebas nuevas incluyen aislamiento, recuperación estable, bcrypt, no reuso, invalidación, conservación de afiliación y compatibilidad legacy. No ejecutadas en este entorno. Pruebas manuales: confirmaciones propias, cancelación sin RPC, QR/descarga/impresión aislada, compartir y fallback, copiar enlaces/código, reabrir/recargar/iniciar sesión desde otro dispositivo, código antiguo, reemplazo/revocación expresos, tamaños 320–430px y escritorio.
