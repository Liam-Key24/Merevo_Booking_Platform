import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

function readSrc(relativePath: string): string {
  return readFileSync(join(process.cwd(), relativePath), "utf8");
}

describe("published path revalidation authz", () => {
  it("keeps revalidatePublishedClientSitePaths out of use-server exports", () => {
    const helper = readSrc("src/lib/templates/revalidate-published.ts");
    expect(helper).toContain('import "server-only"');
    expect(helper).not.toContain('"use server"');
    expect(helper).toContain("revalidatePublishedClientSitePaths");

    const sync = readSrc("src/lib/templates/sync.ts");
    expect(sync).toContain(
      'from "@/lib/templates/revalidate-published"',
    );
    expect(sync).not.toMatch(
      /export async function revalidatePublishedClientSitePaths/,
    );
  });
});
