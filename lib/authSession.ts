import { isAuthSessionMissingError } from '@supabase/supabase-js';
import type { AuthError, Session } from '@supabase/supabase-js';
import { supabase } from './supabase';

export const SESSION_UNAVAILABLE = 'Koneksi ke layanan login bermasalah. Coba lagi sebentar.';
export const SESSION_EXPIRED = 'Sesi login berakhir. Masuk kembali untuk melanjutkan.';

export class SessionRequestError extends Error {}

export type SessionFetch = (path: '/api/report-ai' | `/api/report-modules?${string}`, init: RequestInit) => Promise<Response>;

function resolveSession(session: Session | null, error: AuthError | null) {
  if (!error) return session;
  if (isAuthSessionMissingError(error) || error.status === 401 || error.status === 403 ||
      error.code === 'refresh_token_not_found' || error.code === 'refresh_token_already_used' ||
      error.code === 'session_not_found' || error.code === 'session_expired' || error.code === 'user_not_found') return null;
  throw new SessionRequestError(SESSION_UNAVAILABLE);
}

export async function readSession() {
  const { data, error } = await supabase.auth.getSession();
  return resolveSession(data.session, error);
}

let renewing: { userId: string; result: Promise<Session | null> } | undefined;

export async function renewRejectedSession(rejected: Session) {
  const current = await readSession();
  if (!current || current.user.id !== rejected.user.id || current.access_token !== rejected.access_token) return current;

  // Concurrent requests that received 401 share one refresh for this account.
  if (renewing?.userId === current.user.id) return renewing.result;

  const result = supabase.auth.refreshSession().then(({ data, error }) => resolveSession(data.session, error));
  renewing = { userId: current.user.id, result };
  try {
    return await result;
  } finally {
    if (renewing?.result === result) renewing = undefined;
  }
}
