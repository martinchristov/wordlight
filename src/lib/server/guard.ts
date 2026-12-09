import "server-only";
import { isSupportedLanguage } from "@/lib/languages";
import { supabaseEnabled } from "@/lib/supabase/config";
import { currentUserId, supabaseAdmin } from "@/lib/supabase/server";

// ---- Cache for AI answers -------------------------------------------------------
// Two layers: a small in-memory LRU per server instance, and the shared
// `lookup_cache` table in Supabase (when SUPABASE_SECRET_KEY is set), so an answer
// is paid for once across all instances and users.

const MAX_ENTRIES = 2000;
const memory = new Map<string, unknown>();

function memGet<T>(key: string): T | undefined {
  if (!memory.has(key)) return undefined;
  const v = memory.get(key) as T;
  memory.delete(key);
  memory.set(key, v); // mark as recently used
  return v;
}

function memSet(key: string, value: unknown) {
  memory.set(key, value);
  if (memory.size > MAX_ENTRIES) {
    const oldest = memory.keys().next().value;
    if (oldest !== undefined) memory.delete(oldest);
  }
}

export async function cacheGet<T>(key: string): Promise<T | undefined> {
  const hit = memGet<T>(key);
  if (hit !== undefined) return hit;
  const db = supabaseAdmin();
  if (!db) return undefined;
  const { data, error } = await db.from("lookup_cache").select("data").eq("key", key).maybeSingle();
  if (error) {
    console.warn("[wordlight] cache read failed:", error.message);
    return undefined;
  }
  if (!data) return undefined;
  memSet(key, data.data);
  return data.data as T;
}

export async function cacheSet(key: string, value: unknown): Promise<void> {
  memSet(key, value);
  const db = supabaseAdmin();
  if (!db) return;
  const { error } = await db.from("lookup_cache").upsert({ key, data: value });
  if (error) console.warn("[wordlight] cache write failed:", error.message);
}

// ---- Session check ------------------------------------------------------------------
// With Supabase configured, the AI routes only answer requests from a session
// (guest sessions count), so the OpenAI key can't be used by anyone with the URL.

export async function requireSession(): Promise<Response | null> {
  if (!supabaseEnabled) return null;
  const userId = await currentUserId();
  return userId ? null : Response.json({ error: "Session expired. Reload the page." }, { status: 401 });
}

// ---- Naive per-IP rate limit ---------------------------------------------------

const WINDOW_MS = 60_000;
const LIMIT = Number(process.env.RATE_LIMIT_PER_MINUTE || 60);
const hits = new Map<string, number[]>();

export function rateLimited(req: Request): boolean {
  const ip =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip") ||
    "local";
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  recent.push(now);
  hits.set(ip, recent);
  return recent.length > LIMIT;
}

// ---- Input validation ---------------------------------------------------------

export class BadRequest extends Error {}

export function str(v: unknown, field: string, max: number, min = 1): string {
  if (typeof v !== "string") throw new BadRequest(`${field} must be a string`);
  const s = v.trim();
  if (s.length < min) throw new BadRequest(`${field} is required`);
  if (s.length > max) throw new BadRequest(`${field} is too long (max ${max} characters)`);
  return s;
}

export function lang(v: unknown, field: string): string {
  if (!isSupportedLanguage(v)) throw new BadRequest(`${field} is not a supported language`);
  return v;
}

export async function readJson(req: Request): Promise<Record<string, unknown>> {
  try {
    const body = await req.json();
    if (body && typeof body === "object") return body as Record<string, unknown>;
  } catch {
    /* fall through */
  }
  throw new BadRequest("Body must be a JSON object");
}

export function errorResponse(err: unknown): Response {
  if (err instanceof BadRequest) return Response.json({ error: err.message }, { status: 400 });
  console.error("[wordlight] AI call failed:", err);
  return Response.json({ error: "The AI service could not answer. Try again." }, { status: 502 });
}

export function tooMany(): Response {
  return Response.json({ error: "Too many requests. Wait a minute and try again." }, { status: 429 });
}
