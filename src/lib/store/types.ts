/** A text in the user's library (home-screen tile). */
export interface TextSummary {
  id: string;
  title: string;
  excerpt: string;
  study: string;
  native: string;
  wordCount: number;
  createdAt: string;
  lastOpenedAt: string;
  /** Set when the text has a public link (/s/<slug>). */
  shareSlug: string | null;
  /** On a saved copy of someone's shared text: the slug it came from. */
  sharedFrom: string | null;
}

export interface TextDoc extends TextSummary {
  body: string;
}

export interface NewText {
  body: string;
  study: string;
  native: string;
  /** Defaults to the first sentence of the body. */
  title?: string;
  sharedFrom?: string;
}

/** What a link recipient sees: no owner details. */
export interface SharedText {
  slug: string;
  title: string;
  body: string;
  study: string;
  native: string;
  wordCount: number;
  /** Set only when the viewer owns the text. */
  ownId: string | null;
}

export type TextPatch = Partial<Pick<TextDoc, "study" | "native" | "title" | "body">>;

export interface SavedWord {
  /** `${study}|${termNorm}`: one saved entry per term and language. */
  key: string;
  term: string;
  termNorm: string;
  lemma: string;
  translation: string;
  sentence: string;
  study: string;
  native: string;
  textId: string | null;
  createdAt: string;
}

/**
 * Where texts and saved words live. Two implementations with the same shape:
 * Supabase (signed-in or guest session) and the browser (local mode).
 */
export interface Store {
  readonly kind: "supabase" | "local";
  listTexts(): Promise<TextSummary[]>;
  getText(id: string): Promise<TextDoc | null>;
  createText(t: NewText): Promise<TextDoc>;
  /** Changing `body` also refreshes the excerpt and word count. */
  updateText(id: string, patch: TextPatch): Promise<void>;
  touchText(id: string): Promise<void>;
  deleteText(id: string): Promise<void>;
  /** Give a text a public link (or return its existing slug). */
  shareText(id: string, title: string): Promise<string>;
  /** Remove the public link; the old URL stops working. */
  unshareText(id: string): Promise<void>;
  getShared(slug: string): Promise<SharedText | null>;
  /** Id of my saved copy of a shared text, if I have one. */
  findCopy(slug: string): Promise<string | null>;
  readonly canShare: boolean;
  listSaved(): Promise<SavedWord[]>;
  saveWord(w: Omit<SavedWord, "key" | "createdAt">): Promise<SavedWord>;
  unsaveWord(key: string): Promise<void>;
}

export const MAX_TEXT_CHARS = 50000;
