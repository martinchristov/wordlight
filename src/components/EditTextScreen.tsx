"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { deriveTitle } from "@/lib/store/text-meta";
import { MAX_TEXT_CHARS, type TextDoc } from "@/lib/store/types";
import Header from "./Header";
import { useApp } from "./AppProvider";
import s from "./reader.module.css";

/** Edit a saved text's title and body. */
export default function EditTextScreen({ id }: { id: string }) {
  const router = useRouter();
  const { ready, store, sessionVersion, saved, toast } = useApp();
  const [doc, setDoc] = useState<TextDoc | null | undefined>(undefined);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);

  // Load fresh each time the screen is shown (routes stay mounted in the background).
  useEffect(() => {
    if (!ready) return;
    let cancelled = false;
    store
      .getText(id)
      .then((d) => {
        if (cancelled) return;
        setDoc(d);
        setTitle(d?.title ?? "");
        setBody(d?.body ?? "");
        setBusy(false);
      })
      .catch(() => !cancelled && setDoc(null));
    return () => {
      cancelled = true;
    };
  }, [ready, store, id, sessionVersion]);

  const dirty = !!doc && (title.trim() !== doc.title || body.trim() !== doc.body);

  // Warn before closing the tab with unsaved edits.
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  function leave() {
    if (dirty && !window.confirm("Discard your changes?")) return;
    router.push(`/t/${id}`);
  }

  async function save() {
    if (!doc) return;
    const nextBody = body.trim();
    if (!nextBody) return;
    // An emptied title falls back to the first sentence, as for new texts.
    const nextTitle = title.trim().slice(0, 200) || deriveTitle(nextBody);
    setBusy(true);
    try {
      await store.updateText(id, { title: nextTitle, body: nextBody });
      setDoc({ ...doc, title: nextTitle, body: nextBody });
      router.push(`/t/${id}`);
    } catch (err) {
      setBusy(false);
      toast(err instanceof Error ? `Couldn’t save: ${err.message}` : "Couldn’t save your changes.");
    }
  }

  return (
    <div className={s.app}>
      <Header
        title={doc === null ? "Text not found" : "Edit text"}
        savedCount={Object.keys(saved).length}
        onBack={doc === null ? () => router.push("/") : leave}
        backLabel={doc === null ? "Back to your texts" : "Back to the text"}
      />

      {doc && (
        <main className={s.inputMain}>
          <div className={s.stack} style={{ gap: 6 }}>
            <label htmlFor="edit-title" className={s.fieldLabel}>
              Title
            </label>
            <input
              id="edit-title"
              className={s.input}
              lang={doc.study}
              dir="auto"
              value={title}
              maxLength={200}
              placeholder={deriveTitle(body)}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>

          <div className={s.labelRow}>
            <label htmlFor="edit-body">Text</label>
            <span className={s.count}>{body.length} chars</span>
          </div>
          <textarea
            id="edit-body"
            className={s.textarea}
            lang={doc.study}
            dir="auto"
            value={body}
            maxLength={MAX_TEXT_CHARS}
            onChange={(e) => setBody(e.target.value)}
          />

          <div className={s.actions}>
            <button type="button" className={s.more} onClick={leave} disabled={busy}>
              Cancel
            </button>
            <button
              type="button"
              className={s.primary}
              style={{ height: 50, borderRadius: 14 }}
              onClick={save}
              disabled={busy || !dirty || !body.trim()}
            >
              {busy ? "Saving…" : "Save changes"}
            </button>
          </div>
        </main>
      )}

      {doc === null && (
        <div className={s.empty}>
          <p>This text isn’t in your library.</p>
        </div>
      )}
    </div>
  );
}
