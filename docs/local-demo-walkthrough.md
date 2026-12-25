# Local demo walkthrough (Owner + Client)

Branch: `cursor/merevo-mvp-local-demo`  
Goal: Liam can roleplay **himself (admin/owner)** and a **client** on his Mac without Resend or Turnstile.

## 1. Prerequisites

- Node.js **22+**
- Docker Desktop (for local Supabase) **or** access to Meridian Platform Development Supabase
- This branch checked out

```bash
git fetch origin
git checkout cursor/merevo-mvp-local-demo
npm install
```

## 2. Environment

```bash
cp .env.example .env.local
```

### Option A — Local Supabase (recommended for Mac demo)

```bash
npx supabase start
npx supabase db reset   # applies migrations + seed.sql
```

Copy the printed **API URL**, **anon key**, and **service_role key** into `.env.local`:

```bash
NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<anon-key>
SUPABASE_SERVICE_ROLE_KEY=<service-role-key>
NEXT_PUBLIC_SITE_URL=http://localhost:3000
TRUSTED_PROXY=none
# Leave RESEND_API_KEY and TURNSTILE_* empty for the local outbox + Turnstile bypass
```

### Option B — Connected Platform Development project

Fill `.env.local` from the Platform project (never Marketing). Then push migrations and apply seed carefully:

```bash
npx supabase link --project-ref <platform-ref>
npx supabase db push
# Apply seed only on a disposable/dev DB — never production:
# psql "$DATABASE_URL" -f supabase/seed.sql
```

## 3. Start the app

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

Useful URLs:

| URL | Purpose |
|-----|---------|
| `/login` | Owner / admin sign-in |
| `/s/business-a` | Live appointments site (Northlight Studio) |
| `/s/business-b` | Live hospitality site (Harbour & Hearth) |
| `/book/business-a` | Booking form (if routed) |
| `/demo` | Dry-run sales demo (no CRM writes) |
| `/dev/email-outbox` | Local confirmation emails + `.ics` download |

## 4. Demo credentials (seed only)

Password for all seed users: `Password123!`

| Role | Email | Notes |
|------|-------|-------|
| Merevo admin | `admin@meridian.test` | Full `/admin` |
| Owner A | `owner@business-a.test` | Appointments CRM for Northlight |
| Owner B | `owner@business-b.test` | Hospitality CRM for Harbour & Hearth |

## 5. Script — Client books

1. Open a private/incognito window → [http://localhost:3000/s/business-a](http://localhost:3000/s/business-a).
2. Browse services → choose **Consultation**.
3. Pick a **weekday** date (Mon–Sat) and a time on the half-hour (e.g. `10:00`) within 09:00–17:00.
4. Tick Terms / Privacy, submit.
5. See **Request received**.
6. Open [http://localhost:3000/dev/email-outbox](http://localhost:3000/dev/email-outbox) — customer + business acknowledgement emails should appear.

## 6. Script — Owner manages the booking

1. Normal browser → `/login` as `owner@business-a.test` / `Password123!`.
2. Dashboard: pending count, charts, upcoming list.
3. **Bookings** → open the new pending request → **Approve** (sends confirmation + ICS to the outbox).
4. Optionally **Suggest** another time, **Decline**, or **Cancel** on another booking.
5. **New booking** → create a manual walk-in (appointments mode requires a service).
6. **Calendar** → confirm the approved slot shows.
7. **Customers** → find the client by email.
8. **Settings** → tweak notification email / hours if desired.
9. As `admin@meridian.test`: open Business A → **View live site** → `/s/business-a`.
10. Admin **Export CSV** (POST form) for bookings.

## 7. Script — End-to-end loop + double booking

1. Client books `Tuesday 10:00` (pending).
2. Owner approves → status **confirmed**; outbox shows confirmation with **Download .ics**.
3. Second client tries the **same** Tuesday 10:00 on `/s/business-a` → should be rejected (appointments exclusive slots).
4. Refresh owner calendar/list — one occupying booking remains.

## 8. Frictionless local behaviour

| Concern | Local behaviour | Production |
|---------|-----------------|------------|
| Turnstile | Skipped if secret unset, or `BOOKING_TURNSTILE_BYPASS=true` | Fail closed without secret |
| Resend | Writes `.merevo-email-outbox/` + `/dev/email-outbox` | Requires `RESEND_API_KEY` |
| Rate limits | In-memory; local HMAC default if secret unset | Upstash + secret required |
| Preview `/preview/...` | Merevo admin only | Same |

## 9. Checks before demo day

```bash
npm run lint
npm test
npm run build
```

Optional dry-run (no CRM): `/demo/restaurant` and `/demo/appointments`.
