-- Recoverable employee invitations: HMAC key never exposed; existing hashes remain valid.
create table private.employee_invitation_keys (
 id smallint primary key check(id=1), secret bytea not null check(octet_length(secret)=32)
);
alter table private.employee_invitation_keys enable row level security;
revoke all on private.employee_invitation_keys from public,anon,authenticated;
insert into private.employee_invitation_keys values(1,extensions.gen_random_bytes(32));
alter table private.employee_invitations add column recovery_nonce uuid unique;
create function private.employee_invitation_token(nonce uuid)
returns text language sql stable strict set search_path='' as $$
 select encode(extensions.hmac(convert_to('fidelia:employee-invite:v1:'||nonce::text,'UTF8'),secret,'sha256'),'hex')
 from private.employee_invitation_keys where id=1
$$;
revoke all on function private.employee_invitation_token(uuid) from public,anon,authenticated;

create function public.get_employee_invitation(target_business_id uuid,target_employee_id uuid)
returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare e private.employees%rowtype; i private.employee_invitations%rowtype; token text;
begin
 perform private.assert_permanent_user();
 if not private.has_business_role(target_business_id,array['OWNER']) then raise exception 'No autorizado.' using errcode='42501'; end if;
 perform 1 from public.businesses where id=target_business_id and status='ACTIVE' for update;
 if not found then raise exception 'Negocio no disponible.' using errcode='P0001'; end if;
 if not private.has_business_role(target_business_id,array['OWNER']) then raise exception 'No autorizado.' using errcode='42501'; end if;
 select * into e from private.employees where business_id=target_business_id and id=target_employee_id for update;
 if not found then raise exception 'Empleado no disponible.' using errcode='22023'; end if;
 if e.status<>'PENDING' or not exists(select 1 from public.branches where business_id=e.business_id and id=e.branch_id and is_active) then return null; end if;
 select * into i from private.employee_invitations where employee_id=e.id and revoked_at is null and consumed_at is null and expires_at>clock_timestamp();
 if not found or i.recovery_nonce is null then return null; end if;
 token:=private.employee_invitation_token(i.recovery_nonce);
 if extensions.digest(token,'sha256') is distinct from i.token_hash then raise exception 'Invitación no disponible.' using errcode='P0001'; end if;
 return jsonb_build_object('token',token,'expires_at',i.expires_at);
end;
$$;

-- Explicit issuance/reset uses a unique request nonce. Replay never revokes a newer access.
create function public.prepare_employee_invitation(target_business_id uuid,target_employee_id uuid,request_nonce uuid,reset_access boolean)
returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare e private.employees%rowtype; i private.employee_invitations%rowtype; actor uuid:=private.assert_permanent_user(); token text; result jsonb;
begin
 if not private.has_business_role(target_business_id,array['OWNER']) then raise exception 'No autorizado.' using errcode='42501'; end if;
 if request_nonce is null or reset_access is null then raise exception 'Solicitud inválida.' using errcode='22023'; end if;
 perform 1 from public.businesses where id=target_business_id and status='ACTIVE' for update;
 if not found then raise exception 'Negocio no disponible.' using errcode='P0001'; end if;
 if not private.has_business_role(target_business_id,array['OWNER']) then raise exception 'No autorizado.' using errcode='42501'; end if;
 select * into e from private.employees where business_id=target_business_id and id=target_employee_id for update;
 if not found then raise exception 'Empleado no disponible.' using errcode='22023'; end if;
 select * into i from private.employee_invitations where recovery_nonce=request_nonce;
 if found then
   if i.business_id<>e.business_id or i.employee_id<>e.id or i.created_by_user_id<>actor or i.revoked_at is not null or i.consumed_at is not null or i.expires_at<=clock_timestamp() then raise exception 'Invitación no disponible.' using errcode='22023'; end if;
   return public.get_employee_invitation(target_business_id,target_employee_id);
 end if;
 token:=private.employee_invitation_token(request_nonce);
 if reset_access then result:=public.reset_employee_access(target_business_id,target_employee_id,token);
 else
   -- Never replace a live recoverable invitation merely by opening or retrying the detail.
   result:=public.get_employee_invitation(target_business_id,target_employee_id);
   if result is not null then return result; end if;
   result:=public.issue_employee_invitation(target_business_id,target_employee_id,token);
 end if;
 update private.employee_invitations set recovery_nonce=request_nonce where token_hash=extensions.digest(token,'sha256') and business_id=e.business_id and employee_id=e.id;
 return jsonb_build_object('token',token,'expires_at',result->'expires_at');
end;
$$;

create function public.create_employee_with_invitation(target_business_id uuid,employee_name text,request_key uuid)
returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare result jsonb; eid uuid; invitation jsonb; employee jsonb;
begin
 result:=public.create_employee(target_business_id,employee_name,request_key);
 eid:=(result->>'id')::uuid;
 if (result->>'idempotent_replay')::boolean then
   invitation:=public.get_employee_invitation(target_business_id,eid);
 else
   invitation:=public.prepare_employee_invitation(target_business_id,eid,gen_random_uuid(),false);
 end if;
 select x into employee from jsonb_array_elements(public.list_employees(target_business_id)) x where x->>'id'=eid::text;
 return jsonb_build_object('employee',employee,'invitation',invitation);
end;
$$;
create or replace function public.list_employees(target_business_id uuid)
returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 perform private.assert_permanent_user();
 if not private.has_business_role(target_business_id,array['OWNER']) then raise exception 'No autorizado.' using errcode='42501'; end if;
 return coalesce((select jsonb_agg(jsonb_build_object('id',e.id,'name',e.display_name,'status',e.status,'branch_name',b.name,
 'invitation_state',case when e.status<>'PENDING' then 'NONE' when i.id is null then 'NONE' when i.expires_at<=statement_timestamp() then 'EXPIRED' when i.recovery_nonce is null then 'LEGACY' else 'READY' end) order by e.created_at,e.id)
 from private.employees e join public.branches b on b.business_id=e.business_id and b.id=e.branch_id
 left join private.employee_invitations i on i.employee_id=e.id and i.revoked_at is null and i.consumed_at is null
 where e.business_id=target_business_id),'[]'::jsonb);
end;
$$;
revoke all on function public.get_employee_invitation(uuid,uuid),public.prepare_employee_invitation(uuid,uuid,uuid,boolean),public.create_employee_with_invitation(uuid,text,uuid) from public,anon,authenticated;
grant execute on function public.get_employee_invitation(uuid,uuid),public.prepare_employee_invitation(uuid,uuid,uuid,boolean),public.create_employee_with_invitation(uuid,text,uuid) to authenticated;
