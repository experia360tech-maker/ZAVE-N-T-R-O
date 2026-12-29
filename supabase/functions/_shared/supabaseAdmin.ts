import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.4';

export function getSupabaseAdmin() {
  const url = Deno.env.get('SUPABASE_URL') ?? '';
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
  return createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export async function getAuthenticatedUser(req: Request) {
  const authHeader = req.headers.get('Authorization');
  if (!authHeader) return { user: null, error: 'Missing Authorization header' };

  const url = Deno.env.get('SUPABASE_URL') ?? '';
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? '';
  const client = createClient(url, anonKey, {
    global: { headers: { Authorization: authHeader } },
  });

  const { data: { user }, error } = await client.auth.getUser();
  if (error || !user) return { user: null, error: error?.message ?? 'Unauthorized' };

  const { data: profile, error: profileError } = await getSupabaseAdmin()
    .from('profiles')
    .select('is_active')
    .eq('id', user.id)
    .maybeSingle();
  if (profileError || !profile?.is_active) {
    return { user: null, error: 'This account is inactive or unavailable' };
  }
  return { user, error: null };
}
