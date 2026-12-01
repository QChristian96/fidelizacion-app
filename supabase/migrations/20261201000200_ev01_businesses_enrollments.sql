create table public.businesses (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  normalized_name text not null,
  ruc text,
  address text not null,
  normalized_address text not null,
  district text not null,
  normalized_district text not null,
  currency text not null default 'PEN' check (currency = 'PEN'),
  status text not null default 'PENDING' check (
    status in ('PENDING', 'ACTIVE', 'REJECTED', 'SUSPENDED', 'CLOSED')
  ),
  created_by_user_id uuid not null references auth.users (id) on delete restrict,
  request_key uuid not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  closed_at timestamptz,
  unique (created_by_user_id, request_key),
  constraint businesses_name_length check (char_length(btrim(name)) between 2 and 120),
  constraint businesses_address_length check (char_length(btrim(address)) between 5 and 200),
  constraint businesses_district_length check (char_length(btrim(district)) between 2 and 100),
  constraint businesses_ruc_format check (ruc is null or ruc ~ '^[0-9]{11}$'),
  constraint businesses_closed_at check ((status = 'CLOSED') = (closed_at is not null))
);

create unique index businesses_ruc_unique_idx
on public.businesses (ruc)
where ruc is not null;

create index businesses_duplicate_review_idx
on public.businesses (normalized_name, normalized_district, normalized_address);

create index businesses_status_idx on public.businesses (status, created_at);

create table public.business_applications (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete restrict,
  revision integer not null check (revision > 0),
  request_key uuid not null,
  submitted_name text not null,
  submitted_ruc text,
  submitted_address text not null,
  submitted_district text not null,
  submitted_by_user_id uuid not null references auth.users (id) on delete restrict,
  submitted_at timestamptz not null default now(),
  status text not null default 'PENDING' check (status in ('PENDING', 'APPROVED', 'REJECTED')),
  reviewed_by_user_id uuid references auth.users (id) on delete restrict,
  reviewed_at timestamptz,
  decision_reason text,
  unique (business_id, revision),
  unique (business_id, request_key),
  constraint business_applications_review_fields check (
    (status = 'PENDING' and reviewed_by_user_id is null and reviewed_at is null)
    or
    (status in ('APPROVED', 'REJECTED') and reviewed_by_user_id is not null and reviewed_at is not null)
  ),
  constraint business_applications_rejection_reason check (
    status <> 'REJECTED' or char_length(btrim(coalesce(decision_reason, ''))) >= 3
  )
);

create index business_applications_status_idx
on public.business_applications (status, submitted_at);

create table public.business_status_events (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete restrict,
  sequence bigint not null,
  from_status text,
  to_status text not null check (to_status in ('PENDING', 'ACTIVE', 'REJECTED', 'SUSPENDED', 'CLOSED')),
  actor_user_id uuid not null references auth.users (id) on delete restrict,
  reason text,
  occurred_at timestamptz not null default now(),
  unique (business_id, sequence)
);

create index business_status_events_timeline_idx
on public.business_status_events (business_id, occurred_at desc);

create table public.branches (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete restrict,
  name text not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (business_id, id),
  constraint branches_name_length check (char_length(btrim(name)) between 2 and 120)
);

create index branches_business_active_idx on public.branches (business_id, is_active);

create table public.business_memberships (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete restrict,
  user_id uuid not null references auth.users (id) on delete restrict,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  deactivated_at timestamptz,
  unique (business_id, id),
  unique (business_id, user_id),
  constraint business_memberships_deactivated check (
    (is_active and deactivated_at is null) or (not is_active and deactivated_at is not null)
  )
);

create index business_memberships_user_idx
on public.business_memberships (user_id, is_active);

create table public.business_membership_roles (
  business_id uuid not null,
  membership_id uuid not null,
  role text not null check (role in ('OWNER', 'EMPLOYEE')),
  assigned_at timestamptz not null default now(),
  assigned_by_user_id uuid not null references auth.users (id) on delete restrict,
  primary key (business_id, membership_id, role),
  foreign key (business_id, membership_id)
    references public.business_memberships (business_id, id) on delete cascade
);

create index business_membership_roles_membership_idx
on public.business_membership_roles (membership_id, role);

