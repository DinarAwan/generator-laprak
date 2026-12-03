import { createClient, isAuthRetryableFetchError } from '@supabase/supabase-js';

export async function verifyReportAccess(request: Request): Promise<200 | 401 | 503> {
  const token = request.headers.get('authorization')?.match(/^Bearer (\S+)$/i)?.[1];
  if (!token) return 401;

  const auth = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  const { data: { user }, error } = await auth.auth.getUser(token);
  if (user) return 200;
  if (error && (isAuthRetryableFetchError(error) || !error.status || error.status === 429 || error.status >= 500)) return 503;
  return 401;
}
