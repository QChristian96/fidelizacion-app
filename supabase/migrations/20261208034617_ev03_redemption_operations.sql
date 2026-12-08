-- EV03.2. All writes serialized by the business row, as in EV02.
create table private.redemption_authorizations (
 id uuid primary key default gen_random_uuid(),
 business_id uuid not null,
 enrollment_id uuid not null,
 reward_id uuid not null,
 reward_version_id uuid not null,
 qr_hash bytea not null unique check(octet_length(qr_hash)=32),
 manual_hash bytea not null check(octet_length(manual_hash)=32),
 created_at timestamptz not null,
 expires_at timestamptz not null,
 revoked_at timestamptz,
 consumed_at timestamptz,
 unique(business_id,id),
 unique(business_id,manual_hash),
 foreign key(business_id,enrollment_id) references public.customer_enrollments(business_id,id),
 foreign key(business_id,reward_id) references public.rewards(business_id,id),
 foreign key(business_id,reward_version_id) references public.reward_versions(business_id,id),
 check(expires_at=created_at+interval '60 seconds'),
 check(revoked_at is null or consumed_at is null)
);
create unique index redemption_one_open_idx on private.redemption_authorizations(business_id,enrollment_id) where revoked_at is null and consumed_at is null;
create table private.redemptions (
 id uuid primary key default gen_random_uuid(),
 business_id uuid not null,
 authorization_id uuid not null,
 enrollment_id uuid not null,
 account_id uuid not null,
 reward_id uuid not null,
 reward_version_id uuid not null,
 program_version_id uuid not null,
 branch_id uuid not null,
 actor_membership_id uuid not null,
 cost integer not null check(cost>0),
 balance_after integer not null check(balance_after>=0),
 stock_after integer not null check(stock_after>=0),
 request_key uuid not null,
 immediate_delivery boolean not null,
 status text not null check(status in ('CONFIRMED','DELIVERED')),
 confirmed_at timestamptz not null default clock_timestamp(),
 delivered_at timestamptz,
 delivered_by_membership_id uuid,
 unique(business_id,id), unique(business_id,authorization_id), unique(business_id,request_key),
 foreign key(business_id,authorization_id) references private.redemption_authorizations(business_id,id),
 foreign key(business_id,enrollment_id) references public.customer_enrollments(business_id,id),
 foreign key(business_id,account_id) references public.loyalty_accounts(business_id,id),
 foreign key(business_id,reward_id) references public.rewards(business_id,id),
 foreign key(business_id,reward_version_id) references public.reward_versions(business_id,id),
 foreign key(business_id,program_version_id) references public.program_versions(business_id,id),
 foreign key(business_id,branch_id) references public.branches(business_id,id),
 foreign key(business_id,actor_membership_id) references public.business_memberships(business_id,id),
 foreign key(business_id,delivered_by_membership_id) references public.business_memberships(business_id,id),
 constraint redemption_delivery_state check ((status='DELIVERED' and delivered_at is not null and delivered_by_membership_id is not null) or (status='CONFIRMED' and delivered_at is null and delivered_by_membership_id is null))
);
create index redemptions_enrollment_idx on private.redemptions(business_id,enrollment_id,confirmed_at);
create index redemptions_status_idx on private.redemptions(business_id,status,confirmed_at);
alter table private.redemption_authorizations enable row level security;
alter table private.redemptions enable row level security;
revoke all on private.redemption_authorizations,private.redemptions from public,anon,authenticated;

alter table public.loyalty_transactions
 drop constraint loyalty_transactions_kind_check,
 drop constraint loyalty_transactions_delta_check,
 drop constraint loyalty_transactions_balance_after_check,
 alter column accumulation_operation_id drop not null,
 add column redemption_id uuid,
 add foreign key(business_id,redemption_id) references private.redemptions(business_id,id),
 add constraint loyalty_transactions_balance_nonnegative check(balance_after>=0),
 add constraint loyalty_transactions_operation_shape check(
 (kind='ACCRUAL' and delta=1 and accumulation_operation_id is not null and redemption_id is null)
 or (kind='REDEMPTION' and delta<0 and accumulation_operation_id is null and redemption_id is not null)
 );