create table public.membership_branches (
  business_id uuid not null,
  membership_id uuid not null,
  branch_id uuid not null,
  assigned_at timestamptz not null default now(),
  assigned_by_user_id uuid not null references auth.users (id) on delete restrict,
  primary key (business_id, membership_id, branch_id),
  foreign key (business_id, membership_id)
    references public.business_memberships (business_id, id) on delete cascade,
  foreign key (business_id, branch_id)
    references public.branches (business_id, id) on delete cascade
);

create index membership_branches_branch_idx
on public.membership_branches (business_id, branch_id, membership_id);

create table public.loyalty_programs (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete restrict,
  name text not null,
  program_type text not null default 'STAMPS' check (program_type = 'STAMPS'),
  status text not null default 'DRAFT' check (status in ('DRAFT', 'ACTIVE')),
  rules_locked_at timestamptz,
  created_by_user_id uuid not null references auth.users (id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  activated_at timestamptz,
  unique (business_id, id),
  constraint loyalty_programs_name_length check (char_length(btrim(name)) between 2 and 120),
  constraint loyalty_programs_activation check ((status = 'ACTIVE') = (activated_at is not null))
);

create unique index loyalty_programs_one_active_idx
on public.loyalty_programs (business_id)
where status = 'ACTIVE';

create index loyalty_programs_business_status_idx
on public.loyalty_programs (business_id, status);

create table public.program_versions (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null,
  program_id uuid not null,
  version integer not null check (version > 0),
  minimum_purchase_amount numeric(12, 2),
  allow_visit_without_purchase boolean not null default false,
  effective_from timestamptz not null default now(),
  effective_to timestamptz,
  created_by_user_id uuid not null references auth.users (id) on delete restrict,
  created_at timestamptz not null default now(),
  unique (business_id, program_id, version),
  unique (business_id, id),
  foreign key (business_id, program_id)
    references public.loyalty_programs (business_id, id) on delete restrict,
  constraint program_versions_minimum_amount check (
    minimum_purchase_amount is null or minimum_purchase_amount >= 0
  ),
  constraint program_versions_effective_range check (
    effective_to is null or effective_to > effective_from
  )
);

create unique index program_versions_current_idx
on public.program_versions (business_id, program_id)
where effective_to is null;

create table public.business_join_codes (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete restrict,
  program_id uuid not null,
  qr_token_hash bytea not null unique,
  manual_code_hash text not null,
  created_by_user_id uuid not null references auth.users (id) on delete restrict,
  created_at timestamptz not null default now(),
  revoked_at timestamptz,
  foreign key (business_id, program_id)
    references public.loyalty_programs (business_id, id) on delete restrict
);

create unique index business_join_codes_one_active_idx
on public.business_join_codes (business_id)
where revoked_at is null;

create table public.customer_enrollments (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete restrict,
  program_id uuid not null,
  user_id uuid not null references auth.users (id) on delete restrict,
  enrollment_source text not null check (enrollment_source in ('QR', 'MANUAL')),
  enrolled_at timestamptz not null default now(),
  unique (business_id, id),
  unique (business_id, user_id),
  foreign key (business_id, program_id)
    references public.loyalty_programs (business_id, id) on delete restrict
);

create index customer_enrollments_user_idx
on public.customer_enrollments (user_id, enrolled_at desc);

create table public.audit_events (
  id uuid primary key default gen_random_uuid(),
  business_id uuid references public.businesses (id) on delete restrict,
  actor_user_id uuid references auth.users (id) on delete restrict,
  action text not null,
  entity_type text not null,
  entity_id uuid,
  reason text,
  metadata jsonb,
  occurred_at timestamptz not null default now(),
  constraint audit_events_metadata_object check (
    metadata is null or jsonb_typeof(metadata) = 'object'
  )
);

create index audit_events_business_timeline_idx
on public.audit_events (business_id, occurred_at desc);

create index audit_events_actor_action_idx
on public.audit_events (actor_user_id, action, occurred_at desc);

create trigger businesses_set_updated_at
before update on public.businesses
for each row execute function private.set_updated_at();

create trigger branches_set_updated_at
before update on public.branches
for each row execute function private.set_updated_at();

create trigger loyalty_programs_set_updated_at
before update on public.loyalty_programs
for each row execute function private.set_updated_at();
