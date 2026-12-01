create or replace function private.normalize_business_text(input text)
returns text
language sql
immutable
security invoker
set search_path = ''
as $$
  select lower(regexp_replace(btrim(coalesce(input, '')), '\s+', ' ', 'g'));
$$;

create or replace function private.generate_manual_code()
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  bytes bytea;
  value integer;
begin
  loop
    bytes := extensions.gen_random_bytes(3);
    value := get_byte(bytes, 0) * 65536 + get_byte(bytes, 1) * 256 + get_byte(bytes, 2);
    if value < 16000000 then
      return lpad((value % 1000000)::text, 6, '0');
    end if;
  end loop;
end;
$$;

create or replace function private.assert_permanent_user()
returns uuid
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := auth.uid();
begin
  if current_user_id is null or not private.is_current_user_permanent() then
    raise exception 'Se requiere una cuenta permanente con correo confirmado.' using errcode = '42501';
  end if;
  return current_user_id;
end;
$$;

create or replace function private.next_business_event_sequence(target_business_id uuid)
returns bigint
language sql
volatile
security definer
set search_path = ''
as $$
  select coalesce(max(events.sequence), 0) + 1
  from public.business_status_events as events
  where events.business_id = target_business_id;
$$;

create or replace function private.assign_first_platform_admin(target_user_id uuid)
returns boolean
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  target_user auth.users%rowtype;
begin
  if target_user_id is null then
    raise exception 'El UUID del usuario es obligatorio.' using errcode = '22023';
  end if;

  select * into target_user
  from auth.users as users
  where users.id = target_user_id
    and users.is_anonymous is false
    and users.email_confirmed_at is not null
    and users.email is not null
    and users.deleted_at is null;

  if not found then
    raise exception 'Se requiere un usuario permanente con correo confirmado.' using errcode = '42501';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended('ev01.assign_first_platform_admin', 0::bigint)
  );

  if exists (select 1 from public.platform_admins) then
    raise exception 'La asignación administrativa inicial ya fue completada.' using errcode = '42501';
  end if;

  insert into public.platform_admins (user_id, assigned_by_user_id)
  values (target_user_id, target_user_id);

  insert into public.audit_events (
    actor_user_id, action, entity_type, entity_id, metadata
  ) values (
    target_user_id,
    'platform_admin.assigned',
    'platform_admin',
    target_user_id,
    jsonb_build_object('method', 'manual_privileged_procedure')
  );

  return true;
end;
$$;

revoke all on function private.normalize_business_text(text) from public, anon, authenticated;
revoke all on function private.generate_manual_code() from public, anon, authenticated;
revoke all on function private.assert_permanent_user() from public, anon, authenticated;
revoke all on function private.next_business_event_sequence(uuid) from public, anon, authenticated;
revoke all on function private.assign_first_platform_admin(uuid) from public, anon, authenticated;

