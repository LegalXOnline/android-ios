import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { AppState } from 'react-native';

import * as auth from '@services/auth.service';
import type { AuthUser } from '@services/auth.service';
import { supabase } from '@services/supabase';
import { registerForPush, unregisterPush } from '@services/push.service';

interface AuthState {
  user: AuthUser | null;
  /** True until the stored session has been checked, so routes do not flash. */
  loading: boolean;
  /** A session is stored but could not be checked, and no profile is remembered. */
  unreachable: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  completeSignup: (draft: auth.SignupDraft, otp: string) => Promise<void>;
  signOut: () => Promise<void>;
  refresh: () => Promise<void>;
}

const Ctx = createContext<AuthState | null>(null);

/** How long the splash waits for the server before opening on the last profile. */
const RESTORE_WAIT_MS = 3_000;
/** Signing out must not hang on a sleeping server. */
const SIGN_OUT_WAIT_MS = 6_000;
const RECHECK_MS = 60_000;

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [unreachable, setUnreachable] = useState(false);
  const mounted = useRef(true);
  /** This install's push token, so sign-out can drop exactly this device. */
  const pushToken = useRef<string | null>(null);
  /** Whom push permission was already asked of, so a recheck does not ask again. */
  const askedPushFor = useRef<string | null>(null);
  // Counts sign-ins and sign-outs: a check begun before one must not undo it.
  const epoch = useRef(0);
  const verified = useRef(false);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const refresh = useCallback(async () => {
    const started = epoch.current;
    const result = await auth.restoreSession();
    if (!mounted.current) return;
    if (started === epoch.current) {
      verified.current = result.state === 'signed-in' && result.verified;
      const next = result.state === 'signed-in' ? result.user : null;
      // Still offline: the same remembered profile, not a reason to reload it all.
      setUser((prev) => (prev && next && !verified.current && prev.id === next.id ? prev : next));
      setUnreachable(result.state === 'unreachable');
    }
    setLoading(false);
  }, []);

  // Restore on launch. A stored session is what lets a returning user straight
  // back in without another code. With no connection, or while the backend
  // wakes, the app opens on the last profile and the check finishes behind it.
  useEffect(() => {
    const started = epoch.current;
    let settled = false;
    void refresh().finally(() => {
      settled = true;
    });
    const timer = setTimeout(() => {
      void auth.lastProfile().then((last) => {
        if (!last || settled || !mounted.current || started !== epoch.current) return;
        setUser(last);
        setLoading(false);
      });
    }, RESTORE_WAIT_MS);
    return () => clearTimeout(timer);
  }, [refresh]);

  // A profile opened without the server is checked again once there is a
  // connection: when the app returns, and every minute until it succeeds.
  useEffect(() => {
    if (!user && !unreachable) return;
    const recheck = () => {
      if (AppState.currentState === 'active' && !verified.current) void refresh();
    };
    const sub = AppState.addEventListener('change', recheck);
    const timer = setInterval(recheck, RECHECK_MS);
    return () => {
      sub.remove();
      clearInterval(timer);
    };
  }, [user, unreachable, refresh]);

  // Registering needs a session, so it waits for one. Failing is silent by
  // design — push is an enhancement, not a precondition for using the app.
  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    const ask = askedPushFor.current !== user.id;
    askedPushFor.current = user.id;
    registerForPush(ask).then((token) => {
      if (!cancelled) pushToken.current = token;
    });
    return () => {
      cancelled = true;
    };
  }, [user]);

  // Covers sign-out from anywhere and a refresh token that can no longer be
  // spent, both of which have to clear the user rather than leave a stale one.
  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event !== 'SIGNED_OUT' || !mounted.current) return;
      epoch.current += 1;
      verified.current = false;
      askedPushFor.current = null;
      void auth.forgetProfile();
      setUser(null);
      setUnreachable(false);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  const signedIn = useCallback((next: AuthUser) => {
    epoch.current += 1;
    verified.current = true;
    setUnreachable(false);
    setUser(next);
  }, []);

  const signIn = useCallback(
    async (email: string, password: string) => signedIn(await auth.signIn(email, password)),
    [signedIn],
  );

  const completeSignup = useCallback(
    async (draft: auth.SignupDraft, otp: string) => signedIn(await auth.verifySignupOtp(draft, otp)),
    [signedIn],
  );

  const signOut = useCallback(async () => {
    // Unregister before the session goes: the call needs a token to
    // authenticate, and after signOut there is none.
    const token = pushToken.current;
    pushToken.current = null;
    if (token) {
      await Promise.race([
        unregisterPush(token),
        new Promise((done) => setTimeout(done, SIGN_OUT_WAIT_MS)),
      ]);
    }
    epoch.current += 1;
    verified.current = false;
    askedPushFor.current = null;
    await auth.signOut();
    setUser(null);
    setUnreachable(false);
  }, []);

  const value = useMemo(
    () => ({ user, loading, unreachable, signIn, completeSignup, signOut, refresh }),
    [user, loading, unreachable, signIn, completeSignup, signOut, refresh],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth(): AuthState {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
