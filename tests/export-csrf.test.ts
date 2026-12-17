import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { isSameOriginRequest } from "@/lib/server/same-origin";

function readSrc(relativePath: string): string {
  return readFileSync(join(process.cwd(), relativePath), "utf8");
}

describe("admin CSV export CSRF hardening", () => {
  it("allows same-origin Sec-Fetch-Site and matching Origin", () => {
    const origin = "https://app.example.com";
    expect(
      isSameOriginRequest(
        new Request(origin, {
          headers: { "sec-fetch-site": "same-origin" },
        }),
        origin,
      ),
    ).toBe(true);
    expect(
      isSameOriginRequest(
        new Request(origin, {
          headers: { origin },
        }),
        origin,
      ),
    ).toBe(true);
  });

  it("rejects cross-site Sec-Fetch-Site and foreign Origin", () => {
    const origin = "https://app.example.com";
    expect(
      isSameOriginRequest(
        new Request(origin, {
          headers: { "sec-fetch-site": "cross-site" },
        }),
        origin,
      ),
    ).toBe(false);
    expect(
      isSameOriginRequest(
        new Request(origin, {
          headers: { origin: "https://evil.example" },
        }),
        origin,
      ),
    ).toBe(false);
    expect(isSameOriginRequest(new Request(origin), origin)).toBe(false);
  });

  it("exports via POST form buttons, not GET anchor links", () => {
    const route = readSrc("src/app/admin/bookings/export/route.ts");
    expect(route).toContain("export async function POST");
    expect(route).toContain("Method not allowed");
    expect(route).toContain("isSameOriginRequest");
    expect(route).toContain("Cache-Control");

    const button = readSrc("src/components/admin/export-csv-button.tsx");
    expect(button).toContain('method="post"');
    expect(button).toContain('action="/admin/bookings/export"');

    const list = readSrc("src/components/admin/admin-bookings-list.tsx");
    expect(list).toContain("ExportCsvButton");
    expect(list).not.toContain("/admin/bookings/export?businessId=");

    const detail = readSrc("src/app/admin/businesses/[id]/page.tsx");
    expect(detail).toContain("ExportCsvButton");
    expect(detail).not.toContain("/admin/bookings/export?businessId=");
  });
});
