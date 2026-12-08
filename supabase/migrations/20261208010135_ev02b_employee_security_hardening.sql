-- EV02B.4: idle expiry is server-side; status polling does not extend it.
alter table private.employees add column operation_last_activity_at timestamptz;
-- Existing unlocked sessions cannot be safely grandfathered without an activity timestamp.
update private.employees set operation_token_hash=null,operation_expires_at=null where operation_token_hash is not null;
alter table private.employees add constraint employee_activity_pair check ((operation_token_hash is null)=(operation_last_activity_at is null));

create or replace function public.unlock_employee(pin text,browser_secret text,operation_token text)
returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare
 actor uuid:=auth.uid();
 sid uuid:=private.employee_session_id();
 e private.employees%rowtype;
 b public.businesses%rowtype;
 attempts integer;
begin
 if actor is null or sid is null then return jsonb_build_object('ok',false,'error','invalid_access'); end if;
 select * into e from private.employees where access_user_id=actor;
 if not found then return jsonb_build_object('ok',false,'error','invalid_access'); end if;
 select * into b from public.businesses where id=e.business_id for update;
 select * into e from private.employees where access_user_id=actor for update;
 if not found or e.status<>'ACTIVE' or e.access_session_id<>sid or b.status<>'ACTIVE'
 or not exists(select 1 from public.branches where business_id=e.business_id and id=e.branch_id and is_active)
 then return jsonb_build_object('ok',false,'error','invalid_access'); end if;
 if e.blocked_until>clock_timestamp() then return jsonb_build_object('ok',false,'error','locked'); end if;
 if operation_token is null or operation_token !~ '^[0-9a-f]{64}$' then return jsonb_build_object('ok',false,'error','invalid_input'); end if;
 if pin is null or pin !~ '^[0-9]{6}$' or browser_secret is null or browser_secret !~ '^[0-9a-f]{64}$'
 or extensions.crypt(private.employee_pin_material(pin,browser_secret),e.pin_hash) is distinct from e.pin_hash then
   attempts:=case when e.blocked_until is not null then 1 else least(e.failed_pin_attempts+1,5) end;
   update private.employees set failed_pin_attempts=attempts,blocked_until=case when attempts=5 then clock_timestamp()+interval '15 minutes' else null end,
   operation_token_hash=null,operation_expires_at=null,operation_last_activity_at=null where id=e.id;
   return jsonb_build_object('ok',false,'error',case when attempts=5 then 'locked' else 'invalid_access' end);
 end if;
 update private.employees set failed_pin_attempts=0,blocked_until=null,operation_token_hash=extensions.digest(operation_token,'sha256'),
 operation_last_activity_at=clock_timestamp(),operation_expires_at=clock_timestamp()+interval '12 hours' where id=e.id;
 return jsonb_build_object('ok',true,'employee_id',e.id,'name',e.display_name,'business_id',e.business_id,'business_name',b.name);
end;
$$;


create or replace function private.employee_access(operation_token text)
returns uuid language sql volatile security definer set search_path='' as $$
 select e.id from private.employees e join public.businesses b on b.id=e.business_id
 join public.branches br on br.business_id=e.business_id and br.id=e.branch_id
 where e.access_user_id=auth.uid() and e.access_session_id=private.employee_session_id()
 and e.status='ACTIVE' and b.status='ACTIVE' and br.is_active
 and operation_token ~ '^[0-9a-f]{64}$' and e.operation_token_hash=extensions.digest(operation_token,'sha256')
 and e.operation_last_activity_at>clock_timestamp()-interval '15 minutes' and e.operation_expires_at>clock_timestamp() and (e.blocked_until is null or e.blocked_until<=clock_timestamp());
$$;

create or replace function private.require_employee_operation(target_business_id uuid,operation_token text)
returns private.employees language plpgsql volatile security definer set search_path='' as $$
declare e private.employees%rowtype;
begin
 if auth.uid() is null then raise exception 'No autorizado.' using errcode='42501'; end if;
 -- Same lock order as disable, unlock, activation and purchase.
 perform 1 from public.businesses where id=target_business_id for update;
 select * into e from private.employees where business_id=target_business_id and id=private.employee_access(operation_token) for update;
 if not found then raise exception 'No autorizado.' using errcode='42501'; end if;
 update private.employees set operation_last_activity_at=clock_timestamp() where id=e.id;
 return e;
end;
$$;


create or replace function public.lock_employee(operation_token text)
returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare e private.employees%rowtype;
begin
 select * into e from private.employees where access_user_id=auth.uid();
 if not found then return jsonb_build_object('ok',false,'error','invalid_access'); end if;
 perform 1 from public.businesses where id=e.business_id for update;
 update private.employees set operation_token_hash=null,operation_expires_at=null,operation_last_activity_at=null
 where id=private.employee_access(operation_token);
 return jsonb_build_object('ok',found);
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
 update private.employee_invitations set revoked_at=clock_timestamp() where employee_id=e.id and revoked_at is null and consumed_at is null;
 if e.status<>'DISABLED' then
   update private.employees set status='DISABLED',access_user_id=null,access_session_id=null,pin_hash=null,failed_pin_attempts=0,blocked_until=null,operation_token_hash=null,operation_expires_at=null,operation_last_activity_at=null where id=e.id;
   insert into public.audit_events(business_id,actor_user_id,action,entity_type,entity_id)
   values(target_business_id,actor,'EMPLOYEE_DISABLED','EMPLOYEE',e.id);
 end if;
 return jsonb_build_object('id',e.id,'status','DISABLED');
end;
$$;


-- Explicit reset. Replay is checked BEFORE revocation, including after a new activation.
create function public.reset_employee_access(target_business_id uuid,target_employee_id uuid,activation_token text)
returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare actor uuid:=private.assert_permanent_user(); e private.employees%rowtype; inv private.employee_invitations%rowtype;
begin
 if not private.has_business_role(target_business_id,array['OWNER']) then raise exception 'No autorizado.' using errcode='42501'; end if;
 if activation_token is null or activation_token !~ '^[0-9a-f]{64}$' then raise exception 'Invitación inválida.' using errcode='22023'; end if;
 perform 1 from public.businesses where id=target_business_id and status='ACTIVE' for update;
 if not found then raise exception 'Negocio no disponible.' using errcode='P0001'; end if;
 if not private.has_business_role(target_business_id,array['OWNER']) then raise exception 'No autorizado.' using errcode='42501'; end if;
 select * into e from private.employees where business_id=target_business_id and id=target_employee_id for update;
 if not found then raise exception 'Empleado no disponible.' using errcode='22023'; end if;
 select * into inv from private.employee_invitations where token_hash=extensions.digest(activation_token,'sha256');
 if found then
   if inv.business_id<>e.business_id or inv.employee_id<>e.id or inv.created_by_user_id<>actor or inv.revoked_at is not null or inv.consumed_at is not null or inv.expires_at<=clock_timestamp() then raise exception 'Invitación no disponible.' using errcode='22023'; end if;
   return jsonb_build_object('employee_id',e.id,'expires_at',inv.expires_at,'idempotent_replay',true);
 end if;
 if e.status<>'ACTIVE' then raise exception 'Actualiza el estado del empleado.' using errcode='22023'; end if;
 perform public.disable_employee(target_business_id,target_employee_id);
 return public.issue_employee_invitation(target_business_id,target_employee_id,activation_token);
end;
$$;
revoke all on function public.reset_employee_access(uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.reset_employee_access(uuid,uuid,text) to authenticated;
