import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useDispatch } from 'react-redux';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import { fetchSessionAndProfile } from '@/store/slices/authSlice';
import { syncCartFromSupabase } from '@/store/slices/cartSlice';
import { fetchWishlist } from '@/store/slices/wishlistSlice';
import { addToast } from '@/store/slices/uiSlice';
import { AppDispatch } from '@/store';
import { signInWithApi } from '@/lib/apiAuth';
import { setApiSession } from '@/store/slices/authSlice';

export function LoginPage({ adminMode = false, vendorMode = false }: { adminMode?: boolean; vendorMode?: boolean }) {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const dispatch = useDispatch<AppDispatch>();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const isVendorMode = vendorMode || searchParams.get('panel') === 'vendor';

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    if (!isSupabaseConfigured) {
      if (!import.meta.env.VITE_API_URL) {
        setLoading(false);
        dispatch(addToast({ title: 'Sign in is unavailable because no authentication backend is configured.', type: 'error' }));
        return;
      }
    }
    try {
      if (!isSupabaseConfigured && import.meta.env.VITE_API_URL) {
        const apiSession = await signInWithApi(email, password, adminMode ? 'admin' : isVendorMode ? 'vendor' : 'website');
        dispatch(setApiSession(apiSession.profile));
        await Promise.all([
          dispatch(syncCartFromSupabase(apiSession.profile.id)),
          dispatch(fetchWishlist(apiSession.profile.id)),
        ]);
        dispatch(addToast({ title: `Welcome back, ${apiSession.profile.full_name || 'Shopper'}!`, type: 'success' }));
        const redirect = searchParams.get('redirect');
        if (redirect) navigate(redirect);
        else if (apiSession.profile.role === 'admin') navigate('/admin');
        else if (apiSession.profile.role === 'vendor') navigate('/vendor/dashboard');
        else navigate('/dashboard');
        return;
      }

      const { data, error } = await supabase.auth.signInWithPassword({ email, password });
      if (error || !data.user) {
        dispatch(addToast({ title: error?.message ?? 'Sign in failed. Check your email and password.', type: 'error' }));
        return;
      }

      const res: any = await dispatch(fetchSessionAndProfile()).unwrap();
      if (!res?.profile) {
        dispatch(addToast({ title: 'Your account signed in, but its customer profile could not be loaded. Please try again or contact support.', type: 'error' }));
        return;
      }
      const role = res.profile.role;

      if (adminMode && role !== 'admin') {
        await supabase.auth.signOut();
        dispatch(addToast({ title: 'Access denied: Super Admin credentials required', type: 'error' }));
        return;
      }

      await Promise.all([
        dispatch(syncCartFromSupabase(data.user.id)),
        dispatch(fetchWishlist(data.user.id)),
      ]);

      dispatch(addToast({ title: `Welcome back, ${res.profile.full_name || 'Shopper'}!`, type: 'success' }));

      const redirect = searchParams.get('redirect');
      if (redirect) {
        navigate(redirect);
      } else if (role === 'admin') {
        navigate('/admin');
      } else if (role === 'vendor') {
        navigate(res?.vendor?.status === 'approved' ? '/vendor/dashboard' : '/vendor/status');
      } else {
        navigate('/dashboard');
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Sign in failed. Please try again.';
      dispatch(addToast({ title: message, type: 'error' }));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-md px-4 py-16">
      <div className="card-surface p-8">
        <span className="text-xs font-bold uppercase tracking-widest text-[#D5A56D]">
          {adminMode ? 'Super Admin Portal' : isVendorMode ? 'Vendor Portal' : 'Member Sign In'}
        </span>
        <h1 className="mt-1 font-display text-3xl font-bold text-[#123C3A]">
          {adminMode ? 'Marketplace Administration' : isVendorMode ? 'Vendor Sign In' : 'Welcome Back'}
        </h1>
        <form onSubmit={handleLogin} className="mt-6 space-y-4">
          <div>
            <label className="text-xs font-semibold uppercase text-[#758B83]">Email Address</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="input-field mt-1"
              placeholder="you@example.com"
            />
          </div>
          <div>
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold uppercase text-[#758B83]">Password</label>
              <Link to="/forgot-password" className="text-xs font-semibold text-[#123C3A] hover:underline">
                Forgot password?
              </Link>
            </div>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="input-field mt-1"
              placeholder="••••••••"
            />
          </div>
          <button type="submit" disabled={loading} className="btn-primary w-full py-3">
            {loading ? 'Signing in...' : 'Sign In'}
          </button>
        </form>

        {!adminMode && !isVendorMode && (
          <div className="mt-6 border-t border-[#E9E3D8] pt-4 text-center text-sm text-[#758B83]">
            New to Madora?{' '}
            <Link to="/register" className="font-semibold text-[#123C3A] hover:underline">
              Create an account
            </Link>
          </div>
        )}
        {isVendorMode && (
          <div className="mt-6 border-t border-[#E9E3D8] pt-4 text-center text-sm text-[#758B83]">
            Need a vendor account?{' '}
            <Link to="/vendor/register" className="font-semibold text-[#123C3A] hover:underline">
              Apply to sell
            </Link>
          </div>
        )}
        {!adminMode && !isVendorMode && (
          <div className="mt-3 text-center text-sm text-[#758B83]">
            Selling on Madora?{' '}
            <Link to="/vendor/login" className="font-semibold text-[#123C3A] hover:underline">
              Vendor sign in
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
