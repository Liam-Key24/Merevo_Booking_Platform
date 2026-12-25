-- Seed two isolated businesses for RLS verification.
-- Local/dev passwords only: Password123!
-- Keep IDs in sync with src/lib/supabase/seed-ids.ts
--
-- Note: assign meridian_admin after auth insert, with the platform-role
-- trigger temporarily disabled (auth.uid() is null during seed).

create extension if not exists "pgcrypto";

insert into auth.users (
  instance_id,
  id,
  aud,
  role,
  email,
  encrypted_password,
  email_confirmed_at,
  raw_app_meta_data,
  raw_user_meta_data,
  created_at,
  updated_at,
  confirmation_token,
  email_change,
  email_change_token_new,
  recovery_token
)
values
  (
    '00000000-0000-0000-0000-000000000000',
    '01111111-1111-4111-8111-111111111101',
    'authenticated',
    'authenticated',
    'admin@meridian.test',
    crypt('Password123!', gen_salt('bf')),
    timezone('utc', now()),
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{"full_name":"Merevo Admin"}'::jsonb,
    timezone('utc', now()),
    timezone('utc', now()),
    '',
    '',
    '',
    ''
  ),
  (
    '00000000-0000-0000-0000-000000000000',
    '0a111111-1111-4111-8111-11111111110a',
    'authenticated',
    'authenticated',
    'owner@business-a.test',
    crypt('Password123!', gen_salt('bf')),
    timezone('utc', now()),
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{"full_name":"Business A Owner"}'::jsonb,
    timezone('utc', now()),
    timezone('utc', now()),
    '',
    '',
    '',
    ''
  ),
  (
    '00000000-0000-0000-0000-000000000000',
    '0b222222-2222-4222-8222-22222222220b',
    'authenticated',
    'authenticated',
    'owner@business-b.test',
    crypt('Password123!', gen_salt('bf')),
    timezone('utc', now()),
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{"full_name":"Business B Owner"}'::jsonb,
    timezone('utc', now()),
    timezone('utc', now()),
    '',
    '',
    '',
    ''
  )
on conflict (id) do nothing;

insert into auth.identities (
  id,
  user_id,
  identity_data,
  provider,
  provider_id,
  last_sign_in_at,
  created_at,
  updated_at
)
values
  (
    '01111111-1111-4111-8111-111111111101',
    '01111111-1111-4111-8111-111111111101',
    '{"sub":"01111111-1111-4111-8111-111111111101","email":"admin@meridian.test"}'::jsonb,
    'email',
    '01111111-1111-4111-8111-111111111101',
    timezone('utc', now()),
    timezone('utc', now()),
    timezone('utc', now())
  ),
  (
    '0a111111-1111-4111-8111-11111111110a',
    '0a111111-1111-4111-8111-11111111110a',
    '{"sub":"0a111111-1111-4111-8111-11111111110a","email":"owner@business-a.test"}'::jsonb,
    'email',
    '0a111111-1111-4111-8111-11111111110a',
    timezone('utc', now()),
    timezone('utc', now()),
    timezone('utc', now())
  ),
  (
    '0b222222-2222-4222-8222-22222222220b',
    '0b222222-2222-4222-8222-22222222220b',
    '{"sub":"0b222222-2222-4222-8222-22222222220b","email":"owner@business-b.test"}'::jsonb,
    'email',
    '0b222222-2222-4222-8222-22222222220b',
    timezone('utc', now()),
    timezone('utc', now()),
    timezone('utc', now())
  )
on conflict (id) do nothing;

alter table public.profiles disable trigger profiles_enforce_platform_role;

update public.profiles
set
  platform_role = 'meridian_admin',
  full_name = 'Merevo Admin'
where id = '01111111-1111-4111-8111-111111111101';

alter table public.profiles enable trigger profiles_enforce_platform_role;

insert into public.businesses (id, name, slug, status)
values
  ('a1111111-1111-4111-8111-111111111111', 'Business A', 'business-a', 'active'),
  ('b2222222-2222-4222-8222-222222222222', 'Business B', 'business-b', 'active')
on conflict (id) do nothing;

insert into public.business_memberships (business_id, user_id, role, status)
values
  (
    'a1111111-1111-4111-8111-111111111111',
    '0a111111-1111-4111-8111-11111111110a',
    'owner',
    'active'
  ),
  (
    'b2222222-2222-4222-8222-222222222222',
    '0b222222-2222-4222-8222-22222222220b',
    'owner',
    'active'
  )
on conflict (business_id, user_id) do nothing;

insert into public.booking_settings (
  business_id,
  notification_email,
  timezone,
  booking_mode
)
values
  (
    'a1111111-1111-4111-8111-111111111111',
    'bookings@business-a.test',
    'Europe/London',
    'meridian'
  ),
  (
    'b2222222-2222-4222-8222-222222222222',
    'bookings@business-b.test',
    'Europe/London',
    'meridian'
  )
on conflict (business_id) do nothing;

