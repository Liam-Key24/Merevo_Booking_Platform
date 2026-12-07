# Migration reconcile (Dec 2026 security audit)

## Why this exists

`20260824000012_business_modes_and_capabilities.sql` conflicts with the later canonical modes migrations (`20260824073118`, `20260824120729`) if both run on a blank database. The app types match the **later** pair. The Nov security pass (`20261125193001`) also `FORCE`s RLS on stub tables that only the early migration created.

We **did not rewrite** already-shipped migration files. Instead:

1. Additive migration `20261207010001_security_audit_tenant_guards.sql` ensures stubs, SVG-free bucket MIME, service-tenant trigger, storage path RLS, and removes forgeable log inserts.
2. This doc tells Liam what to run on each live Supabase project.

## What Liam must run (order)

On **each** Platform Supabase project (Development first, then Production when it exists) — never Marketing:

1. Confirm project ref (`npx supabase projects list` / dashboard).
2. Link: `npx supabase link --project-ref <platform-ref>`
3. Check history for the conflicting migration:

```bash
npx supabase migration list
```

4. Apply the new repair migration (and any earlier unapplied ones):

```bash
npx supabase db push
```

5. Confirm:

```sql
-- stubs exist
select to_regclass('public.business_staff'),
       to_regclass('public.restaurant_tables'),
       to_regclass('public.business_subscriptions');

-- SVG not allowed
select allowed_mime_types from storage.buckets where id = 'business-assets';

-- trigger present
select tgname from pg_trigger where tgname = 'bookings_enforce_service_tenant';
```

## Greenfield / push fails at `20260824073118`

If a fresh project applied `20260824000012` and then fails creating duplicate enums/tables:

1. Do **not** hand-edit applied SQL in git to “match” remote checksums without repair.
2. Prefer: restore from backup / recreate the dev project, then:

```bash
# Mark the conflicting early migration as reverted in remote history ONLY if it
# was applied and you are intentionally discarding that schema fork:
npx supabase migration repair --status reverted 20260824000012

# Then push the rest of the chain + 20261207010001
npx supabase db push
```

If `20260824000012` was **never** applied on a given project, leave history alone and just `db push` — `20261207010001` creates the stubs safely with `IF NOT EXISTS`.

## After push

- Optionally delete any leftover SVG objects under `business-assets`.
- Re-run tenant-isolation smoke tests.
