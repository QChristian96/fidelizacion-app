-- EV03.3: terminal delivery/reversal transitions; historical debit remains immutable.
alter table private.redemptions
 drop constraint redemptions_status_check,
 drop constraint redemption_delivery_state,
 add column reversed_at timestamptz,
 add column reversed_by_membership_id uuid,
 add column reversal_reason text,
 add column reversal_request_key uuid,
 add column reversal_balance_after integer check(reversal_balance_after>=0),
 add column reversal_stock_after integer check(reversal_stock_after>=0),
 add foreign key(business_id,reversed_by_membership_id) references public.business_memberships(business_id,id),
 add constraint redemption_status_shape check(
   (status='CONFIRMED' and delivered_at is null and delivered_by_membership_id is null and reversed_at is null)
   or (status='DELIVERED' and delivered_at is not null and delivered_by_membership_id is not null and reversed_at is null)
   or (status='REVERSED' and delivered_at is null and delivered_by_membership_id is null and reversed_at is not null)
 ),
 add constraint redemption_reversal_shape check(
   (status='REVERSED' and reversed_by_membership_id is not null and reversal_reason is not null and char_length(btrim(reversal_reason)) between 3 and 500 and reversal_request_key is not null and reversal_balance_after is not null and reversal_stock_after is not null)
   or (status<>'REVERSED' and reversed_by_membership_id is null and reversal_reason is null and reversal_request_key is null and reversal_balance_after is null and reversal_stock_after is null)
 );
create unique index redemption_reversal_request_idx on private.redemptions(business_id,reversal_request_key) where reversal_request_key is not null;
alter table public.loyalty_transactions drop constraint loyalty_transactions_operation_shape,
 add constraint loyalty_transactions_operation_shape check(
 (kind='ACCRUAL' and delta=1 and accumulation_operation_id is not null and redemption_id is null)
 or (kind='REDEMPTION' and delta<0 and accumulation_operation_id is null and redemption_id is not null)
 or (kind='REDEMPTION_REVERSAL' and delta>0 and accumulation_operation_id is null and redemption_id is not null)
 );

-- Only business/branch scoped pending deliveries. No authorization credentials or customer PII.
create function private.pending_redemption_rows(bid uuid,branch_filter uuid)
returns jsonb language sql stable set search_path='' as $$
 select coalesce(jsonb_agg(jsonb_build_object('redemption_id',d.id,'reward_name',v.name,'cost',d.cost,'confirmed_at',d.confirmed_at,'branch_name',b.name,'receipt',upper(left(d.id::text,8))) order by d.confirmed_at,d.id),'[]'::jsonb)
 from private.redemptions d
 join public.reward_versions v on v.business_id=d.business_id and v.id=d.reward_version_id
 join public.branches b on b.business_id=d.business_id and b.id=d.branch_id
 where d.business_id=bid and d.status='CONFIRMED' and (branch_filter is null or d.branch_id=branch_filter)
$$;
create function public.list_pending_redemptions(target_business_id uuid)
returns jsonb language plpgsql volatile security definer set search_path='' as $$
begin
 perform private.redemption_owner_member(target_business_id);
 return private.pending_redemption_rows(target_business_id,null);
end;
$$;
create function public.employee_list_pending_redemptions(target_business_id uuid,operation_token text)
returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare e private.employees%rowtype;
begin
 e:=private.require_employee_operation(target_business_id,operation_token);
 return private.pending_redemption_rows(target_business_id,e.branch_id);
end;
$$;

-- Receipt is only a display reference, never an authorization capability.
create function public.get_my_redemptions(target_business_id uuid)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare eid uuid;
begin
 if auth.uid() is null then raise exception 'No autorizado.' using errcode='42501'; end if;
 select id into eid from public.customer_enrollments where business_id=target_business_id and user_id=auth.uid();
 if not found then raise exception 'No autorizado.' using errcode='42501'; end if;
 return coalesce((select jsonb_agg(jsonb_build_object('redemption_id',d.id,'receipt',upper(left(d.id::text,8)),'reward_name',v.name,'cost',d.cost,'status',d.status,'confirmed_at',d.confirmed_at,'delivered_at',d.delivered_at,'reversed_at',d.reversed_at) order by (d.status='CONFIRMED') desc,d.confirmed_at desc,d.id) from private.redemptions d join public.reward_versions v on v.business_id=d.business_id and v.id=d.reward_version_id where d.business_id=target_business_id and d.enrollment_id=eid),'[]'::jsonb);
