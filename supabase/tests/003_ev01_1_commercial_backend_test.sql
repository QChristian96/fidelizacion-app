begin;

create extension if not exists pgtap with schema extensions;
select no_plan();

create temporary table ev01_1_state (
  key text primary key,
  value text not null
);
grant select, insert, update on ev01_1_state to authenticated;

select has_table('public', 'rewards', 'existe la persistencia de recompensas');
select has_table('public', 'reward_versions', 'existe el versionado de recompensas');
select has_table('public', 'reward_inventory', 'existe el inventario compartido');

select ok(
  (select relrowsecurity from pg_class where oid = 'public.rewards'::regclass),
  'rewards tiene RLS habilitado'
);
select ok(
  (select relrowsecurity from pg_class where oid = 'public.reward_versions'::regclass),
  'reward_versions tiene RLS habilitado'
);
select ok(
  (select relrowsecurity from pg_class where oid = 'public.reward_inventory'::regclass),
  'reward_inventory tiene RLS habilitado'
);

select ok(
  not has_table_privilege('authenticated', 'public.rewards', 'select,insert,update,delete'),
  'authenticated no accede directamente a rewards'
);
select ok(
  not has_table_privilege('authenticated', 'public.reward_versions', 'select,insert,update,delete'),
  'authenticated no accede directamente a reward_versions'
);
select ok(
  not has_table_privilege('authenticated', 'public.reward_inventory', 'select,insert,update,delete'),
  'authenticated no accede directamente a reward_inventory'
);
select ok(
  not has_table_privilege('anon', 'public.rewards', 'select,insert,update,delete'),
  'anon no accede directamente a tablas comerciales'
);

select ok(
  (
    select bool_and(functions.prosecdef and functions.proconfig @> array['search_path=""'])
    from pg_proc as functions
    join pg_namespace as namespaces on namespaces.oid = functions.pronamespace
    where namespaces.nspname = 'public'
      and functions.proname in (
        'configure_initial_reward', 'replenish_initial_reward',
        'revoke_business_join_code'
      )
  ),
  'las RPC comerciales son SECURITY DEFINER con search_path vacío'
);
select ok(
  has_function_privilege(
    'authenticated',
    'public.configure_initial_reward(uuid,text,integer,integer)',
    'execute'
  ),
  'authenticated puede invocar la configuración protegida'
);
select ok(
  not has_function_privilege(
    'anon',
    'public.configure_initial_reward(uuid,text,integer,integer)',
    'execute'
  ),
  'anon no configura recompensas'
);
select has_column(
  'public', 'business_join_codes', 'qr_public_token',
  'los QR nuevos tienen identificador público recuperable'
);
select ok(
  to_regprocedure('private.try_activate_stamp_program(uuid,uuid)') is not null,
  'existe la transición interna de activación condicionada'
);
select ok(
  not has_function_privilege(
    'authenticated',
    'private.try_activate_stamp_program(uuid,uuid)',
    'execute'
  ),
  'la activación interna no es ejecutable por clientes'
);

insert into auth.users (
  id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at, is_anonymous
) values
  ('71000000-0000-0000-0000-000000000001', 'authenticated', 'authenticated',
   'admin-commercial@test.local', extensions.crypt('Password123!', extensions.gen_salt('bf')), now(),
   '{}'::jsonb, '{}'::jsonb, now(), now(), false),
  ('72000000-0000-0000-0000-000000000002', 'authenticated', 'authenticated',
   'owner-a-commercial@test.local', extensions.crypt('Password123!', extensions.gen_salt('bf')), now(),
   '{}'::jsonb, '{}'::jsonb, now(), now(), false),
  ('73000000-0000-0000-0000-000000000003', 'authenticated', 'authenticated',
   'owner-b-commercial@test.local', extensions.crypt('Password123!', extensions.gen_salt('bf')), now(),
   '{}'::jsonb, '{}'::jsonb, now(), now(), false),
  ('74000000-0000-0000-0000-000000000004', 'authenticated', 'authenticated',
   'outsider-commercial@test.local', extensions.crypt('Password123!', extensions.gen_salt('bf')), now(),
   '{}'::jsonb, '{}'::jsonb, now(), now(), false),
  ('75000000-0000-0000-0000-000000000005', 'authenticated', 'authenticated',
   null, null, null, '{}'::jsonb, '{}'::jsonb, now(), now(), true),
  ('76000000-0000-0000-0000-000000000006', 'authenticated', 'authenticated',
   null, null, null, '{}'::jsonb, '{}'::jsonb, now(), now(), true);

