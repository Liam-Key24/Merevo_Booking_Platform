import "server-only";

import { Resend } from "resend";
import { buildBookingIcs } from "@/lib/booking/ics";
import { logEmailDelivery, wasEmailAlreadySent } from "@/lib/booking/email-log";
import {
  isLocalEmailOutboxEnabled,
  writeLocalOutboxEmail,
  type LocalOutboxAttachment,
} from "@/lib/booking/local-email-outbox";

type BasePayload = {
  businessId: string;
  businessName: string;
  notificationEmail: string;
  customerName: string;
  customerEmail: string;
  serviceName: string;
  preferredDate: string;
  preferredTime: string;
  timezone: string;
  durationMinutes: number;
  bookingId: string;
};

function getResendClient(): Resend | null {
  const key = process.env.RESEND_API_KEY;
  if (!key) return null;
  return new Resend(key);
}

function fromAddress(): string {
  return process.env.EMAIL_FROM ?? "Merevo Bookings <onboarding@resend.dev>";
}

function whenLabel(date: string, time: string): string {
  return `${date} at ${time.slice(0, 5)}`;
}

async function recordDecisionEmail(params: {
  payload: BasePayload;
  emailType: string;
  status: "sent" | "failed" | "skipped";
  providerMessageId?: string | null;
  errorMessage?: string | null;
}) {
  await logEmailDelivery({
    businessId: params.payload.businessId,
    bookingId: params.payload.bookingId,
    emailType: params.emailType,
    recipientEmail: params.payload.customerEmail,
    status: params.status,
    providerMessageId: params.providerMessageId,
    errorMessage: params.errorMessage,
  });
}

async function deliverOrOutbox(params: {
  payload: BasePayload;
  emailType: string;
  subject: string;
  text: string;
  attachments?: LocalOutboxAttachment[];
  resendAttachments?: Array<{
    filename: string;
    content: Buffer;
    contentType: string;
  }>;
}): Promise<boolean> {
  const resend = getResendClient();
  if (!resend) {
    if (isLocalEmailOutboxEnabled()) {
      const saved = await writeLocalOutboxEmail({
        from: fromAddress(),
        to: params.payload.customerEmail,
        subject: params.subject,
        text: params.text,
        emailType: params.emailType,
        bookingId: params.payload.bookingId,
        businessId: params.payload.businessId,
        attachments: params.attachments,
      });
      await recordDecisionEmail({
        payload: params.payload,
        emailType: params.emailType,
        status: "sent",
        providerMessageId: `local-outbox:${saved.id}`,
      });
      return true;
    }
    await recordDecisionEmail({
      payload: params.payload,
      emailType: params.emailType,
      status: "skipped",
      errorMessage: "RESEND_API_KEY not set",
    });
    return false;
  }

  const result = await resend.emails.send({
    from: fromAddress(),
    to: params.payload.customerEmail,
    subject: params.subject,
    text: params.text,
    attachments: params.resendAttachments,
  });

  await recordDecisionEmail({
    payload: params.payload,
    emailType: params.emailType,
    status: result.error ? "failed" : "sent",
    providerMessageId: !result.error && result.data ? result.data.id : null,
    errorMessage: result.error?.message ?? null,
  });

  return !result.error;
}

