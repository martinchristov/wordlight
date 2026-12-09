"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { getSupabase } from "@/lib/supabase/client";
import { useApp } from "./AppProvider";
import { Close, Mail } from "./icons";
import s from "./reader.module.css";

type Status =
  | { kind: "idle" }
  | { kind: "busy" }
  | { kind: "sent"; email: string }
  | { kind: "exists"; email: string }
  | { kind: "googleExists" }
  | { kind: "error"; message: string };

function callbackUrl(returnTo?: string) {
  const url = new URL("/auth/callback", window.location.origin);
  if (returnTo) url.searchParams.set("next", returnTo);
  return url.toString();
}

interface Props {
  onClose: () => void;
  /** Replaces the default guest intro text. */
  intro?: string;
  /** Where to land after signing in (same-site path). Defaults to home. */
  returnTo?: string;
  /** Extra option for guests, e.g. "Save without an account". */
  guestAction?: { label: string; onClick: () => void };
  /** Linking Google to this guest failed because that Google account already has a library. */
  googleExists?: boolean;
}

/**
 * Sign-in for guests and account info for signed-in users.
 *
 * Guests already have an (anonymous) account holding their texts. Adding an email
 * or Google account upgrades that same account, so nothing is lost. If the email
 * or Google account is already registered, the user signs in to that account
 * instead, and texts made as a guest on this device stay with the guest.
 */
