"use client";

import type { NewText, SavedWord, Store, TextDoc, TextPatch, TextSummary } from "./types";
import { countWords, deriveTitle } from "./text-meta";

// Local mode: everything in localStorage. Used when Supabase isn't configured
// (or a guest session can't be created), so the app still works offline/dev.

const TEXTS = "wordlight.texts.v1";
const SAVED = "wordlight.saved.v2";

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function write(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* quota or private mode */
  }
}

const summary = (t: TextDoc): TextSummary => ({
  id: t.id,
  title: t.title,
  excerpt: t.excerpt,
  study: t.study,
  native: t.native,
  wordCount: t.wordCount,
  createdAt: t.createdAt,
  lastOpenedAt: t.lastOpenedAt,
  shareSlug: t.shareSlug ?? null,
  sharedFrom: t.sharedFrom ?? null,
});

export const localStore: Store = {
  kind: "local",
  canShare: false,

  async listTexts() {
    return read<TextDoc[]>(TEXTS, [])
      .map(summary)
      .sort((a, b) => b.lastOpenedAt.localeCompare(a.lastOpenedAt));
  },

  async getText(id) {
    return read<TextDoc[]>(TEXTS, []).find((t) => t.id === id) ?? null;
  },

  async createText({ body, study, native, title, sharedFrom }: NewText) {
    const now = new Date().toISOString();
    const doc: TextDoc = {
      id: crypto.randomUUID(),
      title: title?.trim() || deriveTitle(body),
      body,
      excerpt: body.slice(0, 280),
      study,
      native,
      wordCount: countWords(body),
      createdAt: now,
      lastOpenedAt: now,
      shareSlug: null,
      sharedFrom: sharedFrom ?? null,
    };
    write(TEXTS, [doc, ...read<TextDoc[]>(TEXTS, [])]);
    return doc;
  },

  async updateText(id, patch: TextPatch) {
    const extra =
      patch.body !== undefined ? { excerpt: patch.body.slice(0, 280), wordCount: countWords(patch.body) } : {};
    write(
      TEXTS,
      read<TextDoc[]>(TEXTS, []).map((t) => (t.id === id ? { ...t, ...patch, ...extra } : t)),
    );
  },

  async touchText(id) {
    const now = new Date().toISOString();
    write(
      TEXTS,
      read<TextDoc[]>(TEXTS, []).map((t) => (t.id === id ? { ...t, lastOpenedAt: now } : t)),
    );
  },

  async deleteText(id) {
    write(
      TEXTS,
      read<TextDoc[]>(TEXTS, []).filter((t) => t.id !== id),
    );
    write(
      SAVED,
      read<SavedWord[]>(SAVED, []).map((w) => (w.textId === id ? { ...w, textId: null } : w)),
    );
  },

  async shareText() {
    throw new Error("Sharing needs an account.");
  },

  async unshareText() {},

  async getShared() {
    return null;
  },

  async findCopy(slug) {
    return read<TextDoc[]>(TEXTS, []).find((t) => t.sharedFrom === slug)?.id ?? null;
  },

  async listSaved() {
    return read<SavedWord[]>(SAVED, []);
  },

  async saveWord(w) {
    const saved: SavedWord = { ...w, key: `${w.study}|${w.termNorm}`, createdAt: new Date().toISOString() };
    write(SAVED, [saved, ...read<SavedWord[]>(SAVED, []).filter((x) => x.key !== saved.key)]);
    return saved;
  },

  async unsaveWord(key) {
    write(
      SAVED,
      read<SavedWord[]>(SAVED, []).filter((w) => w.key !== key),
    );
  },
};
