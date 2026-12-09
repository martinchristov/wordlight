// Client-side wrappers for the API routes, with an in-memory cache so
// re-tapping a word or re-opening the sheet costs nothing.

import type { ApiOk, Brief, Detail, LookupRequest, PhraseList, SentenceRequest, Source } from "./types";
import { norm } from "./tokenize";

const memo = new Map<string, Promise<ApiOk<unknown>>>();

async function post<T>(url: string, body: unknown, signal?: AbortSignal): Promise<ApiOk<T>> {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal,
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json.error || `Request failed (${res.status})`);
  return json as ApiOk<T>;
}

function cached<T>(key: string, run: () => Promise<ApiOk<T>>): Promise<ApiOk<T>> {
  const hit = memo.get(key);
  if (hit) return hit as Promise<ApiOk<T>>;
  const p = run().catch((err) => {
    memo.delete(key); // don't cache failures
    throw err;
  });
  memo.set(key, p);
  return p;
}

export function lookup(req: LookupRequest & { mode: "brief" }): Promise<ApiOk<Brief>>;
export function lookup(req: LookupRequest & { mode: "detail" }): Promise<ApiOk<Detail>>;
export function lookup(req: LookupRequest): Promise<ApiOk<Brief | Detail>> {
  const key = `${req.mode}|${req.study}|${req.native}|${norm(req.term)}|${norm(req.sentence)}`;
  return cached(key, () => post("/api/lookup", req));
}

export function translateSentence(req: SentenceRequest): Promise<ApiOk<{ translation: string }>> {
  const key = `sentence|${req.study}|${req.native}|${norm(req.sentence)}`;
  return cached(key, () => post("/api/sentence", req));
}

export function findPhrases(text: string, study: string): Promise<ApiOk<PhraseList>> {
  const key = `phrases|${study}|${norm(text)}`;
  return cached(key, () => post("/api/phrases", { text, study }));
}

export type { Source };
