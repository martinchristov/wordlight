import "server-only";
import { isSupportedLanguage } from "@/lib/languages";

// ---- Tiny in-memory LRU cache -------------------------------------------------
// Per server instance only. Swap for Redis/Upstash or a DB table when deployed
// on more than one instance; the get/set shape stays the same.

const MAX_ENTRIES = 5000;
const store = new Map<string, unknown>();

export function cacheGet<T>(key: string): T | undefined {
  if (!store.has(key)) return undefined;
  const v = store.get(key) as T;
  store.delete(key);
  store.set(key, v); // mark as recently used
  return v;
}

export function cacheSet(key: string, value: unknown): void {
  store.set(key, value);
  if (store.size > MAX_ENTRIES) {
    const oldest = store.keys().next().value;
    if (oldest !== undefined) store.delete(oldest);
  }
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
