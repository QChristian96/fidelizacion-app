-- EV-02A: owner-operated accrual. No employee access or redemption in this increment.
create table public.customer_identifiers (
 id uuid primary key default gen_random_uuid(),
 business_id uuid not null,
 enrollment_id uuid not null,
 qr_token text not null unique check (qr_token ~ '^[0-9a-f]{64}$'),
 manual_code text not null check (manual_code ~ '^[0-9]{6}$'),
 created_at timestamptz not null default now(),
 revoked_at timestamptz,
 unique (business_id, manual_code),
 foreign key (business_id,enrollment_id) references public.customer_enrollments(business_id,id) on delete restrict
);
create unique index customer_identifiers_active_idx on public.customer_identifiers(business_id,enrollment_id) where revoked_at is null;
create table public.loyalty_accounts (
 id uuid primary key default gen_random_uuid(),
 business_id uuid not null,
 enrollment_id uuid not null,
 program_id uuid not null,
 balance integer not null default 0 check (balance >= 0),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 unique (business_id,id),
 unique (business_id,enrollment_id,program_id),
 foreign key (business_id,enrollment_id) references public.customer_enrollments(business_id,id) on delete restrict,
 foreign key (business_id,program_id) references public.loyalty_programs(business_id,id) on delete restrict
);
create table public.accumulation_operations (
 id uuid primary key default gen_random_uuid(),
 business_id uuid not null,
 branch_id uuid not null,
 account_id uuid not null,
 enrollment_id uuid not null,
 program_version_id uuid not null,
 performed_by_membership_id uuid not null,
 operation_kind text not null check (operation_kind in ('PURCHASE','VISIT')),
 consumption_amount numeric(12,2),
 benefit_awarded integer not null check (benefit_awarded = 1),
 request_key uuid not null,
 created_at timestamptz not null default now(),
 unique (business_id,id),
 unique (business_id,request_key),
 check ((operation_kind = 'PURCHASE' and consumption_amount is not null and consumption_amount > 0) or (operation_kind = 'VISIT' and consumption_amount is null)),
 foreign key (business_id,branch_id) references public.branches(business_id,id),
 foreign key (business_id,account_id) references public.loyalty_accounts(business_id,id),
 foreign key (business_id,enrollment_id) references public.customer_enrollments(business_id,id),
 foreign key (business_id,program_version_id) references public.program_versions(business_id,id),
 foreign key (business_id,performed_by_membership_id) references public.business_memberships(business_id,id)
);
create table public.loyalty_transactions (
 id uuid primary key default gen_random_uuid(),
 business_id uuid not null,
 account_id uuid not null,
 program_version_id uuid not null,
 branch_id uuid not null,
 actor_membership_id uuid not null,
 kind text not null check (kind = 'ACCRUAL'),
 delta integer not null check (delta = 1),
 balance_after integer not null check (balance_after >= 1),
 accumulation_operation_id uuid not null,
 created_at timestamptz not null default now(),
 unique (business_id,id),
 unique (business_id,accumulation_operation_id),
 foreign key (business_id,account_id) references public.loyalty_accounts(business_id,id),
 foreign key (business_id,program_version_id) references public.program_versions(business_id,id),
 foreign key (business_id,branch_id) references public.branches(business_id,id),
 foreign key (business_id,actor_membership_id) references public.business_memberships(business_id,id),
 foreign key (business_id,accumulation_operation_id) references public.accumulation_operations(business_id,id)
);
create index loyalty_transactions_account_idx on public.loyalty_transactions(business_id,account_id,created_at,id);
create index accumulation_operations_enrollment_idx on public.accumulation_operations(business_id,enrollment_id,created_at);
create table private.customer_lookup_attempts (
 business_id uuid not null references public.businesses(id),
 actor_user_id uuid not null references auth.users(id),
 window_started_at timestamptz not null,
 attempts integer not null check (attempts >= 0),
 primary key (business_id,actor_user_id)
);
alter table private.customer_lookup_attempts enable row level security;
revoke all on private.customer_lookup_attempts from public,anon,authenticated;
alter table public.customer_identifiers enable row level security;
alter table public.loyalty_accounts enable row level security;
alter table public.accumulation_operations enable row level security;
alter table public.loyalty_transactions enable row level security;
revoke all on public.customer_identifiers,public.loyalty_accounts,public.accumulation_operations,public.loyalty_transactions from public,anon,authenticated;
grant all on public.customer_identifiers,public.loyalty_accounts,public.accumulation_operations,public.loyalty_transactions to service_role;
create trigger loyalty_accounts_set_updated_at before update on public.loyalty_accounts for each row execute function private.set_updated_at();

