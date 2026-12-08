-- EV02B.2: employee activation and PIN verification. No stamp privileges yet.
alter table private.employee_invitations add column consumed_by_user_id uuid unique references auth.users(id) on delete restrict;
alter table private.employee_invitations add constraint employee_invitation_consumption_pair check ((consumed_at is null)=(consumed_by_user_id is null));
alter table private.employees
 add column access_user_id uuid unique references auth.users(id) on delete restrict,
 add column access_session_id uuid,
 add column pin_hash text,
 add column failed_pin_attempts integer not null default 0 check(failed_pin_attempts between 0 and 5),
 add column blocked_until timestamptz,
 add column operation_token_hash bytea,
 add column operation_expires_at timestamptz,
 add constraint employee_access_pair check (
 (status='ACTIVE' and access_user_id is not null and access_session_id is not null and pin_hash is not null)
 or (status<>'ACTIVE' and access_user_id is null and access_session_id is null and pin_hash is null)),
 add constraint employee_operation_pair check ((operation_token_hash is null)=(operation_expires_at is null));

create function private.employee_session_id()
returns uuid language sql stable security definer set search_path='' as $$
 select s.id from auth.sessions s join auth.users u on u.id=s.user_id
 where s.user_id=auth.uid() and s.id::text=auth.jwt()->>'session_id'
 and u.is_anonymous is true and (s.not_after is null or s.not_after>now());
$$;
revoke all on function private.employee_session_id() from public,anon,authenticated;

-- Browser secret is independent of the PIN and Auth JWT. It is never stored in DB.
-- bcrypt of a fixed-length digest avoids low-entropy offline PIN guesses from a DB-only leak.
create function private.employee_pin_material(pin text,browser_secret text)
returns text language sql immutable set search_path='' as $$
 select encode(extensions.digest(pin||':'||browser_secret,'sha256'),'hex');
$$;
revoke all on function private.employee_pin_material(text,text) from public,anon,authenticated;

create function public.activate_employee(activation_token text,pin text,browser_secret text)
returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare
 actor uuid:=auth.uid();
 sid uuid;
 inv private.employee_invitations%rowtype;
 e private.employees%rowtype;
 b public.businesses%rowtype;
begin
 if actor is null then raise exception 'No autorizado.' using errcode='42501'; end if;
 if activation_token is null or activation_token !~ '^[0-9a-f]{64}$'
 or browser_secret is null or browser_secret !~ '^[0-9a-f]{64}$'
 or pin is null or pin !~ '^[0-9]{6}$' or pin=repeat(left(pin,1),6) or pin in ('123456','654321','012345','000000')
 then return jsonb_build_object('ok',false,'error','invalid_input'); end if;
 -- Same identity lock as join_business; user row protects against Auth identity conversion.
 perform pg_advisory_xact_lock(hashtextextended('ev01.join_business:'||actor::text,0::bigint));
 perform 1 from auth.users where id=actor for update;
 sid:=private.employee_session_id();
 if sid is null then return jsonb_build_object('ok',false,'error','invalid_access'); end if;
 select * into inv from private.employee_invitations where token_hash=extensions.digest(activation_token,'sha256');
 if not found then return jsonb_build_object('ok',false,'error','invalid_access'); end if;
 select * into b from public.businesses where id=inv.business_id for update;
 select * into e from private.employees where business_id=inv.business_id and id=inv.employee_id for update;
 select * into inv from private.employee_invitations where id=inv.id for update;
 if b.status is distinct from 'ACTIVE' or not exists(select 1 from public.branches where business_id=e.business_id and id=e.branch_id and is_active) then return jsonb_build_object('ok',false,'error','invalid_access'); end if;
 -- A lost response can be recovered only by the same current Auth identity/session.
 -- No operational token is issued here; PIN must still be verified via unlock.
 if inv.consumed_by_user_id=actor and e.status='ACTIVE' and e.access_user_id=actor and e.access_session_id=sid then
   return jsonb_build_object('ok',true,'employee_id',e.id,'idempotent_replay',true);
 end if;
 if inv.revoked_at is not null or inv.consumed_at is not null or inv.expires_at<=clock_timestamp() or e.status<>'PENDING'
 or exists(select 1 from private.employee_invitations where consumed_by_user_id=actor)
 or exists(select 1 from public.customer_enrollments where user_id=actor)
 or exists(select 1 from public.business_memberships where user_id=actor)
 or exists(select 1 from public.platform_admins where user_id=actor)
 then return jsonb_build_object('ok',false,'error','invalid_access'); end if;
 update private.employee_invitations set consumed_at=clock_timestamp(),consumed_by_user_id=actor where id=inv.id;
 update private.employees set status='ACTIVE',access_user_id=actor,access_session_id=sid,
 pin_hash=extensions.crypt(private.employee_pin_material(pin,browser_secret),extensions.gen_salt('bf',10)),
 failed_pin_attempts=0,blocked_until=null,operation_token_hash=null,operation_expires_at=null where id=e.id;
 insert into public.audit_events(business_id,actor_user_id,action,entity_type,entity_id)
 values(e.business_id,actor,'EMPLOYEE_ACTIVATED','EMPLOYEE',e.id);
 return jsonb_build_object('ok',true,'employee_id',e.id,'idempotent_replay',false);
