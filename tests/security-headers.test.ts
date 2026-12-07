import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

describe("security headers / CSP", () => {
  it("configures baseline headers and report-only CSP in next.config", () => {
    const config = readFileSync(join(process.cwd(), "next.config.ts"), "utf8");
    expect(config).toContain("X-Content-Type-Options");
    expect(config).toContain("nosniff");
    expect(config).toContain("Referrer-Policy");
    expect(config).toContain("strict-origin-when-cross-origin");
    expect(config).toContain("X-Frame-Options");
    expect(config).toContain("DENY");
    expect(config).toContain("Permissions-Policy");
    expect(config).toContain("Content-Security-Policy-Report-Only");
    expect(config).toContain("frame-ancestors 'none'");
    expect(config).toContain("https://challenges.cloudflare.com");
    expect(config).toContain("https://*.supabase.co");
  });
});