select private.assign_first_platform_admin('71000000-0000-0000-0000-000000000001');

set local role authenticated;
set local request.jwt.claim.sub = '72000000-0000-0000-0000-000000000002';
set local request.jwt.claims = '{"sub":"72000000-0000-0000-0000-000000000002","role":"authenticated","is_anonymous":false}';

insert into ev01_1_state (key, value)
select 'business_a', public.register_business(
  'Cafetería Pendiente', null, 'Av. Comercial 101', 'Miraflores', 'Principal',
  'a1000000-0000-4000-8000-000000000001'
) ->> 'business_id';

select results_eq(
  $$select public.configure_stamp_program(
    (select value::uuid from ev01_1_state where key = 'business_a'),
    'Tarjeta pendiente', 10.00, false
  ) ->> 'status'$$,
  array['DRAFT'],
  'el propietario prepara el programa mientras el negocio está PENDING'
);

select results_eq(
  $$select public.configure_initial_reward(
    (select value::uuid from ev01_1_state where key = 'business_a'),
    'Café gratis', 5, 0
  ) ->> 'program_status'$$,
  array['DRAFT'],
  'stock cero es válido y no activa un negocio pendiente'
);

reset role;
select results_eq(
  $$select status from public.businesses
    where id = (select value::uuid from ev01_1_state where key = 'business_a')$$,
  array['PENDING'],
  'la preparación no autoriza ni aprueba el negocio'
);
select results_eq(
  $$select status from public.loyalty_programs
    where business_id = (select value::uuid from ev01_1_state where key = 'business_a')$$,
  array['DRAFT'],
  'la preparación anticipada permanece en borrador'
);
select is(
  (select available_quantity from public.reward_inventory),
  0,
  'el inventario persiste stock cero'
);

set local role authenticated;
set local request.jwt.claim.sub = '72000000-0000-0000-0000-000000000002';
set local request.jwt.claims = '{"sub":"72000000-0000-0000-0000-000000000002","role":"authenticated","is_anonymous":false}';

select throws_ok(
  $$select public.regenerate_business_join_code(
    (select value::uuid from ev01_1_state where key = 'business_a')
  )$$,
  'P0001',
  null,
  'un negocio pendiente no puede emitir QR operativo'
);

select results_eq(
  $$select (public.configure_initial_reward(
    (select value::uuid from ev01_1_state where key = 'business_a'),
    'Café gratis', 5, 0
  ) ->> 'changed')::boolean$$,
  array[false],
  'repetir la misma recompensa no crea versiones ni inventario duplicado'
);

set local request.jwt.claim.sub = '74000000-0000-0000-0000-000000000004';
set local request.jwt.claims = '{"sub":"74000000-0000-0000-0000-000000000004","role":"authenticated","is_anonymous":false}';

select throws_ok(
  $$select public.configure_initial_reward(
    (select value::uuid from ev01_1_state where key = 'business_a'),
    'Premio ajeno', 2, 1
  )$$,
  '42501',
  null,
  'otro tenant no configura la recompensa'
);

set local request.jwt.claim.sub = '72000000-0000-0000-0000-000000000002';
set local request.jwt.claims = '{"sub":"72000000-0000-0000-0000-000000000002","role":"authenticated","is_anonymous":false}';

