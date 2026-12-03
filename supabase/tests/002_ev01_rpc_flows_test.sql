begin;

create extension if not exists pgtap with schema extensions;
select plan(45);

create temporary table ev01_state (
  key text primary key,
  value text not null
);
grant select, insert, update on ev01_state to authenticated;

insert into auth.users (
  id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at, is_anonymous
) values
  ('11000000-0000-0000-0000-000000000001', 'authenticated', 'authenticated',
   'admin-flow@test.local', extensions.crypt('Password123!', extensions.gen_salt('bf')), now(),
   '{}'::jsonb, '{}'::jsonb, now(), now(), false),
  ('22000000-0000-0000-0000-000000000002', 'authenticated', 'authenticated',
   'owner-flow@test.local', extensions.crypt('Password123!', extensions.gen_salt('bf')), now(),
   '{}'::jsonb, '{}'::jsonb, now(), now(), false),
  ('33000000-0000-0000-0000-000000000003', 'authenticated', 'authenticated',
   'outsider-flow@test.local', extensions.crypt('Password123!', extensions.gen_salt('bf')), now(),
   '{}'::jsonb, '{}'::jsonb, now(), now(), false),
  ('44000000-0000-0000-0000-000000000004', 'authenticated', 'authenticated',
   null, null, null, '{}'::jsonb, '{}'::jsonb, now(), now(), true),
  ('55000000-0000-0000-0000-000000000005', 'authenticated', 'authenticated',
   null, null, null, '{}'::jsonb, '{}'::jsonb, now(), now(), true),
  ('66000000-0000-0000-0000-000000000006', 'authenticated', 'authenticated',
   'other-flow@test.local', extensions.crypt('Password123!', extensions.gen_salt('bf')), now(),
   '{}'::jsonb, '{}'::jsonb, now(), now(), false);

select private.assign_first_platform_admin('11000000-0000-0000-0000-000000000001');

set local role authenticated;
set local request.jwt.claim.sub = '44000000-0000-0000-0000-000000000004';
set local request.jwt.claims = '{"sub":"44000000-0000-0000-0000-000000000004","role":"authenticated","is_anonymous":true}';

select throws_ok(
  $$select public.register_business(
    'Negocio invitado', null, 'Dirección invitada 123', 'Lima', 'Principal',
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
  )$$,
  '42501',
  null,
  'un invitado no registra negocios'
);

set local request.jwt.claim.sub = '22000000-0000-0000-0000-000000000002';
set local request.jwt.claims = '{"sub":"22000000-0000-0000-0000-000000000002","role":"authenticated","is_anonymous":false}';

insert into ev01_state (key, value)
select 'registration', public.register_business(
  'Cafetería Central', '20123456789', 'Av. Principal 123', 'Miraflores', 'Principal',
  'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'
)::text;

insert into ev01_state (key, value)
select 'business_id', (value::jsonb ->> 'business_id')
from ev01_state where key = 'registration';

select results_eq(
  $$select value::jsonb ->> 'status' from ev01_state where key = 'registration'$$,
  array['PENDING'],
  'el registro crea un negocio pendiente'
);

select results_eq(
  $$select (public.register_business(
    'Cafetería Central', '20123456789', 'Av. Principal 123', 'Miraflores', 'Principal',
    'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'
  ) ->> 'idempotent_replay')::boolean$$,
  array[true],
  'repetir el registro con la misma clave no duplica el negocio'
);

reset role;
select is(
  (select count(*)::integer from public.businesses),
  1,
  'solo existe un negocio tras el reintento idempotente'
);
set local role authenticated;
set local request.jwt.claim.sub = '22000000-0000-0000-0000-000000000002';
set local request.jwt.claims = '{"sub":"22000000-0000-0000-0000-000000000002","role":"authenticated","is_anonymous":false}';

select throws_ok(
  $$select public.review_business(
    (select value::uuid from ev01_state where key = 'business_id'), 'APPROVE', null
  )$$,
  '42501',
  null,
  'el propietario no aprueba su propio negocio'
);