insert into public.services (
  id,
  business_id,
  name,
  description,
  duration_minutes,
  is_active
)
values
  (
    'c1111111-1111-4111-8111-111111111111',
    'a1111111-1111-4111-8111-111111111111',
    'Consultation',
    'Introductory appointment',
    60,
    true
  ),
  (
    'c2222222-2222-4222-8222-222222222222',
    'b2222222-2222-4222-8222-222222222222',
    'Table for two',
    'Evening dining request',
    90,
    true
  )
on conflict (id) do nothing;

-- ---------------------------------------------------------------------------
-- Local demo readiness: modes, hours, templates, site settings
-- Business A = appointments (owner CRM + /s/business-a)
-- Business B = hospitality (owner CRM + /s/business-b)
-- ---------------------------------------------------------------------------

alter table public.businesses disable trigger businesses_protect_dashboard_mode;

update public.businesses
set
  name = 'Northlight Studio',
  dashboard_mode = 'appointments',
  business_type = 'hairdresser'
where id = 'a1111111-1111-4111-8111-111111111111';

update public.businesses
set
  name = 'Harbour & Hearth',
  dashboard_mode = 'hospitality',
  business_type = 'restaurant'
where id = 'b2222222-2222-4222-8222-222222222222';

alter table public.businesses enable trigger businesses_protect_dashboard_mode;

-- Appointments capabilities for Business A (replace hospitality defaults)
delete from public.business_capabilities
where business_id = 'a1111111-1111-4111-8111-111111111111';

insert into public.business_capabilities (business_id, capability_key, enabled)
select
  'a1111111-1111-4111-8111-111111111111',
  cap.key,
  true
from (
  values
    ('booking_requests'::public.capability_key),
    ('calendar'::public.capability_key),
    ('services'::public.capability_key),
    ('staff'::public.capability_key),
    ('availability'::public.capability_key),
    ('external_booking_link'::public.capability_key),
    ('email_notifications'::public.capability_key),
    ('analytics'::public.capability_key)
) as cap(key)
on conflict (business_id, capability_key) do update set enabled = excluded.enabled;

update public.booking_settings
set
  notification_email = 'bookings@business-a.test',
  timezone = 'Europe/London',
  booking_mode = 'meridian',
  booking_slot_minutes = 30,
  max_bookings_per_day = 12,
  opening_hours = '{
    "monday":{"open":"09:00","close":"17:00","closed":false},
    "tuesday":{"open":"09:00","close":"17:00","closed":false},
    "wednesday":{"open":"09:00","close":"17:00","closed":false},
    "thursday":{"open":"09:00","close":"17:00","closed":false},
    "friday":{"open":"09:00","close":"17:00","closed":false},
    "saturday":{"open":"10:00","close":"14:00","closed":false},
    "sunday":{"open":"09:00","close":"17:00","closed":true}
  }'::jsonb
where business_id = 'a1111111-1111-4111-8111-111111111111';

update public.booking_settings
set
  notification_email = 'bookings@business-b.test',
  timezone = 'Europe/London',
  booking_mode = 'meridian',
  booking_slot_minutes = 30,
  max_party_size = 8,
  max_bookings_per_day = 20,
  opening_hours = '{
    "monday":{"open":"12:00","close":"22:00","closed":false},
    "tuesday":{"open":"12:00","close":"22:00","closed":false},
    "wednesday":{"open":"12:00","close":"22:00","closed":false},
    "thursday":{"open":"12:00","close":"22:00","closed":false},
    "friday":{"open":"12:00","close":"23:00","closed":false},
    "saturday":{"open":"12:00","close":"23:00","closed":false},
    "sunday":{"open":"12:00","close":"21:00","closed":false}
  }'::jsonb
where business_id = 'b2222222-2222-4222-8222-222222222222';

insert into public.client_site_settings (
  business_id,
  primary_color,
  accent_color,
  background_color,
  text_color,
  section_copy_json
)
values
  (
    'a1111111-1111-4111-8111-111111111111',
    '#16697A',
    '#FFA62B',
    '#F7F4EF',
    '#1C1C1C',
    '{"hero_headline":"Calm appointments, carefully timed","hero_subcopy":"Book a consultation with Northlight Studio.","contact_tagline":"Studio desk — reply within one working day."}'::jsonb
  ),
  (
    'b2222222-2222-4222-8222-222222222222',
    '#16697A',
    '#FFA62B',
    '#F7F4EF',
    '#1C1C1C',
    '{"hero_headline":"Harbour dining, reserved for you","hero_subcopy":"Request a table at Harbour & Hearth.","contact_visit":"12 Quayside Walk\nLocal harbour"}'::jsonb
  )
on conflict (business_id) do update set
  section_copy_json = excluded.section_copy_json;

-- Assign active mode-matched templates so /s/{slug} and View live site work.
insert into public.business_template_assignments (business_id, template_id)
select
  'a1111111-1111-4111-8111-111111111111',
  t.id
from public.site_templates t
where t.slug = 'appointments-classic' and t.status = 'active'
on conflict (business_id) do update set template_id = excluded.template_id;

insert into public.business_template_assignments (business_id, template_id)
select
  'b2222222-2222-4222-8222-222222222222',
  t.id
from public.site_templates t
where t.slug = 'hospitality-classic' and t.status = 'active'
on conflict (business_id) do update set template_id = excluded.template_id;

