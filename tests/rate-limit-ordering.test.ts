import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  buildLoginIpRateLimitKey,
  buildDemoIpRateLimitKey,
} from "@/lib/booking/rate-limit-keys";

function readSrc(relativePath: string): string {
  return readFileSync(join(process.cwd(), relativePath), "utf8");
}

describe("rate limit IP + ordering", () => {
  it("fails closed on unresolved IP in production code path", () => {
    const keys = readSrc("src/lib/booking/rate-limit-keys.ts");
    expect(keys).toContain("resolveRateLimitIp");
    expect(keys).toContain('process.env.NODE_ENV === "production"');
    expect(keys).toContain('return "local-dev"');

    const booking = readSrc("src/lib/booking/actions.ts");
    expect(booking).toContain("client_ip_unresolved");
    expect(booking).not.toContain('"unresolved"');
  });

  it("applies IP rate limit before public booking page load", () => {
    const source = readSrc("src/lib/booking/actions.ts");
    // Use the call site after the function body starts, not the import line.
    const body = source.slice(source.indexOf("export async function submitBookingRequest"));
    const rateCall = body.indexOf("buildIpRateLimitKey(");
    const turnstileCall = body.indexOf("verifyTurnstileToken(");
    const pageCall = body.indexOf("getPublicBookingPage(");
    expect(rateCall).toBeGreaterThan(-1);
    expect(turnstileCall).toBeGreaterThan(rateCall);
    expect(pageCall).toBeGreaterThan(turnstileCall);
  });

  it("rate-limits login and demo submissions", () => {
    expect(buildLoginIpRateLimitKey("1.2.3.4")).toContain("rl:login:ip:");
    expect(buildDemoIpRateLimitKey("1.2.3.4")).toContain("rl:demo:ip:");
    const auth = readSrc("src/lib/auth/actions.ts");
    expect(auth).toContain("buildLoginIpRateLimitKey");
    expect(auth).toContain("buildLoginEmailRateLimitKey");
    const demo = readSrc("src/lib/demo/actions.ts");
    expect(demo).toContain("buildDemoIpRateLimitKey");
  });
});