select throws_ok(
  $$select public.configure_initial_reward(
    (select value::uuid from ev01_1_state where key = 'business_a'), 'Premio', 0, 0
  )$$,
  '22023', null, 'se rechaza costo cero'
);
select throws_ok(
  $$select public.configure_initial_reward(
    (select value::uuid from ev01_1_state where key = 'business_a'), 'Premio', -1, 0
  )$$,
  '22023', null, 'se rechaza costo negativo'
);
select throws_ok(
  $$select public.configure_initial_reward(
    (select value::uuid from ev01_1_state where key = 'business_a'), 'Premio', 1, -1
  )$$,
  '22023', null, 'se rechaza stock negativo'
);

set local request.jwt.claim.sub = '71000000-0000-0000-0000-000000000001';
set local request.jwt.claims = '{"sub":"71000000-0000-0000-0000-000000000001","role":"authenticated","is_anonymous":false}';

select results_eq(
  $$select public.review_business(
    (select value::uuid from ev01_1_state where key = 'business_a'), 'APPROVE', null
  ) ->> 'status'$$,
  array['ACTIVE'],
  'la aprobación continúa siendo exclusivamente administrativa'
);

reset role;
select results_eq(
  $$select status from public.loyalty_programs
    where business_id = (select value::uuid from ev01_1_state where key = 'business_a')$$,
  array['ACTIVE'],
  'aprobar después de configurar activa automáticamente el programa'
);
select is(
  (
    select count(*)::integer from public.audit_events
    where business_id = (select value::uuid from ev01_1_state where key = 'business_a')
      and action = 'program.activated'
  ),
  1,
  'la transición automática registra una sola activación'
);

set local role authenticated;
set local request.jwt.claim.sub = '72000000-0000-0000-0000-000000000002';
set local request.jwt.claims = '{"sub":"72000000-0000-0000-0000-000000000002","role":"authenticated","is_anonymous":false}';

select is(
  public.get_business_setup(
    (select value::uuid from ev01_1_state where key = 'business_a')
  ) -> 'reward' ->> 'name',
  'Café gratis',
  'el propietario recupera la recompensa persistida'
);
select is(
  public.get_business_setup(
    (select value::uuid from ev01_1_state where key = 'business_a')
  ) -> 'join_code',
  'null'::jsonb,
  'no se inventa un QR antes de emitirlo expresamente'
);

insert into ev01_1_state (key, value)
select 'join_code_a', public.regenerate_business_join_code(
  (select value::uuid from ev01_1_state where key = 'business_a')
)::text;

select matches(
  (select value::jsonb ->> 'qr_token' from ev01_1_state where key = 'join_code_a'),
  '^[0-9a-f]{64}$',
  'el QR público es aleatorio y opaco'
);
select matches(
  (select value::jsonb ->> 'manual_code' from ev01_1_state where key = 'join_code_a'),
  '^[0-9]{6}$',
  'la alternativa manual conserva seis dígitos'
);
select is(
  public.get_business_setup(
    (select value::uuid from ev01_1_state where key = 'business_a')
  ) -> 'join_code' ->> 'qr_token',
  (select value::jsonb ->> 'qr_token' from ev01_1_state where key = 'join_code_a'),
  'el propietario recupera el mismo QR estable al reabrir'
);

reset role;
select isnt(
  (select manual_code_hash from public.business_join_codes
   where business_id = (select value::uuid from ev01_1_state where key = 'business_a')
     and revoked_at is null),
  (select value::jsonb ->> 'manual_code' from ev01_1_state where key = 'join_code_a'),
  'el código manual no se almacena en texto plano'
);
select matches(
  (select manual_code_hash from public.business_join_codes
   where business_id = (select value::uuid from ev01_1_state where key = 'business_a')
     and revoked_at is null),
  '^\$2',
  'el código manual conserva verificador bcrypt'
);

set local role authenticated;
set local request.jwt.claim.sub = '75000000-0000-0000-0000-000000000005';
set local request.jwt.claims = '{"sub":"75000000-0000-0000-0000-000000000005","role":"authenticated","is_anonymous":true}';

select results_eq(
  $$select (public.join_business(
    (select value::jsonb ->> 'qr_token' from ev01_1_state where key = 'join_code_a'), null, null
  ) ->> 'created')::boolean$$,
  array[true],
  'el QR estable incorpora al cliente elegible'
);

