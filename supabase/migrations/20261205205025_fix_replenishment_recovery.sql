-- CT-01: replay committed events before current eligibility checks; new writes remain protected.
create or replace function public.replenish_initial_reward(
  target_business_id uuid,
  quantity integer,
  request_key uuid
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  current_user_id uuid;
  business_record public.businesses%rowtype;
  program_record public.loyalty_programs%rowtype;
  reward_record public.rewards%rowtype;
  inventory_record public.reward_inventory%rowtype;
  previous_event public.audit_events%rowtype;
begin
  current_user_id := private.assert_permanent_user();
  if not private.has_business_role(target_business_id, array['OWNER']) then
    raise exception 'No autorizado.' using errcode = '42501';
  end if;

  if quantity is null or quantity <= 0 or request_key is null then
    raise exception 'Cantidad y clave de solicitud inválidas.' using errcode = '22023';
  end if;

  select * into business_record
  from public.businesses
  where id = target_business_id
  for update;

  if not found then
    raise exception 'El negocio no existe.' using errcode = 'P0002';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(
      'ev01_1.reward_replenishment:' || target_business_id::text || ':' || request_key::text,
      0::bigint
    )
  );

  select * into previous_event
  from public.audit_events
  where business_id = target_business_id
    and action = 'reward.inventory.replenished'
    and metadata ->> 'request_key' = request_key::text;

  if found then
    if (previous_event.metadata ->> 'quantity')::integer <> quantity then
      raise exception 'La clave de solicitud ya fue usada con otra cantidad.' using errcode = '22023';
    end if;

    return jsonb_build_object(
      'reward_id', previous_event.entity_id,
      'available_quantity', (previous_event.metadata ->> 'available_quantity')::integer,
      'idempotent_replay', true
    );
  end if;

  if business_record.status not in ('PENDING', 'ACTIVE') then
    raise exception 'El negocio no permite reponer stock en su estado actual.' using errcode = 'P0001';
  end if;

  select * into program_record
  from public.loyalty_programs
  where business_id = target_business_id
    and status in ('DRAFT', 'ACTIVE')
  order by created_at desc, id desc
  limit 1
  for update;

  if not found then
    raise exception 'El programa de sellos no existe.' using errcode = 'P0001';
  end if;

  select * into reward_record
  from public.rewards
  where business_id = target_business_id
    and program_id = program_record.id
    and is_initial
    and is_active
    and stock_mode = 'LIMITED'
  for update;

  if not found then
    raise exception 'La recompensa inicial no existe.' using errcode = 'P0001';
  end if;

  update public.reward_inventory
  set available_quantity = available_quantity + quantity
  where business_id = target_business_id and reward_id = reward_record.id
  returning * into inventory_record;

  if inventory_record.reward_id is null then
    raise exception 'El inventario de la recompensa no existe.' using errcode = 'P0001';
  end if;

  insert into public.audit_events (
    business_id, actor_user_id, action, entity_type, entity_id, metadata
  ) values (
    target_business_id,
    current_user_id,
    'reward.inventory.replenished',
    'reward',
    reward_record.id,
    jsonb_build_object(
      'request_key', request_key,
      'quantity', quantity,
      'available_quantity', inventory_record.available_quantity
    )
  );

  perform private.try_activate_stamp_program(target_business_id, current_user_id);

  return jsonb_build_object(
    'reward_id', reward_record.id,
    'available_quantity', inventory_record.available_quantity,
    'idempotent_replay', false
  );
end;
$$;

create or replace function public.recover_reward_replenishment(
  target_business_id uuid,
  quantity integer,
  request_key uuid
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  previous_event public.audit_events%rowtype;
begin
  perform private.assert_permanent_user();
  if not private.has_business_role(target_business_id, array['OWNER']) then
    raise exception 'No autorizado.' using errcode = '42501';
  end if;
  if quantity is null or quantity <= 0 or request_key is null then
    raise exception 'Cantidad y clave de solicitud inválidas.' using errcode = '22023';
  end if;
  -- Same order as the write RPC. No change to stock or business state.
  perform 1 from public.businesses where id = target_business_id for update;
  if not found then
    raise exception 'El negocio no existe.' using errcode = 'P0002';
  end if;
  select * into previous_event from public.audit_events
  where business_id = target_business_id
    and action = 'reward.inventory.replenished'
    and metadata ->> 'request_key' = request_key::text;
  if not found then return null; end if;
  if (previous_event.metadata ->> 'quantity')::integer <> quantity then
    raise exception 'La clave de solicitud ya fue usada con otra cantidad.' using errcode = '22023';
  end if;
  return jsonb_build_object(
    'reward_id', previous_event.entity_id,
    'available_quantity', (previous_event.metadata ->> 'available_quantity')::integer,
    'idempotent_replay', true
  );
end;
$$;

revoke execute on function public.recover_reward_replenishment(uuid,integer,uuid) from public, anon;
grant execute on function public.recover_reward_replenishment(uuid,integer,uuid) to authenticated;
revoke execute on function public.replenish_initial_reward(uuid,integer,uuid) from public, anon;
grant execute on function public.replenish_initial_reward(uuid,integer,uuid) to authenticated;
