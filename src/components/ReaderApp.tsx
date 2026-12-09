"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import { findPhrases, lookup, translateSentence } from "@/lib/api";
import { getLanguage, languageName } from "@/lib/languages";
import { SAMPLE_TEXT } from "@/lib/sample";
import {
  isWord,
  locatePhrases,
  neighbourWord,
  norm,
  phraseCovering,
  rangeText,
  sentenceAround,
  tokenizeParagraphs,
  wordCountIn,
  type PhraseSpan,
  type Range,
} from "@/lib/tokenize";
import type { Brief, Detail, Source } from "@/lib/types";
import Header from "./Header";
import InputScreen from "./InputScreen";
import ReadingView from "./ReadingView";
import WordSheet, { type SheetMode } from "./WordSheet";
import { useSavedWords } from "./useSavedWords";
import { ArrowRight, Bookmark, ChevronLeft, ChevronRight, Close, Speaker } from "./icons";
import s from "./reader.module.css";

type Load<T> =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "ok"; data: T; source: Source }
  | { status: "error"; error: string };

/** Selection plus the word that was tapped first, for "Reset". */
type Selection = Range & { o: number };

export default function ReaderApp() {
  const [screen, setScreen] = useState<"input" | "read">("input");
  const [text, setText] = useState("");
  const [readText, setReadText] = useState("");
  const [study, setStudy] = useState("es");
  const [native, setNative] = useState("en");

  const [sel, setSel] = useState<Selection | null>(null);
  const [sheet, setSheet] = useState<SheetMode>("closed");
  const [brief, setBrief] = useState<Load<Brief>>({ status: "idle" });
  const [detail, setDetail] = useState<Load<Detail>>({ status: "idle" });
  const [sentTr, setSentTr] = useState<Load<string> & { open?: boolean }>({ status: "idle" });

  const [phraseSpans, setPhraseSpans] = useState<PhraseSpan[][]>([]);
  const [phrasesLoading, setPhrasesLoading] = useState(false);
  const [toast, setToast] = useState("");
  const toastTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const reqId = useRef(0);

  const { words: saved, toggle: toggleSaved } = useSavedWords();
  const paras = useMemo(() => tokenizeParagraphs(readText), [readText]);
  const wordCount = useMemo(() => paras.flat().filter(isWord).length, [paras]);

  const savedTerms = useMemo(() => {
    const set = new Set<string>();
    for (const w of Object.values(saved)) if (w.study === study) set.add(norm(w.term));
    return set;
  }, [saved, study]);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(""), 3200);
  }, []);

  // ---- Data loading ---------------------------------------------------------------

  const load = useCallback(
    (r: Selection, studyCode: string, nativeCode: string) => {
      const id = ++reqId.current;
      const term = rangeText(paras, r).trim();
      const { sentence } = sentenceAround(paras[r.p], r);
      const base = { term, sentence, study: studyCode, native: nativeCode };
      setBrief({ status: "loading" });
      setDetail({ status: "loading" });
      setSentTr({ status: "idle" });

      const fail = (err: unknown) => (err instanceof Error ? err.message : "Something went wrong.");
      // Both requests start together: the fast model answers the peek card first,
      // the detail entry is usually ready by the time the sheet is pulled up.
      lookup({ ...base, mode: "brief" })
        .then((res) => id === reqId.current && setBrief({ status: "ok", data: res.data, source: res.source }))
        .catch((err) => id === reqId.current && setBrief({ status: "error", error: fail(err) }));
      lookup({ ...base, mode: "detail" })
        .then((res) => id === reqId.current && setDetail({ status: "ok", data: res.data, source: res.source }))
        .catch((err) => id === reqId.current && setDetail({ status: "error", error: fail(err) }));
    },
    [paras],
  );

  const select = useCallback(
    (r: Selection) => {
      setSel(r);
      setSheet((m) => (m === "full" ? "full" : "peek"));
      load(r, study, native);
    },
    [load, study, native],
  );

  const pick = useCallback((p: number, i: number) => select({ p, a: i, b: i, o: i }), [select]);

  function changeLanguages(nextStudy: string, nextNative: string) {
    setStudy(nextStudy);
    setNative(nextNative);
    if (screen === "read" && sel && sheet !== "closed") load(sel, nextStudy, nextNative);
  }

  function startReading() {
    const t = text.trim();
    if (!t) return;
    setReadText(t);
    setSel(null);
    setSheet("closed");
    setScreen("read");
    setPhraseSpans([]);
    setPhrasesLoading(true);
    const ps = tokenizeParagraphs(t);
    findPhrases(t, study)
      .then((res) => setPhraseSpans(locatePhrases(ps, res.data.phrases)))
      .catch(() => setPhraseSpans([])) // phrase hints are optional
      .finally(() => setPhrasesLoading(false));
  }

  function toggleSentence() {
    if (!sel) return;
    if (sentTr.status === "ok" || sentTr.status === "error") {
      setSentTr({ ...sentTr, open: !sentTr.open });
      return;
    }
    const id = reqId.current;
    const { sentence } = sentenceAround(paras[sel.p], sel);
    setSentTr({ status: "loading", open: true });
    translateSentence({ sentence, study, native })
      .then((res) => id === reqId.current && setSentTr({ status: "ok", data: res.data.translation, source: res.source, open: true }))
      .catch((err) => id === reqId.current && setSentTr({ status: "error", error: err.message, open: true }));
  }

  function listen(term: string) {
    try {
      const u = new SpeechSynthesisUtterance(term);
      u.lang = getLanguage(study)?.tts ?? study;
      speechSynthesis.cancel();
      speechSynthesis.speak(u);
    } catch {
      showToast("Speech isn’t available in this browser.");
    }
  }

  // ---- Derived values for the sheet ----------------------------------------------

  const open = screen === "read" && !!sel && sheet !== "closed";
  const toks = sel ? paras[sel.p] : undefined;
  const term = sel && toks ? rangeText(paras, sel).trim() : "";
  const ctx = sel && toks ? sentenceAround(toks, sel) : null;
  const words = sel && toks ? wordCountIn(paras, sel) : 0;
  const left = sel && toks ? neighbourWord(toks, sel, -1) : -1;
  const right = sel && toks ? neighbourWord(toks, sel, 1) : -1;
  const hint = sel && sel.a === sel.b ? phraseCovering(phraseSpans[sel.p], sel.a) : null;

  const b = brief.status === "ok" ? brief.data : null;
  const d = detail.status === "ok" ? detail.data : null;
  const meta = b
    ? [norm(b.lemma) !== norm(term) ? `from ${b.lemma}` : "", b.partOfSpeech, b.pronunciation && `/${b.pronunciation}/`]
        .filter(Boolean)
        .join("  ·  ")
    : "";
  const saveKey = `${study}|${norm(term)}`;
  const isSaved = !!saved[saveKey];
  const isMock = brief.status === "ok" && brief.source === "mock";

  const head = (
    <div className={s.termRow}>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div className={s.term} lang={study} dir="auto">
          {term}
        </div>
        <div className={s.meta}>{meta || " "}</div>
      </div>
      <button type="button" className={s.iconBtn} aria-label="Listen" onClick={() => listen(term)}>
        <Speaker />
      </button>
      <button type="button" className={s.iconBtn} aria-label="Close" onClick={() => setSheet("closed")}>
        <Close size={18} />
      </button>
    </div>
  );

  return (
    <div className={s.app}>
      <Header
        reading={screen === "read"}
        wordCount={wordCount}
        savedCount={Object.keys(saved).length}
        study={study}
        native={native}
        onStudy={(c) => changeLanguages(c, native)}
        onNative={(c) => changeLanguages(study, c)}
        onSwap={() => changeLanguages(native, study)}
        onBack={() => {
          setScreen("input");
          setSheet("closed");
        }}
      />

      {screen === "input" ? (
        <InputScreen
          text={text}
          study={study}
          onText={setText}
          onSample={() => {
            setText(SAMPLE_TEXT);
            setStudy("es");
            setNative("en");
          }}
          onStart={startReading}
          onAudio={() => showToast("Recording and audio upload come in the next phase.")}
        />
      ) : (
        <ReadingView
          paras={paras}
          sel={open ? sel : null}
          study={study}
          savedTerms={savedTerms}
          withSheet={open}
          phrasesLoading={phrasesLoading}
          onPick={pick}
        />
      )}

      {screen === "read" && (
        <WordSheet mode={open ? sheet : "closed"} onMode={setSheet} head={head}>
          {brief.status === "loading" && (
            <div className={s.skeleton} aria-label="Loading translation">
              <div style={{ width: 90, height: 10 }} />
              <div style={{ width: "60%", height: 22 }} />
              <div style={{ width: "85%" }} />
              <div style={{ width: "70%" }} />
            </div>
          )}
          {brief.status === "error" && (
            <p role="alert" className={s.error}>
              {brief.error}{" "}
              <button type="button" className={s.textLink} onClick={() => sel && load(sel, study, native)}>
                Retry
              </button>
            </p>
          )}

          {b && sel && (
            <>
              <div className={s.stack}>
                <span className={s.sectionLabel}>In {languageName(native)}</span>
                <span className={s.translation}>{b.translation}</span>
                <span className={s.gloss}>{b.gloss}</span>
                {isMock && <span className={s.note}>Demo data · add an OpenAI key for live results.</span>}
              </div>

              {hint && (
                <button
                  type="button"
                  className={s.phraseChip}
                  onClick={() => select({ p: sel.p, a: hint.a, b: hint.b, o: sel.o })}
                >
                  <span>
                    Part of a phrase: <strong lang={study}>{hint.label}</strong>
                  </span>
                  <ArrowRight size={18} />
                </button>
              )}

              <div className={s.extendRow}>
                <button
                  type="button"
                  className={s.btn}
                  aria-label="Add the word before"
                  disabled={left < 0}
                  onClick={() => select({ ...sel, a: left })}
                >
                  <ChevronLeft size={16} strokeWidth={2.2} />+ word
                </button>
                <span className={s.grow}>{words > 1 ? `${words} words` : "1 word"}</span>
                {words > 1 && (
                  <button type="button" className={s.linkBtn} onClick={() => select({ ...sel, a: sel.o, b: sel.o })}>
                    Reset
                  </button>
                )}
                <button
                  type="button"
                  className={s.btn}
                  aria-label="Add the word after"
                  disabled={right < 0}
                  onClick={() => select({ ...sel, b: right })}
                >
                  + word
                  <ChevronRight size={16} strokeWidth={2.2} />
                </button>
              </div>

              <div className={s.actions}>
                <button
                  type="button"
                  className={s.save}
                  aria-pressed={isSaved}
                  onClick={() =>
                    toggleSaved(saveKey, { term, lemma: b.lemma, translation: b.translation, study, native })
                  }
                >
                  <Bookmark size={18} />
                  {isSaved ? "Saved" : "Save word"}
                </button>
                <button
                  type="button"
                  className={s.more}
                  onClick={() => setSheet(sheet === "full" ? "peek" : "full")}
                >
                  {sheet === "full" ? "Less" : "More details"}
                </button>
              </div>

              <div className={s.divider} />

              {ctx && (
                <div className={s.section}>
                  <h3 className={s.sectionLabel}>In your text</h3>
                  <div className={s.contextCard}>
                    <p className={s.contextText} lang={study} dir="auto">
                      {ctx.before}
                      <mark>{ctx.term}</mark>
                      {ctx.after}
                    </p>
                    {sentTr.open && sentTr.status === "loading" && <p className={s.note}>Translating…</p>}
                    {sentTr.open && sentTr.status === "ok" && <p className={s.gloss}>{sentTr.data}</p>}
                    {sentTr.open && sentTr.status === "error" && <p className={s.error}>{sentTr.error}</p>}
                    <button type="button" className={s.textLink} onClick={toggleSentence}>
                      {sentTr.open ? "Hide translation" : "Translate sentence"}
                    </button>
                  </div>
                </div>
              )}

              {detail.status === "loading" && (
                <div className={s.skeleton} aria-label="Loading details">
                  <div style={{ width: "40%" }} />
                  <div style={{ width: "90%" }} />
                  <div style={{ width: "75%" }} />
                </div>
              )}
              {detail.status === "error" && <p className={s.error}>Details unavailable: {detail.error}</p>}
              {d && <DetailSections d={d} study={study} />}

              <p className={s.foot}>AI-generated. Double-check important meanings.</p>
            </>
          )}
        </WordSheet>
      )}

      {toast && (
        <div role="status" className={s.toast}>
          {toast}
        </div>
      )}
    </div>
  );
}

