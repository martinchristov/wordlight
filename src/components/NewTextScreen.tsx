"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { SAMPLE_TEXT } from "@/lib/sample";
import Header from "./Header";
import InputScreen from "./InputScreen";
import { useApp } from "./AppProvider";
import s from "./reader.module.css";

export default function NewTextScreen() {
  const router = useRouter();
  const { ready, store, prefs, setPrefs, saved, toast } = useApp();
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);

  async function start() {
    const body = text.trim();
    if (!body || !ready) return;
    setBusy(true);
    try {
      const doc = await store.createText({ body, study: prefs.study, native: prefs.native });
      router.push(`/t/${doc.id}`);
      // Routes stay mounted in the background, so clear the form for next time.
      setText("");
      setBusy(false);
    } catch (err) {
      setBusy(false);
      toast(err instanceof Error ? `Couldn’t save the text: ${err.message}` : "Couldn’t save the text.");
    }
  }

  return (
    <div className={s.app}>
      <Header
        title="New text"
        savedCount={Object.keys(saved).length}
        onBack={() => router.push("/")}
        backLabel="Back to your texts"
        langs={{ study: prefs.study, native: prefs.native, onChange: (st, na) => setPrefs({ study: st, native: na }) }}
      />
      <InputScreen
        text={text}
        study={prefs.study}
        onText={setText}
        onSample={() => {
          setText(SAMPLE_TEXT);
          setPrefs({ study: "es", native: "en" });
        }}
        onStart={start}
        busy={busy}
        onAudio={() => toast("Recording and audio upload come in the next phase.")}
      />
    </div>
  );
}
