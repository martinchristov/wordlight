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
    const detail = url.searchParams.get("error_description");
    console.warn("[wordlight] sign-in returned an error:", errorCode, detail);
    home.searchParams.set("auth_error", errorCode);
    if (detail) home.searchParams.set("auth_detail", detail.slice(0, 300));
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

  if (error) {
    console.warn("[wordlight] could not complete sign-in:", error.code, error.message);
    home.searchParams.set("auth_error", error.code ?? "sign_in_failed");
    home.searchParams.set("auth_detail", error.message.slice(0, 300));
  } else if (!code && !tokenHash) {
    home.searchParams.set("auth_error", "no_code");
    home.searchParams.set("auth_detail", "The sign-in provider sent no code back.");
  } else home.searchParams.set("signed_in", "1");
  return NextResponse.redirect(home);
}

/** Only allow same-site relative paths, never another origin. */
function safeNext(v: string | null): string {
  return v && v.startsWith("/") && !v.startsWith("//") ? v : "/";
}
