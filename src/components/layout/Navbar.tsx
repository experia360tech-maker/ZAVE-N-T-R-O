import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import {
  Search, ShoppingBag, Heart, User, Menu, X,
  ShieldCheck, LogOut, GitCompare
} from 'lucide-react';
import { RootState, AppDispatch } from '@/store';
import { supabase } from '@/lib/supabase';
import type { Category } from '@/types/database';
import { signOutUser } from '@/store/slices/authSlice';
import { isSupabaseConfigured } from '@/lib/supabase';

export function Navbar() {
  const navigate = useNavigate();
  const dispatch = useDispatch<AppDispatch>();
  const { user, profile } = useSelector((s: RootState) => s.auth);
  const cartCount = useSelector((s: RootState) =>
    s.cart.items.reduce((sum, i) => sum + i.quantity, 0)
  );
  const wishlistCount = useSelector((s: RootState) => s.wishlist.productIds.length);
  const compareCount = useSelector((s: RootState) => s.ui.compareIds.length);

  const [categories, setCategories] = useState<Category[]>([]);
  const [freeShippingThreshold, setFreeShippingThreshold] = useState<number | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    if (!isSupabaseConfigured) {
      setCategories([]);
      return;
    }
    Promise.all([
      supabase.from('categories').select('*').eq('is_visible', true).order('display_order'),
      supabase.from('website_settings').select('free_shipping_threshold').limit(1).maybeSingle(),
    ]).then(([categoryResult, settingsResult]) => {
      if (categoryResult.data) setCategories(categoryResult.data);
      if (settingsResult.data?.free_shipping_threshold != null) setFreeShippingThreshold(Number(settingsResult.data.free_shipping_threshold));
    });
  }, []);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      navigate(`/shop?q=${encodeURIComponent(searchQuery.trim())}`);
      setMobileMenuOpen(false);
    }
  };

  const dashboardRoute =
    profile?.role === 'admin'
      ? '/admin'
      : profile?.role === 'vendor'
        ? '/vendor'
        : '/dashboard';

  const womenCategory = categories.find((category) => /women/i.test(`${category.name} ${category.slug}`))?.slug;
  const menCategory = categories.find((category) => /\bmen(?:'s|s)?\b/i.test(`${category.name} ${category.slug}`))?.slug;
  const navigation = [
    { label: 'New Arrivals', to: '/shop?sort=newest' },
    { label: 'Shop', to: '/shop' },
    { label: 'Women', to: womenCategory ? `/shop?category=${womenCategory}` : '/shop?q=women' },
    { label: 'Men', to: menCategory ? `/shop?category=${menCategory}` : '/shop?q=men' },
    { label: 'Trending', to: '/shop?sort=trending' },
    { label: 'Collections', to: '/shop?sort=bestselling' },
    { label: 'Sale', to: '/shop?filter=sale', sale: true },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-[#E9E3D8] bg-white/95 backdrop-blur-md">
      {/* Announcement Bar */}
      {freeShippingThreshold != null && <div className="bg-[#123C3A] px-4 py-2 text-center text-xs font-medium text-[#F7F4ED]">
        Complimentary shipping on orders above ₹{freeShippingThreshold.toLocaleString('en-IN')}
      </div>}

      {/* Main Header */}
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-3 py-3 sm:gap-4 sm:px-6 lg:px-8">
        <div className="flex min-w-0 items-center gap-1.5 sm:gap-3">
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="shrink-0 rounded-lg p-2 text-[#202B2A] hover:bg-[#E9E3D8]/50 lg:hidden"
            aria-label="Toggle menu"
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
          <Link to="/" className="flex min-w-0 items-center gap-2">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#123C3A] font-display text-base font-bold text-[#D5A56D] sm:h-9 sm:w-9 sm:text-lg">
              V
            </div>
            <div>
              <span className="font-display text-xl font-bold tracking-tight text-[#123C3A] sm:text-2xl">
                Madora
              </span>
            </div>
          </Link>
        </div>

        {/* Global Search Bar */}
        <form onSubmit={handleSearch} className="hidden flex-1 max-w-md lg:flex">
          <div className="relative w-full">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 z-10 h-4 w-4 -translate-y-1/2 text-[#758B83]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search sarees, linen blazers, juttis, skincare..."
              className="block h-10 w-full rounded-full border border-[#E9E3D8] bg-[#F7F4ED] py-2 pl-12 pr-4 text-sm leading-5 text-[#202B2A] placeholder:text-[#758B83] focus:border-[#123C3A] focus:bg-white focus:outline-none"
            />
        </div>
        </form>

        {/* Action Icons */}
        <div className="flex shrink-0 items-center gap-0.5 sm:gap-2 lg:gap-3">
          {compareCount > 0 && (
            <Link
              to="/compare"
              className="relative rounded-full p-1.5 text-[#202B2A] hover:bg-[#E9E3D8]/50 sm:p-2"
              title="Compare Products"
            >
              <GitCompare className="h-5 w-5" />
              <span className="absolute -right-0.5 -top-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-[#D5A56D] text-[10px] font-bold text-[#202B2A]">
                {compareCount}
              </span>
            </Link>
          )}

          <Link
            to="/dashboard/wishlist"
            className="relative rounded-full p-1.5 text-[#202B2A] hover:bg-[#E9E3D8]/50 sm:p-2"
            title="Wishlist"
          >
            <Heart className="h-5 w-5" />
            {wishlistCount > 0 && (
              <span className="absolute -right-0.5 -top-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-[#B95D50] text-[10px] font-bold text-white">
                {wishlistCount}
              </span>
            )}
          </Link>

          <Link
            to="/cart"
            className="relative rounded-full p-1.5 text-[#202B2A] hover:bg-[#E9E3D8]/50 sm:p-2"
            title="Shopping Bag"
          >
            <ShoppingBag className="h-5 w-5" />
            {cartCount > 0 && (
              <span className="absolute -right-0.5 -top-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-[#123C3A] text-[10px] font-bold text-white">
                {cartCount}
              </span>
            )}
          </Link>

          {user && profile ? (
            <div className="flex items-center gap-1.5">
              <Link
                to={dashboardRoute}
                className="flex items-center gap-2 rounded-full bg-[#E9E3D8]/60 px-3 py-1.5 text-xs font-semibold text-[#123C3A] hover:bg-[#E9E3D8]"
              >
                {profile.role === 'admin' ? (
                  <ShieldCheck className="h-4 w-4 text-[#123C3A]" />
                ) : (
                  <User className="h-4 w-4" />
                )}
                <span className="hidden md:inline max-w-[110px] truncate">
                  {profile.full_name || 'Account'}
                </span>
              </Link>
              <button
                onClick={() => dispatch(signOutUser())}
                className="rounded-full p-2 text-[#758B83] hover:bg-[#E9E3D8]/50 hover:text-[#B95D50]"
                title="Logout"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <Link to="/login" className="btn-primary shrink-0 px-2.5 py-1.5 text-[11px] sm:px-4 sm:text-xs">
              Sign In
            </Link>
          )}
        </div>
      </div>

      {/* Desktop Navigation */}
      <nav className="hidden border-t border-[#E9E3D8]/70 bg-white lg:block">
        <div className="mx-auto flex max-w-7xl items-center justify-center gap-5 px-4 text-sm font-medium sm:gap-7 sm:px-6 lg:px-8">
          {navigation.map((item) => (
            <Link
              key={item.label}
              to={item.to}
              className={`py-3 transition hover:text-[#123C3A] ${item.sale ? 'font-semibold text-[#B95D50]' : 'text-[#202B2A]'}`}
            >
              {item.label}
            </Link>
          ))}
        </div>
      </nav>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="border-t border-[#E9E3D8] bg-white px-4 py-4 lg:hidden">
          <form onSubmit={handleSearch} className="mb-4">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 z-10 h-4 w-4 -translate-y-1/2 text-[#758B83]" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search fashion & lifestyle..."
                className="input-field block h-11 pl-12 pr-4"
              />
            </div>
          </form>
          <div className="grid grid-cols-2 gap-2 text-sm">
            {navigation.map((item) => (
              <Link
                key={item.label}
                to={item.to}
                onClick={() => setMobileMenuOpen(false)}
                className={`rounded-lg px-3 py-2 hover:bg-[#F7F4ED] ${item.sale ? 'font-semibold text-[#B95D50]' : 'text-[#202B2A]'}`}
              >
                {item.label}
              </Link>
            ))}
          </div>
        </div>
      )}
    </header>
  );
}
