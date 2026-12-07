import { NextResponse } from "next/server";
import { isBusinessId } from "@/lib/auth/business-id";
import { getAuthSnapshot } from "@/lib/auth/business-context";
import { isSameOriginRequest } from "@/lib/server/same-origin";
import { createClient } from "@/lib/supabase/server";

function csvEscape(value: string | number | null | undefined): string {
  const raw = value == null ? "" : String(value);
  if (/[",\n\r]/.test(raw)) {
    return `"${raw.replaceAll('"', '""')}"`;
  }
  return raw;
}

/**
 * Cookie-authenticated CSV download. POST + same-origin only (ACT-01).
 * GET is intentionally unsupported to block cross-site CSRF exfiltration.
 */
export async function POST(request: Request) {
  const snapshot = await getAuthSnapshot();
  if (!snapshot?.isMerevoAdmin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const expectedOrigin = new URL(request.url).origin;
  if (!isSameOriginRequest(request, expectedOrigin)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  let businessId = "";
  const contentType = request.headers.get("content-type") ?? "";
  if (contentType.includes("application/x-www-form-urlencoded")) {
    const form = await request.formData();
    businessId = String(form.get("businessId") ?? "");
  } else {
    const { searchParams } = new URL(request.url);
    businessId = searchParams.get("businessId") ?? "";
  }

  if (!isBusinessId(businessId)) {
    return NextResponse.json(
      { error: "businessId is required" },
      { status: 400 },
    );
  }

  const supabase = await createClient();
  const { data: business } = await supabase
    .from("businesses")
    .select("id, name, slug")
    .eq("id", businessId)
    .maybeSingle();

  if (!business) {
    return NextResponse.json({ error: "Business not found" }, { status: 404 });
  }

  const { data: bookings, error } = await supabase
    .from("bookings")
    .select(
      "id, customer_name, customer_email, customer_phone, preferred_date, preferred_time, guest_count, status, notes, created_at, confirmed_at, service:services(name)",
    )
    .eq("business_id", businessId)
    .order("preferred_date", { ascending: true });

  if (error) {
    console.error("[admin export]", error);
    return NextResponse.json({ error: "Export failed" }, { status: 500 });
  }

  const header = [
    "id",
    "customer_name",
    "customer_email",
    "customer_phone",
    "service",
    "preferred_date",
    "preferred_time",
    "guest_count",
    "status",
    "notes",
    "created_at",
    "confirmed_at",
  ];

  const lines = [
    header.join(","),
    ...(bookings ?? []).map((row) => {
      const service = Array.isArray(row.service) ? row.service[0] : row.service;
      return [
        row.id,
        row.customer_name,
        row.customer_email,
        row.customer_phone,
        service?.name ?? "",
        row.preferred_date,
        row.preferred_time,
        row.guest_count,
        row.status,
        row.notes,
        row.created_at,
        row.confirmed_at,
      ]
        .map(csvEscape)
        .join(",");
    }),
  ];

  const filename = `bookings-${business.slug}-${new Date().toISOString().slice(0, 10)}.csv`;

  return new NextResponse(`${lines.join("\n")}\n`, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
}

export async function GET() {
  return NextResponse.json(
    { error: "Method not allowed. Use POST from the admin UI." },
    { status: 405, headers: { Allow: "POST" } },
  );
}
