/** Strip CR/LF/NUL and other controls that enable header or ICS injection. */
export function stripControlChars(value: string): string {
  return value.replace(/[\0\r\n\u2028\u2029]/g, " ").replace(/\s+/g, " ").trim();
}

/** Safe single-line value for email Subject / header-like fields. */
export function sanitizeEmailHeaderValue(value: string, maxLen = 120): string {
  return stripControlChars(value).slice(0, maxLen);
}

/** Strict notification/contact email — no query-string mailto tricks. */
const STRICT_EMAIL_RE = /^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i;

export function isStrictEmail(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > 254) return false;
  if (/[?&#\s,]/.test(trimmed)) return false;
  return STRICT_EMAIL_RE.test(trimmed);
}