set local request.jwt.claim.sub = '11000000-0000-0000-0000-000000000001';
set local request.jwt.claims = '{"sub":"11000000-0000-0000-0000-000000000001","role":"authenticated","is_anonymous":false}';

select is(
  (select count(*)::integer from public.list_business_review_queue()),
  1,
  'el administrador ve la solicitud pendiente'
);

select results_eq(
  $$select public.review_business(
    (select value::uuid from ev01_state where key = 'business_id'), 'APPROVE', null
  ) ->> 'status'$$,
  array['ACTIVE'],
  'el administrador aprueba manualmente el negocio'
);

set local request.jwt.claim.sub = '22000000-0000-0000-0000-000000000002';
set local request.jwt.claims = '{"sub":"22000000-0000-0000-0000-000000000002","role":"authenticated","is_anonymous":false}';

select results_eq(
  $$select public.configure_stamp_program(
    (select value::uuid from ev01_state where key = 'business_id'),
    'Cinco visitas', 10.00, false
  ) ->> 'status'$$,
  array['DRAFT'],
  'el propietario configura el programa mínimo de sellos'
);

select results_eq(
  $$select public.configure_initial_reward(
    (select value::uuid from ev01_state where key = 'business_id'),
    'Café gratis', 5, 0
  ) ->> 'program_status'$$,
  array['ACTIVE'],
  'la recompensa inicial con stock cero completa y activa la configuración comercial'
);

select results_eq(
  $$select public.activate_stamp_program(
    (select value::uuid from ev01_state where key = 'business_id')
  ) ->> 'status'$$,
  array['ACTIVE'],
  'el propietario activa el programa con sucursal activa'
);

insert into ev01_state (key, value)
select 'join_code', public.regenerate_business_join_code(
  (select value::uuid from ev01_state where key = 'business_id')
)::text;

select matches(
  (select value::jsonb ->> 'manual_code' from ev01_state where key = 'join_code'),
  '^[0-9]{6}$',
  'el código manual contiene seis dígitos'
);

set local request.jwt.claim.sub = '44000000-0000-0000-0000-000000000004';
set local request.jwt.claims = '{"sub":"44000000-0000-0000-0000-000000000004","role":"authenticated","is_anonymous":true}';

insert into ev01_state (key, value)
select 'first_join', public.join_business(
  null,
  (select value::uuid from ev01_state where key = 'business_id'),
  (select value::jsonb ->> 'manual_code' from ev01_state where key = 'join_code')
)::text;

select results_eq(
  $$select (value::jsonb ->> 'ok')::boolean from ev01_state where key = 'first_join'$$,
  array[true],
  'el invitado se afilia con el código válido'
);

select results_eq(
  $$select (value::jsonb ->> 'created')::boolean from ev01_state where key = 'first_join'$$,
  array[true],
  'la primera afiliación crea el registro'
);

select results_eq(
  $$select (public.join_business(
    null,
    (select value::uuid from ev01_state where key = 'business_id'),
    (select value::jsonb ->> 'manual_code' from ev01_state where key = 'join_code')
  ) ->> 'created')::boolean$$,
  array[false],
  'la afiliación repetida es idempotente'
);

reset role;
select is(
  (select count(*)::integer from public.customer_enrollments),
  1,
  'no se crean afiliaciones duplicadas'
);
set local role authenticated;
set local request.jwt.claim.sub = '22000000-0000-0000-0000-000000000002';
set local request.jwt.claims = '{"sub":"22000000-0000-0000-0000-000000000002","role":"authenticated","is_anonymous":false}';

select is(
  (public.get_business_setup(
    (select value::uuid from ev01_state where key = 'business_id')
  ) -> 'program' ->> 'rules_locked')::boolean,
  true,
  'la primera afiliación bloquea las reglas estructurales'
);

select throws_ok(
  $$select public.configure_stamp_program(
    (select value::uuid from ev01_state where key = 'business_id'),
    'Cinco visitas', 20.00, false
  )$$,
  'P0001',
  null,
  'las reglas no cambian después de la primera afiliación'
);

