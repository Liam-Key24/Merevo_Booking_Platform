"use server";

import { headers } from "next/headers";
import { normalizeAllergies } from "@/lib/allergies";
import { sendBookingRequestEmails } from "@/lib/booking/emails";
import {
  isAlignedToSlotMinutes,
  statusesCountingTowardCapacity,
  wouldExceedDailyCap,
} from "@/lib/booking/capacity";
import { isPreferredSlotOpen } from "@/lib/booking/opening-hours";
import { getPublicBookingPage } from "@/lib/booking/public-page";
import {
  buildEmailRateLimitKey,
  buildIpRateLimitKey,
  getRateLimitHmacSecret,
  resolveRateLimitIp,
} from "@/lib/booking/rate-limit-keys";
import { assertWithinRateLimit } from "@/lib/booking/rate-limit";
import { verifyTurnstileToken } from "@/lib/booking/turnstile";
import {
  validateBookingRequest,
  type BookingRequestInput,
} from "@/lib/booking/validation";
import { getTrustedClientIp } from "@/lib/server/client-ip";
import {
  createOperationId,
  logServerEvent,
} from "@/lib/server/logger";
import { createServiceRoleClient } from "@/lib/supabase/admin";

export type SubmitBookingState = {
  status: "idle" | "success" | "error";
  message: string | null;
};

const SUCCESS_MESSAGE =
  "Request received. This is not a confirmed booking — the business will review your request and get back to you.";

const RATE_LIMIT_UNAVAILABLE_MESSAGE =
  "Unable to process this request right now. Please try again shortly.";

