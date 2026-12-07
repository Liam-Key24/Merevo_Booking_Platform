import { describe, expect, it } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

describe("migrations reconcile", () => {
  it("ships additive tenant-guard migration and operator docs", () => {
    const migration = join(
      process.cwd(),
      "supabase/migrations/20261207010001_security_audit_tenant_guards.sql",
    );
    expect(existsSync(migration)).toBe(true);
    const sql = readFileSync(migration, "utf8");
    expect(sql).toContain("enforce_booking_service_tenant");
    expect(sql).toContain("business_assets_admin_insert");
    expect(sql).toContain("drop policy if exists \"audit_logs_insert_member\"");
    expect(sql).not.toContain("image/svg+xml");
    expect(sql).toContain("create table if not exists public.business_staff");

    expect(existsSync(join(process.cwd(), "docs/migrations-reconcile.md"))).toBe(
      true,
    );
  });
});