-- Public identifiers are not credentials: no PII, no account access, no redemption.
-- Only the enrolled user can retrieve their own identifier; raw values are intentionally recoverable.
create function public.get_my_stamp_card(target_business_id uuid)
returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare
 e public.customer_enrollments%rowtype;
 ident public.customer_identifiers%rowtype;
 result_balance integer;
 candidate text;
begin
 if auth.uid() is null then raise exception 'No autorizado.' using errcode='42501'; end if;
 select * into e from public.customer_enrollments where business_id=target_business_id and user_id=auth.uid();
 if not found then raise exception 'No autorizado.' using errcode='42501'; end if;
 -- Lock order shared with accrual and configuration.
 perform 1 from public.businesses where id=e.business_id for update;
 select * into ident from public.customer_identifiers where business_id=e.business_id and enrollment_id=e.id and revoked_at is null;
 if not found then
   for attempt in 1..50 loop
     candidate := private.generate_manual_code();
     insert into public.customer_identifiers(business_id,enrollment_id,qr_token,manual_code)
     values(e.business_id,e.id,encode(extensions.gen_random_bytes(32),'hex'),candidate)
     on conflict do nothing returning * into ident;
     if found then exit; end if;
   end loop;
   if ident.id is null then raise exception 'No pudimos generar el código. Reintenta.' using errcode='P0001'; end if;
 end if;
 select balance into result_balance from public.loyalty_accounts where business_id=e.business_id and enrollment_id=e.id and program_id=e.program_id;
 return jsonb_build_object('enrollment_id',e.id,'balance',coalesce(result_balance,0),'qr_token',ident.qr_token,'manual_code',ident.manual_code);
end;
$$;

create function public.identify_stamp_customer(target_business_id uuid, customer_code text)
returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare
 actor uuid := private.assert_permanent_user();
 e public.customer_enrollments%rowtype;
 b public.businesses%rowtype;
 v public.program_versions%rowtype;
 n integer;
 result_balance integer;
begin
 if not private.has_business_role(target_business_id,array['OWNER']) then raise exception 'No autorizado.' using errcode='42501'; end if;
 select * into b from public.businesses where id=target_business_id for update;
 if b.status is distinct from 'ACTIVE' then raise exception 'Negocio no disponible.' using errcode='P0001'; end if;
 -- Count every lookup, including misses; return JSON rather than raise to preserve rate limit.
 insert into private.customer_lookup_attempts as a(business_id,actor_user_id,window_started_at,attempts)
 values(target_business_id,actor,clock_timestamp(),1)
 on conflict (business_id,actor_user_id) do update set
 attempts=case when a.window_started_at <= clock_timestamp()-interval '1 minute' then 1 else least(a.attempts+1,61) end,
 window_started_at=case when a.window_started_at <= clock_timestamp()-interval '1 minute' then clock_timestamp() else a.window_started_at end
 returning attempts into n;
 if n>60 then return jsonb_build_object('ok',false,'error','Intenta nuevamente en un minuto.'); end if;
 select ce.* into e from public.customer_identifiers ci join public.customer_enrollments ce on ce.business_id=ci.business_id and ce.id=ci.enrollment_id
 where ci.business_id=target_business_id and ci.revoked_at is null and (ci.qr_token=customer_code or ci.manual_code=customer_code);
 if not found then return jsonb_build_object('ok',false,'error','Tarjeta no encontrada.'); end if;
 select pv.* into v from public.program_versions pv join public.loyalty_programs p on p.business_id=pv.business_id and p.id=pv.program_id
 where pv.business_id=e.business_id and pv.program_id=e.program_id and pv.effective_to is null and p.status='ACTIVE';
 if not found then return jsonb_build_object('ok',false,'error','Tarjeta no encontrada.'); end if;
 select balance into result_balance from public.loyalty_accounts where business_id=e.business_id and enrollment_id=e.id and program_id=e.program_id;
 return jsonb_build_object('ok',true,'enrollment_id',e.id,'balance',coalesce(result_balance,0),'minimum_purchase_amount',v.minimum_purchase_amount,'allow_visit_without_purchase',v.allow_visit_without_purchase);
end;
$$;

create function public.award_stamp(target_business_id uuid,target_enrollment_id uuid,operation_kind text,consumption_amount numeric,request_key uuid)
returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare
 actor uuid := private.assert_permanent_user();
 member_id uuid;
 b public.businesses%rowtype;
 e public.customer_enrollments%rowtype;
 v public.program_versions%rowtype;
 a public.loyalty_accounts%rowtype;
 previous public.accumulation_operations%rowtype;
 branch_id_value uuid;
 op_id uuid;
 historic_balance integer;