export async function submitBookingRequest(
  _prev: SubmitBookingState,
  formData: FormData,
): Promise<SubmitBookingState> {
  const operationId = createOperationId();
  const startedAt = Date.now();
  const idempotencyKey = String(formData.get("idempotencyKey") ?? "").trim();
  const turnstileToken = String(formData.get("cf-turnstile-response") ?? "");
  const businessSlugRaw = String(formData.get("businessSlug") ?? "")
    .trim()
    .toLowerCase();

  const input: BookingRequestInput = {
    businessSlug: businessSlugRaw,
    customerName: String(formData.get("customerName") ?? ""),
    customerEmail: String(formData.get("customerEmail") ?? ""),
    customerPhone: String(formData.get("customerPhone") ?? ""),
    serviceId: String(formData.get("serviceId") ?? ""),
    preferredDate: String(formData.get("preferredDate") ?? ""),
    preferredTime: String(formData.get("preferredTime") ?? ""),
    guestCount: String(formData.get("guestCount") ?? ""),
    notes: String(formData.get("notes") ?? ""),
    allergies: String(formData.get("allergies") ?? ""),
    noAllergies: formData.get("noAllergies") === "on",
    privacyConsent: formData.get("privacyConsent") === "on",
    companyWebsite: String(formData.get("companyWebsite") ?? ""),
  };

  // Honeypot: pretend success so bots don't retry differently
  if (input.companyWebsite.trim() !== "") {
    return { status: "success", message: SUCCESS_MESSAGE };
  }

  if (!idempotencyKey || idempotencyKey.length < 8 || idempotencyKey.length > 128) {
    return { status: "error", message: "Unable to submit this request." };
  }

  if (!businessSlugRaw || businessSlugRaw.length > 80) {
    return { status: "error", message: "Unable to submit this request." };
  }

  // Cheap gates first (ACT-03): IP → coarse RL → Turnstile → DB page load → validate
  const headerStore = await headers();
  const { ip } = getTrustedClientIp(headerStore);
  const rateLimitIp = resolveRateLimitIp(ip);
  if (!rateLimitIp) {
    logServerEvent({
      event: "booking.public.submit",
      outcome: "error",
      operationId,
      errorCategory: "client_ip_unresolved",
      durationMs: Date.now() - startedAt,
    });
    return { status: "error", message: RATE_LIMIT_UNAVAILABLE_MESSAGE };
  }

  if (!getRateLimitHmacSecret()) {
    logServerEvent({
      event: "booking.public.submit",
      outcome: "error",
      operationId,
      errorCategory: "rate_limit_unavailable",
      durationMs: Date.now() - startedAt,
    });
    return { status: "error", message: RATE_LIMIT_UNAVAILABLE_MESSAGE };
  }

  const rate = await assertWithinRateLimit({
    key: buildIpRateLimitKey(businessSlugRaw, rateLimitIp),
    limit: 5,
    windowMs: 15 * 60 * 1000,
  });
  if (!rate.ok) {
    logServerEvent({
      event: "booking.public.submit",
      outcome: rate.reason === "unavailable" ? "error" : "rate_limited",
      operationId,
      errorCategory:
        rate.reason === "unavailable" ? "rate_limit_unavailable" : "rate_limit_ip",
      durationMs: Date.now() - startedAt,
    });
    if (rate.reason === "unavailable") {
      return { status: "error", message: RATE_LIMIT_UNAVAILABLE_MESSAGE };
    }
    return {
      status: "error",
      message: `Too many requests. Please try again in about ${rate.retryAfterSeconds ?? 60} seconds.`,
    };
  }

  const turnstile = await verifyTurnstileToken(
    turnstileToken,
    ip ?? undefined,
  );
  if (!turnstile.ok) {
    logServerEvent({
      event: "booking.public.submit",
      outcome: "rejected",
      operationId,
      errorCategory: "turnstile",
      durationMs: Date.now() - startedAt,
    });
    return { status: "error", message: turnstile.error };
  }

  const pageEarly = await getPublicBookingPage(businessSlugRaw);
  if (!pageEarly) {
    return { status: "error", message: "This business is not accepting requests." };
  }

  const isHospitality = pageEarly.dashboardMode === "hospitality";
  const validated = validateBookingRequest(input, {
    requireService: !isHospitality,
    requireGuestCount: isHospitality,
    maxGuestCount: pageEarly.settings.max_party_size,
    requireAllergyDeclaration: isHospitality,
    timezone: pageEarly.settings.timezone,
  });
  if (!validated.ok) {
    return { status: "error", message: validated.error };
  }

  const emailRate = await assertWithinRateLimit({
    key: buildEmailRateLimitKey(
      validated.data.businessSlug,
      validated.data.customerEmail,
    ),
    limit: 3,
    windowMs: 60 * 60 * 1000,
  });
  if (!emailRate.ok) {
    logServerEvent({
      event: "booking.public.submit",
      outcome: emailRate.reason === "unavailable" ? "error" : "rate_limited",
      operationId,
      errorCategory:
        emailRate.reason === "unavailable"
          ? "rate_limit_unavailable"
          : "rate_limit_email",
      durationMs: Date.now() - startedAt,
    });
    if (emailRate.reason === "unavailable") {
      return { status: "error", message: RATE_LIMIT_UNAVAILABLE_MESSAGE };
    }
    return {
      status: "error",
      message: "Too many requests from this email. Please try again later.",
    };
  }

  const page = pageEarly;
  if (
    page.settings.booking_mode === "external" ||
    (!isHospitality && page.services.length === 0)
  ) {
    return {
      status: "error",
      message: "Merevo booking requests are not enabled for this business.",
    };
  }

  const slot = isPreferredSlotOpen({
    preferredDate: validated.data.preferredDate,
    preferredTime: validated.data.preferredTime,
    openingHours: page.settings.opening_hours,
    holidays: page.settings.holidays,
  });
  if (!slot.ok) {
    return { status: "error", message: slot.error };
  }

  if (
    !isAlignedToSlotMinutes(
      validated.data.preferredTime,
      page.settings.booking_slot_minutes ?? 30,
    )
  ) {
    return {
      status: "error",
      message: "Please choose a time that matches the available booking slots.",
    };
  }

  let serviceId: string | null = null;
  if (validated.data.serviceId) {
    const service = page.services.find(
      (item) => item.id === validated.data.serviceId,
    );
    if (!service) {
      return { status: "error", message: "Please select a valid service." };
    }
    serviceId = service.id;
  } else if (!isHospitality) {
    return { status: "error", message: "Please select a valid service." };
  }

  const allergies = normalizeAllergies(validated.data.allergies);
  const supabase = createServiceRoleClient();

  const { count: dayCount, error: dayCountError } = await supabase
    .from("bookings")
    .select("id", { count: "exact", head: true })
    .eq("business_id", page.business.id)
    .eq("preferred_date", validated.data.preferredDate)
    .in("status", statusesCountingTowardCapacity());

  if (dayCountError) {
    console.error("[booking] day capacity", dayCountError);
    return {
      status: "error",
      message: "We couldn't save your request. Please try again.",
    };
  }

  if (
    wouldExceedDailyCap({
      maxBookingsPerDay: page.settings.max_bookings_per_day,
      existingCount: dayCount ?? 0,
    })
  ) {
    return {
      status: "error",
      message: "That day is fully booked. Please choose another date.",
    };
  }

  if (!isHospitality) {
    const preferredTime =
      validated.data.preferredTime.length === 5
        ? `${validated.data.preferredTime}:00`
        : validated.data.preferredTime;
    const { count: slotCount, error: slotError } = await supabase
      .from("bookings")
      .select("id", { count: "exact", head: true })
      .eq("business_id", page.business.id)
      .eq("preferred_date", validated.data.preferredDate)
      .eq("preferred_time", preferredTime)
      .in("status", statusesCountingTowardCapacity());

    if (slotError) {
      console.error("[booking] slot capacity", slotError);
      return {
        status: "error",
        message: "We couldn't save your request. Please try again.",
      };
    }
    if ((slotCount ?? 0) > 0) {
      return {
        status: "error",
        message: "That time is no longer available. Please choose another slot.",
      };
    }
  }

  const { data: existing } = await supabase
    .from("bookings")
    .select("id")
    .eq("business_id", page.business.id)
    .eq("idempotency_key", idempotencyKey)
    .maybeSingle();

  if (existing) {
    logServerEvent({
      event: "booking.public.submit",
      outcome: "success",
      operationId,
      businessId: page.business.id,
      errorCategory: "idempotent_replay",
      durationMs: Date.now() - startedAt,
    });
    return { status: "success", message: SUCCESS_MESSAGE };
  }

  const { data: booking, error: bookingError } = await supabase
    .from("bookings")
    .insert({
      business_id: page.business.id,
      service_id: serviceId,
      customer_name: validated.data.customerName,
      customer_email: validated.data.customerEmail,
      customer_phone: validated.data.customerPhone,
      preferred_date: validated.data.preferredDate,
      preferred_time: validated.data.preferredTime,
      guest_count: validated.data.guestCount,
      notes: validated.data.notes,
      allergies,
      status: "pending",
      privacy_consent_at: new Date().toISOString(),
      idempotency_key: idempotencyKey,
    })
    .select("id")
    .single();

  if (bookingError) {
    if (bookingError.code === "23505") {
      logServerEvent({
        event: "booking.public.submit",
        outcome: "success",
        operationId,
        businessId: page.business.id,
        errorCategory: "idempotent_race",
        durationMs: Date.now() - startedAt,
      });
      return { status: "success", message: SUCCESS_MESSAGE };
    }
    logServerEvent({
      event: "booking.public.submit",
      outcome: "error",
      operationId,
      businessId: page.business.id,
      errorCategory: "booking_insert",
      durationMs: Date.now() - startedAt,
    });
    return {
      status: "error",
      message: "We couldn't save your request. Please try again.",
    };
  }

  if (!booking) {
    return {
      status: "error",
      message: "We couldn't save your request. Please try again.",
    };
  }

  const { error: eventError } = await supabase.from("booking_events").insert({
    business_id: page.business.id,
    booking_id: booking.id,
    event_type: "booking.created",
    payload: {
      source: "public_form",
      service_id: serviceId,
      preferred_date: validated.data.preferredDate,
      preferred_time: validated.data.preferredTime,
    },
  });

  if (eventError) {
    logServerEvent({
      event: "booking.event.insert",
      outcome: "error",
      operationId,
      businessId: page.business.id,
      errorCategory: "booking_event_insert",
      durationMs: Date.now() - startedAt,
    });
  }

  try {
    const serviceName =
      page.services.find((item) => item.id === serviceId)?.name ??
      (isHospitality ? "Table reservation" : "Booking request");
    await sendBookingRequestEmails({
      businessId: page.business.id,
      bookingId: booking.id,
      businessName: page.business.name,
      notificationEmail: page.settings.notification_email,
      customerName: validated.data.customerName,
      customerEmail: validated.data.customerEmail,
      customerPhone: validated.data.customerPhone,
      serviceName,
      preferredDate: validated.data.preferredDate,
      preferredTime: validated.data.preferredTime,
      guestCount: validated.data.guestCount,
      notes: validated.data.notes,
    });
  } catch {
    logServerEvent({
      event: "booking.email.send",
      outcome: "error",
      operationId,
      businessId: page.business.id,
      errorCategory: "email_send",
      durationMs: Date.now() - startedAt,
    });
  }

  logServerEvent({
    event: "booking.public.submit",
    outcome: "success",
    operationId,
    businessId: page.business.id,
    durationMs: Date.now() - startedAt,
  });

  return { status: "success", message: SUCCESS_MESSAGE };
}
