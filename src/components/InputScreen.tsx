"use client";

import { useEffect, useRef, useState } from "react";
import { MAX_TEXT_CHARS } from "@/lib/store/types";
import s from "./reader.module.css";
import { ChevronDown, Clipboard, Mic, Upload } from "./icons";

interface Props {
  text: string;
  study: string;
  onText: (t: string) => void;
  onSample: () => void;
  onStart: () => void;
  /** True while the text is being saved. */
  busy?: boolean;
  /** Phase 2: recording and audio upload. For now the UI is in place and reports that. */
  onAudio: (kind: "record" | "upload", file?: File) => void;
}

export default function InputScreen({ text, study, onText, onSample, onStart, busy, onAudio }: Props) {
  const [msg, setMsg] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  // Close the audio menu on outside click or Escape.
  useEffect(() => {
    if (!menuOpen) return;
    const onDown = (e: PointerEvent) => {
      if (!menuRef.current?.contains(e.target as Node)) setMenuOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setMenuOpen(false);
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [menuOpen]);

  async function paste() {
    try {
      const t = await navigator.clipboard.readText();
      if (t) {
        onText(t);
        setMsg("");
      } else setMsg("Clipboard is empty.");
    } catch {
      setMsg("Clipboard access was blocked. Long-press the box and choose Paste.");
    }
  }

  const empty = !text.trim();

  return (
    <main className={s.inputMain}>
      <div className={s.labelRow}>
        <label htmlFor="source-text">Text to read</label>
        <span className={s.count}>{text.length} chars</span>
      </div>
      <textarea
        id="source-text"
        className={s.textarea}
        lang={study}
        dir="auto"
        value={text}
        onChange={(e) => {
          onText(e.target.value);
          setMsg("");
        }}
        placeholder="Paste a page, a paragraph, a message…"
        maxLength={MAX_TEXT_CHARS}
      />

      <div className={s.toolRow}>
        <button type="button" className={s.btn} onClick={paste}>
          <Clipboard size={18} />
          Paste
        </button>

        <div className={s.split} ref={menuRef}>
          <button type="button" className={`${s.btn} ${s.splitMain}`} onClick={() => onAudio("record")}>
            <Mic size={18} />
            Record
          </button>
          <button
            type="button"
            className={`${s.btn} ${s.splitToggle}`}
            aria-label="More audio options"
            aria-haspopup="menu"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((o) => !o)}
          >
            <ChevronDown size={16} strokeWidth={2.2} />
          </button>
          {menuOpen && (
            <div className={s.menu} role="menu">
              <button
                type="button"
                role="menuitem"
                className={s.menuItem}
                onClick={() => {
                  setMenuOpen(false);
                  onAudio("record");
                }}
              >
                <Mic size={18} />
                Record audio
              </button>
              <label role="menuitem" className={s.menuItem}>
                <Upload size={18} />
                Upload audio file
                <input
                  type="file"
                  accept="audio/*"
                  className="visually-hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    e.target.value = "";
                    setMenuOpen(false);
                    if (f) onAudio("upload", f);
                  }}
                />
              </label>
              <span className={s.menuHint}>MP3, M4A, WAV · AI transcribes it into text you can read.</span>
            </div>
          )}
        </div>

        <button type="button" className={s.linkBtn} onClick={onSample}>
          Sample
        </button>
      </div>

      {msg && (
        <p role="status" className={s.status}>
          {msg}
        </p>
      )}

      <button type="button" className={s.primary} disabled={empty || busy} onClick={onStart}>
        {busy ? "Saving…" : "Start reading"}
      </button>
    </main>
  );
}