create or replace function public.register_business(
  business_name text,
  business_ruc text,
  business_address text,
  business_district text,
  initial_branch_name text,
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
  new_business public.businesses%rowtype;
  new_membership_id uuid;
  v_normalized_name text;
  v_normalized_address text;
  v_normalized_district text;
  v_normalized_ruc text;
  duplicate_count integer;
begin
  current_user_id := private.assert_permanent_user();
  v_normalized_name := private.normalize_business_text(business_name);
  v_normalized_address := private.normalize_business_text(business_address);
  v_normalized_district := private.normalize_business_text(business_district);
  v_normalized_ruc := nullif(regexp_replace(coalesce(business_ruc, ''), '\D', '', 'g'), '');

  if request_key is null then
    raise exception 'La clave de solicitud es obligatoria.' using errcode = '22023';
  end if;

  if char_length(v_normalized_name) < 2
    or char_length(v_normalized_address) < 5
    or char_length(v_normalized_district) < 2
    or char_length(coalesce(btrim(initial_branch_name), '')) < 2
  then
    raise exception 'Completa los datos obligatorios del negocio.' using errcode = '22023';
  end if;

  if v_normalized_ruc is not null and v_normalized_ruc !~ '^[0-9]{11}$' then
    raise exception 'El RUC debe contener 11 dígitos.' using errcode = '22023';
  end if;

  select * into new_business
  from public.businesses
  where created_by_user_id = current_user_id
    and businesses.request_key = register_business.request_key;

  if found then
    select count(*) into duplicate_count
    from public.businesses as candidate
    where candidate.id <> new_business.id
      and candidate.normalized_name = new_business.normalized_name
      and candidate.normalized_address = new_business.normalized_address
      and candidate.normalized_district = new_business.normalized_district;

    return jsonb_build_object(
      'business_id', new_business.id,
      'status', new_business.status,
      'possible_duplicate_count', duplicate_count,
      'idempotent_replay', true
    );
  end if;

  select count(*) into duplicate_count
  from public.businesses as candidate
  where candidate.normalized_name = v_normalized_name
    and candidate.normalized_address = v_normalized_address
    and candidate.normalized_district = v_normalized_district;

  insert into public.businesses (
    name, normalized_name, ruc, address, normalized_address,
    district, normalized_district, created_by_user_id, request_key
  ) values (
    btrim(business_name), v_normalized_name, v_normalized_ruc,
    btrim(business_address), v_normalized_address,
    btrim(business_district), v_normalized_district,
    current_user_id, request_key
  ) returning * into new_business;

  insert into public.business_applications (
    business_id, revision, request_key, submitted_name, submitted_ruc,
    submitted_address, submitted_district, submitted_by_user_id
  ) values (
    new_business.id, 1, request_key, new_business.name, new_business.ruc,
    new_business.address, new_business.district, current_user_id
  );

  insert into public.business_status_events (
    business_id, sequence, from_status, to_status, actor_user_id, reason
  ) values (
    new_business.id, 1, null, 'PENDING', current_user_id, 'Registro inicial'
  );

  insert into public.business_memberships (business_id, user_id)
  values (new_business.id, current_user_id)
  returning id into new_membership_id;

  insert into public.business_membership_roles (
    business_id, membership_id, role, assigned_by_user_id
  ) values (
    new_business.id, new_membership_id, 'OWNER', current_user_id
  );

  insert into public.branches (business_id, name)
  values (new_business.id, btrim(initial_branch_name));

  insert into public.audit_events (
    business_id, actor_user_id, action, entity_type, entity_id, metadata
  ) values (
    new_business.id, current_user_id, 'business.registered', 'business', new_business.id,
    jsonb_build_object('possible_duplicate_count', duplicate_count)
  );

  return jsonb_build_object(
    'business_id', new_business.id,
    'status', new_business.status,
    'possible_duplicate_count', duplicate_count,
    'idempotent_replay', false
  );
exception
  when unique_violation then
    select * into new_business
    from public.businesses
    where created_by_user_id = current_user_id
      and businesses.request_key = register_business.request_key;

    if found then
      select count(*) into duplicate_count
      from public.businesses as candidate
      where candidate.id <> new_business.id
        and candidate.normalized_name = new_business.normalized_name
        and candidate.normalized_address = new_business.normalized_address
        and candidate.normalized_district = new_business.normalized_district;

      return jsonb_build_object(
        'business_id', new_business.id,
        'status', new_business.status,
        'possible_duplicate_count', duplicate_count,
        'idempotent_replay', true
      );
    end if;

    if v_normalized_ruc is not null then
      raise exception 'El RUC ya está registrado.' using errcode = '23505';
    end if;
    raise;
end;
$$;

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

  return jsonb_build_object('business_id', target_business_id, 'status', target_status);
end;
$$;

create or replace function public.resubmit_business(
  target_business_id uuid,
  business_name text,
  business_ruc text,
  business_address text,
  business_district text,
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
  next_revision integer;
  v_normalized_name text := private.normalize_business_text(business_name);
  v_normalized_address text := private.normalize_business_text(business_address);
  v_normalized_district text := private.normalize_business_text(business_district);
  v_normalized_ruc text := nullif(regexp_replace(coalesce(business_ruc, ''), '\D', '', 'g'), '');
begin
  current_user_id := private.assert_permanent_user();
  if not private.has_business_role(target_business_id, array['OWNER']) then
    raise exception 'No autorizado.' using errcode = '42501';
  end if;

  select * into business_record
  from public.businesses
  where id = target_business_id
  for update;

  if not found then
    raise exception 'El negocio no existe.' using errcode = 'P0002';
  end if;

  if exists (
    select 1 from public.business_applications
    where business_id = target_business_id
      and business_applications.request_key = resubmit_business.request_key
  ) then
    return jsonb_build_object('business_id', target_business_id, 'status', business_record.status, 'idempotent_replay', true);
  end if;

  if business_record.status <> 'REJECTED' then
    raise exception 'El negocio no puede reenviarse en su estado actual.' using errcode = 'P0001';
  end if;

  if request_key is null then
    raise exception 'La clave de solicitud es obligatoria.' using errcode = '22023';
  end if;

  if char_length(v_normalized_name) < 2
    or char_length(v_normalized_address) < 5
    or char_length(v_normalized_district) < 2
  then
    raise exception 'Completa los datos obligatorios del negocio.' using errcode = '22023';
  end if;

  if v_normalized_ruc is not null and v_normalized_ruc !~ '^[0-9]{11}$' then
    raise exception 'El RUC debe contener 11 dígitos.' using errcode = '22023';
  end if;

  select coalesce(max(revision), 0) + 1 into next_revision
  from public.business_applications
  where business_id = target_business_id;

  update public.businesses
  set name = btrim(business_name),
      normalized_name = v_normalized_name,
      ruc = v_normalized_ruc,
      address = btrim(business_address),
      normalized_address = v_normalized_address,
      district = btrim(business_district),
      normalized_district = v_normalized_district,
      status = 'PENDING'
  where id = target_business_id;

  insert into public.business_applications (
    business_id, revision, request_key, submitted_name, submitted_ruc,
    submitted_address, submitted_district, submitted_by_user_id
  ) values (
    target_business_id, next_revision, request_key, btrim(business_name), v_normalized_ruc,
    btrim(business_address), btrim(business_district), current_user_id
  );

  insert into public.business_status_events (
    business_id, sequence, from_status, to_status, actor_user_id, reason
  ) values (
    target_business_id,
    private.next_business_event_sequence(target_business_id),
    'REJECTED', 'PENDING', current_user_id, 'Solicitud subsanada y reenviada'
  );

  insert into public.audit_events (
    business_id, actor_user_id, action, entity_type, entity_id
  ) values (
    target_business_id, current_user_id, 'business.resubmitted', 'business', target_business_id
  );

  return jsonb_build_object('business_id', target_business_id, 'status', 'PENDING', 'idempotent_replay', false);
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
  then
    raise exception 'Configuración de programa inválida.' using errcode = '22023';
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
  where business_id = target_business_id
    and status in ('DRAFT', 'ACTIVE')
  order by created_at desc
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
      set effective_to = now()
      where id = current_version.id;

      select coalesce(max(version), 0) + 1 into next_version
      from public.program_versions
      where business_id = target_business_id and program_id = program_record.id;

      insert into public.program_versions (
        business_id, program_id, version, minimum_purchase_amount,
        allow_visit_without_purchase, created_by_user_id
      ) values (
        target_business_id, program_record.id, next_version, minimum_purchase_amount,
        allow_visit_without_purchase, current_user_id
      ) returning * into current_version;
    end if;
  end if;

  insert into public.audit_events (
    business_id, actor_user_id, action, entity_type, entity_id
  ) values (
    target_business_id, current_user_id, 'program.configured', 'loyalty_program', program_record.id
  );

  return jsonb_build_object(
    'program_id', program_record.id,
    'status', program_record.status,
    'version', current_version.version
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
begin
  current_user_id := private.assert_permanent_user();
  if not private.has_business_role(target_business_id, array['OWNER']) then
    raise exception 'No autorizado.' using errcode = '42501';
  end if;

  if not exists (
    select 1 from public.businesses
    where id = target_business_id and status = 'ACTIVE'
  ) or not exists (
    select 1 from public.branches
    where business_id = target_business_id and is_active
  ) then
    raise exception 'El negocio y una sucursal deben estar activos.' using errcode = 'P0001';
  end if;

  select * into program_record
  from public.loyalty_programs
  where business_id = target_business_id and status = 'DRAFT'
  for update;

  if not found or not exists (
    select 1 from public.program_versions
    where business_id = target_business_id
      and program_id = program_record.id
      and effective_to is null
  ) then
    raise exception 'Configura un programa en borrador antes de activarlo.' using errcode = 'P0001';
  end if;

  update public.loyalty_programs
  set status = 'ACTIVE', activated_at = now()
  where id = program_record.id;

  insert into public.audit_events (
    business_id, actor_user_id, action, entity_type, entity_id
  ) values (
    target_business_id, current_user_id, 'program.activated', 'loyalty_program', program_record.id
  );

  return jsonb_build_object('program_id', program_record.id, 'status', 'ACTIVE');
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

  if not exists (
    select 1 from public.businesses
    where id = target_business_id and status = 'ACTIVE'
  ) then
    raise exception 'El negocio debe estar activo.' using errcode = 'P0001';
  end if;

  select * into program_record
  from public.loyalty_programs
  where business_id = target_business_id and status = 'ACTIVE'
  for update;

  if not found then
    raise exception 'El programa debe estar activo.' using errcode = 'P0001';
  end if;

  while not inserted loop
    update public.business_join_codes
    set revoked_at = now()
    where business_id = target_business_id and revoked_at is null;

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
        business_id, program_id, qr_token_hash,
        manual_code_hash, created_by_user_id
      ) values (
        target_business_id,
        program_record.id,
        extensions.digest(qr_token, 'sha256'),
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
  code_record public.business_join_codes%rowtype;
  enrollment_record public.customer_enrollments%rowtype;
  enrollment_created boolean := false;
  failed_attempts integer;
  source text;
begin
  if current_user_id is null then
    raise exception 'Se requiere una sesión de cliente.' using errcode = '42501';
  end if;

  -- Serializa los intentos por identidad para que el conteo y el registro
  -- del fallo sean atómicos ante solicitudes concurrentes.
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
    select codes.* into code_record
    from public.business_join_codes as codes
    join public.businesses as business on business.id = codes.business_id
    join public.loyalty_programs as program
      on program.business_id = codes.business_id and program.id = codes.program_id
    where codes.qr_token_hash = extensions.digest(btrim(qr_token), 'sha256')
      and codes.revoked_at is null
      and business.status = 'ACTIVE'
      and program.status = 'ACTIVE'
    for update of codes, program;
  elsif target_business_id is not null
    and manual_code ~ '^[0-9]{6}$'
    and qr_token is null
  then
    source := 'MANUAL';
    select codes.* into code_record
    from public.business_join_codes as codes
    join public.businesses as business on business.id = codes.business_id
    join public.loyalty_programs as program
      on program.business_id = codes.business_id and program.id = codes.program_id
    where codes.business_id = target_business_id
      and extensions.crypt(manual_code, codes.manual_code_hash) = codes.manual_code_hash
      and codes.revoked_at is null
      and business.status = 'ACTIVE'
      and program.status = 'ACTIVE'
    for update of codes, program;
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
        'program_name', programs.name
      ) order by enrollments.enrolled_at)
      from public.customer_enrollments as enrollments
      join public.businesses as businesses on businesses.id = enrollments.business_id
      join public.loyalty_programs as programs on programs.id = enrollments.program_id
      where enrollments.user_id = auth.uid()
    ), '[]'::jsonb)
  )
  where auth.uid() is not null;
