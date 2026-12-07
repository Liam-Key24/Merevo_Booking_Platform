-- Additive security/repair migration (Dec 2026 audit: DB-01/02/03/04/05/06).
-- Does not rewrite earlier migrations. Safe to re-run pieces via IF EXISTS guards.

-- ---------------------------------------------------------------------------
-- DB-01 / DB-02: ensure ops stub tables exist so FORCE RLS can apply
-- (canonical enums/capabilities live in 20260824073118 + 20260824120729;
--  20260824000012 may conflict on greenfield — see docs/migrations-reconcile.md)
-- ---------------------------------------------------------------------------

create table if not exists public.business_staff (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  display_name text not null default '',
  active boolean not null default true,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.restaurant_tables (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  label text not null default '1',
  seats integer not null default 2,
  active boolean not null default true,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.business_subscriptions (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  status text not null default 'none',
  plan_code text not null default 'standard',
  current_period_end timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

alter table public.business_staff enable row level security;
alter table public.restaurant_tables enable row level security;
alter table public.business_subscriptions enable row level security;

alter table public.business_staff force row level security;
alter table public.restaurant_tables force row level security;
alter table public.business_subscriptions force row level security;

-- ---------------------------------------------------------------------------
-- DB-03: re-assert SVG-free public asset bucket (idempotent)
-- ---------------------------------------------------------------------------

update storage.buckets
set
  file_size_limit = 15728640,
  allowed_mime_types = array[
    'image/jpeg',
    'image/png',
    'image/webp',
    'image/gif',
    'image/x-icon',
    'image/vnd.microsoft.icon',
    'application/pdf',
    'font/woff2',
    'font/woff',
    'font/ttf',
    'font/otf',
    'font/sfnt',
    'application/font-woff',
    'application/font-woff2',
    'application/x-font-ttf',
    'application/x-font-otf'
  ]
where id = 'business-assets';

-- ---------------------------------------------------------------------------
-- DB-04: service_id must belong to the booking's business
-- ---------------------------------------------------------------------------

create or replace function public.enforce_booking_service_tenant()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.service_id is null then
    return new;
  end if;
  if not exists (
    select 1
    from public.services s
    where s.id = new.service_id
      and s.business_id = new.business_id
  ) then
    raise exception 'service_id must belong to booking business_id';
  end if;
  return new;
end;
$$;

drop trigger if exists bookings_enforce_service_tenant on public.bookings;
create trigger bookings_enforce_service_tenant
before insert or update of service_id, business_id
on public.bookings
for each row
execute function public.enforce_booking_service_tenant();

revoke all on function public.enforce_booking_service_tenant() from public;
revoke all on function public.enforce_booking_service_tenant() from anon, authenticated;

-- ---------------------------------------------------------------------------
-- DB-05: storage writes must use {business_uuid}/… object keys
-- ---------------------------------------------------------------------------

drop policy if exists "business_assets_admin_insert" on storage.objects;
drop policy if exists "business_assets_admin_update" on storage.objects;
drop policy if exists "business_assets_admin_delete" on storage.objects;

create policy "business_assets_admin_insert"
on storage.objects for insert
to authenticated
with check (
  bucket_id = 'business-assets'
  and public.is_meridian_admin()
  and (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
);

create policy "business_assets_admin_update"
on storage.objects for update
to authenticated
using (
  bucket_id = 'business-assets'
  and public.is_meridian_admin()
  and (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
)
with check (
  bucket_id = 'business-assets'
  and public.is_meridian_admin()
  and (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
);

create policy "business_assets_admin_delete"
on storage.objects for delete
to authenticated
using (
  bucket_id = 'business-assets'
  and public.is_meridian_admin()
  and (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
);

-- ---------------------------------------------------------------------------
-- DB-06: tighten forgeable log inserts
-- email_delivery_logs: service role only (app already uses createServiceRoleClient)
-- audit_logs: members/admins may insert only as themselves for their business
-- ---------------------------------------------------------------------------

drop policy if exists "email_delivery_logs_insert_member_or_admin" on public.email_delivery_logs;
revoke insert on table public.email_delivery_logs from authenticated;

drop policy if exists "audit_logs_insert_member" on public.audit_logs;

create policy "audit_logs_insert_self_member_or_admin"
on public.audit_logs
for insert
to authenticated
with check (
  actor_user_id = auth.uid()
  and (
    public.has_active_business_membership(business_id)
    or public.is_meridian_admin()
  )
);
