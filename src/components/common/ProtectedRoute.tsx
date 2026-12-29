import { Navigate, useLocation } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { RootState } from '@/store';
import type { UserRole } from '@/types/database';
import { isSupabaseConfigured } from '@/lib/supabase';

interface ProtectedRouteProps {
  allowedRoles: UserRole[];
  requireApprovedVendor?: boolean;
  children: React.ReactNode;
}

export function ProtectedRoute({
  allowedRoles,
  requireApprovedVendor = false,
  children,
}: ProtectedRouteProps) {
  const { user, profile, vendor, initialized, loading } = useSelector(
    (s: RootState) => s.auth
  );
  const location = useLocation();

  if (!initialized || loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-[#E9E3D8] border-t-[#123C3A]" />
      </div>
    );
  }

  if (!user || !profile) {
    const returnPath = `${location.pathname}${location.search}`;
    const loginPath = allowedRoles.includes('admin')
      ? `/admin/login?redirect=${encodeURIComponent(returnPath)}`
      : allowedRoles.length === 1 && allowedRoles[0] === 'vendor'
        ? `/vendor/login?redirect=${encodeURIComponent(returnPath)}`
        : `/login?redirect=${encodeURIComponent(returnPath)}`;
    return <Navigate to={loginPath} state={{ from: location }} replace />;
  }

  if (!profile.is_active) {
    return (
      <div className="mx-auto max-w-lg px-4 py-20 text-center">
        <div className="card-surface p-8">
          <h2 className="text-2xl font-semibold text-[#B95D50]">Account Deactivated</h2>
          <p className="mt-2 text-sm text-[#758B83]">
            Your account has been deactivated by an administrator. Please contact marketplace support for assistance.
          </p>
        </div>
      </div>
    );
  }

  if (!allowedRoles.includes(profile.role)) {
    const returnPath = `${location.pathname}${location.search}`;
    const loginPath = allowedRoles.includes('admin')
      ? `/admin/login?redirect=${encodeURIComponent(returnPath)}`
      : allowedRoles.length === 1 && allowedRoles[0] === 'vendor'
        ? `/vendor/login?redirect=${encodeURIComponent(returnPath)}`
        : `/login?redirect=${encodeURIComponent(returnPath)}`;
    return <Navigate to={loginPath} state={{ from: location }} replace />;
  }

  if (requireApprovedVendor && profile.role === 'vendor') {
    if (isSupabaseConfigured && (!vendor || vendor.status !== 'approved')) {
      return <Navigate to="/vendor/status" replace />;
    }
  }

  return <>{children}</>;
}
