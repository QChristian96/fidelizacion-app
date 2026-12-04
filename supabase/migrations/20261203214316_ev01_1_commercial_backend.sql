create table public.rewards (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null,
  program_id uuid not null,
  is_initial boolean not null default false,
  is_active boolean not null default true,
  stock_mode text not null default 'LIMITED' check (stock_mode in ('LIMITED', 'UNLIMITED')),
  created_by_user_id uuid not null references auth.users (id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deactivated_at timestamptz,
  unique (business_id, id),
  foreign key (business_id, program_id)
    references public.loyalty_programs (business_id, id) on delete restrict,
  constraint rewards_deactivated check (
    (is_active and deactivated_at is null)
    or (not is_active and deactivated_at is not null)
  )
);

create unique index rewards_one_initial_per_program_idx
on public.rewards (business_id, program_id)
where is_initial;

create index rewards_program_active_idx
on public.rewards (business_id, program_id, is_active);

create table public.reward_versions (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null,
  reward_id uuid not null,
  version integer not null check (version > 0),
  name text not null,
  cost integer not null check (cost > 0),
  effective_from timestamptz not null default now(),
  effective_to timestamptz,
  created_by_user_id uuid not null references auth.users (id) on delete restrict,
  created_at timestamptz not null default now(),
  unique (business_id, reward_id, version),
  unique (business_id, id),
  foreign key (business_id, reward_id)
    references public.rewards (business_id, id) on delete restrict,
  constraint reward_versions_name_length check (char_length(btrim(name)) between 2 and 120),
  constraint reward_versions_effective_range check (
    effective_to is null or effective_to > effective_from
  )
);

create unique index reward_versions_current_idx
on public.reward_versions (business_id, reward_id)
where effective_to is null;

create index reward_versions_timeline_idx
on public.reward_versions (business_id, reward_id, version desc);

create table public.reward_inventory (
  business_id uuid not null,
  reward_id uuid not null,
  available_quantity integer not null check (available_quantity >= 0),
  updated_at timestamptz not null default now(),
  primary key (business_id, reward_id),
  foreign key (business_id, reward_id)
    references public.rewards (business_id, id) on delete restrict
);

create trigger rewards_set_updated_at
before update on public.rewards
for each row execute function private.set_updated_at();

create trigger reward_inventory_set_updated_at
before update on public.reward_inventory
for each row execute function private.set_updated_at();

alter table public.business_join_codes
add column qr_public_token text;

alter table public.business_join_codes
add constraint business_join_codes_public_token_format check (
  qr_public_token is null or qr_public_token ~ '^[0-9a-f]{64}$'
);

create unique index business_join_codes_public_token_idx
on public.business_join_codes (qr_public_token)
where qr_public_token is not null;

create unique index audit_events_reward_replenishment_request_idx
on public.audit_events (business_id, ((metadata ->> 'request_key')))
where action = 'reward.inventory.replenished'
  and metadata ? 'request_key';

alter table public.rewards enable row level security;
alter table public.reward_versions enable row level security;
alter table public.reward_inventory enable row level security;

revoke all on table public.rewards from public, anon, authenticated;
revoke all on table public.reward_versions from public, anon, authenticated;
revoke all on table public.reward_inventory from public, anon, authenticated;

grant all on table public.rewards to service_role;
grant all on table public.reward_versions to service_role;
grant all on table public.reward_inventory to service_role;

create policy rewards_select_context
on public.rewards for select
to authenticated
using (
  (select private.is_platform_admin())
  or (select private.is_business_member(business_id))
  or (select private.is_business_customer(business_id))
);

create policy reward_versions_select_context
on public.reward_versions for select
to authenticated
using (
  (select private.is_platform_admin())
  or (select private.is_business_member(business_id))
  or (select private.is_business_customer(business_id))
);

create policy reward_inventory_select_context
on public.reward_inventory for select
to authenticated
using (
  (select private.is_platform_admin())
  or (select private.is_business_member(business_id))
  or (select private.is_business_customer(business_id))
);

create or replace function private.try_activate_stamp_program(
  target_business_id uuid,
  actor_user_id uuid
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  business_record public.businesses%rowtype;
  program_record public.loyalty_programs%rowtype;
  reward_record public.rewards%rowtype;
begin
  select * into business_record
  from public.businesses
  where id = target_business_id
  for update;

  if not found then
    return jsonb_build_object('activated', false, 'status', null, 'reason', 'business_missing');
  end if;

  select * into program_record
  from public.loyalty_programs
  where business_id = target_business_id
    and status in ('DRAFT', 'ACTIVE')
  order by created_at desc, id desc
  limit 1
  for update;

  if not found then
    return jsonb_build_object('activated', false, 'status', null, 'reason', 'program_missing');
  end if;

  if business_record.status <> 'ACTIVE' then
    return jsonb_build_object(
      'activated', false,
      'program_id', program_record.id,
      'status', program_record.status,
      'reason', 'business_inactive'
    );
  end if;

  if not exists (
    select 1
    from public.branches
    where business_id = target_business_id and is_active
  ) then
    return jsonb_build_object(
      'activated', false,
      'program_id', program_record.id,
      'status', program_record.status,
      'reason', 'branch_missing'
    );
  end if;

  if not exists (
    select 1
    from public.program_versions
    where business_id = target_business_id
      and program_id = program_record.id
      and effective_to is null
  ) then
    return jsonb_build_object(
      'activated', false,
      'program_id', program_record.id,
      'status', program_record.status,
      'reason', 'program_version_missing'
    );
  end if;

  select * into reward_record
  from public.rewards
  where business_id = target_business_id
    and program_id = program_record.id
    and is_initial
    and is_active
  for update;

  if not found
    or not exists (
      select 1
      from public.reward_versions
      where business_id = target_business_id
        and reward_id = reward_record.id
        and effective_to is null
    )
    or not exists (
      select 1
      from public.reward_inventory
      where business_id = target_business_id
        and reward_id = reward_record.id
        and available_quantity >= 0
    )
  then
    return jsonb_build_object(
      'activated', false,
      'program_id', program_record.id,
      'status', program_record.status,
      'reason', 'reward_missing'
    );
  end if;

  if program_record.status = 'ACTIVE' then
    return jsonb_build_object(
      'activated', false,
      'program_id', program_record.id,
      'status', 'ACTIVE',
      'reason', 'already_active'
    );
  end if;

  update public.loyalty_programs
  set status = 'ACTIVE', activated_at = now()
  where id = program_record.id;

  insert into public.audit_events (
    business_id, actor_user_id, action, entity_type, entity_id
  ) values (
    target_business_id, actor_user_id, 'program.activated', 'loyalty_program', program_record.id
  );

  return jsonb_build_object(
    'activated', true,
    'program_id', program_record.id,
    'status', 'ACTIVE'
  );
end;
$$;

revoke all on function private.try_activate_stamp_program(uuid, uuid)
from public, anon, authenticated;

create or replace function public.review_business(
  target_business_id uuid,
  decision text,
  decision_reason text default null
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
  target_status text;
  activation_result jsonb;
begin
  current_user_id := private.assert_permanent_user();
  if not private.is_platform_admin() then
    raise exception 'No autorizado.' using errcode = '42501';
  end if;

  if decision is null or upper(decision) not in ('APPROVE', 'REJECT') then
    raise exception 'Decisión inválida.' using errcode = '22023';
  end if;

  if upper(decision) = 'REJECT' and char_length(btrim(coalesce(decision_reason, ''))) < 3 then
    raise exception 'El rechazo requiere un motivo.' using errcode = '22023';
  end if;

  select * into business_record
  from public.businesses
  where id = target_business_id
  for update;

  if not found or business_record.status <> 'PENDING' then
    raise exception 'El negocio no está pendiente de revisión.' using errcode = 'P0001';
  end if;

  if private.has_business_role(target_business_id, array['OWNER']) then
    raise exception 'Un propietario no puede aprobar su propio negocio.' using errcode = '42501';
  end if;

  target_status := case when upper(decision) = 'APPROVE' then 'ACTIVE' else 'REJECTED' end;

  update public.businesses
  set status = target_status
  where id = target_business_id;

  update public.business_applications
  set status = case when target_status = 'ACTIVE' then 'APPROVED' else 'REJECTED' end,
      reviewed_by_user_id = current_user_id,
      reviewed_at = now(),
      decision_reason = nullif(btrim(review_business.decision_reason), '')
  where id = (
    select applications.id
    from public.business_applications as applications
    where applications.business_id = target_business_id
      and applications.status = 'PENDING'
    order by applications.revision desc
    limit 1
  );

  insert into public.business_status_events (
    business_id, sequence, from_status, to_status, actor_user_id, reason
  ) values (
    target_business_id,
    private.next_business_event_sequence(target_business_id),
    business_record.status,
    target_status,
    current_user_id,
    nullif(btrim(decision_reason), '')
  );

  insert into public.audit_events (
    business_id, actor_user_id, action, entity_type, entity_id, reason
  ) values (
    target_business_id,
    current_user_id,
    case when target_status = 'ACTIVE' then 'business.approved' else 'business.rejected' end,
    'business',
    target_business_id,
    nullif(btrim(decision_reason), '')
  );

  if target_status = 'ACTIVE' then
    activation_result := private.try_activate_stamp_program(target_business_id, current_user_id);
  end if;

  return jsonb_build_object(
    'business_id', target_business_id,
    'status', target_status,
    'program_status', activation_result ->> 'status'
  );
end;
$$;

create or replace function public.configure_stamp_program(
  target_business_id uuid,
  program_name text,
  minimum_purchase_amount numeric default null,
  allow_visit_without_purchase boolean default false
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
  current_version public.program_versions%rowtype;
  next_version integer;
  rules_changed boolean;
begin
  current_user_id := private.assert_permanent_user();
  if not private.has_business_role(target_business_id, array['OWNER']) then
    raise exception 'No autorizado.' using errcode = '42501';
  end if;

  if char_length(coalesce(btrim(program_name), '')) < 2
    or (minimum_purchase_amount is not null and minimum_purchase_amount < 0)
    or allow_visit_without_purchase is null
  then
    raise exception 'Configuración de programa inválida.' using errcode = '22023';
  end if;

  select * into business_record
  from public.businesses
  where id = target_business_id
  for update;

  if not found then
    raise exception 'El negocio no existe.' using errcode = 'P0002';
  end if;

  if business_record.status not in ('PENDING', 'ACTIVE') then
    raise exception 'El negocio no permite preparar el programa en su estado actual.' using errcode = 'P0001';
  end if;

  select * into program_record
  from public.loyalty_programs
  where business_id = target_business_id
    and status in ('DRAFT', 'ACTIVE')
  order by created_at desc, id desc
  limit 1
  for update;

  if not found then
    insert into public.loyalty_programs (
      business_id, name, created_by_user_id
    ) values (
      target_business_id, btrim(program_name), current_user_id
    ) returning * into program_record;

    insert into public.program_versions (
      business_id, program_id, version, minimum_purchase_amount,
      allow_visit_without_purchase, created_by_user_id
    ) values (
      target_business_id, program_record.id, 1, minimum_purchase_amount,
      allow_visit_without_purchase, current_user_id
    ) returning * into current_version;
  else
    select * into current_version
    from public.program_versions
    where business_id = target_business_id
      and program_id = program_record.id
      and effective_to is null
    for update;

    if not found then
      raise exception 'El programa no tiene una versión vigente.' using errcode = 'P0001';
    end if;

    rules_changed := current_version.minimum_purchase_amount is distinct from minimum_purchase_amount
      or current_version.allow_visit_without_purchase is distinct from allow_visit_without_purchase;

    if rules_changed and (
      program_record.rules_locked_at is not null
      or exists (
        select 1 from public.customer_enrollments
        where business_id = target_business_id and program_id = program_record.id
      )
    ) then
      raise exception 'Las reglas del programa están bloqueadas por afiliaciones existentes.' using errcode = 'P0001';
    end if;

    update public.loyalty_programs
    set name = btrim(program_name)
    where id = program_record.id;

    if rules_changed then
      update public.program_versions
      set effective_to = greatest(clock_timestamp(), current_version.effective_from + interval '1 microsecond')
      where id = current_version.id;

      select coalesce(max(version), 0) + 1 into next_version
      from public.program_versions
      where business_id = target_business_id and program_id = program_record.id;

      insert into public.program_versions (
        business_id, program_id, version, minimum_purchase_amount,
        allow_visit_without_purchase, effective_from, created_by_user_id
      ) values (
        target_business_id, program_record.id, next_version, minimum_purchase_amount,
        allow_visit_without_purchase,
        greatest(clock_timestamp(), current_version.effective_from + interval '2 microseconds'),
        current_user_id
      ) returning * into current_version;
    end if;
  end if;

  insert into public.audit_events (
    business_id, actor_user_id, action, entity_type, entity_id
  ) values (
    target_business_id, current_user_id, 'program.configured', 'loyalty_program', program_record.id
  );

  perform private.try_activate_stamp_program(target_business_id, current_user_id);

  select * into program_record
  from public.loyalty_programs
  where id = program_record.id;

  return jsonb_build_object(
    'program_id', program_record.id,
    'status', program_record.status,
    'version', current_version.version
  );
end;
$$;

create or replace function public.configure_initial_reward(
  target_business_id uuid,
  reward_name text,
  reward_cost integer,
  initial_stock integer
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
  current_version public.reward_versions%rowtype;
  inventory_record public.reward_inventory%rowtype;
  next_version integer;
  has_enrollments boolean;
  version_changed boolean := false;
  stock_changed boolean := false;
  reward_created boolean := false;
  version_effective_at timestamptz;
begin
  current_user_id := private.assert_permanent_user();
  if not private.has_business_role(target_business_id, array['OWNER']) then
    raise exception 'No autorizado.' using errcode = '42501';
  end if;

  if char_length(coalesce(btrim(reward_name), '')) < 2
    or reward_cost is null or reward_cost <= 0
    or initial_stock is null or initial_stock < 0
  then
    raise exception 'Configuración de recompensa inválida.' using errcode = '22023';
  end if;

  select * into business_record
  from public.businesses
  where id = target_business_id
  for update;

  if not found then
    raise exception 'El negocio no existe.' using errcode = 'P0002';
  end if;

  if business_record.status not in ('PENDING', 'ACTIVE') then
    raise exception 'El negocio no permite preparar recompensas en su estado actual.' using errcode = 'P0001';
  end if;

  select * into program_record
  from public.loyalty_programs
  where business_id = target_business_id
    and status in ('DRAFT', 'ACTIVE')
  order by created_at desc, id desc
  limit 1
  for update;

  if not found then
    raise exception 'Configura primero el programa de sellos.' using errcode = 'P0001';
  end if;

  select * into reward_record
  from public.rewards
  where business_id = target_business_id
    and program_id = program_record.id
    and is_initial
  for update;

  if not found then
    insert into public.rewards (
      business_id, program_id, is_initial, is_active, stock_mode, created_by_user_id
    ) values (
      target_business_id, program_record.id, true, true, 'LIMITED', current_user_id
    ) returning * into reward_record;

    insert into public.reward_versions (
      business_id, reward_id, version, name, cost, created_by_user_id
    ) values (
      target_business_id, reward_record.id, 1, btrim(reward_name), reward_cost, current_user_id
    ) returning * into current_version;

    insert into public.reward_inventory (
      business_id, reward_id, available_quantity
    ) values (
      target_business_id, reward_record.id, initial_stock
    ) returning * into inventory_record;

    reward_created := true;
  else
    if not reward_record.is_active or reward_record.stock_mode <> 'LIMITED' then
      raise exception 'La recompensa inicial no está disponible para configuración.' using errcode = 'P0001';
    end if;

    select * into current_version
    from public.reward_versions
    where business_id = target_business_id
      and reward_id = reward_record.id
      and effective_to is null
    for update;

    select * into inventory_record
    from public.reward_inventory
    where business_id = target_business_id
      and reward_id = reward_record.id
    for update;

    if current_version.id is null or inventory_record.reward_id is null then
      raise exception 'La recompensa inicial está incompleta.' using errcode = 'P0001';
    end if;

    has_enrollments := program_record.rules_locked_at is not null
      or exists (
        select 1
        from public.customer_enrollments
        where business_id = target_business_id and program_id = program_record.id
      );

    if has_enrollments and current_version.cost <> reward_cost then
      raise exception 'El costo de la recompensa está bloqueado por afiliaciones existentes.' using errcode = 'P0001';
    end if;

    if inventory_record.available_quantity <> initial_stock and (
      has_enrollments or exists (
        select 1 from public.audit_events
        where business_id = target_business_id
          and entity_id = reward_record.id
          and action = 'reward.inventory.replenished'
      )
    ) then
      raise exception 'El stock está protegido por afiliaciones o reposiciones; recarga el inventario y usa la reposición.' using errcode = 'P0001';
    end if;

    version_changed := current_version.name is distinct from btrim(reward_name)
      or current_version.cost is distinct from reward_cost;
    stock_changed := inventory_record.available_quantity is distinct from initial_stock;

    if version_changed then
      version_effective_at := greatest(
        clock_timestamp(),
        current_version.effective_from + interval '1 microsecond'
      );

      update public.reward_versions
      set effective_to = version_effective_at
      where id = current_version.id;

      select coalesce(max(version), 0) + 1 into next_version
      from public.reward_versions
      where business_id = target_business_id and reward_id = reward_record.id;

      insert into public.reward_versions (
        business_id, reward_id, version, name, cost, effective_from, created_by_user_id
      ) values (
        target_business_id, reward_record.id, next_version, btrim(reward_name), reward_cost,
        version_effective_at + interval '1 microsecond', current_user_id
      ) returning * into current_version;
    end if;

    if stock_changed then
      update public.reward_inventory
      set available_quantity = initial_stock
      where business_id = target_business_id and reward_id = reward_record.id
      returning * into inventory_record;
    end if;
  end if;

  if reward_created or version_changed or stock_changed then
    insert into public.audit_events (
      business_id, actor_user_id, action, entity_type, entity_id, metadata
    ) values (
      target_business_id,
      current_user_id,
      'reward.configured',
      'reward',
      reward_record.id,
      jsonb_build_object(
        'version', current_version.version,
        'available_quantity', inventory_record.available_quantity,
        'created', reward_created
      )
    );
  end if;

  perform private.try_activate_stamp_program(target_business_id, current_user_id);

  select status into program_record.status
  from public.loyalty_programs
  where id = program_record.id;

  return jsonb_build_object(
    'reward_id', reward_record.id,
    'version', current_version.version,
    'available_quantity', inventory_record.available_quantity,
    'program_status', program_record.status,
    'changed', reward_created or version_changed or stock_changed
  );
end;
$$;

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

  if business_record.status not in ('PENDING', 'ACTIVE') then
    raise exception 'El negocio no permite reponer stock en su estado actual.' using errcode = 'P0001';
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

create or replace function public.activate_stamp_program(target_business_id uuid)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  current_user_id uuid;
  program_record public.loyalty_programs%rowtype;
  current_version integer;
  activation_result jsonb;
begin
  current_user_id := private.assert_permanent_user();
  if not private.has_business_role(target_business_id, array['OWNER']) then
    raise exception 'No autorizado.' using errcode = '42501';
  end if;

  activation_result := private.try_activate_stamp_program(target_business_id, current_user_id);

  if not (
    coalesce((activation_result ->> 'activated')::boolean, false)
    or coalesce(activation_result ->> 'reason', '') = 'already_active'
  ) then
    raise exception 'El negocio, sucursal, programa y recompensa deben estar configurados.' using errcode = 'P0001';
  end if;

  select * into program_record
  from public.loyalty_programs
  where business_id = target_business_id
    and status in ('DRAFT', 'ACTIVE')
  order by created_at desc, id desc
  limit 1;

  if program_record.id is not null then
    select version into current_version
    from public.program_versions
    where business_id = target_business_id
      and program_id = program_record.id
      and effective_to is null;
  end if;

  if program_record.id is null or program_record.status <> 'ACTIVE' then
    raise exception 'El negocio, sucursal, programa y recompensa deben estar configurados.' using errcode = 'P0001';
  end if;

  return jsonb_build_object(
    'program_id', program_record.id,
    'status', program_record.status,
    'version', current_version
  );
end;
$$;

create or replace function public.regenerate_business_join_code(target_business_id uuid)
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
  qr_token text;
  manual_code text;
  candidate_code text;
  generation_attempts integer := 0;
  code_reused boolean;
  inserted boolean := false;
begin
  current_user_id := private.assert_permanent_user();
  if not private.has_business_role(target_business_id, array['OWNER']) then
    raise exception 'No autorizado.' using errcode = '42501';
  end if;

  select * into business_record
  from public.businesses
  where id = target_business_id
  for update;

  if not found or business_record.status <> 'ACTIVE' then
    raise exception 'El negocio debe estar activo.' using errcode = 'P0001';
  end if;

  select * into program_record
  from public.loyalty_programs
  where business_id = target_business_id and status = 'ACTIVE'
  for update;

  if not found
    or not exists (
      select 1 from public.branches
      where business_id = target_business_id and is_active
    )
    or not exists (
      select 1 from public.program_versions
      where business_id = target_business_id
        and program_id = program_record.id
        and effective_to is null
    )
    or not exists (
      select 1
      from public.rewards as rewards
      join public.reward_versions as versions
        on versions.business_id = rewards.business_id
       and versions.reward_id = rewards.id
       and versions.effective_to is null
      join public.reward_inventory as inventory
        on inventory.business_id = rewards.business_id
       and inventory.reward_id = rewards.id
      where rewards.business_id = target_business_id
        and rewards.program_id = program_record.id
        and rewards.is_initial
        and rewards.is_active
    )
  then
    raise exception 'El negocio debe tener programa y recompensa activos.' using errcode = 'P0001';
  end if;

  update public.business_join_codes
  set revoked_at = now()
  where business_id = target_business_id and revoked_at is null;

  while not inserted loop
    qr_token := encode(extensions.gen_random_bytes(32), 'hex');

    loop
      generation_attempts := generation_attempts + 1;
      if generation_attempts > 50 then
        raise exception 'No se pudo generar un código manual único.' using errcode = 'P0001';
      end if;

      candidate_code := private.generate_manual_code();
      select exists (
        select 1
        from public.business_join_codes as previous_codes
        where previous_codes.business_id = target_business_id
          and extensions.crypt(candidate_code, previous_codes.manual_code_hash)
            = previous_codes.manual_code_hash
      ) into code_reused;
      exit when not code_reused;
    end loop;

    manual_code := candidate_code;
    begin
      insert into public.business_join_codes (
        business_id, program_id, qr_token_hash, qr_public_token,
        manual_code_hash, created_by_user_id
      ) values (
        target_business_id,
        program_record.id,
        extensions.digest(qr_token, 'sha256'),
        qr_token,
        extensions.crypt(manual_code, extensions.gen_salt('bf', 8)),
        current_user_id
      );
      inserted := true;
    exception when unique_violation then
      inserted := false;
    end;
  end loop;

  insert into public.audit_events (
    business_id, actor_user_id, action, entity_type, entity_id
  ) values (
    target_business_id, current_user_id, 'join_code.regenerated', 'loyalty_program', program_record.id
  );

  return jsonb_build_object(
    'business_id', target_business_id,
    'qr_token', qr_token,
    'manual_code', manual_code
  );
end;
$$;

create or replace function public.revoke_business_join_code(target_business_id uuid)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  current_user_id uuid;
  revoked_count integer;
begin
  current_user_id := private.assert_permanent_user();
  if not private.has_business_role(target_business_id, array['OWNER']) then
    raise exception 'No autorizado.' using errcode = '42501';
  end if;

  perform 1
  from public.businesses
  where id = target_business_id
  for update;

  if not found then
    raise exception 'El negocio no existe.' using errcode = 'P0002';
  end if;

  update public.business_join_codes
  set revoked_at = now()
  where business_id = target_business_id and revoked_at is null;

  get diagnostics revoked_count = row_count;

  if revoked_count > 0 then
    insert into public.audit_events (
      business_id, actor_user_id, action, entity_type, entity_id, metadata
    ) values (
      target_business_id,
      current_user_id,
      'join_code.revoked',
      'business',
      target_business_id,
      jsonb_build_object('revoked_count', revoked_count)
    );
  end if;

  return jsonb_build_object(
    'business_id', target_business_id,
    'revoked_count', revoked_count,
    'idempotent_replay', revoked_count = 0
  );
end;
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

create or replace function public.get_business_setup(target_business_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  result jsonb;
begin
  if auth.uid() is null or not (
    private.is_platform_admin()
    or private.has_business_role(target_business_id, array['OWNER'])
  ) then
    raise exception 'No autorizado.' using errcode = '42501';
  end if;

  select jsonb_build_object(
    'business', jsonb_build_object(
      'id', businesses.id,
      'name', businesses.name,
      'ruc', businesses.ruc,
      'address', businesses.address,
      'district', businesses.district,
      'status', businesses.status,
      'rejection_reason', case when businesses.status = 'REJECTED' then (
        select applications.decision_reason
        from public.business_applications as applications
        where applications.business_id = businesses.id and applications.status = 'REJECTED'
        order by applications.revision desc
        limit 1
      ) else null end
    ),
    'branches', coalesce((
      select jsonb_agg(
        jsonb_build_object('id', branches.id, 'name', branches.name, 'is_active', branches.is_active)
        order by branches.created_at, branches.id
      )
      from public.branches as branches
      where branches.business_id = businesses.id
    ), '[]'::jsonb),
    'program', (
      select jsonb_build_object(
        'id', programs.id,
        'name', programs.name,
        'status', programs.status,
        'rules_locked', programs.rules_locked_at is not null,
        'minimum_purchase_amount', versions.minimum_purchase_amount,
        'allow_visit_without_purchase', versions.allow_visit_without_purchase,
        'version', versions.version
      )
      from public.loyalty_programs as programs
      join public.program_versions as versions
        on versions.business_id = programs.business_id
       and versions.program_id = programs.id
       and versions.effective_to is null
      where programs.business_id = businesses.id
        and programs.status in ('DRAFT', 'ACTIVE')
      order by programs.created_at desc, programs.id desc
      limit 1
    ),
    'reward', (
      select jsonb_build_object(
        'id', rewards.id,
        'name', versions.name,
        'cost', versions.cost,
        'version', versions.version,
        'is_active', rewards.is_active,
        'available_quantity', inventory.available_quantity
      )
      from public.rewards as rewards
      join public.reward_versions as versions
        on versions.business_id = rewards.business_id
       and versions.reward_id = rewards.id
       and versions.effective_to is null
      join public.reward_inventory as inventory
        on inventory.business_id = rewards.business_id
       and inventory.reward_id = rewards.id
      where rewards.business_id = businesses.id
        and rewards.is_initial
      order by rewards.created_at, rewards.id
      limit 1
    ),
    'join_code', (
      select jsonb_build_object(
        'qr_token', codes.qr_public_token,
        'created_at', codes.created_at
      )
      from public.business_join_codes as codes
      where codes.business_id = businesses.id
        and codes.revoked_at is null
        and codes.qr_public_token is not null
      order by codes.created_at desc, codes.id desc
      limit 1
    )
  ) into result
  from public.businesses as businesses
  where businesses.id = target_business_id;

  if result is null then
    raise exception 'Negocio no encontrado.' using errcode = 'P0002';
  end if;
  return result;
end;
$$;

create or replace function public.get_my_context()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'user_id', auth.uid(),
    'is_anonymous', coalesce((select users.is_anonymous from auth.users as users where users.id = auth.uid()), false),
    'is_platform_admin', private.is_platform_admin(),
    'memberships', coalesce((
      select jsonb_agg(jsonb_build_object(
        'business_id', memberships.business_id,
        'business_name', businesses.name,
        'business_status', businesses.status,
        'roles', (
          select jsonb_agg(roles.role order by roles.role)
          from public.business_membership_roles as roles
          where roles.business_id = memberships.business_id
            and roles.membership_id = memberships.id
        )
      ) order by businesses.created_at)
      from public.business_memberships as memberships
      join public.businesses as businesses on businesses.id = memberships.business_id
      where memberships.user_id = auth.uid() and memberships.is_active
    ), '[]'::jsonb),
    'enrollments', coalesce((
      select jsonb_agg(jsonb_build_object(
        'enrollment_id', enrollments.id,
        'business_id', enrollments.business_id,
        'business_name', businesses.name,
        'program_id', enrollments.program_id,
        'program_name', programs.name,
        'reward', (
          select jsonb_build_object(
            'name', versions.name,
            'cost', versions.cost,
            'available', inventory.available_quantity > 0
          )
          from public.rewards as rewards
          join public.reward_versions as versions
            on versions.business_id = rewards.business_id and versions.reward_id = rewards.id
            and versions.effective_to is null
          join public.reward_inventory as inventory
            on inventory.business_id = rewards.business_id and inventory.reward_id = rewards.id
          where rewards.business_id = enrollments.business_id
            and rewards.program_id = enrollments.program_id
            and rewards.is_initial and rewards.is_active
            and businesses.status = 'ACTIVE' and programs.status = 'ACTIVE'
            and exists (
              select 1 from public.branches as branches
              where branches.business_id = enrollments.business_id and branches.is_active
            )
        )
      ) order by enrollments.enrolled_at)
      from public.customer_enrollments as enrollments
      join public.businesses as businesses on businesses.id = enrollments.business_id
      join public.loyalty_programs as programs on programs.id = enrollments.program_id and programs.business_id = enrollments.business_id
      where enrollments.user_id = auth.uid()
    ), '[]'::jsonb)
  )
  where auth.uid() is not null;
$$;

revoke execute on function public.configure_initial_reward(uuid, text, integer, integer)
from public, anon;
revoke execute on function public.replenish_initial_reward(uuid, integer, uuid)
from public, anon;
revoke execute on function public.revoke_business_join_code(uuid)
from public, anon;

grant execute on function public.configure_initial_reward(uuid, text, integer, integer)
to authenticated;
grant execute on function public.replenish_initial_reward(uuid, integer, uuid)
to authenticated;
grant execute on function public.revoke_business_join_code(uuid)
to authenticated;

-- F-02: recuperar exclusivamente una solicitud propia por su clave, sin crear otra.
create or replace function public.recover_business_registration(target_request_key uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $recover$
declare
  current_user_id uuid;
  result jsonb;
begin
  current_user_id := private.assert_permanent_user();
  select jsonb_build_object(
    'business_id', businesses.id,
    'status', businesses.status,
    'possible_duplicate_count', 0,
    'idempotent_replay', true
  ) into result
  from public.businesses as businesses
  where businesses.created_by_user_id = current_user_id
    and businesses.request_key = target_request_key
    and private.has_business_role(businesses.id, array['OWNER']);
  return result;
end;
$recover$;

-- F-05: ambas configuraciones comparten transacción; las RPC originales
-- conservan autorización, validaciones, orden de bloqueos y auditoría.
create or replace function public.configure_initial_card(
  target_business_id uuid, program_name text, minimum_purchase_amount numeric,
  allow_visit_without_purchase boolean, reward_name text, reward_cost integer, initial_stock integer
)
returns jsonb
language plpgsql
volatile
security invoker
set search_path = ''
as $card$
declare
  program_result jsonb;
  reward_result jsonb;
begin
  program_result := public.configure_stamp_program(target_business_id, program_name, minimum_purchase_amount, allow_visit_without_purchase);
  reward_result := public.configure_initial_reward(target_business_id, reward_name, reward_cost, initial_stock);
  return program_result || jsonb_build_object('status', reward_result ->> 'program_status');
end;
$card$;

revoke execute on function public.recover_business_registration(uuid) from public, anon;
grant execute on function public.recover_business_registration(uuid) to authenticated;
revoke execute on function public.configure_initial_card(uuid, text, numeric, boolean, text, integer, integer) from public, anon;
grant execute on function public.configure_initial_card(uuid, text, numeric, boolean, text, integer, integer) to authenticated;
