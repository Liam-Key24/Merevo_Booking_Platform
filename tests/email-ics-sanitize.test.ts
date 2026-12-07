import { describe, expect, it } from "vitest";
import { buildBookingIcs } from "@/lib/booking/ics";
import {
  isStrictEmail,
  sanitizeEmailHeaderValue,
} from "@/lib/booking/sanitize-text";
import { validateBookingRequest } from "@/lib/booking/validation";
import { readFileSync } from "node:fs";
import { join } from "node:path";

describe("email / ICS sanitising", () => {
  it("strips CR/LF from header values and rejects mailto query emails", () => {
    expect(sanitizeEmailHeaderValue("Alice\r\nBcc: evil@x.test")).toBe(
      "Alice Bcc: evil@x.test",
    );
    expect(isStrictEmail("ops@venue.com?subject=Phish")).toBe(false);
    expect(isStrictEmail("guest@example.com")).toBe(true);
  });

  it("rejects injected names/emails on public booking validation", () => {
    const result = validateBookingRequest(
      {
        businessSlug: "demo",
        customerName: "Eve\r\nBcc: attacker@evil.test",
        customerEmail: "ok@example.com",
        customerPhone: "",
        serviceId: "11111111-1111-1111-1111-111111111111",
        preferredDate: "2099-01-15",
        preferredTime: "18:00",
        guestCount: "",
        notes: "",
        allergies: "",
        noAllergies: true,
        privacyConsent: true,
        companyWebsite: "",
      },
      { requireService: true },
    );
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data.customerName.includes("\r")).toBe(false);
      expect(result.data.customerName.includes("\n")).toBe(false);
    }

    const badEmail = validateBookingRequest(
      {
        businessSlug: "demo",
        customerName: "Eve",
        customerEmail: "ops@venue.com?subject=x",
        customerPhone: "",
        serviceId: "11111111-1111-1111-1111-111111111111",
        preferredDate: "2099-01-15",
        preferredTime: "18:00",
        guestCount: "",
        notes: "",
        allergies: "",
        noAllergies: true,
        privacyConsent: true,
        companyWebsite: "",
      },
      { requireService: true },
    );
    expect(badEmail.ok).toBe(false);
  });

  it("neutralises CR/LF in ICS SUMMARY and mailto fields", () => {
    const ics = buildBookingIcs({
      uid: "test@merevo",
      title: "Dinner\r\nATTENDEE:attacker@evil.test",
      description: "Hello",
      startDate: "2099-01-15",
      startTime: "18:00",
      durationMinutes: 90,
      timezone: "Europe/London",
      organizerName: "Venue",
      organizerEmail: "ops@venue.com?bcc=evil",
      attendeeName: "Guest\r\nX",
      attendeeEmail: "guest@example.com\r\n",
    });
    expect(ics).not.toMatch(/\nATTENDEE:attacker/);
    expect(ics).toContain("mailto:ops@venue.com");
    expect(ics).not.toContain("?bcc=");
    expect(ics).toContain("mailto:guest@example.com");
  });

  it("keeps temporary passwords out of admin action message text", () => {
    const source = readFileSync(
      join(process.cwd(), "src/lib/admin/actions.ts"),
      "utf8",
    );
    expect(source).toContain("oneTimePassword");
    expect(source).not.toContain("Temporary password (share once):");
    expect(source).toContain("Could not create a login for that email.");
  });
});
