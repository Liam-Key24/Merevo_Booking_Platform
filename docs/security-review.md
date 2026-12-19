# Security review checklist

Confirm before merging platform work:

- [x] No secrets committed (`.env*` ignored except `.env.example`)
- [x] Relevant tables have RLS enabled (`businesses`, `profiles`, `business_memberships`, `booking_settings`, `services`, `bookings`, `booking_events`, `audit_logs`, `email_delivery_logs`, `site_templates`, `business_template_assignments`)
- [x] Users cannot access another business’s data without membership (tenant isolation tests + admin-only cross-tenant policies)
- [x] Public forms are rate-limited (Upstash/durable), Turnstile-verified, validated, and idempotent (`src/lib/booking/`)
- [x] External booking URLs reject unsafe protocols (`src/lib/booking/external-url.ts`)
- [x] Privileged actions run server-side (`"use server"` admin/dashboard/template actions; CSV export checks `meridian_admin`)
- [x] Template preview/publish gated on assigned active template
- [x] Application builds successfully (`npm run build`)

Additional notes:

- Merevo admin access is `profiles.platform_role = meridian_admin`, not a fake membership on every business.
- Public booking inserts use the service-role client; anon has no direct table writes.
- Email delivery attempts are logged for support visibility without exposing Resend keys to the browser.
- Rate-limit keys are HMAC-SHA256 hashed with `BOOKING_RATE_LIMIT_SECRET`; raw IPs/emails are never stored or logged for limiting.
- Production rate limiting fails closed when Upstash or the HMAC secret is missing/unavailable (no silent in-memory fallback).
- Client IP uses `TRUSTED_PROXY` (`CF-Connecting-IP` behind Cloudflare); leftmost `X-Forwarded-For` is not trusted.
- Turnstile secret and Upstash tokens are server-only.
- Cloudflare edge checklist: [cloudflare.md](./cloudflare.md).
- Dependency patching (Dec 2026 audit): `react` / `react-dom` pinned to **19.2.9** (CVE-2026-126187 RSC line). Next.js is already on **16.4.6** (Nov 2026 security release + RSC fix). **DEP-03:** a further Next.js security release is scheduled for **15 Dec 2026** on the **16.5.x** line — bump `next` (and `eslint-config-next`) to that patched release when it ships; do not jump early.
