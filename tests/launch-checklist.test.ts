import { describe, expect, it } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

function read(relativePath: string): string {
  return readFileSync(join(process.cwd(), relativePath), "utf8");
}

describe("launch checklist docs", () => {
  it("ships docs/launch-checklist.md with migrations, env, Auth, and Resend gates", () => {
    const path = join(process.cwd(), "docs/launch-checklist.md");
    expect(existsSync(path)).toBe(true);
    const doc = read("docs/launch-checklist.md");
    expect(doc).toContain("20261125190001_activate_appointments_templates.sql");
    expect(doc).toContain("20261125193001_security_pass_rls_storage.sql");
    expect(doc).toContain("SUPABASE_SERVICE_ROLE_KEY");
    expect(doc).toContain("NEXT_PUBLIC_SITE_URL");
    expect(doc).toContain("inviteUserByEmail");
    expect(doc).toContain("RESEND_API_KEY");
    expect(doc).toContain("BOOKING_TURNSTILE_BYPASS");
  });

  it("is linked from the docs index and .env.example", () => {
    expect(read("docs/README.md")).toContain("launch-checklist.md");
    expect(read(".env.example")).toContain("docs/launch-checklist.md");
  });
});
