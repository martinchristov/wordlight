// Public Supabase settings. Next.js inlines NEXT_PUBLIC_* at build time, so these
// must be referenced literally. The Vercel ↔ Supabase integration sets the
// *_ANON_KEY name; newer projects call the same key "publishable".

export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
export const SUPABASE_KEY =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "";

/** Without Supabase settings the app runs in local mode (browser storage, no login). */
export const supabaseEnabled = Boolean(SUPABASE_URL && SUPABASE_KEY);
