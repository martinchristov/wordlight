"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { getSupabase } from "@/lib/supabase/client";
import { supabaseStore } from "@/lib/store/supabase";
import type { SharedText, TextDoc } from "@/lib/store/types";
import AccountSheet from "./AccountSheet";
import Header from "./Header";
import { Reader } from "./ReaderScreen";
import { useApp } from "./AppProvider";
import { Bookmark, Check } from "./icons";
import s from "./reader.module.css";

/**
 * /s/<slug>: a text someone shared. Opens straight in the reader. "Save to my
 * library" copies it into the viewer's account; guests are asked to sign in first
 * (and come back here with ?save=1 to finish), or can save to their guest library.
 */
export default function SharedScreen({ slug }: { slug: string }) {
  const router = useRouter();
  const params = useSearchParams();
  const { ready, store, user, sessionVersion, saved, toast } = useApp();
  // Undefined while loading; null when there's no such link (or no Supabase).
  const [shared, setShared] = useState<SharedText | null | undefined>(() => (getSupabase() ? undefined : null));
  const [copyId, setCopyId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [googleExists, setGoogleExists] = useState(false);
  const autoSaveDone = useRef(false);

  // The shared text itself. Readable without a session, so load it right away.
  useEffect(() => {
    const sb = getSupabase();
    if (!sb) return;
    let cancelled = false;
    supabaseStore(sb)
      .getShared(slug)
      .then((t) => {
        if (cancelled) return;
        if (t?.ownId) router.replace(`/t/${t.ownId}`); // it's my own text
        else setShared(t);
      })
      .catch(() => !cancelled && setShared(null));
    return () => {
      cancelled = true;
    };
  }, [slug, router, sessionVersion]);

  // Do I already have a copy?
  useEffect(() => {
    if (!ready || store.kind !== "supabase") return;
    let cancelled = false;
    store
      .findCopy(slug)
      .then((id) => !cancelled && setCopyId(id))
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [ready, store, slug, sessionVersion]);

  const saveCopy = useCallback(async () => {
    if (!shared) return;
    setSaving(true);
    try {
      const existing = await store.findCopy(slug);
      const id =
        existing ??
        (
          await store.createText({
            body: shared.body,
            title: shared.title,
            study: shared.study,
            native: shared.native,
            sharedFrom: slug,
          })
        ).id;
      setCopyId(id);
      toast("Saved to your library.");
    } catch (err) {
      toast(err instanceof Error ? `Couldn’t save: ${err.message}` : "Couldn’t save the text.");
    } finally {
      setSaving(false);
    }
  }, [shared, store, slug, toast]);

  // Back from a failed sign-in (sent here via returnTo).
  useEffect(() => {
    const err = params.get("auth_error");
    if (!err) return;
    if (err === "identity_already_exists") {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- runs once per redirect; the URL is cleared below
      setGoogleExists(true);
      setAccountOpen(true);
    } else {
      const detail = params.get("auth_detail");
      toast(`Sign-in didn’t complete${detail ? `: ${detail}` : "."}`);
    }
    router.replace(`/s/${slug}`);
  }, [params, router, slug, toast]);

  // Back from sign-in with ?save=1: finish the save once.
  useEffect(() => {
    if (params.get("save") !== "1" || !shared || !ready || !user || user.isAnonymous) return;
    if (autoSaveDone.current) return;
    autoSaveDone.current = true;
    router.replace(`/s/${slug}`);
    saveCopy();
  }, [params, shared, ready, user, slug, router, saveCopy]);

  function onSaveClick() {
    if (copyId) return router.push(`/t/${copyId}`);
    if (!user || user.isAnonymous) setAccountOpen(true);
    else saveCopy();
  }

  if (!shared) {
    return (
      <div className={s.app}>
        <Header
          title={shared === null ? "Link not found" : "Loading…"}
          savedCount={Object.keys(saved).length}
          onBack={() => router.push("/")}
          backLabel="Go to your texts"
        />
        {shared === null && (
          <div className={s.empty}>
            <p>
              <strong>This link doesn’t work anymore.</strong>
              The owner may have stopped sharing it, or the address is incomplete.
            </p>
            <button type="button" className={s.btn} onClick={() => router.push("/")}>
              Go to your texts
            </button>
          </div>
        )}
      </div>
    );
  }

  const doc: TextDoc = {
    id: `shared-${shared.slug}`,
    title: shared.title,
    body: shared.body,
    excerpt: "",
    study: shared.study,
    native: shared.native,
    wordCount: shared.wordCount,
    createdAt: "",
    lastOpenedAt: "",
    shareSlug: shared.slug,
    sharedFrom: null,
  };

  const banner = (
    <div className={s.sharedBanner}>
      <span>
        <strong>Shared with you</strong>
        {copyId ? "A copy is in your library." : "Tap any word to understand it."}
      </span>
      <button
        type="button"
        className={copyId ? s.sharedOpen : s.sharedSave}
        onClick={onSaveClick}
        disabled={saving}
      >
        {copyId ? <Check size={16} /> : <Bookmark size={16} />}
        {saving ? "Saving…" : copyId ? "Open my copy" : "Save to my library"}
      </button>
    </div>
  );

  return (
    <>
      <Reader key={doc.id} doc={doc} shared banner={banner} />
      {accountOpen && (
        <AccountSheet
          googleExists={googleExists}
          onClose={() => {
            setAccountOpen(false);
            setGoogleExists(false);
          }}
          intro="Sign in to save this text to your library and read it on any device."
          returnTo={`/s/${slug}?save=1`}
          guestAction={{
            label: "Save without an account (this device only)",
            onClick: () => {
              setAccountOpen(false);
              saveCopy();
            },
          }}
        />
      )}
    </>
  );
}