create unique index loyalty_transactions_redemption_kind_idx on public.loyalty_transactions(business_id,redemption_id,kind) where redemption_id is not null;

-- Codes are opaque capabilities, not the normal customer identifier. Only hashes persist.
create function public.authorize_reward_redemption(target_business_id uuid,target_reward_id uuid,expected_version_id uuid)
returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare e public.customer_enrollments%rowtype; v public.reward_versions%rowtype; bal integer; stock integer; qr text; manual text; ts timestamptz; aid uuid;
begin
 if auth.uid() is null then raise exception 'No autorizado.' using errcode='42501'; end if;
 perform 1 from public.businesses where id=target_business_id and status='ACTIVE' for update;
 if not found then raise exception 'Negocio no disponible.' using errcode='P0001'; end if;
 select * into e from public.customer_enrollments where business_id=target_business_id and user_id=auth.uid();
 if not found then raise exception 'No autorizado.' using errcode='42501'; end if;
 select rv.* into v from public.reward_versions rv join public.rewards r on r.business_id=rv.business_id and r.id=rv.reward_id
 join public.loyalty_programs p on p.business_id=r.business_id and p.id=r.program_id
 where r.business_id=e.business_id and r.program_id=e.program_id and r.id=target_reward_id and r.is_active and r.stock_mode='LIMITED' and p.status='ACTIVE' and rv.id=expected_version_id and rv.effective_to is null;
 if not found then raise exception 'Premio no disponible.' using errcode='22023'; end if;
 select balance into bal from public.loyalty_accounts where business_id=e.business_id and enrollment_id=e.id and program_id=e.program_id;
 select available_quantity into stock from public.reward_inventory where business_id=e.business_id and reward_id=v.reward_id;
 if coalesce(bal,0)<v.cost or coalesce(stock,0)<1 then raise exception 'Saldo o existencias insuficientes.' using errcode='P0001'; end if;
 -- Rate-limit issuance per enrolled customer, even if a previous code was replaced.
 if (select count(*) from private.redemption_authorizations where business_id=e.business_id and enrollment_id=e.id and created_at>clock_timestamp()-interval '1 minute')>=10 then raise exception 'Espera un minuto antes de generar otro código.' using errcode='P0001'; end if;
 ts:=clock_timestamp();
 update private.redemption_authorizations set revoked_at=ts where business_id=e.business_id and enrollment_id=e.id and revoked_at is null and consumed_at is null;
 qr:=encode(extensions.gen_random_bytes(32),'hex');
 manual:=encode(extensions.gen_random_bytes(6),'hex');
 insert into private.redemption_authorizations(business_id,enrollment_id,reward_id,reward_version_id,qr_hash,manual_hash,created_at,expires_at)
 values(e.business_id,e.id,v.reward_id,v.id,extensions.digest(qr,'sha256'),extensions.digest(manual,'sha256'),ts,ts+interval '60 seconds') returning id into aid;
 return jsonb_build_object('authorization_id',aid,'qr_token',qr,'manual_code',manual,'expires_at',ts+interval '60 seconds','reward_name',v.name,'cost',v.cost);
end;
$$;

create function public.cancel_reward_authorization(target_business_id uuid,target_authorization_id uuid)
returns jsonb language plpgsql volatile security definer set search_path='' as $$
begin
 if auth.uid() is null then raise exception 'No autorizado.' using errcode='42501'; end if;
 perform 1 from public.businesses where id=target_business_id for update;
 update private.redemption_authorizations a set revoked_at=clock_timestamp()
 where a.business_id=target_business_id and a.id=target_authorization_id and a.revoked_at is null and a.consumed_at is null
 and exists(select 1 from public.customer_enrollments e where e.business_id=a.business_id and e.id=a.enrollment_id and e.user_id=auth.uid());
 return jsonb_build_object('cancelled',found);
