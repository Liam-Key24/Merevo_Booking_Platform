# Launch checklist (Liam)

Ordered steps before the first real client goes live. Do not publish until each gate below is done or has a written exception.

Related: [production-readiness.md](./production-readiness.md), [operations.md](./operations.md), [cloudflare.md](./cloudflare.md).

---

## 1. Confirm which Supabase project you are about to change

- [ ] Link / open **Meridian Platform Development** (or Platform Production when that project exists) — never Marketing.
- [ ] Record the project ref before any `db push`.
- [ ] Backup or snapshot before applying migrations on a non-dev project.

Stop if the project name or ref looks wrong.

---

## 2. Apply database migrations (ordered)

From a clean checkout of `staging`, apply every file under `supabase/migrations/` in timestamp order with:

```bash
npx supabase link --project-ref <platform-ref>
npx supabase db push
```

All 24 migration files must succeed. Pay special attention to the two newest ones that landed with #27 and #30:

| Migration | Why it matters |
|-----------|----------------|
| `20261125190001_activate_appointments_templates.sql` | Sets `appointments-classic`, `appointments-minimal`, and `appointments-studio` to **active**. Without it, appointment businesses cannot publish `/s/{slug}`. |
| `20261125193001_security_pass_rls_storage.sql` | Forces RLS on tenant tables and removes SVG from the `business-assets` bucket allowlist. |

Also confirm these earlier template seeds are present if the project was created before them:

| Migration | Effect |
|-----------|--------|
| `20260829171001_activate_hospitality_classic.sql` | Activates hospitality classic |
| `20261024163241_remove_svg_from_business_assets.sql` | Earlier SVG removal on the bucket |

After push:

- [ ] Migration history shows no errors.
- [ ] Optional cleanup: delete any old SVG objects already stored under `business-assets` (the app and bucket no longer accept new SVGs).
- [ ] Spot-check: appointment templates are `active` in `site_templates`.

---

## 3. Deploy environment variables

Copy every key from `.env.example` into the hosting project (Vercel or equivalent). Match names exactly.

### Required public

| Variable | Notes |
|----------|-------|
| `NEXT_PUBLIC_SUPABASE_URL` | Platform project URL only |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Anon / publishable key — never the service role |
| `NEXT_PUBLIC_SITE_URL` | Final production origin, **no trailing slash** (invite + absolute email links) |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY` | Production Turnstile widget |

### Required server-only (never `NEXT_PUBLIC_`)

| Variable | Notes |
|----------|-------|
| `SUPABASE_SERVICE_ROLE_KEY` | Server only. Needed for public booking inserts, CRM invites, privileged admin paths |
| `RESEND_API_KEY` | Booking emails |
| `EMAIL_FROM` | Verified domain sender, e.g. `Merevo Bookings <bookings@yourdomain.com>` |
| `TURNSTILE_SECRET_KEY` | Fail closed if missing in production |
| `UPSTASH_REDIS_REST_URL` | Durable rate limits |
| `UPSTASH_REDIS_REST_TOKEN` | Durable rate limits |
| `BOOKING_RATE_LIMIT_SECRET` | ≥16 random characters |
| `TRUSTED_PROXY` | Set `cloudflare` when DNS is orange-cloud proxied |

### Must stay unset in production

- [ ] `BOOKING_TURNSTILE_BYPASS` — local only

Redeploy after changing env vars.

---

## 4. Supabase Auth (invites and login)

CRM member invite uses the service-role client (`inviteUserByEmail`, with create + temporary password fallback if invite email is unavailable).

- [ ] `SUPABASE_SERVICE_ROLE_KEY` is set in the **server** environment only.
- [ ] `NEXT_PUBLIC_SITE_URL` matches the live app origin so invite / redirect links are correct.
- [ ] In Supabase → Authentication → URL configuration: Site URL and redirect allow-list include the production origin.
- [ ] Prefer enabling Auth invite / magic-link email (SMTP or Supabase’s mail). If invite email is off, admin will show a one-time temporary password — share it securely with the client, then ask them to change it after first login.
- [ ] Password reset remains deferred until an email provider path is funded — do not promise it to clients yet.

---

## 5. Resend (booking emails)

- [ ] Production Resend API key in hosting env.
- [ ] Sending domain verified (SPF, DKIM, DMARC).
- [ ] `EMAIL_FROM` uses that verified domain (not `@resend.dev` in production).
- [ ] Send a test booking acknowledgement and business notification; check `/admin/email-logs`.
- [ ] Confirm a failed delivery can be retried without duplicating a booking action.

---

## 6. Cloudflare / domain (manual)

Follow [cloudflare.md](./cloudflare.md):

- [ ] DNS proxied to the hosting project
- [ ] TLS Full (strict)
- [ ] Managed WAF + bot protection
- [ ] Edge rate limit on public booking POSTs
- [ ] No Workers that duplicate booking writes
- [ ] No app secrets in Cloudflare client config
- [ ] `TRUSTED_PROXY=cloudflare` when orange-cloud is on

---

## 7. First-client smoke test (staging or pre-prod)

Use a throwaway business with real keys (not Marketing Supabase).

1. Admin: create business → assign **active** mode-matched template → set status active.
2. Open **View live site** → `/s/{slug}` (not only `/preview`).
3. Public: submit a booking with a valid Turnstile token.
4. CRM: approve / suggest time / decline; confirm emails in `/admin/email-logs`.
5. Admin: invite the client as a CRM member; they can sign in and only see their business.
6. Confirm a second dummy business cannot see the first’s bookings.
7. Appointments mode: walk-in without a service still works.
8. `/demo` dry-run pages load without writing to the database.

---

## 8. Legal copy before public launch

- [ ] Replace placeholder text on `/terms` and `/privacy` (marked “Placeholder for Liam to replace”) with solicitor-reviewed copy.
- [ ] Confirm booking consent checkboxes still link to both pages.

---

## 9. Automated gates (every deploy)

```bash
npm ci
npm run lint
npm test
npm run build
```

---

## Explicitly later (do not block first client)

- Password reset
- Stripe billing / Connect
- Google Calendar / SMS
- Custom domains per client
- crm-standalone
