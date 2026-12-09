"use client";

import { LANGUAGES } from "@/lib/languages";
import s from "./reader.module.css";
import { Bookmark, ChevronDown, ChevronLeft, Swap } from "./icons";

interface Props {
  reading: boolean;
  wordCount: number;
  savedCount: number;
  study: string;
  native: string;
  onStudy: (code: string) => void;
  onNative: (code: string) => void;
  onSwap: () => void;
  onBack: () => void;
}

export default function Header(p: Props) {
  return (
    <header className={s.header}>
      <div className={s.titleRow}>
        {p.reading && (
          <button type="button" className={s.back} aria-label="Edit text" onClick={p.onBack}>
            <ChevronLeft size={22} />
          </button>
        )}
        <div className={s.titleText}>
          <span className={s.title}>{p.reading ? "Reading" : "New text"}</span>
          {p.reading && <span className={s.subtitle}>{p.wordCount} words · tap any word</span>}
        </div>
        <button type="button" className={s.pill} aria-label={`${p.savedCount} saved words`}>
          <Bookmark size={16} />
          <span>{p.savedCount} saved</span>
        </button>
      </div>

      <div className={s.langRow}>
        <LangSelect label="Studying" value={p.study} onChange={p.onStudy} />
        <button type="button" className={s.circleBtn} aria-label="Swap languages" onClick={p.onSwap}>
          <Swap />
        </button>
        <LangSelect label="Your language" value={p.native} onChange={p.onNative} />
      </div>
    </header>
  );
}

function LangSelect({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <label className={s.langField}>
      <span className={s.fieldLabel}>{label}</span>
      <select className={s.select} value={value} onChange={(e) => onChange(e.target.value)}>
        {LANGUAGES.map((l) => (
          <option key={l.code} value={l.code}>
            {l.name}
          </option>
        ))}
      </select>
      <ChevronDown size={14} strokeWidth={2.2} className={s.selectIcon} />
    </label>
  );
}
