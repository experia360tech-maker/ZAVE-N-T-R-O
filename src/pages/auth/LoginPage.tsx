import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useDispatch } from 'react-redux';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import { fetchSessionAndProfile } from '@/store/slices/authSlice';
import { syncCartFromSupabase } from '@/store/slices/cartSlice';
import { fetchWishlist } from '@/store/slices/wishlistSlice';
import { addToast } from '@/store/slices/uiSlice';
import { AppDispatch } from '@/store';

export function LoginPage({ adminMode = false }: { adminMode?: boolean }) {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const dispatch = useDispatch<AppDispatch>();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    if (!isSupabaseConfigured) {
      setLoading(false);
      dispatch(addToast({ title: 'Sign in is unavailable until the authentication backend is configured.', type: 'error' }));
      return;
    }
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error || !data.user) {
      setLoading(false);
      dispatch(addToast({ title: error?.message ?? 'Invalid credentials', type: 'error' }));
      return;
    }

    const res: any = await dispatch(fetchSessionAndProfile()).unwrap();
    const role = res?.profile?.role;

    if (adminMode && role !== 'admin') {
      await supabase.auth.signOut();
      setLoading(false);
      dispatch(addToast({ title: 'Access denied: Super Admin credentials required', type: 'error' }));
      return;
    }

    await Promise.all([
      dispatch(syncCartFromSupabase(data.user.id)),
      dispatch(fetchWishlist(data.user.id)),
    ]);

    setLoading(false);
    dispatch(addToast({ title: `Welcome back, ${res?.profile?.full_name || 'Shopper'}!`, type: 'success' }));

    const redirect = searchParams.get('redirect');
    if (redirect) {
      navigate(redirect);
    } else if (role === 'admin') {
      navigate('/admin');
    } else if (role === 'vendor') {
      navigate(res?.vendor?.status === 'approved' ? '/vendor' : '/vendor/status');
    } else {
      navigate('/dashboard');
    }
  };

  return (
    <div className="mx-auto max-w-md px-4 py-16">
      <div className="card-surface p-8">
        <span className="text-xs font-bold uppercase tracking-widest text-[#D5A56D]">
          {adminMode ? 'Super Admin Portal' : 'Member Sign In'}
        </span>
        <h1 className="mt-1 font-display text-3xl font-bold text-[#123C3A]">
          {adminMode ? 'Marketplace Administration' : 'Welcome Back'}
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

        {!adminMode && (
          <div className="mt-6 border-t border-[#E9E3D8] pt-4 text-center text-sm text-[#758B83]">
            New to Madora?{' '}
            <Link to="/register" className="font-semibold text-[#123C3A] hover:underline">
              Create an account
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
