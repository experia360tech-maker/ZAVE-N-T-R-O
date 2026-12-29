import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useDispatch } from 'react-redux';
import { isSupabaseConfigured, setRememberAuthSession, supabase } from '@/lib/supabase';
import { fetchSessionAndProfile } from '@/store/slices/authSlice';
import { syncCartFromSupabase } from '@/store/slices/cartSlice';
import { fetchWishlist } from '@/store/slices/wishlistSlice';
import { addToast } from '@/store/slices/uiSlice';
import { AppDispatch } from '@/store';
import { signInWithApi } from '@/lib/apiAuth';
import { setApiSession } from '@/store/slices/authSlice';
import { ArrowRight, Eye, EyeOff, LockKeyhole, Mail, RotateCcw, Sparkles, Truck } from 'lucide-react';
import { fetchApiProducts } from '@/lib/catalogApi';

export function LoginPage({ adminMode = false, vendorMode = false }: { adminMode?: boolean; vendorMode?: boolean }) {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const dispatch = useDispatch<AppDispatch>();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [welcomeImage, setWelcomeImage] = useState<string | null>(null);
  const isVendorMode = vendorMode || searchParams.get('panel') === 'vendor';

  useEffect(() => {
    let cancelled = false;
    async function loadWelcomeImage() {
      if (isSupabaseConfigured) {
        const { data } = await supabase.from('banners').select('image_url').eq('placement', 'hero').eq('is_active', true).order('display_order').limit(1).maybeSingle();
        if (!cancelled && data?.image_url) {
          setWelcomeImage(data.image_url);
          return;
        }
      }
      if (import.meta.env.VITE_API_URL) {
        try {
          const products = await fetchApiProducts();
          const image = products.find((product) => product.product_images?.[0]?.image_url)?.product_images?.[0]?.image_url;
          if (!cancelled && image) setWelcomeImage(image);
        } catch {
          // The panel keeps its image-free editorial layout when live media is unavailable.
        }
      }
    }
    void loadWelcomeImage();
    return () => { cancelled = true; };
  }, []);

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
      setRememberAuthSession(rememberMe);
      if (!isSupabaseConfigured && import.meta.env.VITE_API_URL) {
        const apiSession = await signInWithApi(email, password, adminMode ? 'admin' : isVendorMode ? 'vendor' : 'website', rememberMe);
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
    <div className="min-h-screen bg-[#F7F4ED] px-4 py-6 sm:px-6 sm:py-10 lg:flex lg:items-center lg:justify-center">
      <div className="mx-auto grid w-full max-w-6xl overflow-hidden rounded-2xl border border-[#E9E3D8] bg-white shadow-[0_24px_80px_rgba(32,43,42,0.10)] lg:min-h-[680px] lg:grid-cols-[0.92fr_1.08fr]">
        <section className="relative isolate flex min-h-[380px] flex-col justify-end overflow-hidden bg-[#E9E3D8] p-7 sm:p-10 lg:min-h-full lg:justify-center lg:p-12">
          {welcomeImage && <img src={welcomeImage} alt="" className="absolute inset-0 -z-20 h-full w-full object-cover" />}
          <div className="absolute inset-0 -z-10 bg-gradient-to-t from-[#F7F4ED]/95 via-[#F7F4ED]/65 to-[#F7F4ED]/25 lg:bg-gradient-to-r lg:from-[#F7F4ED]/95 lg:via-[#F7F4ED]/75 lg:to-[#F7F4ED]/15" />
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#202B2A]">Welcome back to</p>
          <h2 className="mt-2 font-display text-5xl font-semibold leading-none text-[#123C3A] sm:text-6xl">Madora</h2>
          <p className="mt-4 max-w-sm text-sm leading-6 text-[#202B2A] sm:text-base">Discover curated fashion, exclusive collections and independent Indian ateliers.</p>
          <ul className="mt-8 grid gap-4 sm:grid-cols-3 lg:grid-cols-1">
            <li className="flex items-center gap-3"><span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-white/70 text-[#123C3A]"><Sparkles className="h-5 w-5" /></span><span><strong className="block text-sm text-[#202B2A]">Curated Collections</strong><span className="text-xs text-[#52625D]">Timeless styles for every occasion</span></span></li>
            <li className="flex items-center gap-3"><span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-white/70 text-[#123C3A]"><Truck className="h-5 w-5" /></span><span><strong className="block text-sm text-[#202B2A]">Fast & Reliable Delivery</strong><span className="text-xs text-[#52625D]">Across India</span></span></li>
            <li className="flex items-center gap-3"><span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-white/70 text-[#123C3A]"><RotateCcw className="h-5 w-5" /></span><span><strong className="block text-sm text-[#202B2A]">Easy Returns</strong><span className="text-xs text-[#52625D]">Review our returns policy</span></span></li>
          </ul>
        </section>

        <section className="flex items-center justify-center p-5 sm:p-10 lg:p-12">
          <div className="w-full max-w-md">
            <div className="text-center">
              <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#B8794A]">{adminMode ? 'Marketplace administration' : isVendorMode ? 'Vendor portal' : 'Welcome back'}</p>
              <h1 className="mt-1 font-display text-4xl font-semibold text-[#123C3A] sm:text-5xl">Sign In</h1>
              <p className="mt-2 text-sm text-[#52625D]">Access your Madora account</p>
            </div>
            <form onSubmit={handleLogin} className="mt-8 space-y-5">
              <div>
                <label htmlFor="signin-email" className="text-sm font-semibold text-[#202B2A]">Email Address <span className="text-red-600">*</span></label>
                <div className="relative mt-2">
                  <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-[#758B83]" />
                  <input id="signin-email" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className="input-field h-12 pl-11" placeholder="Enter your email" />
                </div>
              </div>
              <div>
                <div className="flex items-center justify-between gap-3">
                  <label htmlFor="signin-password" className="text-sm font-semibold text-[#202B2A]">Password <span className="text-red-600">*</span></label>
                  <Link to="/forgot-password" className="text-xs font-semibold text-[#123C3A] underline underline-offset-4 hover:text-[#B8794A]">Forgot password?</Link>
                </div>
                <div className="relative mt-2">
                  <LockKeyhole className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-[#758B83]" />
                  <input id="signin-password" type={showPassword ? 'text' : 'password'} required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} className="input-field h-12 pl-11 pr-12" placeholder="Enter your password" />
                  <button type="button" aria-label={showPassword ? 'Hide password' : 'Show password'} onClick={() => setShowPassword((visible) => !visible)} className="absolute inset-y-0 right-0 grid w-12 place-items-center text-[#52625D]">
                    {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                  </button>
                </div>
              </div>
              <label className="flex cursor-pointer items-center gap-2.5 text-sm text-[#202B2A]">
                <input type="checkbox" checked={rememberMe} onChange={(e) => setRememberMe(e.target.checked)} className="h-4 w-4 rounded border-[#758B83] accent-[#123C3A]" />
                Remember me
              </label>
              <button type="submit" disabled={loading} className="flex h-12 w-full items-center justify-center gap-2 rounded-lg bg-[#06443E] px-5 text-sm font-semibold text-white transition hover:bg-[#0D2C2A] disabled:cursor-not-allowed disabled:opacity-60">
                {loading ? 'Signing in…' : <>Sign In <ArrowRight className="h-4 w-4" /></>}
              </button>
            </form>
            {!adminMode && <div className="mt-6 border-t border-[#E9E3D8] pt-5 text-center text-sm text-[#52625D]">
              {isVendorMode ? <>Need a vendor account? <Link to="/vendor/register" className="font-semibold text-[#123C3A] hover:underline">Apply to sell</Link></> : <>Don’t have an account? <Link to="/register" className="font-semibold text-[#123C3A] hover:underline">Create Account</Link><p className="mt-3 text-xs">Selling on Madora? <Link to="/vendor/login" className="font-semibold text-[#123C3A] hover:underline">Vendor sign in</Link></p></>}
            </div>}
          </div>
        </section>
      </div>
    </div>
  );
}
