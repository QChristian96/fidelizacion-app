-- EV03.1: reuse existing reward/version/inventory tables. Serialize with accrual and enrollment.
create unique index audit_events_ev03_catalog_request_idx on public.audit_events(business_id,(metadata->>'request_key'))
where action in ('reward.catalog.created','reward.catalog.updated','reward.catalog.replenished');

create function private.lock_reward_catalog(target_business_id uuid)
returns public.loyalty_programs language plpgsql volatile set search_path='' as $$
declare p public.loyalty_programs%rowtype; b public.businesses%rowtype;
begin
 perform private.assert_permanent_user();
 if not private.has_business_role(target_business_id,array['OWNER']) then raise exception 'No autorizado.' using errcode='42501'; end if;
 select * into b from public.businesses where id=target_business_id for update;
 if not found or not private.has_business_role(target_business_id,array['OWNER']) then raise exception 'No autorizado.' using errcode='42501'; end if;
 if b.status not in ('PENDING','ACTIVE') then raise exception 'Negocio no disponible.' using errcode='P0001'; end if;
 select * into p from public.loyalty_programs where business_id=target_business_id and status in ('DRAFT','ACTIVE') order by (status='ACTIVE') desc,created_at desc,id desc limit 1 for update;
 if not found then raise exception 'Configura primero tu tarjeta.' using errcode='P0001'; end if;
 return p;
end;
$$;
create function private.reward_catalog_rows(bid uuid,pid uuid,visible_only boolean)
returns jsonb language sql stable set search_path='' as $$
 select coalesce(jsonb_agg(jsonb_build_object('id',r.id,'version_id',v.id,'version',v.version,'name',v.name,'cost',v.cost,'available_quantity',i.available_quantity,'is_active',r.is_active,'is_initial',r.is_initial) order by r.is_initial desc,v.cost,r.id),'[]'::jsonb)
 from public.rewards r join public.reward_versions v on v.business_id=r.business_id and v.reward_id=r.id and v.effective_to is null
 join public.reward_inventory i on i.business_id=r.business_id and i.reward_id=r.id
 where r.business_id=bid and r.program_id=pid and r.stock_mode='LIMITED' and (not visible_only or r.is_active)
$$;

create function public.list_reward_catalog(target_business_id uuid)
returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare p public.loyalty_programs%rowtype;
begin
 p:=private.lock_reward_catalog(target_business_id);
 return jsonb_build_object('cost_locked',p.rules_locked_at is not null or exists(select 1 from public.customer_enrollments where business_id=target_business_id and program_id=p.id),'rewards',private.reward_catalog_rows(target_business_id,p.id,false));
end;
$$;

-- A shared request journal in existing audit_events; no new write grants.
create function private.catalog_replay(bid uuid,req uuid,action_name text,payload jsonb)
returns jsonb language plpgsql stable set search_path='' as $$
declare a public.audit_events%rowtype;
begin
 select * into a from public.audit_events where business_id=bid and action in ('reward.catalog.created','reward.catalog.updated','reward.catalog.replenished') and metadata->>'request_key'=req::text;
 if not found then return null; end if;
 if a.actor_user_id is distinct from auth.uid() or a.action<>action_name or a.metadata->'payload' is distinct from payload then raise exception 'Solicitud ya utilizada.' using errcode='22023'; end if;
 return a.metadata->'result' || jsonb_build_object('idempotent_replay',true);
end;
$$;
create function private.catalog_record(bid uuid,rid uuid,req uuid,action_name text,payload jsonb,result jsonb)
returns void language sql volatile set search_path='' as $$
 insert into public.audit_events(business_id,actor_user_id,action,entity_type,entity_id,metadata)
 values(bid,auth.uid(),action_name,'reward',rid,jsonb_build_object('request_key',req,'payload',payload,'result',result))
$$;

