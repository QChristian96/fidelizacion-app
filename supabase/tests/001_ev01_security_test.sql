begin;

create extension if not exists pgtap with schema extensions;
select plan(39);

select is(
  (
    select count(*)::integer
    from pg_tables
    where schemaname = 'public'
      and tablename in (
        'profiles', 'platform_admins', 'businesses', 'business_applications',
        'business_status_events', 'branches', 'business_memberships',
        'business_membership_roles', 'membership_branches', 'loyalty_programs',
        'program_versions', 'business_join_codes', 'customer_enrollments', 'audit_events',
        'rewards', 'reward_versions', 'reward_inventory'
      )
  ),
  17,
  'EV-01.1 conserva EV-01 y agrega únicamente las tres tablas comerciales previstas'
);

select is(
  (
    select count(*)::integer
    from pg_class as classes
    join pg_namespace as namespaces on namespaces.oid = classes.relnamespace
    where namespaces.nspname = 'public'
      and classes.relname in (
        'profiles', 'platform_admins', 'businesses', 'business_applications',
        'business_status_events', 'branches', 'business_memberships',
        'business_membership_roles', 'membership_branches', 'loyalty_programs',
        'program_versions', 'business_join_codes', 'customer_enrollments', 'audit_events',
        'rewards', 'reward_versions', 'reward_inventory'
      )
      and classes.relrowsecurity
  ),
  17,
  'RLS está habilitado en todas las tablas públicas EV-01 y EV-01.1'
);

select is(
  (
    select count(*)::integer
    from pg_class as classes
    join pg_namespace as namespaces on namespaces.oid = classes.relnamespace
    where namespaces.nspname = 'public'
      and classes.relname in (
        'profiles', 'platform_admins', 'businesses', 'business_applications',
        'business_status_events', 'branches', 'business_memberships',
        'business_membership_roles', 'membership_branches', 'loyalty_programs',
        'program_versions', 'business_join_codes', 'customer_enrollments', 'audit_events',
        'rewards', 'reward_versions', 'reward_inventory'
      )
      and has_table_privilege('anon', classes.oid, 'select,insert,update,delete')
  ),
  0,
  'anon no tiene privilegios directos sobre las tablas EV-01'
);

select is(
  (
    select count(*)::integer
    from pg_class as classes
    join pg_namespace as namespaces on namespaces.oid = classes.relnamespace
    where namespaces.nspname = 'public'
      and classes.relname in (
        'profiles', 'platform_admins', 'businesses', 'business_applications',
        'business_status_events', 'branches', 'business_memberships',
        'business_membership_roles', 'membership_branches', 'loyalty_programs',
        'program_versions', 'business_join_codes', 'customer_enrollments', 'audit_events',
        'rewards', 'reward_versions', 'reward_inventory'
      )
      and has_table_privilege('authenticated', classes.oid, 'select,insert,update,delete')
  ),
  0,
  'authenticated no accede directamente a tablas: solo RPC'
);

select ok(
  not has_column_privilege('authenticated', 'public.businesses', 'normalized_name', 'select'),
  'authenticated no lee columnas internas normalizadas'
);

select is(
  (
    select count(*)::integer
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'business_join_codes'
      and column_name = 'manual_code_fingerprint'
  ),
  0,
  'business_join_codes no almacena fingerprint SHA-256 del código manual'
);

select ok(
  to_regprocedure('public.bootstrap_first_platform_admin(text)') is null,
  'la RPC pública de bootstrap fue eliminada'
);

select ok(
  to_regclass('private.bootstrap_settings') is null,
  'la tabla de tokens de bootstrap fue eliminada'
);

select ok(
  to_regprocedure('private.assign_first_platform_admin(uuid)') is not null,
  'existe el procedimiento privilegiado de asignación inicial'
);

select ok(
  (
    select bool_and(functions.prosecdef and functions.proconfig @> array['search_path=""'])
    from pg_proc as functions
    join pg_namespace as namespaces on namespaces.oid = functions.pronamespace
    where namespaces.nspname = 'private'
      and functions.proname = 'assign_first_platform_admin'
  ),
  'el procedimiento de asignación es SECURITY DEFINER con search_path vacío'
);

