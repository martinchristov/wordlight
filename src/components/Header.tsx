"use client";

import type { ReactNode } from "react";
import { LANGUAGES } from "@/lib/languages";
import s from "./reader.module.css";
import { Bookmark, ChevronDown, ChevronLeft, Swap } from "./icons";

interface Props {
  title: string;
  subtitle?: string;
  savedCount: number;
  /** Shows a back button when set. */
  onBack?: () => void;
  backLabel?: string;
  /** Extra control at the right end of the title row (e.g. the account button). */
  right?: ReactNode;
  /** Language pair row; omitted on screens that don't need it. */
  langs?: {
    study: string;
    native: string;
    onChange: (study: string, native: string) => void;
  };
}

export default function Header(p: Props) {
  return (
    <header className={s.header}>
      <div className={s.titleRow}>
        {p.onBack && (
          <button type="button" className={s.back} aria-label={p.backLabel ?? "Back"} onClick={p.onBack}>
            <ChevronLeft size={22} />
          </button>
        )}
        <div className={s.titleText}>
          <h1 className={s.title}>{p.title}</h1>
          {p.subtitle && <span className={s.subtitle}>{p.subtitle}</span>}
        </div>
        <span className={s.pill} aria-label={`${p.savedCount} saved words`}>
          <Bookmark size={16} />
          <span aria-hidden="true">{p.savedCount}</span>
        </span>
        {p.right}
      </div>

      {p.langs && (
        <div className={s.langRow}>
          <LangSelect
            label="Studying"
            value={p.langs.study}
            onChange={(v) => p.langs!.onChange(v, p.langs!.native)}
          />
          <button
            type="button"
            className={s.circleBtn}
            aria-label="Swap languages"
            onClick={() => p.langs!.onChange(p.langs!.native, p.langs!.study)}
          >
            <Swap />
          </button>
          <LangSelect
            label="Your language"
            value={p.langs.native}
            onChange={(v) => p.langs!.onChange(p.langs!.study, v)}
          />
        </div>
      )}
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
