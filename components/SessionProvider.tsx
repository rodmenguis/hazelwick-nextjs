"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { loadSession, saveSession, type StoredSession } from "@/lib/client";
import type { Role } from "@/lib/types";

interface Ctx {
  session: StoredSession | null;
  ready: boolean;
  signOut: () => void;
}

let leaving = false;

const SessionCtx = createContext<Ctx>({ session: null, ready: false, signOut: () => {} });

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [session, setSession] = useState<StoredSession | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const sync = () => setSession(loadSession());
    sync();
    setReady(true);
    window.addEventListener("hpr-session", sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener("hpr-session", sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  useEffect(() => {
    leaving = false;
  }, [pathname]);

  const signOut = useCallback(() => {
    leaving = true;
    router.push("/");
    saveSession(null);
  }, [router]);

  return <SessionCtx.Provider value={{ session, ready, signOut }}>{children}</SessionCtx.Provider>;
}

export function useSession() {
  return useContext(SessionCtx);
}

/** Redirects to sign in when the stored session does not have an allowed role. */
export function useRequireRole(allowed: Role[]) {
  const { session, ready, signOut } = useSession();
  const router = useRouter();
  const ok = !!session && allowed.includes(session.role);
  useEffect(() => {
    if (ready && !ok && !leaving) router.replace("/signin");
  }, [ready, ok, router]);
  return { session: ok ? session : null, ready, signOut };
}
