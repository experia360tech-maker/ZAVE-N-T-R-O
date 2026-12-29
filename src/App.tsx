import { useEffect } from 'react';
import { BrowserRouter, Routes, Route, useLocation } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { AppDispatch, RootState } from '@/store';
import { fetchSessionAndProfile } from '@/store/slices/authSlice';
import { syncCartFromSupabase } from '@/store/slices/cartSlice';
import { fetchWishlist } from '@/store/slices/wishlistSlice';
import { supabase } from '@/lib/supabase';

import { Navbar } from '@/components/layout/Navbar';
import { Footer } from '@/components/layout/Footer';
import { ToastContainer } from '@/components/common/ToastContainer';
import { ProtectedRoute } from '@/components/common/ProtectedRoute';

import { HomePage } from '@/pages/HomePage';
import { ShopPage } from '@/pages/ShopPage';
import { ProductDetailPage } from '@/pages/ProductDetailPage';
import { CartPage } from '@/pages/CartPage';
import { CheckoutPage } from '@/pages/CheckoutPage';
import { ComparePage } from '@/pages/ComparePage';
import { LoginPage } from '@/pages/auth/LoginPage';
import { RegisterPage } from '@/pages/auth/RegisterPage';
import { ForgotPasswordPage, ResetPasswordPage } from '@/pages/auth/ForgotPasswordPage';
import { CustomerDashboard } from '@/pages/customer/CustomerDashboard';
import { VendorRegisterPage } from '@/pages/vendor/VendorRegisterPage';
import { VendorStatusPage } from '@/pages/vendor/VendorStatusPage';
import { VendorDashboard } from '@/pages/vendor/VendorDashboard';
import { VendorNotificationsPage } from '@/pages/vendor/VendorNotificationsPage';
import { AdminDashboard } from '@/pages/admin/AdminDashboard';
import { HelpCenterPage, ContactSupportPage, PolicyPage, NotFoundPage } from '@/pages/SupportPages';

export default function App() {
  const dispatch = useDispatch<AppDispatch>();
  const user = useSelector((s: RootState) => s.auth.user);

  useEffect(() => {
    dispatch(fetchSessionAndProfile());
    const { data: { subscription } } = supabase.auth.onAuthStateChange(() => {
      dispatch(fetchSessionAndProfile());
    });
    return () => subscription.unsubscribe();
  }, [dispatch]);

  useEffect(() => {
    if (user?.id) {
      dispatch(syncCartFromSupabase(user.id));
      dispatch(fetchWishlist(user.id));
    }
  }, [user?.id, dispatch]);

  return (
    <BrowserRouter basename={import.meta.env.BASE_URL}>
      <AppLayout />
    </BrowserRouter>
  );
}

function AppLayout() {
  const { pathname } = useLocation();
  const isAuthPage = ['/login', '/register', '/forgot-password', '/reset-password', '/vendor/login', '/admin/login'].includes(pathname);
  const isAdminOrVendorPage = pathname.startsWith('/admin') || pathname.startsWith('/vendor');
  const showStoreChrome = !isAuthPage && !isAdminOrVendorPage;

  return (
    <div className="flex min-h-screen min-w-0 flex-col bg-[#F7F4ED] text-[#202B2A]">
      {showStoreChrome && <Navbar />}
      <main className="min-w-0 flex-1">
        <Routes>
            {/* Public Customer Storefront */}
            <Route path="/" element={<HomePage />} />
            <Route path="/shop" element={<ShopPage />} />
            <Route path="/product/:slug" element={<ProductDetailPage />} />
            <Route path="/cart" element={<CartPage />} />
            <Route path="/compare" element={<ComparePage />} />
            <Route path="/help" element={<HelpCenterPage />} />
            <Route path="/contact" element={<ContactSupportPage />} />
            <Route path="/policy/returns" element={<PolicyPage type="returns" />} />
            <Route path="/policy/terms" element={<PolicyPage type="terms" />} />
            <Route path="/policy/privacy" element={<PolicyPage type="privacy" />} />

            {/* Auth */}
            <Route path="/login" element={<LoginPage />} />
            <Route path="/vendor/login" element={<LoginPage vendorMode />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/forgot-password" element={<ForgotPasswordPage />} />
            <Route path="/reset-password" element={<ResetPasswordPage />} />
            <Route path="/admin/login" element={<LoginPage adminMode />} />

            {/* Checkout (Authenticated) */}
            <Route
              path="/checkout"
              element={
                <ProtectedRoute allowedRoles={['customer', 'vendor', 'admin']}>
                  <CheckoutPage />
                </ProtectedRoute>
              }
            />

            {/* Customer Dashboard */}
            <Route
              path="/dashboard"
              element={
                <ProtectedRoute allowedRoles={['customer', 'vendor', 'admin']}>
                  <CustomerDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/dashboard/wishlist"
              element={
                <ProtectedRoute allowedRoles={['customer', 'vendor', 'admin']}>
                  <CustomerDashboard initialTab="wishlist" />
                </ProtectedRoute>
              }
            />
            <Route
              path="/dashboard/orders/:orderId"
              element={
                <ProtectedRoute allowedRoles={['customer', 'vendor', 'admin']}>
                  <CustomerDashboard initialTab="orders" />
                </ProtectedRoute>
              }
            />

            {/* Vendor Registration, Status & Approved Vendor Dashboard */}
            <Route path="/vendor/register" element={<VendorRegisterPage />} />
            <Route path="/vendor" element={<LoginPage vendorMode />} />
            <Route
              path="/vendor/status"
              element={
                <ProtectedRoute allowedRoles={['vendor']}>
                  <VendorStatusPage />
                </ProtectedRoute>
              }
            />
            {[
              ['/vendor/dashboard', 'overview'], ['/vendor/store', 'store'],
              ['/vendor/products', 'products'], ['/vendor/inventory', 'products'],
              ['/vendor/orders', 'orders'], ['/vendor/returns', 'orders'],
              ['/vendor/reviews', 'reviews'], ['/vendor/earnings', 'earnings'],
              ['/vendor/payments', 'earnings'], ['/vendor/reports', 'overview'],
              ['/vendor/settings', 'settings'], ['/vendor/profile', 'settings'],
            ].map(([path, tab]) => (
              <Route key={path} path={path} element={
                <ProtectedRoute allowedRoles={['vendor']} requireApprovedVendor>
                  <VendorDashboard initialTab={tab as 'overview' | 'store' | 'products' | 'orders' | 'reviews' | 'earnings' | 'settings'} />
                </ProtectedRoute>
              } />
            ))}
            <Route path="/vendor/notifications" element={<ProtectedRoute allowedRoles={['vendor']} requireApprovedVendor><VendorNotificationsPage /></ProtectedRoute>} />

            {/* Super Admin Panel */}
            <Route
              path="/admin/*"
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <AdminDashboard />
                </ProtectedRoute>
              }
            />

            {/* 404 */}
            <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </main>
      {showStoreChrome && <Footer />}
      <ToastContainer />
    </div>
  );
}