select ok(
  not has_function_privilege('anon', 'private.assign_first_platform_admin(uuid)', 'execute'),
  'anon no ejecuta la asignación administrativa'
);

select ok(
  not has_function_privilege('authenticated', 'private.assign_first_platform_admin(uuid)', 'execute'),
  'authenticated no ejecuta la asignación administrativa'
);

select ok(
  has_schema_privilege('authenticated', 'private', 'usage'),
  'authenticated conserva USAGE en private solo para las funciones auxiliares de RLS'
);

select ok(
  not has_schema_privilege('anon', 'private', 'usage'),
  'anon no tiene USAGE en el esquema private'
);

select ok(
  has_function_privilege('authenticated', 'private.is_platform_admin()', 'execute'),
  'authenticated ejecuta únicamente las funciones auxiliares autorizadas de private'
);

select ok(
  (
    select bool_and(functions.prosecdef and functions.proconfig @> array['search_path=""'])
    from pg_proc as functions
    join pg_namespace as namespaces on namespaces.oid = functions.pronamespace
    where namespaces.nspname = 'public'
      and functions.proname in (
        'register_business', 'review_business', 'resubmit_business',
        'configure_stamp_program', 'activate_stamp_program',
        'regenerate_business_join_code', 'join_business', 'get_my_context',
        'list_business_review_queue', 'get_business_setup',
        'configure_initial_reward', 'replenish_initial_reward',
        'revoke_business_join_code'
      )
  ),
  'las RPC públicas son SECURITY DEFINER con search_path vacío'
);

select ok(
  not has_function_privilege('anon', 'public.register_business(text,text,text,text,text,uuid)', 'execute'),
  'anon no ejecuta RPC de registro de negocio'
);

select ok(
  has_function_privilege('authenticated', 'public.register_business(text,text,text,text,text,uuid)', 'execute'),
  'authenticated puede invocar la RPC autorizada'
);

insert into auth.users (
  id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at, is_anonymous
) values
  ('10000000-0000-0000-0000-000000000001', 'authenticated', 'authenticated',
   'admin@test.local', extensions.crypt('Password123!', extensions.gen_salt('bf')), now(),
   '{}'::jsonb, '{}'::jsonb, now(), now(), false),
  ('20000000-0000-0000-0000-000000000002', 'authenticated', 'authenticated',
   'owner@test.local', extensions.crypt('Password123!', extensions.gen_salt('bf')), now(),
   '{}'::jsonb, '{}'::jsonb, now(), now(), false),
  ('30000000-0000-0000-0000-000000000003', 'authenticated', 'authenticated',
   null, null, null, '{}'::jsonb, '{}'::jsonb, now(), now(), true),
  ('40000000-0000-0000-0000-000000000004', 'authenticated', 'authenticated',
   'unconfirmed@test.local', extensions.crypt('Password123!', extensions.gen_salt('bf')), null,
   '{}'::jsonb, '{}'::jsonb, now(), now(), false);

select is(
  (select count(*)::integer from public.profiles where user_id in (
    '10000000-0000-0000-0000-000000000001',
    '20000000-0000-0000-0000-000000000002',
    '30000000-0000-0000-0000-000000000003',
    '40000000-0000-0000-0000-000000000004'
  )),
  4,
  'el trigger crea perfiles para identidades permanentes e invitadas'
);

select throws_ok(
  $$select private.assign_first_platform_admin('30000000-0000-0000-0000-000000000003')$$,
  '42501',
  null,
  'un invitado no recibe privilegios administrativos'
);

select throws_ok(
  $$select private.assign_first_platform_admin('40000000-0000-0000-0000-000000000004')$$,
  '42501',
  null,
  'un usuario sin correo confirmado no recibe privilegios administrativos'
);

