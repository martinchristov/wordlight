"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import type { TextSummary } from "@/lib/store/types";
import Header from "./Header";
import AccountSheet from "./AccountSheet";
import { supabaseEnabled } from "@/lib/supabase/config";
import { useApp } from "./AppProvider";
import { Dots, LinkIcon, Pencil, Plus, ShareIcon, Trash, UserIcon } from "./icons";
import ShareSheet from "./ShareSheet";
import s from "./reader.module.css";

const AUTH_MESSAGES: Record<string, string> = {
  email_exists: "That email already has an account. Sign in with it instead.",
  otp_expired: "That sign-in link has expired. Request a new one.",
};

export default function HomeScreen() {
  const router = useRouter();
  const params = useSearchParams();
  const { ready, store, sessionVersion, saved, user, authEnabled, authError, toast } = useApp();
  const [texts, setTexts] = useState<TextSummary[] | null>(null);
  const [accountOpen, setAccountOpen] = useState(false);
  const [sharing, setSharing] = useState<TextSummary | null>(null);
  const [googleExists, setGoogleExists] = useState(false);

  // Messages coming back from /auth/callback.
  useEffect(() => {
    // If Supabase couldn't use our /auth/callback address (not in its Redirect URLs
    // list) it falls back to the Site URL, landing here with the code or an error.
    if (params.get("code")) {
      window.location.replace(`/auth/callback${window.location.search}`);
      return;
    }
    const hash = new URLSearchParams(window.location.hash.slice(1));
    const err = params.get("auth_error") || hash.get("error_code") || hash.get("error");
    const detail = params.get("auth_detail") || hash.get("error_description");
    const ok = params.get("signed_in");
    if (!err && !ok) return;
    if (err === "identity_already_exists") {
      // Offer to sign in to the account that owns this Google identity. The URL is
      // cleared below, so this runs once per redirect.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setGoogleExists(true);
      setAccountOpen(true);
    } else if (err) {
      console.warn("[wordlight] sign-in failed:", err, detail);
      toast(AUTH_MESSAGES[err] ?? `Sign-in didn’t complete${detail ? `: ${detail}` : "."}`);
    } else toast("You’re signed in. Your library is synced.");
    router.replace("/");
  }, [params, router, toast]);

  useEffect(() => {
    if (!ready) return;
    let cancelled = false;
    store
      .listTexts()
      .then((list) => !cancelled && setTexts(list))
      .catch((err) => {
        if (cancelled) return;
        setTexts([]);
        toast(err instanceof Error ? `Couldn’t load your texts: ${err.message}` : "Couldn’t load your texts.");
      });
    return () => {
      cancelled = true;
    };
  }, [ready, store, sessionVersion, toast]);

  async function remove(t: TextSummary) {
    if (!window.confirm(`Delete “${t.title}”? Saved words from it stay in your list.`)) return;
    const before = texts;
    setTexts((list) => list?.filter((x) => x.id !== t.id) ?? null);
    try {
      await store.deleteText(t.id);
    } catch {
      setTexts(before);
      toast("Couldn’t delete the text.");
    }
  }

  const guest = authEnabled && user?.isAnonymous;

  return (
    <div className={s.app}>
      <Header
        title="Your texts"
        subtitle={texts && texts.length > 0 ? `${texts.length} ${texts.length === 1 ? "text" : "texts"}` : undefined}
        savedCount={Object.keys(saved).length}
        right={
          authEnabled ? (
            <button
              type="button"
              className={`${s.circleBtn} ${s.accountBtn}`}
              aria-label={guest ? "Sign in" : "Account"}
              onClick={() => setAccountOpen(true)}
            >
              <UserIcon size={20} />
              {!guest && <span className={s.accountDot} aria-hidden="true" />}
            </button>
          ) : null
        }
      />

      <main className={s.home}>
        <Link href="/new" className={s.newTile}>
          <span className={s.newIcon}>
            <Plus size={22} />
          </span>
          <span>
            <strong>New text</strong>
            <small>Paste, record or upload</small>
          </span>
        </Link>

        {!supabaseEnabled && process.env.NODE_ENV === "development" && (
          <div className={s.notice} role="status">
            <p>
              <strong>Local mode.</strong> Supabase isn’t configured, so texts stay in this browser. Add the
              NEXT_PUBLIC_SUPABASE_* values to .env.local and restart the dev server.
            </p>
          </div>
        )}

        {authError && (
          <div className={s.notice} role="alert">
            <p>
              <strong>Couldn’t connect to your account.</strong> Texts are saved on this device only for now.
              <br />
              <small>
                Supabase said: “{authError}”
                {/anonymous/i.test(authError) &&
                  " Turn on Authentication → Sign In / Providers → Allow anonymous sign-ins in Supabase, then reload."}
              </small>
            </p>
          </div>
        )}

        {guest && texts && texts.length > 0 && (
          <button type="button" className={s.guestBanner} onClick={() => setAccountOpen(true)}>
            <span>
              <strong>Keep your library safe</strong>
              Sign in to sync texts and saved words across devices.
            </span>
            <span className={s.guestCta}>Sign in</span>
          </button>
        )}

        {texts === null ? (
          <div className={s.grid} aria-label="Loading your texts">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className={`${s.tile} ${s.tileSkeleton}`} />
            ))}
          </div>
        ) : texts.length === 0 ? (
          <div className={s.empty}>
            <p>
              <strong>Your texts will appear here.</strong>
              Add an article, a message or a page you want to read, then tap any word to understand it.
            </p>
          </div>
        ) : (
          <ul className={s.grid}>
            {texts.map((t) => (
              <TextTile
                key={t.id}
                t={t}
                canShare={store.canShare}
                onShare={() => setSharing(t)}
                onDelete={() => remove(t)}
              />
            ))}
          </ul>
        )}
      </main>

      {accountOpen && (
        <AccountSheet
          googleExists={googleExists}
          onClose={() => {
            setAccountOpen(false);
            setGoogleExists(false);
          }}
        />
      )}
      {sharing && (
        <ShareSheet
          text={sharing}
          onClose={() => setSharing(null)}
          onChange={(slug) =>
            setTexts((list) => list?.map((x) => (x.id === sharing.id ? { ...x, shareSlug: slug } : x)) ?? null)
          }
        />
      )}
    </div>
  );
}

