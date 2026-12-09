"use client";

import type { SupabaseClient } from "@supabase/supabase-js";
import type { NewText, SavedWord, Store, TextDoc, TextPatch, TextSummary } from "./types";
import { countWords, deriveTitle, slugify } from "./text-meta";

interface SharedRow {
  slug: string;
  title: string;
  body: string;
  study: string;
  native: string;
  word_count: number;
  own_id: string | null;
}

// Supabase store: talks to Postgres directly from the browser. Row-level security
// (supabase/migrations) guarantees each user only reads and writes their own rows.

const SUMMARY_COLS =
  "id, title, excerpt, study, native, word_count, created_at, last_opened_at, share_slug, shared_from";

interface TextRow {
  id: string;
  title: string;
  excerpt: string;
  study: string;
  native: string;
  word_count: number;
  created_at: string;
  last_opened_at: string;
  share_slug: string | null;
  shared_from: string | null;
  body?: string;
}

interface WordRow {
  term: string;
  term_norm: string;
  lemma: string;
  translation: string;
  sentence: string;
  study: string;
  native: string;
  text_id: string | null;
  created_at: string;
}

const toSummary = (r: TextRow): TextSummary => ({
  id: r.id,
  title: r.title,
  excerpt: r.excerpt,
  study: r.study,
  native: r.native,
  wordCount: r.word_count,
  createdAt: r.created_at,
  lastOpenedAt: r.last_opened_at,
  shareSlug: r.share_slug,
  sharedFrom: r.shared_from,
});

const toWord = (r: WordRow): SavedWord => ({
  key: `${r.study}|${r.term_norm}`,
  term: r.term,
  termNorm: r.term_norm,
  lemma: r.lemma,
  translation: r.translation,
  sentence: r.sentence,
  study: r.study,
  native: r.native,
  textId: r.text_id,
  createdAt: r.created_at,
});

function check<T>(res: { data: T; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message);
  return res.data;
}

export function supabaseStore(sb: SupabaseClient): Store {
  return {
    kind: "supabase",
    canShare: true,

    async listTexts() {
      const rows = check(
        await sb.from("texts").select(SUMMARY_COLS).order("last_opened_at", { ascending: false }).limit(200),
      );
      return (rows as TextRow[]).map(toSummary);
    },

    async getText(id) {
      const row = check(await sb.from("texts").select(`${SUMMARY_COLS}, body`).eq("id", id).maybeSingle());
      return row ? { ...toSummary(row as TextRow), body: (row as TextRow).body ?? "" } : null;
    },

    async createText({ body, study, native, title, sharedFrom }: NewText) {
      const row = check(
        await sb
          .from("texts")
          .insert({
            title: (title?.trim() || deriveTitle(body)).slice(0, 200),
            body,
            study,
            native,
            word_count: countWords(body),
            shared_from: sharedFrom ?? null,
          })
          .select(`${SUMMARY_COLS}, body`)
          .single(),
      ) as TextRow;
      return { ...toSummary(row), body: row.body ?? body } as TextDoc;
    },

    async updateText(id, patch: TextPatch) {
      // excerpt is a generated column, so only body and word_count need setting.
      const row: Record<string, unknown> = { ...patch };
      if (patch.body !== undefined) row.word_count = countWords(patch.body);
      check(await sb.from("texts").update(row).eq("id", id));
    },

    async touchText(id) {
      check(await sb.from("texts").update({ last_opened_at: new Date().toISOString() }).eq("id", id));
    },

    async deleteText(id) {
      check(await sb.from("texts").delete().eq("id", id));
    },

    async shareText(id, title) {
      const slug = check(await sb.rpc("share_text", { p_text_id: id, p_base: slugify(title) }));
      return slug as string;
    },

    async unshareText(id) {
      check(await sb.from("texts").update({ share_slug: null, shared_at: null }).eq("id", id));
    },

    async getShared(slug) {
      const rows = check(await sb.rpc("get_shared_text", { p_slug: slug }));
      const r = (rows as SharedRow[] | null)?.[0];
      return r
        ? {
            slug: r.slug,
            title: r.title,
            body: r.body,
            study: r.study,
            native: r.native,
            wordCount: r.word_count,
            ownId: r.own_id,
          }
        : null;
    },

    async findCopy(slug) {
      const row = check(
        await sb.from("texts").select("id").eq("shared_from", slug).limit(1).maybeSingle(),
      ) as { id: string } | null;
      return row?.id ?? null;
    },

    async listSaved() {
      const rows = check(
        await sb
          .from("saved_words")
          .select("term, term_norm, lemma, translation, sentence, study, native, text_id, created_at")
          .order("created_at", { ascending: false })
          .limit(5000),
      );
      return (rows as WordRow[]).map(toWord);
    },

    async saveWord(w) {
      const row = check(
        await sb
          .from("saved_words")
          .upsert(
            {
              term: w.term,
              term_norm: w.termNorm,
              lemma: w.lemma,
              translation: w.translation,
              sentence: w.sentence.slice(0, 800),
              study: w.study,
              native: w.native,
              text_id: w.textId,
            },
            { onConflict: "user_id,study,term_norm" },
          )
          .select("term, term_norm, lemma, translation, sentence, study, native, text_id, created_at")
          .single(),
      );
      return toWord(row as WordRow);
    },

    async unsaveWord(key) {
      const [study, ...rest] = key.split("|");
      check(await sb.from("saved_words").delete().eq("study", study).eq("term_norm", rest.join("|")));
    },
  };
}
