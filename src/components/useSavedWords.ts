"use client";

import { useCallback, useEffect, useState } from "react";

export interface SavedWord {
  term: string;
  lemma: string;
  translation: string;
  study: string;
  native: string;
  savedAt: number;
}

const KEY = "wordlight.saved.v1";

/** Saved words kept in localStorage for now; move to the database in phase 2. */
export function useSavedWords() {
  const [words, setWords] = useState<Record<string, SavedWord>>({});

  useEffect(() => {
    try {
      const raw = localStorage.getItem(KEY);
      // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time hydration from storage
      if (raw) setWords(JSON.parse(raw));
    } catch {
      /* storage unavailable or corrupt: start empty */
    }
  }, []);

  const persist = (next: Record<string, SavedWord>) => {
    try {
      localStorage.setItem(KEY, JSON.stringify(next));
    } catch {
      /* ignore quota/private-mode errors */
    }
    return next;
  };

  const toggle = useCallback((key: string, word: Omit<SavedWord, "savedAt">) => {
    setWords((prev) => {
      const next = { ...prev };
      if (next[key]) delete next[key];
      else next[key] = { ...word, savedAt: Date.now() };
      return persist(next);
    });
  }, []);

  return { words, toggle };
}