$$;

create or replace function public.list_business_review_queue()
returns table (
  business_id uuid,
  name text,
  ruc text,
  address text,
  district text,
  submitted_at timestamptz,
  possible_duplicate_count bigint
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform private.assert_permanent_user();
  if not private.is_platform_admin() then
    raise exception 'No autorizado.' using errcode = '42501';
  end if;

  return query
  select
    businesses.id,
    businesses.name,
    businesses.ruc,
    businesses.address,
    businesses.district,
    applications.submitted_at,
    (
      select count(*)
      from public.businesses as duplicate
      where duplicate.id <> businesses.id
        and duplicate.normalized_name = businesses.normalized_name
        and duplicate.normalized_address = businesses.normalized_address
        and duplicate.normalized_district = businesses.normalized_district
    )
  from public.businesses as businesses
  join public.business_applications as applications
    on applications.business_id = businesses.id and applications.status = 'PENDING'
  where businesses.status = 'PENDING'
  order by applications.submitted_at;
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
      'status', businesses.status
    ),
    'branches', coalesce((
      select jsonb_agg(jsonb_build_object('id', branches.id, 'name', branches.name, 'is_active', branches.is_active))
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
      order by programs.created_at desc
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

revoke execute on function public.register_business(text, text, text, text, text, uuid) from public, anon;
revoke execute on function public.review_business(uuid, text, text) from public, anon;
revoke execute on function public.resubmit_business(uuid, text, text, text, text, uuid) from public, anon;
revoke execute on function public.configure_stamp_program(uuid, text, numeric, boolean) from public, anon;
revoke execute on function public.activate_stamp_program(uuid) from public, anon;
revoke execute on function public.regenerate_business_join_code(uuid) from public, anon;
revoke execute on function public.join_business(text, uuid, text) from public, anon;
revoke execute on function public.get_my_context() from public, anon;
revoke execute on function public.list_business_review_queue() from public, anon;
revoke execute on function public.get_business_setup(uuid) from public, anon;

grant execute on function public.register_business(text, text, text, text, text, uuid) to authenticated;
grant execute on function public.review_business(uuid, text, text) to authenticated;
grant execute on function public.resubmit_business(uuid, text, text, text, text, uuid) to authenticated;
grant execute on function public.configure_stamp_program(uuid, text, numeric, boolean) to authenticated;
grant execute on function public.activate_stamp_program(uuid) to authenticated;
grant execute on function public.regenerate_business_join_code(uuid) to authenticated;
grant execute on function public.join_business(text, uuid, text) to authenticated;
grant execute on function public.get_my_context() to authenticated;
grant execute on function public.list_business_review_queue() to authenticated;
grant execute on function public.get_business_setup(uuid) to authenticated;
