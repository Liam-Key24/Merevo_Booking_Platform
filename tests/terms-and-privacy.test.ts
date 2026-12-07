import { describe, expect, it } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

function readSrc(relativePath: string): string {
  return readFileSync(join(process.cwd(), relativePath), "utf8");
}

describe("terms and privacy pages", () => {
  it("exposes /terms and /privacy with placeholder markers for Liam", () => {
    expect(existsSync(join(process.cwd(), "src/app/terms/page.tsx"))).toBe(
      true,
    );
    expect(existsSync(join(process.cwd(), "src/app/privacy/page.tsx"))).toBe(
      true,
    );
    const terms = readSrc("src/app/terms/page.tsx");
    const privacy = readSrc("src/app/privacy/page.tsx");
    expect(terms).toContain("LegalPage");
    expect(privacy).toContain("LegalPage");

    const shell = readSrc("src/components/legal/legal-page.tsx");
    expect(shell).toMatch(/Placeholder for Liam to replace/);
  });

  it("links booking consent checkboxes to terms and privacy", () => {
    const appointments = readSrc(
      "src/components/booking/booking-request-form.tsx",
    );
    const hospitality = readSrc(
      "src/components/booking/hospitality-public-booking-form.tsx",
    );
    for (const source of [appointments, hospitality]) {
      expect(source).toContain('href="/terms"');
      expect(source).toContain('href="/privacy"');
    }
  });
});
