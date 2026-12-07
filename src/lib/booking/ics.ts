type BuildIcsInput = {
  uid: string;
  title: string;
  description: string;
  location?: string;
  startDate: string; // YYYY-MM-DD
  startTime: string; // HH:MM or HH:MM:SS
  durationMinutes: number;
  timezone: string;
  organizerName: string;
  organizerEmail: string;
  attendeeName: string;
  attendeeEmail: string;
};

function pad(n: number): string {
  return String(n).padStart(2, "0");
}

function toLocalStamp(date: string, time: string): string {
  const t = time.length === 5 ? `${time}:00` : time;
  const [y, m, d] = date.split("-");
  const [hh, mm, ss] = t.split(":");
  return `${y}${m}${d}T${hh}${mm}${ss ?? "00"}`;
}

/**
 * Add duration as wall-clock minutes in the event's local civil time.
 * Avoids treating TZID local stamps as UTC (which skews DTEND around DST).
 */
function addMinutes(
  date: string,
  time: string,
  minutes: number,
): { date: string; time: string } {
  const t = time.length === 5 ? `${time}:00` : time;
  const [y, m, d] = date.split("-").map(Number);
  const [hh, mm, ss] = t.split(":").map(Number);
  const startSeconds = (hh ?? 0) * 3600 + (mm ?? 0) * 60 + (ss || 0);
  let totalSeconds = startSeconds + minutes * 60;
  let dayOffset = Math.floor(totalSeconds / 86_400);
  totalSeconds -= dayOffset * 86_400;
  if (totalSeconds < 0) {
    totalSeconds += 86_400;
    dayOffset -= 1;
  }
  const endH = Math.floor(totalSeconds / 3600);
  const endM = Math.floor((totalSeconds % 3600) / 60);
  const endS = totalSeconds % 60;
  const endDate = new Date(Date.UTC(y, (m ?? 1) - 1, d ?? 1));
  endDate.setUTCDate(endDate.getUTCDate() + dayOffset);
  return {
    date: `${endDate.getUTCFullYear()}-${pad(endDate.getUTCMonth() + 1)}-${pad(endDate.getUTCDate())}`,
    time: `${pad(endH)}:${pad(endM)}:${pad(endS)}`,
  };
}

function utcStamp(date = new Date()): string {
  return (
    date.getUTCFullYear().toString() +
    pad(date.getUTCMonth() + 1) +
    pad(date.getUTCDate()) +
    "T" +
    pad(date.getUTCHours()) +
    pad(date.getUTCMinutes()) +
    pad(date.getUTCSeconds()) +
    "Z"
  );
}

function escapeText(value: string): string {
  return value
    .replace(/[\0\r\n\u2028\u2029]/g, " ")
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\n/g, "\\n");
}

function sanitizeMailto(email: string): string {
  return email.replace(/[\0\r\n\s?&#,]/g, "").slice(0, 254);
}

/** Build a METHOD:REQUEST .ics calendar invitation. */
export function buildBookingIcs(input: BuildIcsInput): string {
  const end = addMinutes(
    input.startDate,
    input.startTime,
    input.durationMinutes,
  );
  const dtStart = toLocalStamp(input.startDate, input.startTime);
  const dtEnd = toLocalStamp(end.date, end.time);
  const tzid = input.timezone || "Europe/London";

  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Merevo//Booking Platform//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:REQUEST",
    "BEGIN:VEVENT",
    `UID:${input.uid}`,
    `DTSTAMP:${utcStamp()}`,
    `DTSTART;TZID=${tzid}:${dtStart}`,
    `DTEND;TZID=${tzid}:${dtEnd}`,
    `SUMMARY:${escapeText(input.title)}`,
    `DESCRIPTION:${escapeText(input.description)}`,
    input.location ? `LOCATION:${escapeText(input.location)}` : null,
    `ORGANIZER;CN=${escapeText(input.organizerName)}:mailto:${sanitizeMailto(input.organizerEmail)}`,
    `ATTENDEE;CN=${escapeText(input.attendeeName)};RSVP=TRUE:mailto:${sanitizeMailto(input.attendeeEmail)}`,
    "STATUS:CONFIRMED",
    "SEQUENCE:0",
    "END:VEVENT",
    "END:VCALENDAR",
  ].filter(Boolean);

  return `${lines.join("\r\n")}\r\n`;
}
