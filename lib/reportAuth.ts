import { createClient, isAuthRetryableFetchError } from '@supabase/supabase-js';

export async function verifyReportAccess(request: Request): Promise<{ status: 200; userId: string } | { status: 401 | 503 }> {
  const token = request.headers.get('authorization')?.match(/^Bearer (\S+)$/i)?.[1];
  if (!token) return { status: 401 };

  const auth = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  const { data: { user }, error } = await auth.auth.getUser(token);
  if (user) return { status: 200, userId: user.id };
  if (error && (isAuthRetryableFetchError(error) || !error.status || error.status === 429 || error.status >= 500)) return { status: 503 };
  return { status: 401 };
}