select throws_ok(
  $$select private.assign_first_platform_admin(null)$$,
  '22023',
  null,
  'la asignación rechaza un UUID nulo'
);

select results_eq(
  $$select private.assign_first_platform_admin('10000000-0000-0000-0000-000000000001')$$,
  array[true],
  'el operador privilegiado asigna el primer administrador confirmado'
);

select is(
  (select count(*)::integer from public.platform_admins where is_active),
  1,
  'solo queda un administrador activo'
);

select is(
  (
    select count(*)::integer
    from public.audit_events
    where action = 'platform_admin.assigned'
      and entity_id = '10000000-0000-0000-0000-000000000001'
      and metadata ->> 'method' = 'manual_privileged_procedure'
  ),
  1,
  'la asignación administrativa queda auditada'
);

select throws_ok(
  $$select private.assign_first_platform_admin('20000000-0000-0000-0000-000000000002')$$,
  '42501',
  null,
  'no se puede reemplazar al administrador ya asignado'
);

set local role authenticated;
set local request.jwt.claim.sub = '20000000-0000-0000-0000-000000000002';
set local request.jwt.claims = '{"sub":"20000000-0000-0000-0000-000000000002","role":"authenticated","is_anonymous":false}';

select results_eq(
  $$select public.get_my_context() ->> 'user_id'$$,
  array['20000000-0000-0000-0000-000000000002'],
  'el contexto RPC devuelve únicamente la identidad propia'
);

select is(
  (public.get_my_context() ->> 'is_platform_admin')::boolean,
  false,
  'un usuario permanente sin asignación no es administrador'
);

select throws_ok(
  $$select count(*) from public.profiles$$,
  '42501',
  null,
  'authenticated no lee perfiles directamente'
);

select throws_ok(
  $$select count(*) from public.businesses$$,
  '42501',
  null,
  'authenticated no lee negocios directamente'
);

select throws_ok(
  $$select count(*) from public.platform_admins$$,
  '42501',
  null,
  'authenticated no lee información administrativa directamente'
);

select throws_ok(
  $$select count(*) from public.business_join_codes$$,
  '42501',
  null,
  'authenticated no lee códigos de incorporación directamente'
);

select throws_ok(
  $$select count(*) from public.audit_events$$,
  '42501',
  null,
  'authenticated no lee auditoría directamente'
);

select throws_ok(
  $$select public.list_business_review_queue()$$,
  '42501',
  null,
  'un usuario no administrador no consulta la cola administrativa'
);

select throws_ok(
  $$select public.get_business_setup('99999999-9999-4999-8999-999999999999')$$,
  '42501',
  null,
  'un usuario ajeno no consulta la configuración de otro negocio'
);

select throws_ok(
  $$select private.assign_first_platform_admin('20000000-0000-0000-0000-000000000002')$$,
  '42501',
  null,
  'authenticated no ejecuta el procedimiento privilegiado'
);

set local request.jwt.claim.sub = '30000000-0000-0000-0000-000000000003';
set local request.jwt.claims = '{"sub":"30000000-0000-0000-0000-000000000003","role":"authenticated","is_anonymous":true}';

select throws_ok(
  $$update public.profiles set display_name = 'Invitado' returning user_id$$,
  '42501',
  null,
  'un invitado no modifica perfiles directamente'
);

set local request.jwt.claim.sub = '10000000-0000-0000-0000-000000000001';
set local request.jwt.claims = '{"sub":"10000000-0000-0000-0000-000000000001","role":"authenticated","is_anonymous":false}';

select is(
  (public.get_my_context() ->> 'is_platform_admin')::boolean,
  true,
  'el administrador confirmado obtiene el rol de plataforma por RPC'
);

reset role;

update public.platform_admins
set is_active = false
where user_id = '10000000-0000-0000-0000-000000000001';

select throws_ok(
  $$select private.assign_first_platform_admin('20000000-0000-0000-0000-000000000002')$$,
  '42501',
  null,
  'un administrador inactivo sigue bloqueando una segunda asignación inicial'
);

select * from finish();
rollback;