end;
$$;

create function private.redemption_owner_member(bid uuid)
returns uuid language plpgsql volatile set search_path='' as $$
declare actor uuid:=private.assert_permanent_user(); member uuid;
begin
 if not private.has_business_role(bid,array['OWNER']) then raise exception 'No autorizado.' using errcode='42501'; end if;
 perform 1 from public.businesses where id=bid for update;
 select m.id into member from public.business_memberships m join public.business_membership_roles r on r.business_id=m.business_id and r.membership_id=m.id
 where m.business_id=bid and m.user_id=actor and m.is_active and r.role='OWNER';
 if member is null then raise exception 'No autorizado.' using errcode='42501'; end if;
 return member;
end;
$$;

create function private.redemption_code_allowed(bid uuid)
returns boolean language plpgsql volatile set search_path='' as $$
declare n integer;
begin
 insert into private.customer_lookup_attempts as a(business_id,actor_user_id,window_started_at,attempts)
 values(bid,auth.uid(),clock_timestamp(),1)
 on conflict(business_id,actor_user_id) do update set
 attempts=case when a.window_started_at<=clock_timestamp()-interval '1 minute' then 1 else least(a.attempts+1,61) end,
 window_started_at=case when a.window_started_at<=clock_timestamp()-interval '1 minute' then clock_timestamp() else a.window_started_at end
 returning attempts into n;
 return n<=60;
end;
$$;

create function private.find_redemption_authorization(bid uuid,code text)
returns private.redemption_authorizations language plpgsql stable set search_path='' as $$
declare a private.redemption_authorizations%rowtype; clean text:=lower(btrim(code));
begin
 if clean ~ '^[0-9a-f]{64}$' then
   select * into a from private.redemption_authorizations where business_id=bid and qr_hash=extensions.digest(clean,'sha256');
 elsif clean ~ '^[0-9a-f]{12}$' then
   select * into a from private.redemption_authorizations where business_id=bid and manual_hash=extensions.digest(clean,'sha256');
 end if;
 return a;
end;
$$;

-- Shared eligibility, always called with the business lock held.
create function private.redemption_preview(bid uuid,a private.redemption_authorizations)
returns jsonb language plpgsql volatile set search_path='' as $$
declare v public.reward_versions%rowtype; bal integer; stock integer;
begin
 if a.id is null or a.business_id<>bid or a.revoked_at is not null or a.consumed_at is not null or a.expires_at<=clock_timestamp() then return jsonb_build_object('ok',false,'error','Autorización no disponible.'); end if;
 select rv.* into v from public.reward_versions rv
 join public.rewards r on r.business_id=rv.business_id and r.id=rv.reward_id
 join public.customer_enrollments e on e.business_id=r.business_id and e.program_id=r.program_id and e.id=a.enrollment_id
 join public.loyalty_programs p on p.business_id=r.business_id and p.id=r.program_id
 join public.businesses b on b.id=r.business_id
 where rv.business_id=bid and rv.id=a.reward_version_id and r.id=a.reward_id and rv.effective_to is null and r.is_active and r.stock_mode='LIMITED' and p.status='ACTIVE' and b.status='ACTIVE';
 if not found then return jsonb_build_object('ok',false,'error','Autorización no disponible.'); end if;
 select l.balance into bal from public.loyalty_accounts l join public.customer_enrollments e on e.business_id=l.business_id and e.id=l.enrollment_id and e.program_id=l.program_id where l.business_id=bid and l.enrollment_id=a.enrollment_id;
 select available_quantity into stock from public.reward_inventory where business_id=bid and reward_id=a.reward_id;
 if coalesce(bal,0)<v.cost or coalesce(stock,0)<1 then return jsonb_build_object('ok',false,'error','Saldo o existencias insuficientes.'); end if;
 return jsonb_build_object('ok',true,'authorization_id',a.id,'reward_name',v.name,'cost',v.cost,'balance',bal,'remaining_balance',bal-v.cost,'expires_at',a.expires_at);
