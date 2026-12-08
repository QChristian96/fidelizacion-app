-- EV02B.1: owner-only employee registration and management.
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

