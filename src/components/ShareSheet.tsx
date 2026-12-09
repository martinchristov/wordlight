"use client";

import { useEffect, useRef, useState } from "react";
import type { TextSummary } from "@/lib/store/types";
import { useApp } from "./AppProvider";
import { Check, Close, Copy, LinkIcon, ShareIcon } from "./icons";
import s from "./reader.module.css";

interface Props {
  text: TextSummary;
  onClose: () => void;
  /** Reports the new slug (or null after "Stop sharing") so the tile can update. */
  onChange: (slug: string | null) => void;
}

/**
 * Creates (or reuses) the text's public link and offers copy / native share /
 * stop sharing. Opening the sheet is what makes a text shareable.
 */
export default function ShareSheet({ text, onClose, onChange }: Props) {
  const { store, toast } = useApp();
  const [slug, setSlug] = useState<string | null>(text.shareSlug);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const dialog = useRef<HTMLDivElement>(null);
  const started = useRef(false);

  useEffect(() => {
    if (slug || started.current) return;
    started.current = true;
    store
      .shareText(text.id, text.title)
      .then((s) => {
        setSlug(s);
        onChange(s);
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Couldn’t create the link."));
  }, [slug, store, text.id, text.title, onChange]);

  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    dialog.current?.focus();
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("keydown", esc);
      prev?.focus();
    };
  }, [onClose]);

  const url = slug ? `${window.location.origin}/s/${slug}` : "";
  const canNativeShare = typeof navigator !== "undefined" && typeof navigator.share === "function";

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast("Couldn’t copy. Select the link and copy it manually.");
    }
  }

  async function nativeShare() {
    try {
      await navigator.share({ title: text.title, text: `Read “${text.title}” on Wordlight`, url });
    } catch {
      /* user cancelled */
    }
  }

  async function stopSharing() {
    if (!window.confirm("Stop sharing? The link will stop working. Copies people already saved stay theirs.")) return;
    setBusy(true);
    try {
      await store.unshareText(text.id);
      onChange(null);
      toast("Sharing stopped.");
      onClose();
    } catch {
      setBusy(false);
      toast("Couldn’t stop sharing. Try again.");
    }
  }

  return (
    <div className={s.modalWrap}>
      <button type="button" className={s.scrim} aria-label="Close" onClick={onClose} />
      <div ref={dialog} className={s.modal} role="dialog" aria-modal="true" aria-labelledby="share-title" tabIndex={-1}>
        <div className={s.modalHead}>
          <h2 id="share-title" className={s.modalTitle}>
            Share text
          </h2>
          <button type="button" className={s.iconBtn} aria-label="Close" onClick={onClose}>
            <Close size={18} />
          </button>
        </div>

        <p className={s.gloss} style={{ margin: 0 }}>
          Anyone with the link can read <strong>{text.title}</strong> in Wordlight and save a copy to their own
          library. Your later edits show up for them too.
        </p>

        {error ? (
          <p role="alert" className={s.error}>
            {error}
          </p>
        ) : (
          <div className={s.shareLink}>
            <LinkIcon size={18} />
            {slug ? (
              <input
                aria-label="Share link"
                readOnly
                value={url}
                onFocus={(e) => e.currentTarget.select()}
                className={s.shareUrl}
              />
            ) : (
              <span className={s.note}>Creating link…</span>
            )}
          </div>
        )}

        <div className={s.actions}>
          <button type="button" className={s.more} onClick={copy} disabled={!slug}>
            {copied ? <Check size={18} /> : <Copy size={18} />}
            {copied ? "Copied" : "Copy link"}
          </button>
          {canNativeShare && (
            <button type="button" className={s.save} onClick={nativeShare} disabled={!slug}>
              <ShareIcon size={18} />
              Share…
            </button>
          )}
        </div>

        {slug && (
          <button
            type="button"
            className={s.linkBtn}
            style={{ alignSelf: "center", color: "#a1251c" }}
            onClick={stopSharing}
            disabled={busy}
          >
            Stop sharing
          </button>
        )}
      </div>
    </div>
  );
}