end;
$$;

create function private.deliver_redemption_core(bid uuid,rid uuid,member uuid,branch_filter uuid)
returns jsonb language plpgsql volatile set search_path='' as $$
declare d private.redemptions%rowtype;
begin
 if rid is null or member is null then raise exception 'Solicitud inválida.' using errcode='22023'; end if;
 select * into d from private.redemptions where business_id=bid and id=rid and (branch_filter is null or branch_id=branch_filter) for update;
 if not found then raise exception 'Canje no disponible.' using errcode='22023'; end if;
 if d.status='DELIVERED' then return jsonb_build_object('redemption_id',d.id,'status',d.status,'idempotent_replay',true); end if;
 if d.status<>'CONFIRMED' then raise exception 'El canje ya no está pendiente.' using errcode='P0001'; end if;
 if not exists(select 1 from public.businesses where id=bid and status='ACTIVE') then raise exception 'Negocio no disponible.' using errcode='P0001'; end if;
 update private.redemptions set status='DELIVERED',delivered_at=clock_timestamp(),delivered_by_membership_id=member where id=d.id and business_id=bid;
 insert into public.audit_events(business_id,actor_user_id,action,entity_type,entity_id) values(bid,auth.uid(),'redemption.delivered','redemption',d.id);
 return jsonb_build_object('redemption_id',d.id,'status','DELIVERED','idempotent_replay',false);
end;
$$;
create function public.deliver_reward_redemption(target_business_id uuid,target_redemption_id uuid)
returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare member uuid;
begin
 member:=private.redemption_owner_member(target_business_id);
 return private.deliver_redemption_core(target_business_id,target_redemption_id,member,null);
end;
$$;
create function public.employee_deliver_reward_redemption(target_business_id uuid,target_redemption_id uuid,operation_token text)
returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare e private.employees%rowtype; member uuid;
begin
 e:=private.require_employee_operation(target_business_id,operation_token);
 member:=private.employee_accounting_membership(e);
 return private.deliver_redemption_core(target_business_id,target_redemption_id,member,e.branch_id);
end;
$$;

create function public.reverse_reward_redemption(target_business_id uuid,target_redemption_id uuid,reversal_reason text,request_key uuid)
returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare member uuid; d private.redemptions%rowtype; prev private.redemptions%rowtype; bal integer; stock integer; reason_value text:=btrim(reversal_reason);
begin
 member:=private.redemption_owner_member(target_business_id);
 if target_redemption_id is null or reverse_reward_redemption.request_key is null or char_length(coalesce(reason_value,'')) not between 3 and 500 then raise exception 'Indica el motivo de la corrección.' using errcode='22023'; end if;
 select * into prev from private.redemptions where business_id=target_business_id and reversal_request_key=reverse_reward_redemption.request_key;
 if found then
   if prev.id<>target_redemption_id or prev.reversed_by_membership_id<>member or prev.reversal_reason<>reason_value then raise exception 'Solicitud ya utilizada.' using errcode='22023'; end if;
   return jsonb_build_object('redemption_id',prev.id,'status','REVERSED','balance',prev.reversal_balance_after,'available_quantity',prev.reversal_stock_after,'idempotent_replay',true);
 end if;
 select * into d from private.redemptions where business_id=target_business_id and id=target_redemption_id for update;
 if not found then raise exception 'Canje no disponible.' using errcode='22023'; end if;
 if d.status<>'CONFIRMED' then raise exception 'Solo puedes corregir un canje pendiente de entrega.' using errcode='P0001'; end if;
 -- Compensation uses the original cost, never current catalog cost, and preserves historical debit.
 update public.loyalty_accounts set balance=balance+d.cost where business_id=d.business_id and id=d.account_id returning balance into bal;
 if not found then raise exception 'Cuenta no disponible.' using errcode='P0001'; end if;
 update public.reward_inventory set available_quantity=available_quantity+1 where business_id=d.business_id and reward_id=d.reward_id returning available_quantity into stock;
 if not found then raise exception 'Inventario no disponible.' using errcode='P0001'; end if;
 insert into public.loyalty_transactions(business_id,account_id,program_version_id,branch_id,actor_membership_id,kind,delta,balance_after,redemption_id)
 values(d.business_id,d.account_id,d.program_version_id,d.branch_id,member,'REDEMPTION_REVERSAL',d.cost,bal,d.id);
 update private.redemptions set status='REVERSED',reversed_at=clock_timestamp(),reversed_by_membership_id=member,reversal_reason=reason_value,reversal_request_key=reverse_reward_redemption.request_key,reversal_balance_after=bal,reversal_stock_after=stock where business_id=d.business_id and id=d.id;
 insert into public.audit_events(business_id,actor_user_id,action,entity_type,entity_id,reason,metadata)
 values(d.business_id,auth.uid(),'redemption.reversed','redemption',d.id,reason_value,jsonb_build_object('cost',d.cost,'request_key',reverse_reward_redemption.request_key));
 return jsonb_build_object('redemption_id',d.id,'status','REVERSED','balance',bal,'available_quantity',stock,'idempotent_replay',false);
