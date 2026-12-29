import type { Profile, UserRole } from '@/types/database';

const API_SESSION_KEY = 'madora_api_session';
const apiBaseUrl = import.meta.env.VITE_API_URL?.replace(/\/+$/, '');

export interface ApiSession {
  token: string | null;
  profile: Profile;
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' ? value as Record<string, unknown> : {};
}

function toProfile(user: Record<string, unknown>, panel: 'website' | 'vendor' | 'admin'): Profile {
  const rawRole = String(user.role ?? user.user_type ?? user.type ?? '');
  const role: UserRole = panel === 'admin' || rawRole === 'admin'
    ? 'admin'
    : panel === 'vendor' || rawRole === 'vendor' || rawRole === 'seller'
      ? 'vendor'
      : 'customer';
  return {
    id: String(user.id ?? user.uuid ?? user.user_id ?? ''),
    role,
    full_name: String(user.full_name ?? user.name ?? user.business_name ?? ''),
    email: String(user.email ?? ''),
    phone: user.phone == null ? null : String(user.phone),
    avatar_url: user.avatar_url == null ? null : String(user.avatar_url),
    date_of_birth: user.date_of_birth == null ? null : String(user.date_of_birth),
    gender: user.gender == null ? null : String(user.gender),
    is_active: user.is_active !== false && user.status !== 'inactive',
    created_at: String(user.created_at ?? new Date().toISOString()),
  };
}

export async function signInWithApi(email: string, password: string, panel: 'website' | 'vendor' | 'admin', remember = true): Promise<ApiSession> {
  if (!apiBaseUrl) throw new Error('The marketplace API is not configured.');
  let response: Response;
  try {
    response = await fetch(`${apiBaseUrl}/api/v1/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ email, password, panel }),
    });
  } catch {
    throw new Error('Could not reach the marketplace sign-in API. Check that VITE_API_URL is correct, the API is online, and its CORS settings allow this site.');
  }

  const body = asRecord(await response.json().catch(() => ({})));
  if (!response.ok) {
    const errors = asRecord(body.errors);
    const firstFieldError = Object.values(errors).flatMap((value) => Array.isArray(value) ? value : [value])[0];
    throw new Error(String(firstFieldError ?? body.message ?? `Sign in failed (${response.status}).`));
  }

  const data = asRecord(body.data);
  const user = asRecord(body.user ?? data.user ?? data.customer ?? data.account ?? body.data);
  const tokenValue = body.token ?? body.access_token ?? data.token ?? data.access_token;
  const profile = toProfile(user, panel);
  if (!profile.id || !profile.email) {
    throw new Error('The API sign-in response did not include a customer account.');
  }

  const session: ApiSession = {
    token: typeof tokenValue === 'string' ? tokenValue : null,
    profile,
  };
  const sessionStore = remember ? localStorage : sessionStorage;
  const otherStore = remember ? sessionStorage : localStorage;
  otherStore.removeItem(API_SESSION_KEY);
  sessionStore.setItem(API_SESSION_KEY, JSON.stringify(session));
  return session;
}

export function getStoredApiSession(): ApiSession | null {
  try {
    const stored = localStorage.getItem(API_SESSION_KEY) ?? sessionStorage.getItem(API_SESSION_KEY);
    if (!stored) return null;
    const value = JSON.parse(stored) as ApiSession;
    return value?.profile?.id ? value : null;
  } catch {
    return null;
  }
}

export function clearStoredApiSession() {
  localStorage.removeItem(API_SESSION_KEY);
  sessionStorage.removeItem(API_SESSION_KEY);
}
