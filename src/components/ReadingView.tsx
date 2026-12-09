"use client";

import { memo } from "react";
import { isWord, norm, type Paragraph, type Range } from "@/lib/tokenize";
import s from "./reader.module.css";

interface Props {
  paras: Paragraph[];
  sel: Range | null;
  study: string;
  savedTerms: Set<string>;
  withSheet: boolean;
  phrasesLoading: boolean;
  onPick: (p: number, i: number) => void;
}

function ReadingView({ paras, sel, study, savedTerms, withSheet, phrasesLoading, onPick }: Props) {
  return (
    <div className={`${s.reading} ${withSheet ? s.withSheet : ""}`}>
      {phrasesLoading && <p className={s.phraseLoading}>Finding expressions in your text…</p>}
      {paras.map((toks, pi) => (
        <p key={pi} className={s.para} lang={study} dir="auto">
          {toks.map((t, i) => {
            const on = !!sel && sel.p === pi && i >= sel.a && i <= sel.b;
            if (!isWord(t)) {
              return (
                <span key={i} className={`${s.gap} ${on ? s.gapOn : ""}`}>
                  {t}
                </span>
              );
            }
            return (
              <button
                key={i}
                type="button"
                className={`${s.word} ${savedTerms.has(norm(t)) ? s.saved : ""}`}
                aria-pressed={on}
                onClick={() => onPick(pi, i)}
              >
                {t}
              </button>
            );
          })}
        </p>
      ))}
    </div>
  );
}

export default memo(ReadingView);