select is(
  public.get_my_context() -> 'enrollments' -> 0 -> 'reward',
  jsonb_build_object('name', 'Café gratis', 'cost', 5, 'available', false),
  'cliente afiliado recibe premio real y agotamiento, sin inventario exacto'
);
select throws_ok(
  $test$select public.get_business_setup((select value::uuid from ev01_1_state where key = 'business_a'))$test$,
  '42501', null, 'el afiliado no accede al panel ni QR del propietario'
);

set local request.jwt.claim.sub = '72000000-0000-0000-0000-000000000002';
set local request.jwt.claims = '{"sub":"72000000-0000-0000-0000-000000000002","role":"authenticated","is_anonymous":false}';

select throws_ok(
  $$select public.configure_initial_reward(
    (select value::uuid from ev01_1_state where key = 'business_a'),
    'Café gratis', 6, 0
  )$$,
  'P0001', null, 'el costo inicial queda bloqueado tras la afiliación'
);
select lives_ok(
  $$select public.configure_initial_reward(
    (select value::uuid from ev01_1_state where key = 'business_a'),
    'Bebida gratis', 5, 0
  )$$,
  'el nombre cosmético puede cambiar tras la afiliación'
);

reset role;
select is(
  (
    select count(*)::integer
    from public.reward_versions as versions
    join public.rewards as rewards
      on rewards.business_id = versions.business_id and rewards.id = versions.reward_id
    where rewards.business_id = (select value::uuid from ev01_1_state where key = 'business_a')
  ),
  2,
  'el cambio cosmético conserva versionado histórico'
);

set local role authenticated;
set local request.jwt.claim.sub = '72000000-0000-0000-0000-000000000002';
set local request.jwt.claims = '{"sub":"72000000-0000-0000-0000-000000000002","role":"authenticated","is_anonymous":false}';

select throws_ok(
  $$select public.configure_initial_reward(
    (select value::uuid from ev01_1_state where key = 'business_a'),
    'Bebida gratis', 5, 1
  )$$,
  'P0001', null, 'el stock no se reescribe después de afiliar'
);

select results_eq(
  $$select (public.replenish_initial_reward(
    (select value::uuid from ev01_1_state where key = 'business_a'),
    5, 'a2000000-0000-4000-8000-000000000002'
  ) ->> 'available_quantity')::integer$$,
  array[5],
  'la reposición incrementa stock atómicamente'
);
select results_eq(
  $$select (public.replenish_initial_reward(
    (select value::uuid from ev01_1_state where key = 'business_a'),
    5, 'a2000000-0000-4000-8000-000000000002'
  ) ->> 'idempotent_replay')::boolean$$,
  array[true],
  'repetir la reposición no vuelve a sumar'
);

reset role;
select is(
  (select available_quantity from public.reward_inventory
   where business_id = (select value::uuid from ev01_1_state where key = 'business_a')),
  5,
  'el inventario conserva una sola reposición'
);

set local role authenticated;
set local request.jwt.claim.sub = '72000000-0000-0000-0000-000000000002';
set local request.jwt.claims = '{"sub":"72000000-0000-0000-0000-000000000002","role":"authenticated","is_anonymous":false}';

select throws_ok(
  $$select public.replenish_initial_reward(
    (select value::uuid from ev01_1_state where key = 'business_a'),
    4, 'a2000000-0000-4000-8000-000000000002'
  )$$,
  '22023', null, 'una clave idempotente no acepta otra cantidad'
);
select is(
  public.get_business_setup(
    (select value::uuid from ev01_1_state where key = 'business_a')
  ) -> 'join_code' ->> 'qr_token',
  (select value::jsonb ->> 'qr_token' from ev01_1_state where key = 'join_code_a'),
  'cambios cosméticos y reposición no rotan el QR'
);