create function public.create_reward(target_business_id uuid,reward_name text,reward_cost integer,initial_stock integer,request_key uuid)
returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare p public.loyalty_programs%rowtype; rid uuid; vid uuid; payload jsonb; result jsonb;
begin
 p:=private.lock_reward_catalog(target_business_id);
 if char_length(coalesce(btrim(reward_name),'')) not between 2 and 120 or reward_cost is null or reward_cost<=0 or initial_stock is null or initial_stock<0 or request_key is null then raise exception 'Premio inválido.' using errcode='22023'; end if;
 payload:=jsonb_build_object('name',btrim(reward_name),'cost',reward_cost,'stock',initial_stock);
 result:=private.catalog_replay(target_business_id,request_key,'reward.catalog.created',payload);
 if result is not null then return result; end if;
 if not exists(select 1 from public.rewards where business_id=target_business_id and program_id=p.id and is_initial and is_active) then raise exception 'Configura primero tu premio inicial.' using errcode='P0001'; end if;
 insert into public.rewards(business_id,program_id,created_by_user_id) values(target_business_id,p.id,auth.uid()) returning id into rid;
 insert into public.reward_versions(business_id,reward_id,version,name,cost,created_by_user_id) values(target_business_id,rid,1,btrim(reward_name),reward_cost,auth.uid()) returning id into vid;
 insert into public.reward_inventory(business_id,reward_id,available_quantity) values(target_business_id,rid,initial_stock);
 result:=jsonb_build_object('reward_id',rid,'version_id',vid,'available_quantity',initial_stock,'idempotent_replay',false);
 perform private.catalog_record(target_business_id,rid,request_key,'reward.catalog.created',payload,result);
 return result;
end;
$$;

create function public.update_reward(target_business_id uuid,target_reward_id uuid,expected_version_id uuid,reward_name text,reward_cost integer,reward_active boolean,request_key uuid)
returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare p public.loyalty_programs%rowtype; r public.rewards%rowtype; v public.reward_versions%rowtype; ts timestamptz; payload jsonb; result jsonb;
begin
 p:=private.lock_reward_catalog(target_business_id);
 if target_reward_id is null or expected_version_id is null or char_length(coalesce(btrim(reward_name),'')) not between 2 and 120 or reward_cost is null or reward_cost<=0 or reward_active is null or request_key is null then raise exception 'Premio inválido.' using errcode='22023'; end if;
 payload:=jsonb_build_object('reward_id',target_reward_id,'expected_version_id',expected_version_id,'name',btrim(reward_name),'cost',reward_cost,'active',reward_active);
 result:=private.catalog_replay(target_business_id,request_key,'reward.catalog.updated',payload);
 if result is not null then return result; end if;
 select * into r from public.rewards where business_id=target_business_id and program_id=p.id and id=target_reward_id and stock_mode='LIMITED' for update;
 if not found then raise exception 'Premio no disponible.' using errcode='22023'; end if;
 select * into v from public.reward_versions where business_id=target_business_id and reward_id=r.id and effective_to is null for update;
 if not found or v.id<>expected_version_id then raise exception 'El premio cambió. Actualiza la lista.' using errcode='22023'; end if;
 if r.is_initial and not reward_active then raise exception 'El premio inicial debe permanecer visible.' using errcode='P0001'; end if;
 if v.cost<>reward_cost and (p.rules_locked_at is not null or exists(select 1 from public.customer_enrollments where business_id=target_business_id and program_id=p.id)) then raise exception 'Los sellos necesarios están protegidos.' using errcode='P0001'; end if;
 -- Visibility changes also create a new version, so hiding and re-showing cannot revive a previous authorization.
 if v.name is distinct from btrim(reward_name) or v.cost<>reward_cost or r.is_active<>reward_active then
   ts:=greatest(clock_timestamp(),v.effective_from+interval '1 microsecond');
   update public.reward_versions set effective_to=ts where id=v.id;
   insert into public.reward_versions(business_id,reward_id,version,name,cost,effective_from,created_by_user_id)
   values(target_business_id,r.id,v.version+1,btrim(reward_name),reward_cost,ts,auth.uid()) returning * into v;
   update public.rewards set is_active=reward_active,deactivated_at=case when reward_active then null else ts end where id=r.id;
 end if;
 result:=jsonb_build_object('reward_id',r.id,'version_id',v.id,'is_active',reward_active,'idempotent_replay',false);
 perform private.catalog_record(target_business_id,r.id,request_key,'reward.catalog.updated',payload,result);
 return result;
