-- UX-07: recover only NEW customer invitation codes from their public QR.
-- The QR itself already grants the same invitation capability, not authentication.
-- Prior hashes/tokens stay intact; no plaintext manual codes, fast fingerprint
-- of the manual code, auto-rotation, new table grants, or staff PIN changes.

alter table public.business_join_codes
  add column manual_code_derivation_version smallint,
  add constraint business_join_codes_manual_derivation_check
    check (manual_code_derivation_version is null
      or (manual_code_derivation_version = 1 and qr_public_token is not null));

-- Version 1: derive six digits from a domain-separated digest of the random,
-- public QR token. Never use this helper for employee authentication or canjes.
create or replace function private.derive_invitation_manual_code(public_qr_token text)
returns text
language sql
immutable
strict
set search_path = ''
as $derive$
  select lpad((
    (
      get_byte(digest_bytes, 0)::bigint * 16777216
      + get_byte(digest_bytes, 1)::bigint * 65536
      + get_byte(digest_bytes, 2)::bigint * 256
      + get_byte(digest_bytes, 3)::bigint
    ) % 1000000
  )::text, 6, '0')
  from (select extensions.digest('fideliza:invitation-manual:v1:' || public_qr_token, 'sha256') as digest_bytes) as derived;
$derive$;

revoke all on function private.derive_invitation_manual_code(text) from public, anon, authenticated;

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
    loop
      generation_attempts := generation_attempts + 1;
      if generation_attempts > 50 then
        raise exception 'No se pudo generar un código manual único.' using errcode = 'P0001';
      end if;

      qr_token := encode(extensions.gen_random_bytes(32), 'hex');
      candidate_code := private.derive_invitation_manual_code(qr_token);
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
        manual_code_hash, manual_code_derivation_version, created_by_user_id
      ) values (
        target_business_id,
        program_record.id,
        extensions.digest(qr_token, 'sha256'),
        qr_token,
        extensions.crypt(manual_code, extensions.gen_salt('bf', 8)),
        1,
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
    'has_active_join_code', exists (
      select 1 from public.business_join_codes as active_codes
      where active_codes.business_id = businesses.id and active_codes.revoked_at is null
    ),
    'join_code', (
      select jsonb_build_object(
        'qr_token', codes.qr_public_token,
        'created_at', codes.created_at,
        'manual_code', case
          when codes.manual_code_derivation_version = 1
            and businesses.status = 'ACTIVE'
            and private.is_current_user_permanent()
            and private.has_business_role(target_business_id, array['OWNER'])
          then private.derive_invitation_manual_code(codes.qr_public_token)
          else null
        end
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

-- Preserve the published signatures and explicit client execution boundary.
revoke execute on function public.regenerate_business_join_code(uuid) from public, anon;
revoke execute on function public.get_business_setup(uuid) from public, anon;
grant execute on function public.regenerate_business_join_code(uuid) to authenticated;
grant execute on function public.get_business_setup(uuid) to authenticated;