select results_eq(
  $$select (public.revoke_business_join_code(
    (select value::uuid from ev01_1_state where key = 'business_a')
  ) ->> 'revoked_count')::integer$$,
  array[1],
  'la revocación expresa invalida el QR activo'
);
select results_eq(
  $$select (public.revoke_business_join_code(
    (select value::uuid from ev01_1_state where key = 'business_a')
  ) ->> 'idempotent_replay')::boolean$$,
  array[true],
  'repetir la revocación es idempotente'
);

set local request.jwt.claim.sub = '76000000-0000-0000-0000-000000000006';
set local request.jwt.claims = '{"sub":"76000000-0000-0000-0000-000000000006","role":"authenticated","is_anonymous":true}';

select results_eq(
  $$select (public.join_business(
    (select value::jsonb ->> 'qr_token' from ev01_1_state where key = 'join_code_a'), null, null
  ) ->> 'ok')::boolean$$,
  array[false],
  'el QR revocado deja de incorporar'
);
select results_eq(
  $$select (public.join_business(
    null,
    (select value::uuid from ev01_1_state where key = 'business_a'),
    (select value::jsonb ->> 'manual_code' from ev01_1_state where key = 'join_code_a')
  ) ->> 'ok')::boolean$$,
  array[false],
  'revocar el registro invalida también la alternativa manual'
);

-- Segundo orden: aprobación, configuración, recompensa. La sucursal inactiva
-- impide activar hasta que todas las precondiciones vuelven a coincidir.
set local request.jwt.claim.sub = '73000000-0000-0000-0000-000000000003';
set local request.jwt.claims = '{"sub":"73000000-0000-0000-0000-000000000003","role":"authenticated","is_anonymous":false}';

insert into ev01_1_state (key, value)
select 'business_b', public.register_business(
  'Panadería Aprobada', null, 'Av. Comercial 202', 'Barranco', 'Principal',
  'b1000000-0000-4000-8000-000000000001'
) ->> 'business_id';

set local request.jwt.claim.sub = '71000000-0000-0000-0000-000000000001';
set local request.jwt.claims = '{"sub":"71000000-0000-0000-0000-000000000001","role":"authenticated","is_anonymous":false}';
select lives_ok(
  $$select public.review_business(
    (select value::uuid from ev01_1_state where key = 'business_b'), 'APPROVE', null
  )$$,
  'el administrador puede aprobar antes de la configuración'
);

set local request.jwt.claim.sub = '73000000-0000-0000-0000-000000000003';
set local request.jwt.claims = '{"sub":"73000000-0000-0000-0000-000000000003","role":"authenticated","is_anonymous":false}';
select results_eq(
  $$select public.configure_stamp_program(
    (select value::uuid from ev01_1_state where key = 'business_b'),
    'Tarjeta aprobada', null, true
  ) ->> 'status'$$,
  array['DRAFT'],
  'aprobar primero no activa un programa sin recompensa'
);

reset role;
update public.branches set is_active = false
where business_id = (select value::uuid from ev01_1_state where key = 'business_b');
set local role authenticated;
set local request.jwt.claim.sub = '73000000-0000-0000-0000-000000000003';
set local request.jwt.claims = '{"sub":"73000000-0000-0000-0000-000000000003","role":"authenticated","is_anonymous":false}';

select results_eq(
  $$select public.configure_initial_reward(
    (select value::uuid from ev01_1_state where key = 'business_b'),
    'Pan gratis', 3, 2
  ) ->> 'program_status'$$,
  array['DRAFT'],
  'una sucursal inactiva bloquea la activación automática'
);

reset role;
update public.branches set is_active = true
where business_id = (select value::uuid from ev01_1_state where key = 'business_b');
set local role authenticated;
set local request.jwt.claim.sub = '73000000-0000-0000-0000-000000000003';
set local request.jwt.claims = '{"sub":"73000000-0000-0000-0000-000000000003","role":"authenticated","is_anonymous":false}';

select results_eq(
  $$select public.configure_initial_reward(
    (select value::uuid from ev01_1_state where key = 'business_b'),
    'Pan gratis', 3, 2
  ) ->> 'program_status'$$,
  array['ACTIVE'],
  'configurar después de aprobar activa cuando coinciden las precondiciones'
);

