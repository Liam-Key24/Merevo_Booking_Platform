"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import {
  GENERIC_AUTH_ERROR,
  validateLoginCredentials,
} from "@/lib/auth/login-validation";
import { resolvePostLoginPath } from "@/lib/auth/safe-redirect";
import { clearActiveBusinessCookie } from "@/lib/auth/active-business";
import { assertWithinRateLimit } from "@/lib/booking/rate-limit";
import {
  buildLoginEmailRateLimitKey,
  buildLoginIpRateLimitKey,
  getRateLimitHmacSecret,
  resolveRateLimitIp,
} from "@/lib/booking/rate-limit-keys";
import { getTrustedClientIp } from "@/lib/server/client-ip";

export type AuthActionState = {
  error: string | null;
  field?: "email" | "password" | "form" | null;
};

export async function signIn(
  _prev: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const validation = validateLoginCredentials(
    formData.get("email"),
    formData.get("password"),
  );

  if (!validation.ok) {
    return { error: validation.error, field: validation.field };
  }

  const next = resolvePostLoginPath(formData.get("next"));

  const headerStore = await headers();
  const { ip } = getTrustedClientIp(headerStore);
  const rateLimitIp = resolveRateLimitIp(ip);

  if (!rateLimitIp || !getRateLimitHmacSecret()) {
    return { error: GENERIC_AUTH_ERROR, field: "form" };
  }

  const ipRate = await assertWithinRateLimit({
    key: buildLoginIpRateLimitKey(rateLimitIp),
    limit: 20,
    windowMs: 15 * 60 * 1000,
  });
  if (!ipRate.ok) {
    return { error: GENERIC_AUTH_ERROR, field: "form" };
  }

  const emailRate = await assertWithinRateLimit({
    key: buildLoginEmailRateLimitKey(validation.email),
    limit: 10,
    windowMs: 15 * 60 * 1000,
  });
  if (!emailRate.ok) {
    return { error: GENERIC_AUTH_ERROR, field: "form" };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: validation.email,
    password: validation.password,
  });

  if (error) {
    return { error: GENERIC_AUTH_ERROR, field: "form" };
  }

  redirect(next);
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  await clearActiveBusinessCookie();
  redirect("/login");
}
