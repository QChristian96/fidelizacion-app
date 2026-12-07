-- EV02B.2: invitation lifecycle; no staff privileges granted in this increment.
create table private.employee_invitations (
 id uuid primary key default gen_random_uuid(),
 business_id uuid not null,
 employee_id uuid not null,
 token_hash bytea not null unique check (octet_length(token_hash)=32),
 created_by_user_id uuid not null references auth.users(id) on delete restrict,
 created_at timestamptz not null default now(),
 expires_at timestamptz not null,
 revoked_at timestamptz,
 consumed_at timestamptz,
 foreign key(business_id,employee_id) references private.employees(business_id,id) on delete restrict,
 check(expires_at>created_at),
 check(revoked_at is null or consumed_at is null)
);
create unique index employee_one_pending_invitation on private.employee_invitations(employee_id)
 where revoked_at is null and consumed_at is null;
alter table private.employee_invitations enable row level security;
revoke all on table private.employee_invitations from public,anon,authenticated;

-- Caller generates a cryptographically random 32-byte token. Only its hash is persisted.
-- Same token replay returns the original expiry; a different token explicitly replaces it.
create function public.issue_employee_invitation(target_business_id uuid,target_employee_id uuid,activation_token text)
returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare
 actor uuid:=private.assert_permanent_user();
 e private.employees%rowtype;
 b public.businesses%rowtype;
 inv private.employee_invitations%rowtype;
 token_digest bytea;
begin
 if not private.has_business_role(target_business_id,array['OWNER']) then raise exception 'No autorizado.' using errcode='42501'; end if;
 if activation_token is null or activation_token !~ '^[0-9a-f]{64}$' then raise exception 'Invitación inválida.' using errcode='22023'; end if;
 token_digest:=extensions.digest(activation_token,'sha256');
 select * into b from public.businesses where id=target_business_id for update;
 if not private.has_business_role(target_business_id,array['OWNER']) then raise exception 'No autorizado.' using errcode='42501'; end if;
 if b.status is distinct from 'ACTIVE' then raise exception 'Negocio no disponible.' using errcode='P0001'; end if;
 select * into e from private.employees where business_id=target_business_id and id=target_employee_id for update;
 if not found then raise exception 'Empleado no disponible.' using errcode='22023'; end if;
 if e.status='ACTIVE' then raise exception 'Acceso activo: requiere restablecimiento.' using errcode='P0001'; end if;
 if not exists(select 1 from public.branches where business_id=e.business_id and id=e.branch_id and is_active) then raise exception 'Local no disponible.' using errcode='P0001'; end if;
 select * into inv from private.employee_invitations where token_hash=token_digest;
 if found then
   if inv.business_id<>e.business_id or inv.employee_id<>e.id or inv.created_by_user_id<>actor or inv.revoked_at is not null or inv.consumed_at is not null or inv.expires_at<=clock_timestamp() then raise exception 'Invitación no disponible.' using errcode='22023'; end if;
   return jsonb_build_object('employee_id',e.id,'expires_at',inv.expires_at,'idempotent_replay',true);
 end if;
 update private.employee_invitations set revoked_at=clock_timestamp() where employee_id=e.id and revoked_at is null and consumed_at is null;
 insert into private.employee_invitations(business_id,employee_id,token_hash,created_by_user_id,created_at,expires_at)
 values(e.business_id,e.id,token_digest,actor,clock_timestamp(),clock_timestamp()+interval '24 hours') returning * into inv;
 update private.employees set status='PENDING' where id=e.id;
 insert into public.audit_events(business_id,actor_user_id,action,entity_type,entity_id)
 values(e.business_id,actor,'EMPLOYEE_INVITATION_ISSUED','EMPLOYEE',e.id);
 return jsonb_build_object('employee_id',e.id,'expires_at',inv.expires_at,'idempotent_replay',false);
end;
$$;

create or replace function public.disable_employee(target_business_id uuid,target_employee_id uuid)
returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare actor uuid:=private.assert_permanent_user(); e private.employees%rowtype;
begin
 if not private.has_business_role(target_business_id,array['OWNER']) then raise exception 'No autorizado.' using errcode='42501'; end if;
 perform 1 from public.businesses where id=target_business_id for update;
 if not private.has_business_role(target_business_id,array['OWNER']) then raise exception 'No autorizado.' using errcode='42501'; end if;
 select * into e from private.employees where business_id=target_business_id and id=target_employee_id for update;
 if not found then raise exception 'Empleado no disponible.' using errcode='22023'; end if;
 if e.status='ACTIVE' then raise exception 'Acceso activo: requiere revocación.' using errcode='P0001'; end if;
 update private.employee_invitations set revoked_at=clock_timestamp() where employee_id=e.id and revoked_at is null and consumed_at is null;
 if e.status<>'DISABLED' then
   update private.employees set status='DISABLED' where id=e.id;
   insert into public.audit_events(business_id,actor_user_id,action,entity_type,entity_id)
   values(target_business_id,actor,'EMPLOYEE_DISABLED','EMPLOYEE',e.id);
 end if;
 return jsonb_build_object('id',e.id,'status','DISABLED');
end;
$$;
revoke all on function public.issue_employee_invitation(uuid,uuid,text),public.disable_employee(uuid,uuid) from public,anon,authenticated;
grant execute on function public.issue_employee_invitation(uuid,uuid,text),public.disable_employee(uuid,uuid) to authenticated;
