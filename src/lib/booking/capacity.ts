/** Pure helpers for slot alignment and day caps (BUG-01 / BUG-05). */

export function normalizeTimeToHhMm(time: string): string {
  const trimmed = time.trim();
  if (/^\d{2}:\d{2}:\d{2}$/.test(trimmed)) return trimmed.slice(0, 5);
  return trimmed;
}

export function isAlignedToSlotMinutes(
  time: string,
  slotMinutes: number,
): boolean {
  const hhmm = normalizeTimeToHhMm(time);
  if (!/^\d{2}:\d{2}$/.test(hhmm)) return false;
  const step = [15, 30, 60].includes(slotMinutes) ? slotMinutes : 15;
  const [h, m] = hhmm.split(":").map(Number);
  const total = h * 60 + m;
  return total % step === 0;
}

export type OccupyingStatus = "pending" | "suggested" | "confirmed";

export function statusesCountingTowardCapacity(): OccupyingStatus[] {
  return ["pending", "suggested", "confirmed"];
}

export function wouldExceedDailyCap(params: {
  maxBookingsPerDay: number | null | undefined;
  existingCount: number;
  additional?: number;
}): boolean {
  const max = params.maxBookingsPerDay;
  if (max == null || max <= 0) return false;
  return params.existingCount + (params.additional ?? 1) > max;
}