select lives_ok(
  $$select public.configure_stamp_program(
    (select value::uuid from ev01_state where key = 'business_id'),
    'Nombre cosmético nuevo', 10.00, false
  )$$,
  'la edición cosmética permanece permitida'
);

insert into ev01_state (key, value)
select 'old_manual_code', value::jsonb ->> 'manual_code'
from ev01_state where key = 'join_code';

insert into ev01_state (key, value)
select 'rotated_code', public.regenerate_business_join_code(
  (select value::uuid from ev01_state where key = 'business_id')
)::text;

select matches(
  (select value::jsonb ->> 'manual_code' from ev01_state where key = 'rotated_code'),
  '^[0-9]{6}$',
  'la rotación genera un código manual de seis dígitos'
);

set local request.jwt.claim.sub = '33000000-0000-0000-0000-000000000003';
set local request.jwt.claims = '{"sub":"33000000-0000-0000-0000-000000000003","role":"authenticated","is_anonymous":false}';

select results_eq(
  $$select (public.join_business(
    null,
    (select value::uuid from ev01_state where key = 'business_id'),
    (select value from ev01_state where key = 'old_manual_code')
  ) ->> 'ok')::boolean$$,
  array[false],
  'el código revocado ya no permite afiliarse'
);

select results_eq(
  $$select (public.join_business(
    null,
    (select value::uuid from ev01_state where key = 'business_id'),
    (select value::jsonb ->> 'manual_code' from ev01_state where key = 'rotated_code')
  ) ->> 'ok')::boolean$$,
  array[true],
  'el código rotado permite afiliarse'
);

select throws_ok(
  $$select public.get_business_setup(
    (select value::uuid from ev01_state where key = 'business_id')
  )$$,
  '42501',
  null,
  'un cliente afiliado no obtiene la configuración administrativa'
);

set local request.jwt.claim.sub = '66000000-0000-0000-0000-000000000006';
set local request.jwt.claims = '{"sub":"66000000-0000-0000-0000-000000000006","role":"authenticated","is_anonymous":false}';

select is(
  jsonb_array_length(public.get_my_context() -> 'memberships'),
  0,
  'un usuario ajeno no ve membresías de otros negocios'
);

select is(
  jsonb_array_length(public.get_my_context() -> 'enrollments'),
  0,
  'un usuario ajeno no ve afiliaciones de otros clientes'
);

select throws_ok(
  $$select public.get_business_setup(
    (select value::uuid from ev01_state where key = 'business_id')
  )$$,
  '42501',
  null,
  'un usuario ajeno no consulta la configuración de otro negocio'
);

select throws_ok(
  $$select count(*) from public.businesses$$,
  '42501',
  null,
  'un usuario ajeno no lee negocios directamente'
);

select throws_ok(
  $$select count(*) from public.profiles$$,
  '42501',
  null,
  'un usuario ajeno no lee perfiles directamente'
);

select throws_ok(
  $$select count(*) from public.audit_events$$,
  '42501',
  null,
  'un usuario ajeno no lee auditoría directamente'
);

select throws_ok(
  $$select public.list_business_review_queue()$$,
  '42501',
  null,
  'un usuario ajeno no consulta la cola administrativa'
);

set local request.jwt.claim.sub = '44000000-0000-0000-0000-000000000004';
set local request.jwt.claims = '{"sub":"44000000-0000-0000-0000-000000000004","role":"authenticated","is_anonymous":true}';

select is(
  (public.join_business(null, null, null) ->> 'ok')::boolean,
  false,
  'join_business rechaza todos los argumentos nulos'
);

select is(
  (public.join_business('', null, null) ->> 'ok')::boolean,
  false,
  'join_business rechaza un token QR vacío'
);

select is(
  (public.join_business(
    null,
    (select value::uuid from ev01_state where key = 'business_id'),
    ''
  ) ->> 'ok')::boolean,
  false,
  'join_business rechaza un código manual vacío'
);

