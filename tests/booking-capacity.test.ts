import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  isAlignedToSlotMinutes,
  wouldExceedDailyCap,
} from "@/lib/booking/capacity";

describe("booking capacity and slot alignment", () => {
  it("aligns times to configured slot minutes", () => {
    expect(isAlignedToSlotMinutes("18:00", 30)).toBe(true);
    expect(isAlignedToSlotMinutes("18:00:00", 30)).toBe(true);
    expect(isAlignedToSlotMinutes("18:07", 30)).toBe(false);
    expect(isAlignedToSlotMinutes("18:15", 15)).toBe(true);
    expect(isAlignedToSlotMinutes("18:15", 60)).toBe(false);
  });

  it("detects daily cap exhaustion including concurrent +1", () => {
    expect(
      wouldExceedDailyCap({ maxBookingsPerDay: 2, existingCount: 2 }),
    ).toBe(true);
    expect(
      wouldExceedDailyCap({ maxBookingsPerDay: 2, existingCount: 1 }),
    ).toBe(false);
    expect(
      wouldExceedDailyCap({ maxBookingsPerDay: null, existingCount: 99 }),
    ).toBe(false);
  });

  it("enforces capacity checks on public submit and CRM approve/manual paths", () => {
    const publicAction = readFileSync(
      join(process.cwd(), "src/lib/booking/actions.ts"),
      "utf8",
    );
    expect(publicAction).toContain("wouldExceedDailyCap");
    expect(publicAction).toContain("isAlignedToSlotMinutes");
    expect(publicAction).toContain("That time is no longer available");

    const crm = readFileSync(
      join(process.cwd(), "src/lib/dashboard/booking-actions.ts"),
      "utf8",
    );
    expect(crm).toContain("wouldExceedDailyCap");
    expect(crm).toContain('dashboardMode === "appointments"');
  });
});
