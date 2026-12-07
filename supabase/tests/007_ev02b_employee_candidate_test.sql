begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

-- Validate the installed migration; no test-only schema creation.
select ok(not has_table_privilege('authenticated','private.employees','select,insert,update,delete'),'empleados sin acceso directo');
select ok(not has_table_privilege('anon','private.employees','select,insert,update,delete'),'anon sin acceso directo');
select ok(not has_function_privilege('anon','public.create_employee(uuid,text,uuid)','execute'),'anon no crea empleado');
select ok(not has_function_privilege('anon','public.list_employees(uuid)','execute'),'anon no lista empleados');
select ok(not has_function_privilege('anon','public.disable_employee(uuid,uuid)','execute'),'anon no desactiva empleados');
create temporary table ev02b_state(key text primary key,value text not null);
grant select,insert,update on ev02b_state to authenticated;
insert into auth.users(id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at,is_anonymous) values
('b1100000-0000-0000-0000-000000000001','authenticated','authenticated','ev02b-admin@test.local',extensions.crypt('Password123!',extensions.gen_salt('bf')),now(),'{}','{}',now(),now(),false),
('b1200000-0000-0000-0000-000000000002','authenticated','authenticated','ev02b-owner@test.local',extensions.crypt('Password123!',extensions.gen_salt('bf')),now(),'{}','{}',now(),now(),false),
('b1300000-0000-0000-0000-000000000003','authenticated','authenticated','ev02b-other@test.local',extensions.crypt('Password123!',extensions.gen_salt('bf')),now(),'{}','{}',now(),now(),false),
('b1400000-0000-0000-0000-000000000004','authenticated','authenticated',null,null,null,'{}','{}',now(),now(),true);
select private.assign_first_platform_admin('b1100000-0000-0000-0000-000000000001');
set local role authenticated;
set local request.jwt.claim.sub='b1200000-0000-0000-0000-000000000002';
set local request.jwt.claims='{"sub":"b1200000-0000-0000-0000-000000000002","role":"authenticated","is_anonymous":false}';
insert into ev02b_state select 'business',public.register_business('Negocio EV02B',null,'Av. Prueba 123','Lima','Principal','b2100000-0000-4000-8000-000000000001')->>'business_id';
select is(public.list_employees((select value::uuid from ev02b_state where key='business')),'[]'::jsonb,'equipo vacío real');
select throws_ok($q$select public.create_employee((select value::uuid from ev02b_state where key='business'),'Andrea','b2200000-0000-4000-8000-000000000001')$q$,'P0001',null,'negocio pendiente no agrega');
select lives_ok($q$select public.configure_initial_card((select value::uuid from ev02b_state where key='business'),'Tarjeta',15,false,'Pizza',8,10)$q$,'preparar programa');
set local request.jwt.claim.sub='b1100000-0000-0000-0000-000000000001';
set local request.jwt.claims='{"sub":"b1100000-0000-0000-0000-000000000001","role":"authenticated","is_anonymous":false}';
select lives_ok($q$select public.review_business((select value::uuid from ev02b_state where key='business'),'APPROVE',null)$q$,'aprobar negocio');
set local request.jwt.claim.sub='b1200000-0000-0000-0000-000000000002';
set local request.jwt.claims='{"sub":"b1200000-0000-0000-0000-000000000002","role":"authenticated","is_anonymous":false}';
select throws_ok($q$select public.create_employee((select value::uuid from ev02b_state where key='business'),'   ','b2200000-0000-4000-8000-000000000001')$q$,'22023',null,'rechaza nombre vacío');
insert into ev02b_state select 'employee',public.create_employee((select value::uuid from ev02b_state where key='business'),' Andrea ','b2200000-0000-4000-8000-000000000001')->>'id';
select is(public.list_employees((select value::uuid from ev02b_state where key='business'))->0->>'name','Andrea','nombre normalizado');
select is(public.list_employees((select value::uuid from ev02b_state where key='business'))->0->>'status','PENDING','no activa automáticamente');
select is(public.list_employees((select value::uuid from ev02b_state where key='business'))->0->>'branch_name','Principal','local principal');
select is(public.create_employee((select value::uuid from ev02b_state where key='business'),'Andrea','b2200000-0000-4000-8000-000000000001')->>'id',(select value from ev02b_state where key='employee'),'replay misma identidad');
select is(jsonb_array_length(public.list_employees((select value::uuid from ev02b_state where key='business'))),1,'replay no duplica');
select throws_ok($q$select public.create_employee((select value::uuid from ev02b_state where key='business'),'Otra','b2200000-0000-4000-8000-000000000001')$q$,'22023',null,'replay payload diferente rechazado');
set local request.jwt.claim.sub='b1300000-0000-0000-0000-000000000003';
set local request.jwt.claims='{"sub":"b1300000-0000-0000-0000-000000000003","role":"authenticated","is_anonymous":false}';
select throws_ok($q$select public.list_employees((select value::uuid from ev02b_state where key='business'))$q$,'42501',null,'tercero no lista');
select throws_ok($q$select public.create_employee((select value::uuid from ev02b_state where key='business'),'Otro','b2200000-0000-4000-8000-000000000002')$q$,'42501',null,'tercero no crea');
select throws_ok($q$select public.disable_employee((select value::uuid from ev02b_state where key='business'),(select value::uuid from ev02b_state where key='employee'))$q$,'42501',null,'tercero no desactiva');
set local request.jwt.claim.sub='b1400000-0000-0000-0000-000000000004';
set local request.jwt.claims='{"sub":"b1400000-0000-0000-0000-000000000004","role":"authenticated","is_anonymous":true}';
select throws_ok($q$select public.list_employees((select value::uuid from ev02b_state where key='business'))$q$,'42501',null,'invitado no lista');
select throws_ok($q$select public.create_employee((select value::uuid from ev02b_state where key='business'),'Otro','b2200000-0000-4000-8000-000000000002')$q$,'42501',null,'invitado no crea');
select throws_ok($q$select public.disable_employee((select value::uuid from ev02b_state where key='business'),(select value::uuid from ev02b_state where key='employee'))$q$,'42501',null,'invitado no desactiva');
set local request.jwt.claim.sub='b1200000-0000-0000-0000-000000000002';
set local request.jwt.claims='{"sub":"b1200000-0000-0000-0000-000000000002","role":"authenticated","is_anonymous":false}';
select is(public.disable_employee((select value::uuid from ev02b_state where key='business'),(select value::uuid from ev02b_state where key='employee'))->>'status','DISABLED','desactiva registro pendiente');
select is(public.disable_employee((select value::uuid from ev02b_state where key='business'),(select value::uuid from ev02b_state where key='employee'))->>'status','DISABLED','desactivación idempotente');
reset role;
select is((select count(*)::int from public.business_memberships where business_id=(select value::uuid from ev02b_state where key='business')),1,'no crea membresía de empleado antes de activar');
select is((select count(*)::int from public.audit_events where entity_id=(select value::uuid from ev02b_state where key='employee') and action='EMPLOYEE_CREATED'),1,'auditoría alta una sola vez');
select is((select count(*)::int from public.audit_events where entity_id=(select value::uuid from ev02b_state where key='employee') and action='EMPLOYEE_DISABLED'),1,'auditoría baja una sola vez');
select * from finish();
rollback;