export async function sendBookingConfirmedEmail(
  payload: BasePayload,
): Promise<boolean> {
  if (
    await wasEmailAlreadySent({
      emailType: "booking.confirmed",
      bookingId: payload.bookingId,
      recipientEmail: payload.customerEmail,
    })
  ) {
    return true;
  }

  const ics = buildBookingIcs({
    uid: `${payload.bookingId}@meridian.bookings`,
    title: `${payload.serviceName} — ${payload.businessName}`,
    description: `Confirmed booking with ${payload.businessName}`,
    startDate: payload.preferredDate,
    startTime: payload.preferredTime,
    durationMinutes: payload.durationMinutes,
    timezone: payload.timezone,
    organizerName: payload.businessName,
    organizerEmail: payload.notificationEmail,
    attendeeName: payload.customerName,
    attendeeEmail: payload.customerEmail,
  });

  const subject = `Booking confirmed — ${payload.businessName}`;
  const text = [
    `Hi ${payload.customerName},`,
    "",
    `Your booking with ${payload.businessName} is confirmed.`,
    "",
    `Service: ${payload.serviceName}`,
    `When: ${whenLabel(payload.preferredDate, payload.preferredTime)} (${payload.timezone})`,
    "",
    "A calendar invitation (.ics) is attached.",
    "",
    "Thanks,",
    payload.businessName,
  ].join("\n");

  return deliverOrOutbox({
    payload,
    emailType: "booking.confirmed",
    subject,
    text,
    attachments: [
      {
        filename: "booking.ics",
        contentType: "text/calendar; method=REQUEST",
        text: ics,
      },
    ],
    resendAttachments: [
      {
        filename: "booking.ics",
        content: Buffer.from(ics, "utf8"),
        contentType: "text/calendar; method=REQUEST",
      },
    ],
  });
}

export async function sendBookingDeclinedEmail(
  payload: BasePayload & { reason?: string | null },
): Promise<boolean> {
  if (
    await wasEmailAlreadySent({
      emailType: "booking.declined",
      bookingId: payload.bookingId,
      recipientEmail: payload.customerEmail,
    })
  ) {
    return true;
  }

  return deliverOrOutbox({
    payload,
    emailType: "booking.declined",
    subject: `Update on your request — ${payload.businessName}`,
    text: [
      `Hi ${payload.customerName},`,
      "",
      `Thank you for your booking request with ${payload.businessName}.`,
      `Unfortunately we are unable to offer that time.`,
      "",
      `Service: ${payload.serviceName}`,
      `Requested: ${whenLabel(payload.preferredDate, payload.preferredTime)}`,
      payload.reason ? `Note: ${payload.reason}` : null,
      "",
      "You are welcome to submit another request for a different time.",
      "",
      "Kind regards,",
      payload.businessName,
    ]
      .filter(Boolean)
      .join("\n"),
  });
}

export async function sendBookingSuggestedEmail(
  payload: BasePayload & {
    suggestedDate: string;
    suggestedTime: string;
  },
): Promise<boolean> {
  if (
    await wasEmailAlreadySent({
      emailType: "booking.suggested",
      bookingId: payload.bookingId,
      recipientEmail: payload.customerEmail,
    })
  ) {
    return true;
  }

  return deliverOrOutbox({
    payload,
    emailType: "booking.suggested",
    subject: `Suggested time — ${payload.businessName}`,
    text: [
      `Hi ${payload.customerName},`,
      "",
      `${payload.businessName} has suggested another time for your request.`,
      "",
      `Service: ${payload.serviceName}`,
      `Originally requested: ${whenLabel(payload.preferredDate, payload.preferredTime)}`,
      `Suggested: ${whenLabel(payload.suggestedDate, payload.suggestedTime)} (${payload.timezone})`,
      "",
      "Please reply to the business if this works for you.",
      "",
      "Kind regards,",
      payload.businessName,
    ].join("\n"),
  });
}

export async function sendBookingCancelledEmail(
  payload: BasePayload,
): Promise<boolean> {
  if (
    await wasEmailAlreadySent({
      emailType: "booking.cancelled",
      bookingId: payload.bookingId,
      recipientEmail: payload.customerEmail,
    })
  ) {
    return true;
  }

  return deliverOrOutbox({
    payload,
    emailType: "booking.cancelled",
    subject: `Booking cancelled — ${payload.businessName}`,
    text: [
      `Hi ${payload.customerName},`,
      "",
      `Your booking with ${payload.businessName} has been cancelled.`,
      "",
      `Service: ${payload.serviceName}`,
      `Was scheduled: ${whenLabel(payload.preferredDate, payload.preferredTime)}`,
      "",
      "If you still need an appointment, please submit a new request.",
      "",
      "Kind regards,",
      payload.businessName,
    ].join("\n"),
  });
}
