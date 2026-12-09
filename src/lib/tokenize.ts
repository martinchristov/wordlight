// Splits text into paragraphs of tokens: words, whitespace runs and punctuation runs.
// Word tokens are the tappable units in the reading view.

const TOKEN_RE =
  /[\p{L}\p{M}\d'’]+(?:-[\p{L}\p{M}\d'’]+)*|\s+|[^\s\p{L}\p{M}\d]+/gu;
const WORDLIKE_RE = /[\p{L}\p{M}\d]/u;
const SENTENCE_END_RE = /[.!?…؟。！？]/;

export type Paragraph = string[];

export function tokenizeParagraphs(text: string): Paragraph[] {
  return text
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => p.match(TOKEN_RE) ?? []);
}

export function isWord(token: string): boolean {
  return WORDLIKE_RE.test(token);
}

/** Lowercase, strip punctuation, collapse whitespace: used for matching and cache keys. */
export function norm(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFC")
    .replace(/[^\p{L}\p{M}\d\s'’]/gu, "")
    .replace(/\s+/g, " ")
    .trim();
}

export interface Range {
  /** Paragraph index. */
  p: number;
  /** First and last token index (inclusive). */
  a: number;
  b: number;
}

export function rangeText(paras: Paragraph[], r: Range): string {
  return paras[r.p].slice(r.a, r.b + 1).join("");
}

export function wordCountIn(paras: Paragraph[], r: Range): number {
  let n = 0;
  for (let i = r.a; i <= r.b; i++) if (isWord(paras[r.p][i])) n++;
  return n;
}

/** Nearest word token before/after the range inside the same sentence, or -1. */
export function neighbourWord(toks: Paragraph, r: Range, dir: -1 | 1): number {
  for (let i = dir < 0 ? r.a - 1 : r.b + 1; i >= 0 && i < toks.length; i += dir) {
    if (SENTENCE_END_RE.test(toks[i])) return -1;
    if (isWord(toks[i])) return i;
  }
  return -1;
}

export interface SentenceContext {
  before: string;
  term: string;
  after: string;
  sentence: string;
}

export function sentenceAround(toks: Paragraph, r: Range): SentenceContext {
  let s = r.a;
  let e = r.b;
  while (s > 0 && !SENTENCE_END_RE.test(toks[s - 1])) s--;
  while (e < toks.length - 1 && !SENTENCE_END_RE.test(toks[e])) e++;
  const before = toks.slice(s, r.a).join("").replace(/^\s+/, "");
  const term = toks.slice(r.a, r.b + 1).join("");
  const after = toks.slice(r.b + 1, e + 1).join("").replace(/\s+$/, "");
  return { before, term, after, sentence: (before + term + after).trim() };
}

export interface PhraseSpan {
  a: number;
  b: number;
  label: string;
}

/**
 * Finds every occurrence of each phrase (matched word-by-word, ignoring case and
 * punctuation) and returns spans per paragraph.
 */
export function locatePhrases(paras: Paragraph[], phrases: string[]): PhraseSpan[][] {
  const wanted = phrases
    .map((ph) => norm(ph).split(" ").filter(Boolean))
    .filter((w) => w.length > 1);
  return paras.map((toks) => {
    const words: { i: number; n: string }[] = [];
    toks.forEach((t, i) => {
      if (isWord(t)) words.push({ i, n: norm(t) });
    });
    const spans: PhraseSpan[] = [];
    for (const ph of wanted) {
      for (let s = 0; s + ph.length <= words.length; s++) {
        let ok = true;
        for (let q = 0; q < ph.length; q++) {
          if (words[s + q].n !== ph[q]) {
            ok = false;
            break;
          }
        }
        if (ok) {
          const a = words[s].i;
          const b = words[s + ph.length - 1].i;
          spans.push({ a, b, label: toks.slice(a, b + 1).join("") });
        }
      }
    }
    return spans;
  });
}

/** The longest known phrase covering token i, if any. */
export function phraseCovering(spans: PhraseSpan[] | undefined, i: number): PhraseSpan | null {
  if (!spans) return null;
  let best: PhraseSpan | null = null;
  for (const sp of spans) {
    if (i >= sp.a && i <= sp.b && (!best || sp.b - sp.a > best.b - best.a)) best = sp;
  }
  return best;
}