end;
$$;

create function public.unlock_employee(pin text,browser_secret text,operation_token text)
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
   operation_token_hash=null,operation_expires_at=null where id=e.id;
   return jsonb_build_object('ok',false,'error',case when attempts=5 then 'locked' else 'invalid_access' end);
 end if;
 update private.employees set failed_pin_attempts=0,blocked_until=null,operation_token_hash=extensions.digest(operation_token,'sha256'),
 operation_expires_at=clock_timestamp()+interval '12 hours' where id=e.id;
 return jsonb_build_object('ok',true,'employee_id',e.id,'name',e.display_name,'business_id',e.business_id,'business_name',b.name);
end;
$$;

create function private.employee_access(operation_token text)
returns uuid language sql volatile security definer set search_path='' as $$
 select e.id from private.employees e join public.businesses b on b.id=e.business_id
 join public.branches br on br.business_id=e.business_id and br.id=e.branch_id
 where e.access_user_id=auth.uid() and e.access_session_id=private.employee_session_id()
 and e.status='ACTIVE' and b.status='ACTIVE' and br.is_active
 and operation_token ~ '^[0-9a-f]{64}$' and e.operation_token_hash=extensions.digest(operation_token,'sha256')
 and e.operation_expires_at>clock_timestamp() and (e.blocked_until is null or e.blocked_until<=clock_timestamp());
$$;
revoke all on function private.employee_access(text) from public,anon,authenticated;
create function public.get_employee_access(operation_token text)
returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare e private.employees%rowtype;
begin
 select * into e from private.employees where id=private.employee_access(operation_token);
 if not found then return jsonb_build_object('ok',false,'error','invalid_access'); end if;
 return jsonb_build_object('ok',true,'employee_id',e.id,'name',e.display_name,'business_id',e.business_id);
end;
$$;

create function public.lock_employee(operation_token text)
returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare e private.employees%rowtype;
begin
 select * into e from private.employees where access_user_id=auth.uid();
 if not found then return jsonb_build_object('ok',false,'error','invalid_access'); end if;
 perform 1 from public.businesses where id=e.business_id for update;
 update private.employees set operation_token_hash=null,operation_expires_at=null
 where id=private.employee_access(operation_token);
 return jsonb_build_object('ok',found);
end;
$$;

revoke all on function public.activate_employee(text,text,text),public.unlock_employee(text,text,text),public.get_employee_access(text),public.lock_employee(text) from public,anon,authenticated;
grant execute on function public.activate_employee(text,text,text),public.unlock_employee(text,text,text),public.get_employee_access(text),public.lock_employee(text) to authenticated;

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
   update private.employees set status='DISABLED',access_user_id=null,access_session_id=null,pin_hash=null,failed_pin_attempts=0,blocked_until=null,operation_token_hash=null,operation_expires_at=null where id=e.id;
   insert into public.audit_events(business_id,actor_user_id,action,entity_type,entity_id)
   values(target_business_id,actor,'EMPLOYEE_DISABLED','EMPLOYEE',e.id);
 end if;
 return jsonb_build_object('id',e.id,'status','DISABLED');
end;
$$;

create or replace function private.is_current_user_permanent()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from auth.users as users
    where users.id = (select auth.uid())
      and users.is_anonymous is false
      and users.email_confirmed_at is not null
      and not exists (select 1 from private.employee_invitations i where i.consumed_by_user_id=users.id)
  );
$$;

create or replace function private.is_platform_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.platform_admins as admins
    join auth.users as users on users.id = admins.user_id
    where admins.user_id = (select auth.uid())
      and admins.is_active
      and users.is_anonymous is false
      and users.email_confirmed_at is not null
      and not exists (select 1 from private.employee_invitations i where i.consumed_by_user_id=users.id)
  );
$$;


