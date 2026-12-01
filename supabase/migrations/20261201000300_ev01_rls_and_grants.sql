create or replace function private.is_current_user_permanent()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from auth.users as users
    where users.id = (select auth.uid())
      and users.is_anonymous is false
      and users.email_confirmed_at is not null
  );
$$;

create or replace function private.is_platform_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.platform_admins as admins
    join auth.users as users on users.id = admins.user_id
    where admins.user_id = (select auth.uid())
      and admins.is_active
      and users.is_anonymous is false
      and users.email_confirmed_at is not null
  );
$$;

create or replace function private.has_business_role(
  target_business_id uuid,
  accepted_roles text[]
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.business_memberships as memberships
    join public.business_membership_roles as roles
      on roles.business_id = memberships.business_id
     and roles.membership_id = memberships.id
    where memberships.business_id = target_business_id
      and memberships.user_id = (select auth.uid())
      and memberships.is_active
      and roles.role = any (accepted_roles)
  );
$$;

create or replace function private.is_business_member(target_business_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.business_memberships as memberships
    where memberships.business_id = target_business_id
      and memberships.user_id = (select auth.uid())
      and memberships.is_active
  );
$$;

create or replace function private.is_business_customer(target_business_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.customer_enrollments as enrollments
    where enrollments.business_id = target_business_id
      and enrollments.user_id = (select auth.uid())
  );
$$;

revoke all on function private.is_current_user_permanent() from public, anon;
revoke all on function private.is_platform_admin() from public, anon;
revoke all on function private.has_business_role(uuid, text[]) from public, anon;
revoke all on function private.is_business_member(uuid) from public, anon;
revoke all on function private.is_business_customer(uuid) from public, anon;

grant usage on schema private to authenticated;
grant execute on function private.is_current_user_permanent() to authenticated;
grant execute on function private.is_platform_admin() to authenticated;
grant execute on function private.has_business_role(uuid, text[]) to authenticated;
grant execute on function private.is_business_member(uuid) to authenticated;
grant execute on function private.is_business_customer(uuid) to authenticated;

alter table public.profiles enable row level security;
alter table public.platform_admins enable row level security;
alter table public.businesses enable row level security;
alter table public.business_applications enable row level security;
alter table public.business_status_events enable row level security;
alter table public.branches enable row level security;
alter table public.business_memberships enable row level security;
alter table public.business_membership_roles enable row level security;
alter table public.membership_branches enable row level security;
alter table public.loyalty_programs enable row level security;
alter table public.program_versions enable row level security;
alter table public.business_join_codes enable row level security;
alter table public.customer_enrollments enable row level security;
alter table public.audit_events enable row level security;

revoke all on table public.profiles from anon, authenticated;
revoke all on table public.platform_admins from anon, authenticated;
revoke all on table public.businesses from anon, authenticated;
revoke all on table public.business_applications from anon, authenticated;
revoke all on table public.business_status_events from anon, authenticated;
revoke all on table public.branches from anon, authenticated;
revoke all on table public.business_memberships from anon, authenticated;
revoke all on table public.business_membership_roles from anon, authenticated;
revoke all on table public.membership_branches from anon, authenticated;
revoke all on table public.loyalty_programs from anon, authenticated;
revoke all on table public.program_versions from anon, authenticated;
revoke all on table public.business_join_codes from anon, authenticated;
revoke all on table public.customer_enrollments from anon, authenticated;
revoke all on table public.audit_events from anon, authenticated;

-- Los consumidores acceden exclusivamente mediante RPC. No se otorgan
-- privilegios de tabla a authenticated para evitar columnas internas.
grant all on table public.profiles to service_role;
grant all on table public.platform_admins to service_role;
grant all on table public.businesses to service_role;
grant all on table public.business_applications to service_role;
grant all on table public.business_status_events to service_role;
grant all on table public.branches to service_role;
grant all on table public.business_memberships to service_role;
grant all on table public.business_membership_roles to service_role;
grant all on table public.membership_branches to service_role;
grant all on table public.loyalty_programs to service_role;
grant all on table public.program_versions to service_role;
grant all on table public.business_join_codes to service_role;
grant all on table public.customer_enrollments to service_role;
grant all on table public.audit_events to service_role;

create policy profiles_select_own
on public.profiles for select
to authenticated
using ((select auth.uid()) = user_id);

create policy profiles_update_own_permanent
on public.profiles for update
to authenticated
using (
  (select auth.uid()) = user_id
  and (select private.is_current_user_permanent())
)
with check (
  (select auth.uid()) = user_id
  and (select private.is_current_user_permanent())
);

create policy businesses_select_context
on public.businesses for select
to authenticated
using (
  (select private.is_platform_admin())
  or (select private.is_business_member(id))
  or (select private.is_business_customer(id))
);

create policy business_applications_select_context
on public.business_applications for select
to authenticated
using (
  (select private.is_platform_admin())
  or (select private.is_business_member(business_id))
);

create policy business_status_events_select_context
on public.business_status_events for select
to authenticated
using (
  (select private.is_platform_admin())
  or (select private.is_business_member(business_id))
);

create policy branches_select_context
on public.branches for select
to authenticated
using (
  (select private.is_platform_admin())
  or (select private.is_business_member(business_id))
  or (select private.is_business_customer(business_id))
);

create policy business_memberships_select_context
on public.business_memberships for select
to authenticated
using (
  (select private.is_platform_admin())
  or user_id = (select auth.uid())
  or (select private.has_business_role(business_id, array['OWNER']))
);

create policy business_membership_roles_select_context
on public.business_membership_roles for select
to authenticated
using (
  (select private.is_platform_admin())
  or exists (
    select 1
    from public.business_memberships as own_membership
    where own_membership.business_id = business_membership_roles.business_id
      and own_membership.id = business_membership_roles.membership_id
      and own_membership.user_id = (select auth.uid())
  )
  or (select private.has_business_role(business_id, array['OWNER']))
);

create policy membership_branches_select_context
on public.membership_branches for select
to authenticated
using (
  (select private.is_platform_admin())
  or exists (
    select 1
    from public.business_memberships as own_membership
    where own_membership.business_id = membership_branches.business_id
      and own_membership.id = membership_branches.membership_id
      and own_membership.user_id = (select auth.uid())
  )
  or (select private.has_business_role(business_id, array['OWNER']))
);

create policy loyalty_programs_select_context
on public.loyalty_programs for select
to authenticated
using (
  (select private.is_platform_admin())
  or (select private.is_business_member(business_id))
  or (select private.is_business_customer(business_id))
);

create policy program_versions_select_context
on public.program_versions for select
to authenticated
using (
  (select private.is_platform_admin())
  or (select private.is_business_member(business_id))
  or (select private.is_business_customer(business_id))
);

create policy customer_enrollments_select_context
on public.customer_enrollments for select
to authenticated
using (
  (select private.is_platform_admin())
  or user_id = (select auth.uid())
  or (select private.has_business_role(business_id, array['OWNER']))
);

create policy audit_events_select_context
on public.audit_events for select
to authenticated
using (
  (select private.is_platform_admin())
  or (
    business_id is not null
    and (select private.has_business_role(business_id, array['OWNER']))
  )
);

alter default privileges revoke execute on functions from public;
alter default privileges in schema public revoke execute on functions from anon, authenticated;
