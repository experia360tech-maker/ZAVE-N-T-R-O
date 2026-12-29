import { AlertTriangle } from 'lucide-react';
import { isSupabaseConfigured } from '@/lib/supabase';
import { hasMarketplaceApi } from '@/lib/apiBase';

export function BackendSetupNotice() {
  if (isSupabaseConfigured || hasMarketplaceApi) return null;

  return (
    <div
      role="status"
      className="mx-auto mt-6 flex max-w-7xl items-start gap-3 rounded-xl border border-[#D9A37F] bg-[#FFF7ED] px-4 py-3 text-sm text-[#713F2B]"
    >
      <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
      <p>
        The marketplace catalog API is not configured. Add <code>VITE_API_URL</code> to{' '}
        <code>.env</code>, then restart the dev server.
      </p>
    </div>
  );
}