set local request.jwt.claim.sub = '72000000-0000-0000-0000-000000000002';
set local request.jwt.claims = '{"sub":"72000000-0000-0000-0000-000000000002","role":"authenticated","is_anonymous":false}';
select throws_ok(
  $$select public.get_business_setup(
    (select value::uuid from ev01_1_state where key = 'business_b')
  )$$,
  '42501', null, 'un propietario no lee la configuración de otro negocio'
);
select throws_ok(
  $$select public.replenish_initial_reward(
    (select value::uuid from ev01_1_state where key = 'business_b'),
    1, 'b2000000-0000-4000-8000-000000000002'
  )$$,
  '42501', null, 'un propietario no repone inventario de otro negocio'
);

-- Negocio legado: programa y afiliación existentes, sin premio inventado y QR hash-only.
reset role;
insert into public.businesses (
  id, name, normalized_name, address, normalized_address, district,
  normalized_district, status, created_by_user_id, request_key
) values (
  '77000000-0000-0000-0000-000000000007', 'Legado', 'legado',
  'Av. Legado 303', 'av. legado 303', 'Lima', 'lima', 'ACTIVE',
  '73000000-0000-0000-0000-000000000003',
  'c1000000-0000-4000-8000-000000000001'
);
insert into public.branches (business_id, name)
values ('77000000-0000-0000-0000-000000000007', 'Principal');
insert into public.business_memberships (id, business_id, user_id)
values (
  '77100000-0000-0000-0000-000000000007',
  '77000000-0000-0000-0000-000000000007',
  '73000000-0000-0000-0000-000000000003'
);
insert into public.business_membership_roles (
  business_id, membership_id, role, assigned_by_user_id
) values (
  '77000000-0000-0000-0000-000000000007',
  '77100000-0000-0000-0000-000000000007', 'OWNER',
  '73000000-0000-0000-0000-000000000003'
);
insert into public.loyalty_programs (
  id, business_id, name, status, rules_locked_at, created_by_user_id, activated_at
) values (
  '77200000-0000-0000-0000-000000000007',
  '77000000-0000-0000-0000-000000000007', 'Programa legado', 'ACTIVE', now(),
  '73000000-0000-0000-0000-000000000003', now()
);
insert into public.program_versions (
  business_id, program_id, version, minimum_purchase_amount,
  allow_visit_without_purchase, created_by_user_id
) values (
  '77000000-0000-0000-0000-000000000007',
  '77200000-0000-0000-0000-000000000007', 1, 0, true,
  '73000000-0000-0000-0000-000000000003'
);
insert into public.customer_enrollments (
  business_id, program_id, user_id, enrollment_source
) values (
  '77000000-0000-0000-0000-000000000007',
  '77200000-0000-0000-0000-000000000007',
  '75000000-0000-0000-0000-000000000005', 'QR'
);
insert into public.business_join_codes (
  business_id, program_id, qr_token_hash, manual_code_hash, created_by_user_id
) values (
  '77000000-0000-0000-0000-000000000007',
  '77200000-0000-0000-0000-000000000007',
  extensions.digest(repeat('ab', 32), 'sha256'),
  extensions.crypt('654321', extensions.gen_salt('bf', 8)),
  '73000000-0000-0000-0000-000000000003'
);

select is(
  (select count(*)::integer from public.rewards
   where business_id = '77000000-0000-0000-0000-000000000007'),
  0,
  'la migración no inventa recompensa para el negocio legado'
);

set local role authenticated;
set local request.jwt.claim.sub = '76000000-0000-0000-0000-000000000006';
set local request.jwt.claims = '{"sub":"76000000-0000-0000-0000-000000000006","role":"authenticated","is_anonymous":true}';
select results_eq(
  $$select (public.join_business(repeat('ab', 32), null, null) ->> 'ok')::boolean$$,
  array[false],
  'un QR legado no opera mientras falta recompensa'
);

