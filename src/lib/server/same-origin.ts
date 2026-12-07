/**
 * Reject cross-site cookie-authenticated requests (CSRF hardening for state-changing
 * or sensitive downloads). Prefer Sec-Fetch-Site when present; otherwise compare Origin.
 */
export function isSameOriginRequest(
  request: Request,
  expectedOrigin: string,
): boolean {
  const secFetchSite = request.headers.get("sec-fetch-site");
  if (secFetchSite) {
    return secFetchSite === "same-origin" || secFetchSite === "none";
  }

  const origin = request.headers.get("origin");
  if (origin) {
    return origin === expectedOrigin;
  }

  const referer = request.headers.get("referer");
  if (referer) {
    try {
      return new URL(referer).origin === expectedOrigin;
    } catch {
      return false;
    }
  }

  // No browser CSRF signals (e.g. non-browser tooling) — refuse for sensitive exports.
  return false;
}
