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
}

export interface TextDoc extends TextSummary {
  body: string;
}

export interface NewText {
  body: string;
  study: string;
  native: string;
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
  listSaved(): Promise<SavedWord[]>;
  saveWord(w: Omit<SavedWord, "key" | "createdAt">): Promise<SavedWord>;
  unsaveWord(key: string): Promise<void>;
}

export const MAX_TEXT_CHARS = 50000;
