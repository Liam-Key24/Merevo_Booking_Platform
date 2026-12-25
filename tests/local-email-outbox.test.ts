import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

function readSrc(path: string): string {
  return readFileSync(join(process.cwd(), path), "utf8");
}

describe("local email outbox for demo", () => {
  it("wires outbox into booking and decision emails", () => {
    const emails = readSrc("src/lib/booking/emails.ts");
    const decisions = readSrc("src/lib/booking/decision-emails.ts");
    const outbox = readSrc("src/lib/booking/local-email-outbox.ts");
    expect(outbox).toContain("isLocalEmailOutboxEnabled");
    expect(outbox).toContain(".merevo-email-outbox");
    expect(emails).toContain("writeLocalOutboxEmail");
    expect(decisions).toContain("deliverOrOutbox");
    expect(decisions).toContain("booking.ics");
  });

  it("exposes a production-gated outbox UI and ICS download", () => {
    const page = readSrc("src/app/dev/email-outbox/page.tsx");
    const route = readSrc("src/app/dev/email-outbox/[id]/ics/route.ts");
    expect(page).toContain("notFound");
    expect(page).toContain("NODE_ENV");
    expect(route).toContain("Content-Disposition");
    expect(route).toContain("text/calendar");
  });

  it("documents the Mac walkthrough and seeds publishable sites", () => {
    const doc = readSrc("docs/local-demo-walkthrough.md");
    const seed = readSrc("supabase/seed.sql");
    expect(doc).toContain("owner@business-a.test");
    expect(doc).toContain("/dev/email-outbox");
    expect(doc).toContain("npx supabase db reset");
    expect(seed).toContain("appointments-classic");
    expect(seed).toContain("hospitality-classic");
    expect(seed).toContain("Northlight Studio");
  });
});