set local request.jwt.claim.sub = '73000000-0000-0000-0000-000000000003';
set local request.jwt.claims = '{"sub":"73000000-0000-0000-0000-000000000003","role":"authenticated","is_anonymous":false}';
select throws_ok(
  $$select public.activate_stamp_program('77000000-0000-0000-0000-000000000007')$$,
  'P0001', null, 'H-01: programa legado ACTIVE sin recompensa no supera activación'
);
select lives_ok(
  $$select public.configure_initial_reward(
    '77000000-0000-0000-0000-000000000007', 'Premio legado', 4, 1
  )$$,
  'el propietario configura expresamente la primera recompensa legada'
);
select lives_ok(
  $$select public.activate_stamp_program('77000000-0000-0000-0000-000000000007')$$,
  'H-01: activación legada completa es idempotente'
);
select is(
  public.get_business_setup('77000000-0000-0000-0000-000000000007')
    -> 'join_code',
  'null'::jsonb,
  'no se intenta recuperar el token legado desde su hash'
);
select throws_ok(
  $$select public.configure_initial_reward(
    '77000000-0000-0000-0000-000000000007', 'Premio legado', 5, 1
  )$$,
  'P0001', null, 'el costo legado queda protegido tras configurarse con afiliaciones existentes'
);

set local request.jwt.claim.sub = '76000000-0000-0000-0000-000000000006';
set local request.jwt.claims = '{"sub":"76000000-0000-0000-0000-000000000006","role":"authenticated","is_anonymous":true}';
select results_eq(
  $$select (public.join_business(repeat('ab', 32), null, null) ->> 'ok')::boolean$$,
  array[true],
  'el QR hash-only conserva validez después de completar elegibilidad'
);

reset role;
select is(
  (select count(*)::integer from public.customer_enrollments
   where business_id = '77000000-0000-0000-0000-000000000007'
     and user_id = '75000000-0000-0000-0000-000000000005'),
  1,
  'la afiliación legada existente se conserva sin cambios'
);

set local role authenticated;
set local request.jwt.claim.sub = '75000000-0000-0000-0000-000000000005';
set local request.jwt.claims = '{"sub":"75000000-0000-0000-0000-000000000005","role":"authenticated","is_anonymous":true}';
select is(
  (select item -> 'reward' from jsonb_array_elements(public.get_my_context() -> 'enrollments') item where item ->> 'business_id' = (select value from ev01_1_state where key = 'business_a')),
  jsonb_build_object('name','Bebida gratis','cost',5,'available',true),
  'cliente recupera nombre vigente y disponibilidad tras reposición y revocación'
);
select is(
  (select count(*)::integer from jsonb_array_elements(public.get_my_context() -> 'enrollments') item where item ->> 'business_id' = (select value from ev01_1_state where key = 'business_b')),
  0, 'cliente no recibe premio de negocio no afiliado'
);

set local request.jwt.claim.sub = '73000000-0000-0000-0000-000000000003';
set local request.jwt.claims = '{"sub":"73000000-0000-0000-0000-000000000003","role":"authenticated","is_anonymous":false}';
insert into ev01_1_state (key, value)
select 'rejected_business', public.register_business('Negocio rechazado', null, 'Av. Revisión 404', 'Lima', 'Principal', 'c4000000-0000-4000-8000-000000000004') ->> 'business_id';

