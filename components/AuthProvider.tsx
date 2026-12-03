'use client';

import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { readSession, renewRejectedSession, SESSION_EXPIRED, SESSION_UNAVAILABLE, SessionRequestError } from '@/lib/authSession';
import type { SessionFetch } from '@/lib/authSession';
import { supabase } from '@/lib/supabase';
import type { UserProfile } from '@/lib/types';

interface AuthContextType {
  user: User | null;
  profile: UserProfile | null;
  loading: boolean;
  sessionError: string;
  sessionExpired: boolean;
  retrySession: () => Promise<void>;
  fetchWithSession: SessionFetch;
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<boolean>;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  profile: null,
  loading: true,
  sessionError: '',
  sessionExpired: false,
  retrySession: async () => {},
  fetchWithSession: async () => { throw new Error(SESSION_EXPIRED); },
  signInWithGoogle: async () => {},
  signOut: async () => false,
});

export const useAuth = () => useContext(AuthContext);

export default function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profileResult, setProfileResult] = useState<{ userId: string; data: UserProfile | null } | null>(null);
  const [checkingSession, setCheckingSession] = useState(true);
  const [sessionError, setSessionError] = useState('');
  const [sessionExpired, setSessionExpired] = useState(false);
  const currentSession = useRef<Session | null>(null);
  const rejectedToken = useRef<string | null>(null);
  const revision = useRef(0);
  const signingOut = useRef(false);

  const applySession = useCallback((next: Session | null, expired = false) => {
    if (next && next.access_token === rejectedToken.current) return;
    revision.current++;
    if (currentSession.current?.user.id !== next?.user.id) setProfileResult(null);
    currentSession.current = next;
    setUser(next?.user ?? null);
    setCheckingSession(false);
    setSessionError('');
    setSessionExpired((previous) => next ? false : previous || expired);
  }, []);

  const retrySession = useCallback(async () => {
    const version = revision.current;
    if (!currentSession.current) setCheckingSession(true);
    try {
      const session = await readSession();
      if (revision.current === version) applySession(session, !session && Boolean(currentSession.current));
    } catch {
      if (revision.current === version) {
        setSessionError(SESSION_UNAVAILABLE);
        setCheckingSession(false);
      }
    }
  }, [applySession]);

  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      // Profile requests run separately so the auth callback can release its lock.
      if (event === 'INITIAL_SESSION') return;
      if (session || event === 'SIGNED_OUT') {
        applySession(session, event === 'SIGNED_OUT' && Boolean(currentSession.current) && !signingOut.current);
      }
    });
    void retrySession();
    return () => {
      revision.current += 1;
      subscription.unsubscribe();
    };
  }, [applySession, retrySession]);

  const userId = user?.id;
  useEffect(() => {
    if (!userId) return;
    const controller = new AbortController();
    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(5000)]);
    async function loadProfile(id: string) {
      let profile: UserProfile | null = null;
      try {
        const { data } = await supabase.from('users').select('*').eq('id', id).abortSignal(signal).single();
        profile = data;
      } finally {
        if (!controller.signal.aborted && currentSession.current?.user.id === id) setProfileResult({ userId: id, data: profile });
      }
    }
    void loadProfile(userId).catch(() => {});
    return () => controller.abort();
  }, [userId]);

  const fetchWithSession: SessionFetch = async (path, init) => {
    const startedWith = currentSession.current;
    const owner = startedWith?.user.id;
    const initial = await readSession();
    init.signal?.throwIfAborted();
    if (!initial) {
      if (!currentSession.current || currentSession.current.access_token === startedWith?.access_token) applySession(null, true);
      throw new SessionRequestError(SESSION_EXPIRED);
    }
    if (initial.user.id !== owner) throw new SessionRequestError('Akun login berubah. Jalankan permintaan lagi.');

    function send(session: Session) {
      const headers = new Headers(init.headers);
      headers.set('Authorization', `Bearer ${session.access_token}`);
      return fetch(path, { ...init, headers });
    }

    const response = await send(initial);
    if (response.status !== 401) return response;

    init.signal?.throwIfAborted();
    const renewed = await renewRejectedSession(initial);
    init.signal?.throwIfAborted();
    if (!renewed) {
      if (!currentSession.current || currentSession.current.access_token === initial.access_token) applySession(null, true);
      throw new SessionRequestError(SESSION_EXPIRED);
    }
    if (renewed.user.id !== owner || currentSession.current?.user.id !== owner) throw new SessionRequestError('Akun login berubah. Jalankan permintaan lagi.');

    const retry = await send(renewed);
    if (retry.status !== 401) return retry;

    init.signal?.throwIfAborted();
    const latest = await readSession();
    init.signal?.throwIfAborted();
    if (!latest || latest.access_token === renewed.access_token) {
      if (currentSession.current && currentSession.current.access_token !== renewed.access_token) return retry;
      rejectedToken.current = renewed.access_token;
      applySession(null, true);
      if (latest) void supabase.auth.signOut({ scope: 'local' }).catch(() => {});
    }
    return retry;
  };

  async function signInWithGoogle() {
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        queryParams: { hd: 'webmail.uad.ac.id' },
        redirectTo: `${window.location.origin}/dashboard`,
      },
    });
    if (error) setSessionError('Belum bisa membuka login Google. Coba lagi.');
  }

  async function signOut() {
    signingOut.current = true;
    try {
      const { error } = await supabase.auth.signOut();
      if (error) {
        setSessionError(SESSION_UNAVAILABLE);
        return false;
      }
      applySession(null);
      return true;
    } catch {
      setSessionError(SESSION_UNAVAILABLE);
      return false;
    } finally {
      signingOut.current = false;
    }
  }

  const profile = profileResult?.userId === userId ? profileResult?.data ?? null : null;
  const loading = checkingSession || Boolean(userId && profileResult?.userId !== userId);
  return (
    <AuthContext.Provider value={{ user, profile, loading, sessionError, sessionExpired, retrySession, fetchWithSession, signInWithGoogle, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}
