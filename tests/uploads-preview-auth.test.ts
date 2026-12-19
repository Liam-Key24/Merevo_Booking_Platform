import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  contentTypeForSniff,
  sniffMagicBytes,
} from "@/lib/uploads/sniff";

function readSrc(path: string): string {
  return readFileSync(join(process.cwd(), path), "utf8");
}

describe("upload sniffing + preview/auth hardening", () => {
  it("sniffs common image and PDF magic bytes", () => {
    expect(sniffMagicBytes(Buffer.from([0xff, 0xd8, 0xff, 0xe0]))).toBe("jpeg");
    expect(
      sniffMagicBytes(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
    ).toBe("png");
    expect(sniffMagicBytes(Buffer.from("%PDF-1.7"))).toBe("pdf");
    expect(contentTypeForSniff("pdf")).toBe("application/pdf");
    expect(sniffMagicBytes(Buffer.from("<svg"))).toBeNull();
  });

  it("gates preview to Merevo admin and sandboxes menu PDF iframes", () => {
    const preview = readSrc("src/app/preview/[businessSlug]/page.tsx");
    expect(preview).toContain("isMerevoAdmin");
    expect(preview).toContain("getAuthSnapshot");
    expect(preview).toContain("robots");

    const viewer = readSrc("src/components/client-site/menu-pdf-viewer.tsx");
    expect(viewer).toContain('sandbox=""');
    expect(viewer).toContain("download");

    const uploads = readSrc("src/lib/admin/site-settings-actions.ts");
    expect(uploads).toContain("sniffMagicBytes");
    expect(uploads).toContain("isTenantMenuPdfPath");
  });

  it("stops publishing notification_email on public layouts", () => {
    const hospitality = readSrc(
      "src/components/client-site/layouts/hospitality-classic.tsx",
    );
    const appointments = readSrc(
      "src/components/client-site/layouts/appointments-classic.tsx",
    );
    expect(hospitality).not.toMatch(/mailto:\$\{booking\.settings\.notification_email\}/);
    expect(appointments).not.toMatch(/mailto:\$\{booking\.settings\.notification_email\}/);
  });

  it("sets secure/sameSite cookie options on auth clients", () => {
    const proxy = readSrc("src/proxy.ts");
    const server = readSrc("src/lib/supabase/server.ts");
    expect(proxy).toContain("cookieOptions");
    expect(proxy).toContain('sameSite: "lax"');
    expect(server).toContain("cookieOptions");
    expect(server).toContain('sameSite: "lax"');
  });
});