end;
$$;
create function private.inspect_redemption_core(bid uuid,code text)
returns jsonb language plpgsql volatile set search_path='' as $$
begin
 if not private.redemption_code_allowed(bid) then return jsonb_build_object('ok',false,'error','Intenta nuevamente en un minuto.'); end if;
 return private.redemption_preview(bid,private.find_redemption_authorization(bid,code));
end;
$$;

create function private.confirm_redemption_core(bid uuid,code text,expected_authorization_id uuid,req uuid,deliver_now boolean,member uuid,employee_branch uuid)
returns jsonb language plpgsql volatile set search_path='' as $$
declare a private.redemption_authorizations%rowtype; prev private.redemptions%rowtype; e public.customer_enrollments%rowtype; pv uuid; branch uuid; acc public.loyalty_accounts%rowtype; stock integer; cost_value integer; result jsonb; rid uuid; ts timestamptz;
begin
 if req is null or expected_authorization_id is null or deliver_now is null or member is null then raise exception 'Solicitud inválida.' using errcode='22023'; end if;
 -- Replay uses the original capability and actor; no second debit even after expiration.
 select * into prev from private.redemptions where business_id=bid and request_key=req;
 if found then
   a:=private.find_redemption_authorization(bid,code);
   if a.id is distinct from prev.authorization_id or expected_authorization_id<>prev.authorization_id or prev.actor_membership_id<>member or prev.immediate_delivery<>deliver_now or (employee_branch is not null and prev.branch_id<>employee_branch) then raise exception 'Solicitud ya utilizada.' using errcode='22023'; end if;
   return jsonb_build_object('ok',true,'redemption_id',prev.id,'status',prev.status,'balance',prev.balance_after,'available_quantity',prev.stock_after,'idempotent_replay',true);
 end if;
 if not private.redemption_code_allowed(bid) then return jsonb_build_object('ok',false,'error','Intenta nuevamente en un minuto.'); end if;
 a:=private.find_redemption_authorization(bid,code);
 if a.id is distinct from expected_authorization_id then return jsonb_build_object('ok',false,'error','Autorización no disponible.'); end if;
 result:=private.redemption_preview(bid,a);
 if not (result->>'ok')::boolean then return result; end if;
 select * into a from private.redemption_authorizations where business_id=bid and id=a.id for update;
 select * into e from public.customer_enrollments where business_id=bid and id=a.enrollment_id;
 select v.id into pv from public.program_versions v where v.business_id=bid and v.program_id=e.program_id and v.effective_to is null;
 select b.id into branch from public.branches b where b.business_id=bid and b.is_active and (employee_branch is null or b.id=employee_branch) order by b.created_at,b.id limit 1;
 if pv is null or branch is null then return jsonb_build_object('ok',false,'error','Atención no disponible.'); end if;
 cost_value:=(result->>'cost')::integer;
 select * into acc from public.loyalty_accounts where business_id=bid and enrollment_id=e.id and program_id=e.program_id for update;
 select available_quantity into stock from public.reward_inventory where business_id=bid and reward_id=a.reward_id for update;
 ts:=clock_timestamp();
 if a.expires_at<=ts or a.revoked_at is not null or a.consumed_at is not null or coalesce(acc.balance,0)<cost_value or coalesce(stock,0)<1 then return jsonb_build_object('ok',false,'error','Autorización no disponible.'); end if;
 update public.loyalty_accounts set balance=balance-cost_value where id=acc.id and business_id=bid returning * into acc;
 update public.reward_inventory set available_quantity=available_quantity-1 where business_id=bid and reward_id=a.reward_id returning available_quantity into stock;
 update private.redemption_authorizations set consumed_at=ts where id=a.id;
 insert into private.redemptions(business_id,authorization_id,enrollment_id,account_id,reward_id,reward_version_id,program_version_id,branch_id,actor_membership_id,cost,balance_after,stock_after,request_key,immediate_delivery,status,confirmed_at,delivered_at,delivered_by_membership_id)
 values(bid,a.id,e.id,acc.id,a.reward_id,a.reward_version_id,pv,branch,member,cost_value,acc.balance,stock,req,deliver_now,case when deliver_now then 'DELIVERED' else 'CONFIRMED' end,ts,case when deliver_now then ts end,case when deliver_now then member end) returning id into rid;
 insert into public.loyalty_transactions(business_id,account_id,program_version_id,branch_id,actor_membership_id,kind,delta,balance_after,redemption_id)
 values(bid,acc.id,pv,branch,member,'REDEMPTION',-cost_value,acc.balance,rid);
 insert into public.audit_events(business_id,actor_user_id,action,entity_type,entity_id,metadata)
 values(bid,auth.uid(),'redemption.confirmed','redemption',rid,jsonb_build_object('cost',cost_value,'immediate_delivery',deliver_now));
 return jsonb_build_object('ok',true,'redemption_id',rid,'status',case when deliver_now then 'DELIVERED' else 'CONFIRMED' end,'balance',acc.balance,'available_quantity',stock,'idempotent_replay',false);
