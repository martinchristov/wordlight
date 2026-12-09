import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { createSupabaseServer } from "@/lib/supabase/server";

/**
 * Landing point for email links and Google sign-in.
 * - OAuth / PKCE links arrive with ?code=…
 * - Email confirmation links can arrive with ?token_hash=…&type=…
 * Errors (e.g. a Google account that already belongs to another user) arrive as
 * ?error=…&error_code=… and are passed on to the home screen.
 */
export async function GET(request: NextRequest) {
  const url = request.nextUrl;
  const next = safeNext(url.searchParams.get("next"));
  const home = new URL(next, url.origin);

  const errorCode = url.searchParams.get("error_code") || url.searchParams.get("error");
  if (errorCode) {
    home.searchParams.set("auth_error", errorCode);
    return NextResponse.redirect(home);
  }

  const supabase = await createSupabaseServer();
  if (!supabase) return NextResponse.redirect(home);

  const code = url.searchParams.get("code");
  const tokenHash = url.searchParams.get("token_hash");
  const type = url.searchParams.get("type") as EmailOtpType | null;

  const { error } = code
    ? await supabase.auth.exchangeCodeForSession(code)
    : tokenHash && type
      ? await supabase.auth.verifyOtp({ token_hash: tokenHash, type })
      : { error: null };

  if (error) home.searchParams.set("auth_error", error.code ?? "sign_in_failed");
  else home.searchParams.set("signed_in", "1");
  return NextResponse.redirect(home);
}

/** Only allow same-site relative paths, never another origin. */
function safeNext(v: string | null): string {
  return v && v.startsWith("/") && !v.startsWith("//") ? v : "/";
}
