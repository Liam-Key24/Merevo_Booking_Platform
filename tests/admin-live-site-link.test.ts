import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

function readSrc(relativePath: string): string {
  return readFileSync(join(process.cwd(), relativePath), "utf8");
}

describe("admin live site link", () => {
  it("exposes View live site on the business detail page when publishable", () => {
    const page = readSrc("src/app/admin/businesses/[id]/page.tsx");
    expect(page).toContain("getLiveSiteHref");
    expect(page).toContain("liveSiteHref");
    expect(page).toContain("View live site");
    expect(page).toContain("Preview (draft)");
  });

  it("shares a helper that only returns /s when active + active template", () => {
    const helper = readSrc("src/lib/admin/live-site.ts");
    expect(helper).toContain("getLiveSiteHref");
    expect(helper).toContain('businessStatus !== "active"');
    expect(helper).toContain("canPreviewOrPublishTemplate");
    expect(helper).toContain("`/s/${businessSlug}`");
  });

  it("surfaces the live link next to preview in template settings", () => {
    const picker = readSrc("src/components/admin/template-picker-list.tsx");
    expect(picker).toContain("liveSiteHref");
    expect(picker).toContain("View live site");
    expect(picker).toContain("Open preview (draft)");
  });
});
