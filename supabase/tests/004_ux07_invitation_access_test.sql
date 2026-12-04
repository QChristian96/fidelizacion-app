begin;

create extension if not exists pgtap with schema extensions;
select no_plan();

create temporary table ux07_state (key text primary key, value text not null);
grant select, insert, update on ux07_state to authenticated;

select has_column('public', 'business_join_codes', 'manual_code_derivation_version', 'UX-07 marca versión sin guardar código manual en claro');
select ok(not has_function_privilege('authenticated', 'private.derive_invitation_manual_code(text)', 'execute'), 'helper privado no ejecutable por authenticated');
select ok(not has_function_privilege('anon', 'private.derive_invitation_manual_code(text)', 'execute'), 'helper privado no ejecutable por anon');
select ok(not has_table_privilege('authenticated', 'public.business_join_codes', 'select,insert,update,delete'), 'sin acceso directo a invitaciones');
select ok(not has_table_privilege('anon', 'public.business_join_codes', 'select,insert,update,delete'), 'anon sin acceso directo');
select ok(not has_function_privilege('anon', 'public.get_business_setup(uuid)', 'execute'), 'anon no consulta panel');
select ok(not has_function_privilege('anon', 'public.regenerate_business_join_code(uuid)', 'execute'), 'anon no emite acceso');