export default function AccountSheet({ onClose, intro, returnTo, guestAction, googleExists = false }: Props) {
  const { user, signOut } = useApp();
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<Status>(googleExists ? { kind: "googleExists" } : { kind: "idle" });
  const dialog = useRef<HTMLDivElement>(null);
  const sb = getSupabase();
  const guest = !!user?.isAnonymous;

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

  async function withEmail(e: FormEvent) {
    e.preventDefault();
    if (!sb) return;
    const addr = email.trim();
    setStatus({ kind: "busy" });
    if (guest) {
      // Attach the email to the current guest account (confirmation link follows).
      const { error } = await sb.auth.updateUser({ email: addr }, { emailRedirectTo: callbackUrl(returnTo) });
      if (error?.code === "email_exists") return setStatus({ kind: "exists", email: addr });
      if (error) return setStatus({ kind: "error", message: error.message });
      return setStatus({ kind: "sent", email: addr });
    }
    await sendLink(addr);
  }

  async function sendLink(addr: string) {
    if (!sb) return;
    setStatus({ kind: "busy" });
    const { error } = await sb.auth.signInWithOtp({
      email: addr,
      options: { emailRedirectTo: callbackUrl(returnTo), shouldCreateUser: false },
    });
    setStatus(error ? { kind: "error", message: error.message } : { kind: "sent", email: addr });
  }

  async function withGoogle() {
    if (!sb) return;
    setStatus({ kind: "busy" });
    const opts = { provider: "google" as const, options: { redirectTo: callbackUrl(returnTo) } };
    // Guests: link Google to the current account. Errors (e.g. that Google account
    // already has a library) come back through /auth/callback.
    const { error } = guest ? await sb.auth.linkIdentity(opts) : await sb.auth.signInWithOAuth(opts);
    if (error) {
      console.warn("[wordlight] Google sign-in could not start:", error.message);
      setStatus({
        kind: "error",
        message: /manual linking/i.test(error.message)
          ? "Google can’t be linked yet: turn on “Allow manual linking” in Supabase → Authentication → Sign In / Providers."
          : error.message,
      });
    }
  }

  async function googleSignInInstead() {
    if (!sb) return;
    await sb.auth.signInWithOAuth({ provider: "google", options: { redirectTo: callbackUrl(returnTo) } });
  }

  const busy = status.kind === "busy";

  return (
    <div className={s.modalWrap}>
      <button type="button" className={s.scrim} aria-label="Close" onClick={onClose} />
      <div
        ref={dialog}
        className={s.modal}
        role="dialog"
        aria-modal="true"
        aria-labelledby="account-title"
        tabIndex={-1}
      >
        <div className={s.modalHead}>
          <h2 id="account-title" className={s.modalTitle}>
            {guest ? "Save your library" : "Account"}
          </h2>
          <button type="button" className={s.iconBtn} aria-label="Close" onClick={onClose}>
            <Close size={18} />
          </button>
        </div>

        {!guest && user && (
          <div className={s.stack} style={{ gap: 16 }}>
            <p className={s.gloss}>
              Signed in as <strong>{user.email ?? "your Google account"}</strong>. Your texts and saved words sync
              across devices.
            </p>
            <button
              type="button"
              className={s.btn}
              onClick={async () => {
                await signOut();
                onClose();
              }}
            >
              Sign out
            </button>
          </div>
        )}

        {guest && status.kind === "sent" && (
          <p className={s.gloss} role="status">
            Check <strong>{status.email}</strong> and open the link to confirm. Your texts stay right here meanwhile.
          </p>
        )}

        {(guest || !user) && status.kind !== "sent" && (
          <div className={s.stack} style={{ gap: 14 }}>
            <p className={s.gloss}>
              {intro ??
                "You’re using Wordlight as a guest. Sign in to keep your texts and saved words, and to use them on other devices."}
            </p>

            <button type="button" className={s.googleBtn} onClick={withGoogle} disabled={busy}>
              <GoogleMark />
              Continue with Google
            </button>

            <div className={s.orRule}>
              <span>or</span>
            </div>

            <form onSubmit={withEmail} className={s.stack} style={{ gap: 10 }}>
              <label htmlFor="account-email" className={s.fieldLabel}>
                Email
              </label>
              <input
                id="account-email"
                className={s.input}
                type="email"
                autoComplete="email"
                inputMode="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
              />
              <button type="submit" className={s.primary} disabled={busy || !email.trim()}>
                <Mail size={18} /> {busy ? "Sending…" : "Email me a sign-in link"}
              </button>
            </form>

            {guestAction && (
              <button type="button" className={s.linkBtn} style={{ alignSelf: "center" }} onClick={guestAction.onClick}>
                {guestAction.label}
              </button>
            )}

            {status.kind === "exists" && (
              <div className={s.notice} role="alert">
                <p>
                  <strong>{status.email}</strong> already has a Wordlight account. Sign in to it? Texts you added as a
                  guest on this device won’t move over.
                </p>
                <button type="button" className={s.btn} onClick={() => sendLink(status.email)}>
                  Send sign-in link
                </button>
              </div>
            )}
            {status.kind === "googleExists" && (
              <div className={s.notice} role="alert">
                <p>
                  That Google account already has a Wordlight library. Sign in to it? Texts you added as a guest
                  on this device won’t move over.
                </p>
                <button type="button" className={s.btn} onClick={googleSignInInstead}>
                  Sign in with Google
                </button>
              </div>
            )}
            {status.kind === "error" && (
              <div className={s.notice} role="alert">
                <p>{status.message}</p>
                <button type="button" className={s.linkBtn} onClick={googleSignInInstead}>
                  Already use Google with Wordlight? Sign in with Google
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function GoogleMark() {
  // Google "G" logo colours, as required by Google's sign-in branding guidelines.
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9 3.5l6.7-6.7C35.6 2.4 30.2 0 24 0 14.6 0 6.6 5.4 2.6 13.3l7.8 6.1C12.3 13.6 17.6 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.1 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.4c-.5 2.9-2.2 5.3-4.6 6.9l7.5 5.8c4.4-4 6.8-10 6.8-17.2z" />
      <path fill="#FBBC05" d="M10.4 28.6c-.5-1.4-.8-3-.8-4.6s.3-3.2.8-4.6l-7.8-6.1C.9 16.6 0 20.2 0 24s.9 7.4 2.6 10.7l7.8-6.1z" />
      <path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.5-5.8c-2.1 1.4-4.8 2.3-8.4 2.3-6.4 0-11.7-4.1-13.6-9.9l-7.8 6.1C6.6 42.6 14.6 48 24 48z" />
    </svg>
  );
}
