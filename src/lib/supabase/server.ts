import "server-only";
import { createServerClient } from "@supabase/ssr";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { SUPABASE_KEY, SUPABASE_URL, supabaseEnabled } from "./config";

/** Request-scoped client that acts as the signed-in user (RLS applies). */
export async function createSupabaseServer(): Promise<SupabaseClient | null> {
  if (!supabaseEnabled) return null;
  const store = await cookies();
  return createServerClient(SUPABASE_URL, SUPABASE_KEY, {
    cookies: {
      getAll: () => store.getAll(),
      setAll: (list) => {
        try {
          list.forEach(({ name, value, options }) => store.set(name, value, options));
        } catch {
          // Called from a Server Component: the proxy refreshes cookies instead.
        }
      },
    },
  });
}

/**
 * Verified id of the current user (anonymous users included), or null.
 * getClaims() checks the JWT signature, unlike getSession().
 */
export async function currentUserId(): Promise<string | null> {
  const sb = await createSupabaseServer();
  if (!sb) return null;
  const { data, error } = await sb.auth.getClaims();
  if (error || !data?.claims?.sub) return null;
  return data.claims.sub;
}

let admin: SupabaseClient | null | undefined;

/**
 * Server-only client with the secret (service-role) key. Bypasses RLS, so use it
 * only for shared server data such as the AI lookup cache. Null when not configured.
 */
export function supabaseAdmin(): SupabaseClient | null {
  if (admin !== undefined) return admin;
  const secret = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  admin =
    supabaseEnabled && secret
      ? createClient(SUPABASE_URL, secret, { auth: { persistSession: false, autoRefreshToken: false } })
      : null;
  return admin;
}