set local request.jwt.claim.sub = '71000000-0000-0000-0000-000000000001';
set local request.jwt.claims = '{"sub":"71000000-0000-0000-0000-000000000001","role":"authenticated","is_anonymous":false}';
select lives_ok(
  $test$select public.review_business((select value::uuid from ev01_1_state where key = 'rejected_business'), 'REJECT', 'Verificar dirección')$test$,
  'administrador registra motivo de rechazo'
);
set local request.jwt.claim.sub = '73000000-0000-0000-0000-000000000003';
set local request.jwt.claims = '{"sub":"73000000-0000-0000-0000-000000000003","role":"authenticated","is_anonymous":false}';
select is(public.get_business_setup((select value::uuid from ev01_1_state where key = 'rejected_business')) -> 'business' ->> 'rejection_reason', 'Verificar dirección', 'propietario recupera motivo real');
select lives_ok(
  $test$select public.resubmit_business((select value::uuid from ev01_1_state where key = 'rejected_business'), 'Negocio rechazado', null, 'Av. Revisión 405', 'Lima', 'c5000000-0000-4000-8000-000000000005')$test$,
  'propietario reenvía solicitud corregida'
);
select is(public.get_business_setup((select value::uuid from ev01_1_state where key = 'rejected_business')) -> 'business' ->> 'rejection_reason', null::text, 'motivo anterior no aparece durante nueva revisión');
set local request.jwt.claim.sub = '72000000-0000-0000-0000-000000000002';
set local request.jwt.claims = '{"sub":"72000000-0000-0000-0000-000000000002","role":"authenticated","is_anonymous":false}';
select throws_ok(
  $test$select public.get_business_setup((select value::uuid from ev01_1_state where key = 'rejected_business'))$test$,
  '42501', null, 'otro propietario no lee motivos de rechazo'
);
reset role;

-- F-02 y F-05: recuperación propia y rollback de preparación compuesta.
set local role authenticated;
set local request.jwt.claim.sub = '73000000-0000-0000-0000-000000000003';
set local request.jwt.claims = '{"sub":"73000000-0000-0000-0000-000000000003","role":"authenticated","is_anonymous":false}';
select is(public.recover_business_registration('c4000000-0000-4000-8000-000000000004') ->> 'business_id', (select value from ev01_1_state where key = 'rejected_business'), 'F-02 recupera solicitud propia');
select is(public.recover_business_registration('a1000000-0000-4000-8000-000000000001'), null::jsonb, 'F-02 clave ajena no revela solicitud');
select throws_ok(
  $test$select public.configure_initial_card((select value::uuid from ev01_1_state where key = 'rejected_business'), 'Tarjeta atómica', 12, false, 'Premio válido', 0, 3)$test$,
  '22023', null, 'F-05 rechaza premio inválido'
);
select is(public.get_business_setup((select value::uuid from ev01_1_state where key = 'rejected_business')) -> 'program', 'null'::jsonb, 'F-05 fallo revierte creación de programa');
select lives_ok(
  $test$select public.configure_initial_card((select value::uuid from ev01_1_state where key = 'rejected_business'), 'Tarjeta atómica', 12, false, 'Premio válido', 4, 3)$test$,
  'F-05 guarda ambas configuraciones'
);
select is(public.get_business_setup((select value::uuid from ev01_1_state where key = 'rejected_business')) -> 'reward' ->> 'cost', '4', 'F-05 premio persistido');
select throws_ok(
  $test$select public.configure_initial_card((select value::uuid from ev01_1_state where key = 'rejected_business'), 'Cambio parcial', 19, false, 'Premio válido', 0, 3)$test$,
  '22023', null, 'F-05 edición inválida'
);
select is(public.get_business_setup((select value::uuid from ev01_1_state where key = 'rejected_business')) -> 'program' ->> 'name', 'Tarjeta atómica', 'F-05 revierte edición de programa');
set local request.jwt.claim.sub = '74000000-0000-0000-0000-000000000004';
set local request.jwt.claims = '{"sub":"74000000-0000-0000-0000-000000000004","role":"authenticated","is_anonymous":false}';
select throws_ok(
  $test$select public.configure_initial_card((select value::uuid from ev01_1_state where key = 'rejected_business'), 'Ajeno', 0, false, 'Premio', 1, 0)$test$,
  '42501', null, 'F-05 conserva aislamiento'
);
reset role;
select ok(not has_function_privilege('anon', 'public.recover_business_registration(uuid)', 'execute'), 'anon no recupera solicitudes');
select ok(not has_function_privilege('anon', 'public.configure_initial_card(uuid,text,numeric,boolean,text,integer,integer)', 'execute'), 'anon no configura tarjeta');

select * from finish();
rollback;