create or replace function public.join_business(
  qr_token text default null,
  target_business_id uuid default null,
  manual_code text default null
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := auth.uid();
  candidate_code_id uuid;
  candidate_business_id uuid;
  code_record public.business_join_codes%rowtype;
  business_record public.businesses%rowtype;
  program_record public.loyalty_programs%rowtype;
  enrollment_record public.customer_enrollments%rowtype;
  enrollment_created boolean := false;
  failed_attempts integer;
  source text;
begin
  if current_user_id is null then
    raise exception 'Se requiere una sesión de cliente.' using errcode = '42501';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended('ev01.join_business:' || current_user_id::text, 0::bigint)
  );

  if exists(select 1 from private.employee_invitations where consumed_by_user_id=current_user_id) then
    return jsonb_build_object('ok',false,'error','unable_to_join');
  end if;

  select count(*) into failed_attempts
  from public.audit_events
  where actor_user_id = current_user_id
    and action = 'customer.join_failed'
    and occurred_at >= now() - interval '5 minutes';

  if failed_attempts >= 10 then
    return jsonb_build_object('ok', false, 'error', 'unable_to_join');
  end if;

  if nullif(btrim(qr_token), '') is not null
     and target_business_id is null
     and manual_code is null
  then
    source := 'QR';
    select codes.id, codes.business_id
    into candidate_code_id, candidate_business_id
    from public.business_join_codes as codes
    where codes.qr_token_hash = extensions.digest(btrim(qr_token), 'sha256')
      and codes.revoked_at is null;
  elsif target_business_id is not null
    and manual_code ~ '^[0-9]{6}$'
    and qr_token is null
  then
    source := 'MANUAL';
    select codes.id, codes.business_id
    into candidate_code_id, candidate_business_id
    from public.business_join_codes as codes
    where codes.business_id = target_business_id
      and codes.revoked_at is null
      and extensions.crypt(manual_code, codes.manual_code_hash) = codes.manual_code_hash
    order by codes.created_at desc
    limit 1;
  end if;

  if candidate_code_id is not null then
    select * into business_record
    from public.businesses
    where id = candidate_business_id
    for update;

    if found and business_record.status = 'ACTIVE' then
      select * into program_record
      from public.loyalty_programs
      where business_id = candidate_business_id and status = 'ACTIVE'
      for update;
    end if;

    if program_record.id is not null
      and exists (
        select 1 from public.branches
        where business_id = candidate_business_id and is_active
      )
      and exists (
        select 1 from public.program_versions
        where business_id = candidate_business_id
          and program_id = program_record.id
          and effective_to is null
      )
      and exists (
        select 1
        from public.rewards as rewards
        join public.reward_versions as versions
          on versions.business_id = rewards.business_id
         and versions.reward_id = rewards.id
         and versions.effective_to is null
        join public.reward_inventory as inventory
          on inventory.business_id = rewards.business_id
         and inventory.reward_id = rewards.id
        where rewards.business_id = candidate_business_id
          and rewards.program_id = program_record.id
          and rewards.is_initial
          and rewards.is_active
      )
    then
      select * into code_record
      from public.business_join_codes as codes
      where codes.id = candidate_code_id
        and codes.business_id = candidate_business_id
        and codes.program_id = program_record.id
        and codes.revoked_at is null
        and (
          (source = 'QR' and codes.qr_token_hash = extensions.digest(btrim(qr_token), 'sha256'))
          or
          (source = 'MANUAL' and extensions.crypt(manual_code, codes.manual_code_hash) = codes.manual_code_hash)
        )
      for update;
    end if;
  end if;

  if code_record.id is null then
    insert into public.audit_events (
      actor_user_id, action, entity_type, metadata
    ) values (
      current_user_id, 'customer.join_failed', 'business_join_code',
      jsonb_build_object('source', coalesce(source, 'INVALID'))
    );
    return jsonb_build_object('ok', false, 'error', 'unable_to_join');
  end if;

  insert into public.customer_enrollments (
    business_id, program_id, user_id, enrollment_source
  ) values (
    code_record.business_id, code_record.program_id, current_user_id, source
  )
  on conflict (business_id, user_id) do nothing
  returning * into enrollment_record;

  if enrollment_record.id is null then
    select * into enrollment_record
    from public.customer_enrollments
    where business_id = code_record.business_id and user_id = current_user_id;
  else
    enrollment_created := true;
  end if;

  update public.loyalty_programs
  set rules_locked_at = coalesce(rules_locked_at, now())
  where id = code_record.program_id;

  if enrollment_created then
    insert into public.audit_events (
      business_id, actor_user_id, action, entity_type, entity_id, metadata
    ) values (
      code_record.business_id, current_user_id, 'customer.enrolled',
      'customer_enrollment', enrollment_record.id,
      jsonb_build_object('source', source)
    );
  end if;

  return jsonb_build_object(
    'ok', true,
    'business_id', enrollment_record.business_id,
    'program_id', enrollment_record.program_id,
    'enrollment_id', enrollment_record.id,
    'created', enrollment_created
  );
end;
$$;