insert into auth.users (
  id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at, is_anonymous
) values
  ('81000000-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'admin-ux07@test.local', extensions.crypt('Password123!', extensions.gen_salt('bf')), now(), '{}'::jsonb, '{}'::jsonb, now(), now(), false),
  ('82000000-0000-0000-0000-000000000002', 'authenticated', 'authenticated', 'owner-ux07@test.local', extensions.crypt('Password123!', extensions.gen_salt('bf')), now(), '{}'::jsonb, '{}'::jsonb, now(), now(), false),
  ('83000000-0000-0000-0000-000000000003', 'authenticated', 'authenticated', 'other-ux07@test.local', extensions.crypt('Password123!', extensions.gen_salt('bf')), now(), '{}'::jsonb, '{}'::jsonb, now(), now(), false),
  ('84000000-0000-0000-0000-000000000004', 'authenticated', 'authenticated', null, null, null, '{}'::jsonb, '{}'::jsonb, now(), now(), true),
  ('85000000-0000-0000-0000-000000000005', 'authenticated', 'authenticated', null, null, null, '{}'::jsonb, '{}'::jsonb, now(), now(), true);

select private.assign_first_platform_admin('81000000-0000-0000-0000-000000000001');
set local role authenticated;
set local request.jwt.claim.sub = '82000000-0000-0000-0000-000000000002';
set local request.jwt.claims = '{"sub":"82000000-0000-0000-0000-000000000002","role":"authenticated","is_anonymous":false}';

insert into ux07_state select 'business', public.register_business('Negocio UX07', null, 'Av. Prueba 123', 'Lima', 'Principal', '81000000-0000-4000-8000-000000000001') ->> 'business_id';
select lives_ok($test$select public.configure_initial_card((select value::uuid from ux07_state where key = 'business'), 'Tarjeta UX07', 20, false, 'Premio UX07', 5, 10)$test$, 'propietario configura tarjeta');
select throws_ok($test$select public.regenerate_business_join_code((select value::uuid from ux07_state where key = 'business'))$test$, 'P0001', null, 'PENDING no emite acceso');

set local request.jwt.claim.sub = '81000000-0000-0000-0000-000000000001';
set local request.jwt.claims = '{"sub":"81000000-0000-0000-0000-000000000001","role":"authenticated","is_anonymous":false}';
select lives_ok($test$select public.review_business((select value::uuid from ux07_state where key = 'business'), 'APPROVE', null)$test$, 'aprobación administrativa conserva contrato');
set local request.jwt.claim.sub = '82000000-0000-0000-0000-000000000002';
set local request.jwt.claims = '{"sub":"82000000-0000-0000-0000-000000000002","role":"authenticated","is_anonymous":false}';

select is(public.get_business_setup((select value::uuid from ux07_state where key = 'business')) ->> 'has_active_join_code', 'false', 'distingue negocio sin acceso');
select is(public.get_business_setup((select value::uuid from ux07_state where key = 'business')) -> 'join_code', 'null'::jsonb, 'no se genera acceso al consultar');
insert into ux07_state select 'first', public.regenerate_business_join_code((select value::uuid from ux07_state where key = 'business'))::text;
select matches((select value::jsonb ->> 'qr_token' from ux07_state where key = 'first'), '^[0-9a-f]{64}$', 'QR de 32 bytes conserva formato');
select matches((select value::jsonb ->> 'manual_code' from ux07_state where key = 'first'), '^[0-9]{6}$', 'código manual conserva formato');
select is(public.get_business_setup((select value::uuid from ux07_state where key = 'business')) -> 'join_code' ->> 'qr_token', (select value::jsonb ->> 'qr_token' from ux07_state where key = 'first'), 'propietario recupera QR emitido');
select is(public.get_business_setup((select value::uuid from ux07_state where key = 'business')) -> 'join_code' ->> 'manual_code', (select value::jsonb ->> 'manual_code' from ux07_state where key = 'first'), 'propietario recupera mismo código emitido');
select is(public.get_business_setup((select value::uuid from ux07_state where key = 'business')) ->> 'has_active_join_code', 'true', 'acceso emitido se reconoce como vigente');
select is(public.get_business_setup((select value::uuid from ux07_state where key = 'business')) -> 'join_code' ->> 'manual_code', (select value::jsonb ->> 'manual_code' from ux07_state where key = 'first'), 'lecturas repetidas mantienen código');
reset role;
select is((select manual_code_derivation_version::integer from public.business_join_codes where business_id = (select value::uuid from ux07_state where key = 'business') and revoked_at is null), 1, 'marcador de derivación v1 en nueva emisión');
select ok((select extensions.crypt((select value::jsonb ->> 'manual_code' from ux07_state where key = 'first'), manual_code_hash) = manual_code_hash from public.business_join_codes where business_id = (select value::uuid from ux07_state where key = 'business') and revoked_at is null), 'verificación sigue usando bcrypt');
select isnt((select manual_code_hash from public.business_join_codes where business_id = (select value::uuid from ux07_state where key = 'business') and revoked_at is null), (select value::jsonb ->> 'manual_code' from ux07_state where key = 'first'), 'verificador no es código en claro');
select is((select count(*)::integer from public.audit_events where business_id = (select value::uuid from ux07_state where key = 'business') and action = 'join_code.regenerated'), 1, 'lecturas no rotan ni generan auditoría de emisión');
select ok(not exists(select 1 from public.audit_events where business_id = (select value::uuid from ux07_state where key = 'business') and action like 'join_code.%' and (coalesce(metadata, '{}'::jsonb) ?| array['manual_code','qr_token','qr_public_token'])), 'auditoría no guarda códigos o token');

set local role authenticated;
set local request.jwt.claim.sub = '81000000-0000-0000-0000-000000000001';
set local request.jwt.claims = '{"sub":"81000000-0000-0000-0000-000000000001","role":"authenticated","is_anonymous":false}';
select is(public.get_business_setup((select value::uuid from ux07_state where key = 'business')) -> 'join_code' ->> 'manual_code', null::text, 'administrador sin membresía no recibe campo de código manual');
select throws_ok($test$select public.regenerate_business_join_code((select value::uuid from ux07_state where key = 'business'))$test$, '42501', null, 'administrador no propietario no reemplaza');
set local request.jwt.claim.sub = '83000000-0000-0000-0000-000000000003';
set local request.jwt.claims = '{"sub":"83000000-0000-0000-0000-000000000003","role":"authenticated","is_anonymous":false}';
insert into ux07_state select 'other_business', public.register_business('Otro negocio UX07', null, 'Av. Otra 456', 'Lima', 'Principal', '83000000-0000-4000-8000-000000000003') ->> 'business_id';
select throws_ok($test$select public.get_business_setup((select value::uuid from ux07_state where key = 'business'))$test$, '42501', null, 'otro propietario no recupera acceso ajeno');
select throws_ok($test$select public.regenerate_business_join_code((select value::uuid from ux07_state where key = 'business'))$test$, '42501', null, 'otro propietario no reemplaza acceso ajeno');
select throws_ok($test$select public.revoke_business_join_code((select value::uuid from ux07_state where key = 'business'))$test$, '42501', null, 'otro propietario no revoca acceso ajeno');
set local request.jwt.claim.sub = '84000000-0000-0000-0000-000000000004';
set local request.jwt.claims = '{"sub":"84000000-0000-0000-0000-000000000004","role":"authenticated","is_anonymous":true}';
select throws_ok($test$select public.get_business_setup((select value::uuid from ux07_state where key = 'business'))$test$, '42501', null, 'invitado no obtiene panel');
select is(public.join_business(null, (select value::uuid from ux07_state where key = 'business'), (select value::jsonb ->> 'manual_code' from ux07_state where key = 'first')) ->> 'created', 'true', 'cliente se afilia con código manual recuperable');
select ok(not (public.get_my_context()::text like '%"manual_code"%'), 'contexto cliente no expone campo de código');

set local request.jwt.claim.sub = '82000000-0000-0000-0000-000000000002';
set local request.jwt.claims = '{"sub":"82000000-0000-0000-0000-000000000002","role":"authenticated","is_anonymous":false}';
insert into ux07_state select 'second', public.regenerate_business_join_code((select value::uuid from ux07_state where key = 'business'))::text;
select isnt((select value::jsonb ->> 'qr_token' from ux07_state where key = 'second'), (select value::jsonb ->> 'qr_token' from ux07_state where key = 'first'), 'reemplazo genera QR diferente');
select isnt((select value::jsonb ->> 'manual_code' from ux07_state where key = 'second'), (select value::jsonb ->> 'manual_code' from ux07_state where key = 'first'), 'reemplazo no reutiliza código histórico');
select is(public.get_business_setup((select value::uuid from ux07_state where key = 'business')) -> 'join_code' ->> 'manual_code', (select value::jsonb ->> 'manual_code' from ux07_state where key = 'second'), 'recuperación devuelve solo nuevo acceso');
set local request.jwt.claim.sub = '85000000-0000-0000-0000-000000000005';
set local request.jwt.claims = '{"sub":"85000000-0000-0000-0000-000000000005","role":"authenticated","is_anonymous":true}';
select is(public.join_business((select value::jsonb ->> 'qr_token' from ux07_state where key = 'first'), null, null) ->> 'ok', 'false', 'QR reemplazado no incorpora');
select is(public.join_business(null, (select value::uuid from ux07_state where key = 'business'), (select value::jsonb ->> 'manual_code' from ux07_state where key = 'first')) ->> 'ok', 'false', 'código reemplazado no incorpora');
select is(public.join_business((select value::jsonb ->> 'qr_token' from ux07_state where key = 'second'), null, null) ->> 'created', 'true', 'nuevo QR incorpora');
select is(public.join_business(null, (select value::uuid from ux07_state where key = 'business'), (select value::jsonb ->> 'manual_code' from ux07_state where key = 'second')) ->> 'created', 'false', 'nuevo manual conserva afiliación sin duplicarla');

set local request.jwt.claim.sub = '82000000-0000-0000-0000-000000000002';
set local request.jwt.claims = '{"sub":"82000000-0000-0000-0000-000000000002","role":"authenticated","is_anonymous":false}';
select is(public.revoke_business_join_code((select value::uuid from ux07_state where key = 'business')) ->> 'revoked_count', '1', 'revoca acceso vigente');
select is(public.get_business_setup((select value::uuid from ux07_state where key = 'business')) -> 'join_code', 'null'::jsonb, 'no recupera acceso revocado');
select is(public.get_business_setup((select value::uuid from ux07_state where key = 'business')) ->> 'has_active_join_code', 'false', 'revocación deja negocio sin acceso vigente');
set local request.jwt.claim.sub = '84000000-0000-0000-0000-000000000004';
set local request.jwt.claims = '{"sub":"84000000-0000-0000-0000-000000000004","role":"authenticated","is_anonymous":true}';
select is(public.join_business(null, (select value::uuid from ux07_state where key = 'business'), (select value::jsonb ->> 'manual_code' from ux07_state where key = 'second')) ->> 'ok', 'false', 'manual revocado deja de funcionar');
select is((select count(*)::integer from jsonb_array_elements(public.get_my_context() -> 'enrollments') as enrollment where enrollment ->> 'business_id' = (select value from ux07_state where key = 'business')), 1, 'revocar conserva tarjeta existente');

-- Simulate pre-UX07 rows without rewriting published migration or legacy hashes.
reset role;
insert into public.business_join_codes (business_id, program_id, qr_token_hash, qr_public_token, manual_code_hash, created_by_user_id)
select business_id, id, extensions.digest(repeat('a7', 32), 'sha256'), repeat('a7', 32), extensions.crypt('654321', extensions.gen_salt('bf', 8)), '82000000-0000-0000-0000-000000000002'
from public.loyalty_programs where business_id = (select value::uuid from ux07_state where key = 'business') and status = 'ACTIVE';
set local role authenticated;
set local request.jwt.claim.sub = '82000000-0000-0000-0000-000000000002';
set local request.jwt.claims = '{"sub":"82000000-0000-0000-0000-000000000002","role":"authenticated","is_anonymous":false}';
select is(public.get_business_setup((select value::uuid from ux07_state where key = 'business')) -> 'join_code' ->> 'qr_token', repeat('a7', 32), 'QR público anterior permanece recuperable');
select is(public.get_business_setup((select value::uuid from ux07_state where key = 'business')) -> 'join_code' ->> 'manual_code', null::text, 'manual anterior no se inventa ni se recupera por fuerza bruta');
set local request.jwt.claim.sub = '84000000-0000-0000-0000-000000000004';
set local request.jwt.claims = '{"sub":"84000000-0000-0000-0000-000000000004","role":"authenticated","is_anonymous":true}';
select is(public.join_business(null, (select value::uuid from ux07_state where key = 'business'), '654321') ->> 'ok', 'true', 'manual anterior guardado sigue válido');

reset role;
update public.business_join_codes set revoked_at = now() where business_id = (select value::uuid from ux07_state where key = 'business') and revoked_at is null;
insert into public.business_join_codes (business_id, program_id, qr_token_hash, manual_code_hash, created_by_user_id)
select business_id, id, extensions.digest(repeat('b8', 32), 'sha256'), extensions.crypt('123456', extensions.gen_salt('bf', 8)), '82000000-0000-0000-0000-000000000002'
from public.loyalty_programs where business_id = (select value::uuid from ux07_state where key = 'business') and status = 'ACTIVE';
set local role authenticated;
set local request.jwt.claim.sub = '82000000-0000-0000-0000-000000000002';
set local request.jwt.claims = '{"sub":"82000000-0000-0000-0000-000000000002","role":"authenticated","is_anonymous":false}';
select is(public.get_business_setup((select value::uuid from ux07_state where key = 'business')) -> 'join_code', 'null'::jsonb, 'QR hash-only no se reconstruye');
select is(public.get_business_setup((select value::uuid from ux07_state where key = 'business')) ->> 'has_active_join_code', 'true', 'distingue QR hash-only activo de ausencia de acceso');
set local request.jwt.claim.sub = '85000000-0000-0000-0000-000000000005';
set local request.jwt.claims = '{"sub":"85000000-0000-0000-0000-000000000005","role":"authenticated","is_anonymous":true}';
select is(public.join_business(repeat('b8', 32), null, null) ->> 'ok', 'true', 'QR hash-only continúa vigente');
set local request.jwt.claim.sub = '82000000-0000-0000-0000-000000000002';
set local request.jwt.claims = '{"sub":"82000000-0000-0000-0000-000000000002","role":"authenticated","is_anonymous":false}';
insert into ux07_state select 'third', public.regenerate_business_join_code((select value::uuid from ux07_state where key = 'business'))::text;
select ok((select value::jsonb ->> 'manual_code' not in ('654321', '123456') from ux07_state where key = 'third'), 'emisión evita reutilizar códigos antiguos');
select is(public.get_business_setup((select value::uuid from ux07_state where key = 'business')) -> 'join_code' ->> 'manual_code', (select value::jsonb ->> 'manual_code' from ux07_state where key = 'third'), 'reemplazo expreso habilita recuperación');
reset role;
select is((select count(*)::integer from public.business_join_codes where business_id = (select value::uuid from ux07_state where key = 'business')), 5, 'se conservan cinco registros históricos y actual');
select is((select count(*)::integer from public.business_join_codes where business_id = (select value::uuid from ux07_state where key = 'business') and revoked_at is null), 1, 'un único acceso activo');

select * from finish();
rollback;