interface TileProps {
  t: TextSummary;
  canShare: boolean;
  onShare: () => void;
  onDelete: () => void;
}

function TextTile({ t, canShare, onShare, onDelete }: TileProps) {
  const [menu, setMenu] = useState(false);
  const ref = useRef<HTMLLIElement>(null);

  useEffect(() => {
    if (!menu) return;
    const close = (e: PointerEvent) => !ref.current?.contains(e.target as Node) && setMenu(false);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setMenu(false);
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", esc);
    };
  }, [menu]);

  return (
    <li className={s.tile} ref={ref}>
      <Link href={`/t/${t.id}`} className={s.tileLink}>
        <span className={s.tileLangs}>
          {t.study.toUpperCase()} → {t.native.toUpperCase()}
          {t.shareSlug && (
            <span className={s.tileShared} title="Shared by link">
              <LinkIcon size={12} strokeWidth={2.4} /> Shared
            </span>
          )}
        </span>
        <span className={s.tileTitle} lang={t.study} dir="auto">
          {t.title}
        </span>
        <span className={s.tileExcerpt} lang={t.study} dir="auto">
          {t.excerpt}
        </span>
        <span className={s.tileMeta}>
          {t.wordCount} words · {relativeTime(t.lastOpenedAt)}
        </span>
      </Link>
      <button
        type="button"
        className={s.tileMenuBtn}
        aria-label={`Options for ${t.title}`}
        aria-haspopup="menu"
        aria-expanded={menu}
        onClick={() => setMenu((m) => !m)}
      >
        <Dots size={18} />
      </button>
      {menu && (
        <div className={s.tileMenu} role="menu">
          <Link href={`/t/${t.id}/edit`} role="menuitem" className={s.menuItem} onClick={() => setMenu(false)}>
            <Pencil size={18} />
            Edit
          </Link>
          {canShare && (
            <button
              type="button"
              role="menuitem"
              className={s.menuItem}
              onClick={() => {
                setMenu(false);
                onShare();
              }}
            >
              <ShareIcon size={18} />
              {t.shareSlug ? "Share link" : "Share"}
            </button>
          )}
          <button
            type="button"
            role="menuitem"
            className={s.menuItem}
            onClick={() => {
              setMenu(false);
              onDelete();
            }}
          >
            <Trash size={18} />
            Delete
          </button>
        </div>
      )}
    </li>
  );
}

function relativeTime(iso: string): string {
  const then = new Date(iso);
  const days = Math.floor((Date.now() - then.getTime()) / 86_400_000);
  if (days < 1) return "today";
  if (days < 2) return "yesterday";
  if (days < 7) return `${days} days ago`;
  return then.toLocaleDateString(undefined, { day: "numeric", month: "short" });
}