select is(
  (public.join_business(
    null,
    (select value::uuid from ev01_state where key = 'business_id'),
    '12345'
  ) ->> 'ok')::boolean,
  false,
  'join_business rechaza un código manual inválido'
);

select is(
  (public.join_business(
    null,
    (select value::uuid from ev01_state where key = 'business_id'),
    null
  ) ->> 'ok')::boolean,
  false,
  'join_business rechaza un código manual nulo'
);

insert into ev01_state (key, value)
select 'invalid_code', case
  when (select value::jsonb ->> 'manual_code' from ev01_state where key = 'rotated_code') = '000000'
    then '000001'
  else '000000'
end;

set local request.jwt.claim.sub = '55000000-0000-0000-0000-000000000005';
set local request.jwt.claims = '{"sub":"55000000-0000-0000-0000-000000000005","role":"authenticated","is_anonymous":true}';

select public.join_business(
  null,
  (select value::uuid from ev01_state where key = 'business_id'),
  (select value from ev01_state where key = 'invalid_code')
)
from generate_series(1, 10);

select is(
  (public.join_business(
    null,
    (select value::uuid from ev01_state where key = 'business_id'),
    (select value from ev01_state where key = 'invalid_code')
  ) ->> 'ok')::boolean,
  false,
  'el intento posterior al límite sigue rechazado'
);

reset role;
select is(
  (
    select count(*)::integer
    from public.audit_events
    where actor_user_id = '55000000-0000-0000-0000-000000000005'
      and action = 'customer.join_failed'
  ),
  10,
  'el límite registra como máximo diez fallos por identidad'
);

set local role authenticated;
set local request.jwt.claim.sub = '11000000-0000-0000-0000-000000000001';
set local request.jwt.claims = '{"sub":"11000000-0000-0000-0000-000000000001","role":"authenticated","is_anonymous":false}';

select throws_ok(
  $$select public.review_business(
    (select value::uuid from ev01_state where key = 'business_id'), null, null
  )$$,
  '22023',
  null,
  'review_business rechaza una decisión nula'
);

select throws_ok(
  $$select public.review_business(
    (select value::uuid from ev01_state where key = 'business_id'), '', null
  )$$,
  '22023',
  null,
  'review_business rechaza una decisión vacía'
);

select is(
  (public.get_my_context() ->> 'is_platform_admin')::boolean,
  true,
  'el administrador confirmado conserva el rol de plataforma'
);

select is(
  (select count(*)::integer from public.list_business_review_queue()),
  0,
  'la cola administrativa queda vacía tras la aprobación'
);

set local request.jwt.claim.sub = '22000000-0000-0000-0000-000000000002';
set local request.jwt.claims = '{"sub":"22000000-0000-0000-0000-000000000002","role":"authenticated","is_anonymous":false}';

select throws_ok(
  $$select public.register_business(
    '', null, 'Dirección válida 123', 'Lima', 'Principal',
    'cccccccc-cccc-4ccc-8ccc-cccccccccccc'
  )$$,
  '22023',
  null,
  'register_business rechaza un nombre vacío'
);

select throws_ok(
  $$select public.register_business(
    'Negocio válido', null, 'Dirección válida 123', 'Lima', null,
    'dddddddd-dddd-4ddd-8ddd-dddddddddddd'
  )$$,
  '22023',
  null,
  'register_business rechaza una sucursal nula'
);

select throws_ok(
  $$select public.configure_stamp_program(
    (select value::uuid from ev01_state where key = 'business_id'), null, 0, false
  )$$,
  '22023',
  null,
  'configure_stamp_program rechaza un nombre nulo'
);

select throws_ok(
  $$select public.regenerate_business_join_code(null)$$,
  '42501',
  null,
  'regenerate_business_join_code rechaza un negocio nulo'
);

select is(
  (public.get_my_context() ->> 'is_platform_admin')::boolean,
  false,
  'el propietario no obtiene el rol de plataforma'
);

select * from finish();
rollback;
