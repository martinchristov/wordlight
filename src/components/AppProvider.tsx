"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { User } from "@supabase/supabase-js";
import { getSupabase } from "@/lib/supabase/client";
import { supabaseEnabled } from "@/lib/supabase/config";
import { localStore } from "@/lib/store/local";
import { supabaseStore } from "@/lib/store/supabase";
import type { SavedWord, Store } from "@/lib/store/types";
import s from "./reader.module.css";

export interface AppUser {
  id: string;
  email: string | null;
  isAnonymous: boolean;
}

interface Prefs {
  study: string;
  native: string;
}

interface AppContextValue {
  /** False until the session (or local mode) is settled. */
  ready: boolean;
  store: Store;
  /** True when Supabase is configured and a session exists. */
  authEnabled: boolean;
  /** Why a session couldn't be started (the app then falls back to local mode). */
  authError: string | null;
  user: AppUser | null;
  /** Bumps whenever the signed-in user changes, so screens reload their data. */
  sessionVersion: number;
  saved: Record<string, SavedWord>;
  toggleSaved: (w: Omit<SavedWord, "key" | "createdAt">) => Promise<void>;
  prefs: Prefs;
  setPrefs: (p: Prefs) => void;
  toast: (msg: string) => void;
  signOut: () => Promise<void>;
}

const AppContext = createContext<AppContextValue | null>(null);

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used inside <AppProvider>");
  return ctx;
}

const PREFS_KEY = "wordlight.prefs.v1";

function toAppUser(u: User | null | undefined): AppUser | null {
  return u ? { id: u.id, email: u.email ?? null, isAnonymous: Boolean(u.is_anonymous) } : null;
}

export default function AppProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(!supabaseEnabled);
  const [user, setUser] = useState<AppUser | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [store, setStore] = useState<Store>(localStore);
  const [sessionVersion, setSessionVersion] = useState(0);
  const [saved, setSaved] = useState<Record<string, SavedWord>>({});
  const [prefs, setPrefsState] = useState<Prefs>({ study: "es", native: "en" });
  const [toastMsg, setToastMsg] = useState("");
  const toastTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const toast = useCallback((msg: string) => {
    setToastMsg(msg);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToastMsg(""), Math.max(3600, msg.length * 70));
  }, []);

  // Language pair preference (per device).
  useEffect(() => {
    try {
      const raw = localStorage.getItem(PREFS_KEY);
      // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time hydration from storage
      if (raw) setPrefsState(JSON.parse(raw));
    } catch {
      /* ignore */
    }
  }, []);

  const setPrefs = useCallback((p: Prefs) => {
    setPrefsState(p);
    try {
      localStorage.setItem(PREFS_KEY, JSON.stringify(p));
    } catch {
      /* ignore */
    }
  }, []);

  // Session: every visitor gets a session. New visitors become anonymous guests,
  // so texts and saved words are stored server-side from the first minute and are
  // kept when they later add an email or Google account.
  useEffect(() => {
    const sb = getSupabase();
    if (!sb) return;
    let cancelled = false;

    const apply = (u: User | null | undefined) => {
      if (cancelled) return;
      const next = toAppUser(u);
      setUser((prev) => {
        if (prev?.id !== next?.id) setSessionVersion((v) => v + 1);
        return next;
      });
      setStore(next ? supabaseStore(sb) : localStore);
      setReady(true);
    };

    (async () => {
      const { data, error } = await sb.auth.getSession();
      if (error) console.warn("[wordlight] Could not read the session:", error.message);
      if (data.session) return apply(data.session.user);
      const anon = await sb.auth.signInAnonymously();
      if (anon.error) {
        console.warn("[wordlight] Guest session unavailable, using local mode:", anon.error.message);
        if (!cancelled) setAuthError(anon.error.message);
        return apply(null);
      }
      apply(anon.data.user);
    })();

    const { data: sub } = sb.auth.onAuthStateChange((event, session) => {
      if (event === "INITIAL_SESSION") return; // handled above
      if (event === "SIGNED_OUT") {
        // Start a fresh guest session so the app keeps working after sign-out.
        // (Deferred: Supabase advises against calling auth methods inside this callback.)
        setTimeout(() => sb.auth.signInAnonymously().then(({ data }) => apply(data.user)), 0);
        return;
      }
      apply(session?.user);
    });

    return () => {
      cancelled = true;
      sub.subscription.unsubscribe();
    };
  }, []);

  // Saved words for the current store/user.
  useEffect(() => {
    if (!ready) return;
    let cancelled = false;
    store
      .listSaved()
      .then((list) => !cancelled && setSaved(Object.fromEntries(list.map((w) => [w.key, w]))))
      .catch((err) => console.warn("[wordlight] Could not load saved words:", err));
    return () => {
      cancelled = true;
    };
  }, [ready, store, sessionVersion]);

  const toggleSaved = useCallback(
    async (w: Omit<SavedWord, "key" | "createdAt">) => {
      const key = `${w.study}|${w.termNorm}`;
      const was = saved[key];
      // Optimistic update, rolled back on failure.
      setSaved((prev) => {
        const next = { ...prev };
        if (was) delete next[key];
        else next[key] = { ...w, key, createdAt: new Date().toISOString() };
        return next;
      });
      try {
        if (was) await store.unsaveWord(key);
        else await store.saveWord(w);
      } catch (err) {
        setSaved((prev) => {
          const next = { ...prev };
          if (was) next[key] = was;
          else delete next[key];
          return next;
        });
        toast(err instanceof Error ? `Couldn’t save: ${err.message}` : "Couldn’t save the word.");
      }
    },
    [saved, store, toast],
  );

  const signOut = useCallback(async () => {
    await getSupabase()?.auth.signOut();
  }, []);

  const value = useMemo<AppContextValue>(
    () => ({
      ready,
      store,
      authEnabled: supabaseEnabled && store.kind === "supabase",
      authError,
      user,
      sessionVersion,
      saved,
      toggleSaved,
      prefs,
      setPrefs,
      toast,
      signOut,
    }),
    [ready, store, user, authError, sessionVersion, saved, toggleSaved, prefs, setPrefs, toast, signOut],
  );

  return (
    <AppContext.Provider value={value}>
      {children}
      {toastMsg && (
        <div role="status" className={s.toast}>
          {toastMsg}
        </div>
      )}
    </AppContext.Provider>
  );
}