end;
$$;

create function public.inspect_reward_redemption(target_business_id uuid,redemption_code text)
returns jsonb language plpgsql volatile security definer set search_path='' as $$
begin
 perform private.redemption_owner_member(target_business_id);
 return private.inspect_redemption_core(target_business_id,redemption_code);
end;
$$;
create function public.employee_inspect_reward_redemption(target_business_id uuid,redemption_code text,operation_token text)
returns jsonb language plpgsql volatile security definer set search_path='' as $$
begin
 perform private.require_employee_operation(target_business_id,operation_token);
 return private.inspect_redemption_core(target_business_id,redemption_code);
end;
$$;
create function public.confirm_reward_redemption(target_business_id uuid,redemption_code text,expected_authorization_id uuid,request_key uuid,deliver_now boolean)
returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare member uuid;
begin
 member:=private.redemption_owner_member(target_business_id);
 return private.confirm_redemption_core(target_business_id,redemption_code,expected_authorization_id,request_key,deliver_now,member,null);
end;
$$;
create function public.employee_confirm_reward_redemption(target_business_id uuid,redemption_code text,expected_authorization_id uuid,request_key uuid,deliver_now boolean,operation_token text)
returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare e private.employees%rowtype; member uuid;
begin
 e:=private.require_employee_operation(target_business_id,operation_token);
 member:=private.employee_accounting_membership(e);
 return private.confirm_redemption_core(target_business_id,redemption_code,expected_authorization_id,request_key,deliver_now,member,e.branch_id);
end;
$$;
revoke all on function private.redemption_owner_member(uuid),private.redemption_code_allowed(uuid),private.find_redemption_authorization(uuid,text),private.redemption_preview(uuid,private.redemption_authorizations),private.inspect_redemption_core(uuid,text),private.confirm_redemption_core(uuid,text,uuid,uuid,boolean,uuid,uuid) from public,anon,authenticated;
revoke all on function public.authorize_reward_redemption(uuid,uuid,uuid),public.cancel_reward_authorization(uuid,uuid),public.inspect_reward_redemption(uuid,text),public.employee_inspect_reward_redemption(uuid,text,text),public.confirm_reward_redemption(uuid,text,uuid,uuid,boolean),public.employee_confirm_reward_redemption(uuid,text,uuid,uuid,boolean,text) from public,anon,authenticated;
grant execute on function public.authorize_reward_redemption(uuid,uuid,uuid),public.cancel_reward_authorization(uuid,uuid),public.inspect_reward_redemption(uuid,text),public.employee_inspect_reward_redemption(uuid,text,text),public.confirm_reward_redemption(uuid,text,uuid,uuid,boolean),public.employee_confirm_reward_redemption(uuid,text,uuid,uuid,boolean,text) to authenticated;
