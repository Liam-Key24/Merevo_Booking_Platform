import "server-only";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

/**
 * Internal cache bust for published client surfaces.
 * Not a Server Action — callers must already be authz-gated (AUTH-02).
 */
export async function revalidatePublishedClientSitePaths(
  businessId: string,
): Promise<void> {
  const supabase = await createClient();
  const { data: business } = await supabase
    .from("businesses")
    .select("slug")
    .eq("id", businessId)
    .maybeSingle();

  if (!business?.slug) return;

  revalidatePath(`/s/${business.slug}`);
  revalidatePath(`/preview/${business.slug}`);
  revalidatePath(`/menu/${business.slug}`);
  revalidatePath(`/book/${business.slug}`);
}