end;
$$;

create function public.replenish_reward(target_business_id uuid,target_reward_id uuid,quantity integer,request_key uuid)
returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare p public.loyalty_programs%rowtype; r public.rewards%rowtype; stock integer; payload jsonb; result jsonb;
begin
 p:=private.lock_reward_catalog(target_business_id);
 if target_reward_id is null or quantity is null or quantity<=0 or request_key is null then raise exception 'Cantidad inválida.' using errcode='22023'; end if;
 payload:=jsonb_build_object('reward_id',target_reward_id,'quantity',quantity);
 result:=private.catalog_replay(target_business_id,request_key,'reward.catalog.replenished',payload);
 if result is not null then return result; end if;
 select * into r from public.rewards where business_id=target_business_id and program_id=p.id and id=target_reward_id and stock_mode='LIMITED' for update;
 if not found then raise exception 'Premio no disponible.' using errcode='22023'; end if;
 -- Initial reward keeps the historical replenishment/activation contract.
 if r.is_initial then
   result:=public.replenish_initial_reward(target_business_id,quantity,request_key);
 else
   update public.reward_inventory set available_quantity=available_quantity+quantity where business_id=target_business_id and reward_id=r.id returning available_quantity into stock;
   if not found then raise exception 'Inventario no disponible.' using errcode='P0001'; end if;
   result:=jsonb_build_object('reward_id',r.id,'available_quantity',stock,'idempotent_replay',false);
 end if;
 perform private.catalog_record(target_business_id,r.id,request_key,'reward.catalog.replenished',payload,result);
 return result;
end;
$$;

create function public.get_my_rewards(target_business_id uuid)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare e public.customer_enrollments%rowtype; bal integer; eligible boolean;
begin
 if auth.uid() is null then raise exception 'No autorizado.' using errcode='42501'; end if;
 select * into e from public.customer_enrollments where business_id=target_business_id and user_id=auth.uid();
 if not found then raise exception 'No autorizado.' using errcode='42501'; end if;
 select balance into bal from public.loyalty_accounts where business_id=e.business_id and enrollment_id=e.id and program_id=e.program_id;
 select exists(select 1 from public.businesses b join public.loyalty_programs p on p.business_id=b.id where b.id=e.business_id and p.id=e.program_id and b.status='ACTIVE' and p.status='ACTIVE') into eligible;
 return jsonb_build_object('balance',coalesce(bal,0),'business_active',eligible,'rewards',private.reward_catalog_rows(e.business_id,e.program_id,true));
end;
$$;

revoke all on function private.lock_reward_catalog(uuid),private.reward_catalog_rows(uuid,uuid,boolean),private.catalog_replay(uuid,uuid,text,jsonb),private.catalog_record(uuid,uuid,uuid,text,jsonb,jsonb) from public,anon,authenticated;
revoke all on function public.list_reward_catalog(uuid),public.create_reward(uuid,text,integer,integer,uuid),public.update_reward(uuid,uuid,uuid,text,integer,boolean,uuid),public.replenish_reward(uuid,uuid,integer,uuid),public.get_my_rewards(uuid) from public,anon,authenticated;
grant execute on function public.list_reward_catalog(uuid),public.create_reward(uuid,text,integer,integer,uuid),public.update_reward(uuid,uuid,uuid,text,integer,boolean,uuid),public.replenish_reward(uuid,uuid,integer,uuid),public.get_my_rewards(uuid) to authenticated;
