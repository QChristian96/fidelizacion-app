begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

-- EV02B.1 candidate DDL: exercised inside rollback-only pgTAP test.
-- Promote to a CLI-generated migration only after isolated validation.
create table private.employees (
 id uuid primary key default gen_random_uuid(),
 business_id uuid not null references public.businesses(id) on delete restrict,
 branch_id uuid not null,
 display_name text not null check (char_length(btrim(display_name)) between 1 and 60),
 status text not null default 'PENDING' check (status in ('PENDING','ACTIVE','DISABLED')),
 created_by_user_id uuid not null references auth.users(id) on delete restrict,
 request_key uuid not null,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 unique(business_id,id),
 unique(business_id,request_key),
 foreign key(business_id,branch_id) references public.branches(business_id,id) on delete restrict
);
alter table private.employees enable row level security;
revoke all on table private.employees from public,anon,authenticated;
create trigger employees_set_updated_at before update on private.employees for each row execute function private.set_updated_at();

create function public.list_employees(target_business_id uuid)
returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 perform private.assert_permanent_user();
 if not private.has_business_role(target_business_id,array['OWNER']) then raise exception 'No autorizado.' using errcode='42501'; end if;
 return coalesce((select jsonb_agg(jsonb_build_object('id',e.id,'name',e.display_name,'status',e.status,'branch_name',b.name) order by e.created_at,e.id)
 from private.employees e join public.branches b on b.business_id=e.business_id and b.id=e.branch_id
 where e.business_id=target_business_id),'[]'::jsonb);
end;
$$;

create function public.create_employee(target_business_id uuid,employee_name text,request_key uuid)
returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare
 actor uuid:=private.assert_permanent_user();
 b public.businesses%rowtype;
 br public.branches%rowtype;
 e private.employees%rowtype;
 clean_name text:=btrim(employee_name);
begin
 if not private.has_business_role(target_business_id,array['OWNER']) then raise exception 'No autorizado.' using errcode='42501'; end if;
 if request_key is null or clean_name is null or char_length(clean_name) not between 1 and 60 then raise exception 'Nombre inválido.' using errcode='22023'; end if;
 select * into b from public.businesses where id=target_business_id for update;
 if not private.has_business_role(target_business_id,array['OWNER']) then raise exception 'No autorizado.' using errcode='42501'; end if;
 select * into e from private.employees x where x.business_id=target_business_id and x.request_key=create_employee.request_key;
 if found then
   if e.created_by_user_id<>actor or e.display_name<>clean_name then raise exception 'Clave utilizada con otra solicitud.' using errcode='22023'; end if;
   return jsonb_build_object('id',e.id,'status',e.status,'idempotent_replay',true);
 end if;
 if b.status is distinct from 'ACTIVE' then raise exception 'Negocio no disponible.' using errcode='P0001'; end if;
 -- No primary flag exists. Use the original (oldest) branch, never silently move to another.
 select * into br from public.branches x where x.business_id=target_business_id order by x.created_at,x.id limit 1;
 if br.id is null or not br.is_active then raise exception 'Local principal no disponible.' using errcode='P0001'; end if;
 insert into private.employees(business_id,branch_id,display_name,created_by_user_id,request_key)
 values(target_business_id,br.id,clean_name,actor,create_employee.request_key) returning * into e;
 insert into public.audit_events(business_id,actor_user_id,action,entity_type,entity_id)
 values(target_business_id,actor,'EMPLOYEE_CREATED','EMPLOYEE',e.id);
 return jsonb_build_object('id',e.id,'status',e.status,'idempotent_replay',false);
end;
$$;

create function public.disable_employee(target_business_id uuid,target_employee_id uuid)
returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare actor uuid:=private.assert_permanent_user(); e private.employees%rowtype;
begin
 if not private.has_business_role(target_business_id,array['OWNER']) then raise exception 'No autorizado.' using errcode='42501'; end if;
 perform 1 from public.businesses where id=target_business_id for update;
 if not private.has_business_role(target_business_id,array['OWNER']) then raise exception 'No autorizado.' using errcode='42501'; end if;
 select * into e from private.employees where business_id=target_business_id and id=target_employee_id for update;
 if not found then raise exception 'Empleado no disponible.' using errcode='22023'; end if;
 -- ACTIVE is intentionally rejected until access revocation is implemented in EV02B.2.
 if e.status='ACTIVE' then raise exception 'Acceso activo: requiere revocación.' using errcode='P0001'; end if;
 if e.status<>'DISABLED' then
   update private.employees set status='DISABLED' where id=e.id and business_id=e.business_id;
   insert into public.audit_events(business_id,actor_user_id,action,entity_type,entity_id)
   values(target_business_id,actor,'EMPLOYEE_DISABLED','EMPLOYEE',e.id);
 end if;
 return jsonb_build_object('id',e.id,'status','DISABLED');
end;
$$;
revoke all on function public.list_employees(uuid),public.create_employee(uuid,text,uuid),public.disable_employee(uuid,uuid) from public,anon,authenticated;
grant execute on function public.list_employees(uuid),public.create_employee(uuid,text,uuid),public.disable_employee(uuid,uuid) to authenticated;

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