begin
 if not private.has_business_role(target_business_id,array['OWNER']) then raise exception 'No autorizado.' using errcode='42501'; end if;
 if request_key is null or target_enrollment_id is null or operation_kind is null or operation_kind not in ('PURCHASE','VISIT') then raise exception 'Solicitud inválida.' using errcode='22023'; end if;
 if (operation_kind='PURCHASE' and (consumption_amount is null or consumption_amount <= 0 or consumption_amount >= 10000000000 or consumption_amount <> round(consumption_amount,2) or consumption_amount::text='NaN')) or (operation_kind='VISIT' and consumption_amount is not null) then raise exception 'Importe inválido.' using errcode='22023'; end if;
 select * into b from public.businesses where id=target_business_id for update;
 select m.id into member_id from public.business_memberships m join public.business_membership_roles r on r.business_id=m.business_id and r.membership_id=m.id where m.business_id=target_business_id and m.user_id=actor and m.is_active and r.role='OWNER';
 if member_id is null then raise exception 'No autorizado.' using errcode='42501'; end if;
 select * into previous from public.accumulation_operations o where o.business_id=target_business_id and o.request_key=award_stamp.request_key;
 if found then
   if previous.enrollment_id<>target_enrollment_id or previous.performed_by_membership_id<>member_id or previous.operation_kind<>operation_kind or previous.consumption_amount is distinct from consumption_amount then raise exception 'Clave utilizada con otra operación.' using errcode='22023'; end if;
   select t.balance_after into historic_balance from public.loyalty_transactions t where t.business_id=target_business_id and t.accumulation_operation_id=previous.id;
   return jsonb_build_object('operation_id',previous.id,'balance',historic_balance,'idempotent_replay',true);
 end if;
 if b.status is distinct from 'ACTIVE' then raise exception 'Negocio no disponible.' using errcode='P0001'; end if;
 select * into e from public.customer_enrollments where business_id=target_business_id and id=target_enrollment_id;
 if not found then raise exception 'Tarjeta no encontrada.' using errcode='22023'; end if;
 select br.id into branch_id_value from public.branches br join public.membership_branches mb on mb.business_id=br.business_id and mb.branch_id=br.id where br.business_id=target_business_id and br.is_active and mb.membership_id=member_id order by br.created_at,br.id limit 1;
 if branch_id_value is null then raise exception 'Sucursal no disponible.' using errcode='P0001'; end if;
 select pv.* into v from public.program_versions pv join public.loyalty_programs p on p.business_id=pv.business_id and p.id=pv.program_id
 where pv.business_id=e.business_id and pv.program_id=e.program_id and pv.effective_to is null and p.status='ACTIVE';
 if not found or not exists(select 1 from public.rewards r where r.business_id=e.business_id and r.program_id=e.program_id and r.is_initial and r.is_active) then raise exception 'Tarjeta no disponible.' using errcode='P0001'; end if;
 if operation_kind='VISIT' and not v.allow_visit_without_purchase then raise exception 'La tarjeta no permite visitas sin compra.' using errcode='22023'; end if;
 if operation_kind='PURCHASE' and consumption_amount < coalesce(v.minimum_purchase_amount,0) then raise exception 'La compra no alcanza el mínimo.' using errcode='22023'; end if;
 insert into public.loyalty_accounts(business_id,enrollment_id,program_id) values(e.business_id,e.id,e.program_id) on conflict (business_id,enrollment_id,program_id) do nothing;
 update public.loyalty_accounts set balance=balance+1 where business_id=e.business_id and enrollment_id=e.id and program_id=e.program_id returning * into a;
 insert into public.accumulation_operations(business_id,branch_id,account_id,enrollment_id,program_version_id,performed_by_membership_id,operation_kind,consumption_amount,benefit_awarded,request_key)
 values(e.business_id,branch_id_value,a.id,e.id,v.id,member_id,award_stamp.operation_kind,award_stamp.consumption_amount,1,award_stamp.request_key) returning id into op_id;
 insert into public.loyalty_transactions(business_id,account_id,program_version_id,branch_id,actor_membership_id,kind,delta,balance_after,accumulation_operation_id)
 values(e.business_id,a.id,v.id,branch_id_value,member_id,'ACCRUAL',1,a.balance,op_id);
 return jsonb_build_object('operation_id',op_id,'balance',a.balance,'idempotent_replay',false);
end;
$$;
revoke all on function public.get_my_stamp_card(uuid),public.identify_stamp_customer(uuid,text),public.award_stamp(uuid,uuid,text,numeric,uuid) from public,anon,authenticated;
grant execute on function public.get_my_stamp_card(uuid),public.identify_stamp_customer(uuid,text),public.award_stamp(uuid,uuid,text,numeric,uuid) to authenticated;
