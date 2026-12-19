import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { todayInTimeZone } from "@/lib/datetime/business-day";
import { validateBookingRequest } from "@/lib/booking/validation";

function readSrc(path: string): string {
  return readFileSync(join(process.cwd(), path), "utf8");
}

describe("timezone + capabilities fixes", () => {
  it("computes today in the business timezone", () => {
    const noonUtc = new Date("2026-01-15T12:00:00Z");
    expect(todayInTimeZone("UTC", noonUtc)).toBe("2026-01-15");
    expect(todayInTimeZone("Pacific/Kiritimati", noonUtc)).toBe("2026-01-16");
  });

  it("rejects preferred dates before business-local today", () => {
    const result = validateBookingRequest(
      {
        businessSlug: "x",
        customerName: "Ada",
        customerEmail: "ada@example.com",
        customerPhone: "",
        serviceId: "11111111-1111-1111-1111-111111111111",
        preferredDate: "2020-01-01",
        preferredTime: "10:00",
        guestCount: "",
        notes: "",
        allergies: "",
        noAllergies: true,
        privacyConsent: true,
        companyWebsite: "",
      },
      { requireService: true, timezone: "Europe/London" },
    );
    expect(result.ok).toBe(false);
  });

  it("gates decline/suggest/cancel and scopes autocomplete to active business", () => {
    const actions = readSrc("src/lib/dashboard/booking-actions.ts");
    expect(actions.match(/booking_requests/g)?.length ?? 0).toBeGreaterThanOrEqual(
      4,
    );
    expect(actions).toContain(
      'dashboardMode === "appointments" && !serviceId',
    );

    const search = readSrc("src/lib/dashboard/booking-search.ts");
    expect(search).toContain("getBusinessContext");
    expect(search).not.toContain("memberships[0]");
  });

  it("computes ICS end with wall-clock minutes (not UTC conflation)", async () => {
    const { buildBookingIcs } = await import("@/lib/booking/ics");
    const ics = buildBookingIcs({
      uid: "dst@test",
      title: "Evening",
      description: "x",
      startDate: "2026-03-28",
      startTime: "23:30:00",
      durationMinutes: 60,
      timezone: "Europe/London",
      organizerName: "Biz",
      organizerEmail: "biz@example.com",
      attendeeName: "Ada",
      attendeeEmail: "ada@example.com",
    });
    expect(ics).toContain("DTSTART;TZID=Europe/London:20260328T233000");
    expect(ics).toContain("DTEND;TZID=Europe/London:20260329T003000");
  });
});
