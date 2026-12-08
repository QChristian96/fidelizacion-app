-- EV02B.3: shared stamp engine; explicit staff authorization, no generic role expansion.
-- Historical employee membership is accounting-only (inactive), never a generic authorization grant.
alter table private.employee_invitations add column accounting_membership_id uuid unique;
alter table private.employee_invitations add constraint employee_accounting_membership_fk
 foreign key(business_id,accounting_membership_id) references public.business_memberships(business_id,id) on delete restrict;

create function private.require_employee_operation(target_business_id uuid,operation_token text)
returns private.employees language plpgsql volatile security definer set search_path='' as $$
declare e private.employees%rowtype;
begin
 if auth.uid() is null then raise exception 'No autorizado.' using errcode='42501'; end if;
 -- Same lock order as disable, unlock, activation and purchase.
 perform 1 from public.businesses where id=target_business_id for update;
 select * into e from private.employees where business_id=target_business_id and id=private.employee_access(operation_token) for update;
 if not found then raise exception 'No autorizado.' using errcode='42501'; end if;
 return e;
end;
$$;

create function private.employee_accounting_membership(e private.employees)
returns uuid language plpgsql volatile security definer set search_path='' as $$
declare inv private.employee_invitations%rowtype; member uuid;
begin
 select * into inv from private.employee_invitations where business_id=e.business_id and employee_id=e.id and consumed_by_user_id=e.access_user_id for update;
 if not found then raise exception 'No autorizado.' using errcode='42501'; end if;
 if inv.accounting_membership_id is not null then return inv.accounting_membership_id; end if;
 insert into public.business_memberships(business_id,user_id,is_active,deactivated_at)
 values(e.business_id,e.access_user_id,false,clock_timestamp()) returning id into member;
 insert into public.business_membership_roles(business_id,membership_id,role,assigned_by_user_id)
 values(e.business_id,member,'EMPLOYEE',inv.created_by_user_id);
 insert into public.membership_branches(business_id,membership_id,branch_id,assigned_by_user_id)
 values(e.business_id,member,e.branch_id,inv.created_by_user_id);
 update private.employee_invitations set accounting_membership_id=member where id=inv.id;
 return member;
end;
$$;

create function private.identify_stamp_core(target_business_id uuid, customer_code text, actor uuid)
returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare
 e public.customer_enrollments%rowtype;
 b public.businesses%rowtype;
 v public.program_versions%rowtype;
 n integer;
 result_balance integer;
begin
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


create function private.award_stamp_core(target_business_id uuid,target_enrollment_id uuid,operation_kind text,consumption_amount numeric,request_key uuid,member_id uuid,employee_branch_id uuid)
returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare
 b public.businesses%rowtype;
 e public.customer_enrollments%rowtype;
 v public.program_versions%rowtype;
 a public.loyalty_accounts%rowtype;
 previous public.accumulation_operations%rowtype;
 branch_id_value uuid;
 op_id uuid;
 historic_balance integer;
begin
 if request_key is null or target_enrollment_id is null or operation_kind is null or operation_kind not in ('PURCHASE','VISIT') then raise exception 'Solicitud inválida.' using errcode='22023'; end if;
 if (operation_kind='PURCHASE' and (consumption_amount is null or consumption_amount <= 0 or consumption_amount >= 10000000000 or consumption_amount <> round(consumption_amount,2) or consumption_amount::text='NaN')) or (operation_kind='VISIT' and consumption_amount is not null) then raise exception 'Importe inválido.' using errcode='22023'; end if;
 select * into b from public.businesses where id=target_business_id for update;
 if member_id is null then raise exception 'No autorizado.' using errcode='42501'; end if;
 select * into previous from public.accumulation_operations o where o.business_id=target_business_id and o.request_key=award_stamp_core.request_key;
 if found then
   if previous.enrollment_id<>target_enrollment_id or previous.performed_by_membership_id<>member_id or (employee_branch_id is not null and previous.branch_id<>employee_branch_id) or previous.operation_kind<>operation_kind or previous.consumption_amount is distinct from consumption_amount then raise exception 'Clave utilizada con otra operación.' using errcode='22023'; end if;
   select t.balance_after into historic_balance from public.loyalty_transactions t where t.business_id=target_business_id and t.accumulation_operation_id=previous.id;
   return jsonb_build_object('operation_id',previous.id,'balance',historic_balance,'idempotent_replay',true);
 end if;
 if b.status is distinct from 'ACTIVE' then raise exception 'Negocio no disponible.' using errcode='P0001'; end if;
 select * into e from public.customer_enrollments where business_id=target_business_id and id=target_enrollment_id;
 if not found then raise exception 'Tarjeta no encontrada.' using errcode='22023'; end if;
 select br.id into branch_id_value from public.branches br where br.business_id=target_business_id and br.is_active and (employee_branch_id is null or br.id=employee_branch_id) order by br.created_at,br.id limit 1;
 if branch_id_value is null then raise exception 'Sucursal no disponible.' using errcode='P0001'; end if;
 select pv.* into v from public.program_versions pv join public.loyalty_programs p on p.business_id=pv.business_id and p.id=pv.program_id
 where pv.business_id=e.business_id and pv.program_id=e.program_id and pv.effective_to is null and p.status='ACTIVE';
 if not found or not exists(select 1 from public.rewards r where r.business_id=e.business_id and r.program_id=e.program_id and r.is_initial and r.is_active) then raise exception 'Tarjeta no disponible.' using errcode='P0001'; end if;
 if operation_kind='VISIT' and not v.allow_visit_without_purchase then raise exception 'La tarjeta no permite visitas sin compra.' using errcode='22023'; end if;
 if operation_kind='PURCHASE' and consumption_amount < coalesce(v.minimum_purchase_amount,0) then raise exception 'La compra no alcanza el mínimo.' using errcode='22023'; end if;
 insert into public.loyalty_accounts(business_id,enrollment_id,program_id) values(e.business_id,e.id,e.program_id) on conflict (business_id,enrollment_id,program_id) do nothing;
 update public.loyalty_accounts set balance=balance+1 where business_id=e.business_id and enrollment_id=e.id and program_id=e.program_id returning * into a;
 insert into public.accumulation_operations(business_id,branch_id,account_id,enrollment_id,program_version_id,performed_by_membership_id,operation_kind,consumption_amount,benefit_awarded,request_key)
 values(e.business_id,branch_id_value,a.id,e.id,v.id,member_id,award_stamp_core.operation_kind,award_stamp_core.consumption_amount,1,award_stamp_core.request_key) returning id into op_id;
 insert into public.loyalty_transactions(business_id,account_id,program_version_id,branch_id,actor_membership_id,kind,delta,balance_after,accumulation_operation_id)
 values(e.business_id,a.id,v.id,branch_id_value,member_id,'ACCRUAL',1,a.balance,op_id);
 return jsonb_build_object('operation_id',op_id,'balance',a.balance,'idempotent_replay',false);
