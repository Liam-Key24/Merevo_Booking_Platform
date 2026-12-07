import "server-only";

import { createClient } from "@/lib/supabase/server";
import { canPreviewOrPublishTemplate } from "@/lib/templates/publish-rules";

/**
 * Returns `/s/{slug}` when the business is active and has an active template.
 * Preview (`/preview/...`) stays available separately as Liam's draft view.
 */
export async function getLiveSiteHref(
  businessId: string,
  businessSlug: string,
  businessStatus: string,
): Promise<string | null> {
  if (businessStatus !== "active") return null;

  const supabase = await createClient();
  const { data: assignment } = await supabase
    .from("business_template_assignments")
    .select("template_id")
    .eq("business_id", businessId)
    .maybeSingle();

  if (!assignment?.template_id) return null;

  const { data: template } = await supabase
    .from("site_templates")
    .select("status")
    .eq("id", assignment.template_id)
    .maybeSingle();

  const templateStatus =
    (template?.status as "draft" | "active" | "retired" | null) ?? null;

  if (
    !canPreviewOrPublishTemplate({
      hasAssignment: true,
      templateStatus,
    })
  ) {
    return null;
  }

  return `/s/${businessSlug}`;
}