function DetailSections({ d, study }: { d: Detail; study: string }) {
  return (
    <>
      {d.senses.length > 0 && (
        <div className={s.section}>
          <h3 className={s.sectionLabel}>Meanings</h3>
          <ol className={s.senses}>
            {d.senses.map((x, i) => (
              <li key={i}>
                {x.meaning}
                {x.note && <small>{x.note}</small>}
              </li>
            ))}
          </ol>
        </div>
      )}
      {d.examples.length > 0 && (
        <div className={s.section}>
          <h3 className={s.sectionLabel}>Examples</h3>
          <div>
            {d.examples.map((x, i) => (
              <div key={i} className={s.example}>
                <span className={s.src} lang={study} dir="auto">
                  {x.text}
                </span>
                <span className={s.tr}>{x.translation}</span>
              </div>
            ))}
          </div>
        </div>
      )}
      {d.forms.length > 0 && (
        <div className={s.section}>
          <h3 className={s.sectionLabel}>Forms</h3>
          <div className={s.chips}>
            {d.forms.map((f, i) => (
              <span key={i} className={s.chip} lang={study}>
                {f}
              </span>
            ))}
          </div>
        </div>
      )}
      {d.usageNote && (
        <div className={s.section}>
          <h3 className={s.sectionLabel}>Usage note</h3>
          <p className={s.usage}>{d.usageNote}</p>
        </div>
      )}
      {d.related.length > 0 && (
        <div className={s.section}>
          <h3 className={s.sectionLabel}>Related</h3>
          <div className={s.chips}>
            {d.related.map((r, i) => (
              <span key={i} className={s.relChip}>
                <span lang={study}>{r.term}</span>
                {r.translation && <small>{r.translation}</small>}
              </span>
            ))}
          </div>
        </div>
      )}
    </>
  );
}