end;
$$;

-- Preserve existing public OWNER signatures and behavior.
create or replace function public.identify_stamp_customer(target_business_id uuid,customer_code text)
returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare actor uuid:=private.assert_permanent_user();
begin
 if not private.has_business_role(target_business_id,array['OWNER']) then raise exception 'No autorizado.' using errcode='42501'; end if;
 perform 1 from public.businesses where id=target_business_id for update;
 if not private.has_business_role(target_business_id,array['OWNER']) then raise exception 'No autorizado.' using errcode='42501'; end if;
 return private.identify_stamp_core(target_business_id,customer_code,actor);
end;
$$;

create or replace function public.award_stamp(target_business_id uuid,target_enrollment_id uuid,operation_kind text,consumption_amount numeric,request_key uuid)
returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare actor uuid:=private.assert_permanent_user(); member uuid;
begin
 if not private.has_business_role(target_business_id,array['OWNER']) then raise exception 'No autorizado.' using errcode='42501'; end if;
 perform 1 from public.businesses where id=target_business_id for update;
 select m.id into member from public.business_memberships m join public.business_membership_roles r on r.business_id=m.business_id and r.membership_id=m.id
 where m.business_id=target_business_id and m.user_id=actor and m.is_active and r.role='OWNER';
 if member is null then raise exception 'No autorizado.' using errcode='42501'; end if;
 return private.award_stamp_core(target_business_id,target_enrollment_id,operation_kind,consumption_amount,request_key,member,null);
end;
$$;

create function public.employee_identify_stamp_customer(target_business_id uuid,customer_code text,operation_token text)
returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare e private.employees%rowtype;
begin
 e:=private.require_employee_operation(target_business_id,operation_token);
 return private.identify_stamp_core(target_business_id,customer_code,e.access_user_id);
end;
$$;

create function public.employee_award_stamp(target_business_id uuid,target_enrollment_id uuid,operation_kind text,consumption_amount numeric,request_key uuid,operation_token text)
returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare e private.employees%rowtype; member uuid;
begin
 e:=private.require_employee_operation(target_business_id,operation_token);
 member:=private.employee_accounting_membership(e);
 return private.award_stamp_core(target_business_id,target_enrollment_id,operation_kind,consumption_amount,request_key,member,e.branch_id);
end;
$$;

create function public.employee_get_checkout(target_business_id uuid,operation_token text)
returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare e private.employees%rowtype; reward jsonb; code text; manual text;
begin
 e:=private.require_employee_operation(target_business_id,operation_token);
 select jsonb_build_object('name',v.name,'cost',v.cost) into reward
 from public.rewards r join public.reward_versions v on v.business_id=r.business_id and v.reward_id=r.id and v.effective_to is null
 join public.loyalty_programs p on p.business_id=r.business_id and p.id=r.program_id and p.status='ACTIVE'
 where r.business_id=e.business_id and r.is_initial and r.is_active;
 select c.qr_public_token,case when c.manual_code_derivation_version=1 then private.derive_invitation_manual_code(c.qr_public_token) else null end
 into code,manual from public.business_join_codes c join public.loyalty_programs p on p.business_id=c.business_id and p.id=c.program_id and p.status='ACTIVE'
 where c.business_id=e.business_id and c.revoked_at is null order by c.created_at desc limit 1;
 return jsonb_build_object('reward',reward,'join_code',case when reward is not null and code is not null then jsonb_build_object('qr_token',code,'manual_code',manual) else null end,'user_id',e.access_user_id);
end;
$$;
revoke all on function private.require_employee_operation(uuid,text),private.employee_accounting_membership(private.employees),private.identify_stamp_core(uuid,text,uuid),private.award_stamp_core(uuid,uuid,text,numeric,uuid,uuid,uuid) from public,anon,authenticated;
revoke all on function public.employee_identify_stamp_customer(uuid,text,text),public.employee_award_stamp(uuid,uuid,text,numeric,uuid,text),public.employee_get_checkout(uuid,text) from public,anon,authenticated;
grant execute on function public.employee_identify_stamp_customer(uuid,text,text),public.employee_award_stamp(uuid,uuid,text,numeric,uuid,text),public.employee_get_checkout(uuid,text) to authenticated;
