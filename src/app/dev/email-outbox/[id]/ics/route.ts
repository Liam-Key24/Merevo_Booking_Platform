import { notFound } from "next/navigation";
import {
  isLocalEmailOutboxEnabled,
  readLocalOutboxEmail,
} from "@/lib/booking/local-email-outbox";

type RouteContext = { params: Promise<{ id: string }> };

/** Dev-only ICS download from the local email outbox. */
export async function GET(_request: Request, context: RouteContext) {
  if (process.env.NODE_ENV === "production" || !isLocalEmailOutboxEnabled()) {
    notFound();
  }

  const { id } = await context.params;
  const message = await readLocalOutboxEmail(id);
  const ics = message?.attachments?.find((item) =>
    item.filename.toLowerCase().endsWith(".ics"),
  );
  if (!ics) {
    notFound();
  }

  return new Response(ics.text, {
    status: 200,
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": `attachment; filename="${ics.filename}"`,
      "Cache-Control": "no-store",
    },
  });
}