end;
$$;

revoke all on function private.pending_redemption_rows(uuid,uuid),private.deliver_redemption_core(uuid,uuid,uuid,uuid) from public,anon,authenticated;
revoke all on function public.list_pending_redemptions(uuid),public.employee_list_pending_redemptions(uuid,text),public.get_my_redemptions(uuid),public.deliver_reward_redemption(uuid,uuid),public.employee_deliver_reward_redemption(uuid,uuid,text),public.reverse_reward_redemption(uuid,uuid,text,uuid) from public,anon,authenticated;
grant execute on function public.list_pending_redemptions(uuid),public.employee_list_pending_redemptions(uuid,text),public.get_my_redemptions(uuid),public.deliver_reward_redemption(uuid,uuid),public.employee_deliver_reward_redemption(uuid,uuid,text),public.reverse_reward_redemption(uuid,uuid,text,uuid) to authenticated;

-- Read-only reconciliation of an uncertain confirmation. No capability is retained
-- on the device. The request key is scoped to the original accounting actor.
create function private.recover_redemption_core(bid uuid,req uuid,aid uuid,member uuid,branch_filter uuid)
returns jsonb language plpgsql stable set search_path='' as $$
declare d private.redemptions%rowtype;
begin
 if req is null or aid is null or member is null then raise exception 'Solicitud inválida.' using errcode='22023'; end if;
 select * into d from private.redemptions
 where business_id=bid and request_key=req and authorization_id=aid
 and actor_membership_id=member and (branch_filter is null or branch_id=branch_filter);
 if not found then return null; end if;
 return jsonb_build_object('ok',true,'redemption_id',d.id,'status',d.status,
 'balance',d.balance_after,'available_quantity',d.stock_after,'idempotent_replay',true);
end;
$$;
create function public.recover_reward_redemption(target_business_id uuid,target_request_key uuid,target_authorization_id uuid)
returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare member uuid;
begin
 member:=private.redemption_owner_member(target_business_id);
 return private.recover_redemption_core(target_business_id,target_request_key,target_authorization_id,member,null);
end;
$$;
create function public.employee_recover_reward_redemption(target_business_id uuid,target_request_key uuid,target_authorization_id uuid,operation_token text)
returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare e private.employees%rowtype; member uuid;
begin
 e:=private.require_employee_operation(target_business_id,operation_token);
 member:=private.employee_accounting_membership(e);
 return private.recover_redemption_core(target_business_id,target_request_key,target_authorization_id,member,e.branch_id);
end;
$$;
revoke all on function private.recover_redemption_core(uuid,uuid,uuid,uuid,uuid) from public,anon,authenticated;
revoke all on function public.recover_reward_redemption(uuid,uuid,uuid),public.employee_recover_reward_redemption(uuid,uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.recover_reward_redemption(uuid,uuid,uuid),public.employee_recover_reward_redemption(uuid,uuid,uuid,text) to authenticated;
