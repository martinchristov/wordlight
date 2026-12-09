// Shared shapes between the API routes and the client.

/** Fast first answer, shown in the sheet's peek state. */
export interface Brief {
  /** Dictionary form, e.g. "llegar" for "llegué", "darse cuenta (de)" for "darme cuenta". */
  lemma: string;
  /** Part of speech, written in the learner's language. */
  partOfSpeech: string;
  /** IPA without slashes; empty when unsure. */
  pronunciation: string;
  /** Short translation that fits this context. */
  translation: string;
  /** One sentence: what it means here (tense/person for verbs). */
  gloss: string;
}

/** Slower, richer answer, shown when the sheet is pulled up. */
export interface Detail {
  senses: { meaning: string; note: string }[];
  examples: { text: string; translation: string }[];
  forms: string[];
  usageNote: string;
  related: { term: string; translation: string }[];
}

export type Source = "ai" | "mock" | "cache";

export interface ApiOk<T> {
  data: T;
  source: Source;
}

export interface ApiError {
  error: string;
}

export interface LookupRequest {
  mode: "brief" | "detail";
  term: string;
  sentence: string;
  study: string;
  native: string;
}

export interface SentenceRequest {
  sentence: string;
  study: string;
  native: string;
}

export interface PhrasesRequest {
  text: string;
  study: string;
}

export interface PhraseList {
  /** Multi-word expressions copied exactly as they appear in the text. */
  phrases: string[];
}
