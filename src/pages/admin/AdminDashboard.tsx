import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import {
  LayoutDashboard, Store, Users, Package, ShoppingBag, FolderTree, Tag,
  Percent, Wallet, Ticket, Image as ImageIcon, BarChart3, Settings, Bell, RotateCcw, Star,
  Download, LogOut, Check, X, Ban, RefreshCw
} from 'lucide-react';
import { AppDispatch } from '@/store';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import { exportToCSV, formatINR, slugify } from '@/lib/format';
import { addToast } from '@/store/slices/uiSlice';
import { signOutUser } from '@/store/slices/authSlice';
import type { Subcategory } from '@/types/database';
import { invalidatePublicCatalogCache } from '@/lib/catalogApi';

type AdminTab =
  | 'overview'
  | 'vendors'
  | 'customers'
  | 'products'
  | 'orders'
  | 'returns'
  | 'reviews'
  | 'categories'
  | 'brands'
  | 'commissions'
  | 'payouts'
  | 'coupons'
  | 'banners'
  | 'reports'
  | 'settings'
  | 'notifications';

const toDateTimeLocal = (value: string | Date) => {
  const date = new Date(value);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
};

export function AdminDashboard() {
  const navigate = useNavigate();
  const dispatch = useDispatch<AppDispatch>();

  const [tab, setTab] = useState<AdminTab>('overview');
  const [vendors, setVendors] = useState<any[]>([]);
  const [customers, setCustomers] = useState<any[]>([]);
  const [products, setProducts] = useState<any[]>([]);
  const [orders, setOrders] = useState<any[]>([]);
  const [returns, setReturns] = useState<any[]>([]);
  const [refunds, setRefunds] = useState<any[]>([]);
  const [reviews, setReviews] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [subcategories, setSubcategories] = useState<Subcategory[]>([]);
  const [brands, setBrands] = useState<any[]>([]);
  const [commissions, setCommissions] = useState<any[]>([]);
  const [payouts, setPayouts] = useState<any[]>([]);
  const [coupons, setCoupons] = useState<any[]>([]);
  const [banners, setBanners] = useState<any[]>([]);
  const [notifications, setNotifications] = useState<any[]>([]);
  const [tickets, setTickets] = useState<any[]>([]);
  const [settings, setSettings] = useState<any | null>(null);

  // Filters & Modals
  const [vendorFilter, setVendorFilter] = useState('all');
  const [selectedVendor, setSelectedVendor] = useState<any | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [payoutRefMap, setPayoutRefMap] = useState<Record<string, string>>({});
  const [orderSearch, setOrderSearch] = useState('');
  const [customerSearch, setCustomerSearch] = useState('');
  const [selectedCustomerId, setSelectedCustomerId] = useState<string | null>(null);
  const [productFilter, setProductFilter] = useState('all');
  const [dashboardRange, setDashboardRange] = useState('month');
  const [customFrom, setCustomFrom] = useState('');
  const [customTo, setCustomTo] = useState('');
  const [productReject, setProductReject] = useState<{ id: string; reason: string } | null>(null);
  const [returnNotes, setReturnNotes] = useState<Record<string, string>>({});

  // Forms for Category, Brand, Coupon, Banner
  const [newCat, setNewCat] = useState({ name: '', description: '', image_url: '', commission_rate: '12' });
  const [editingCategoryId, setEditingCategoryId] = useState<string | null>(null);
  const [newSubcategory, setNewSubcategory] = useState({ category_id: '', name: '', description: '' });
  const [newBrand, setNewBrand] = useState({ name: '', description: '' });
  const [newCoupon, setNewCoupon] = useState({
    code: '', description: '', discount_type: 'percentage', discount_value: '15',
    min_order_value: '1500', max_discount: '1000', usage_limit: '100',
    start_date: toDateTimeLocal(new Date()),
    expiry_date: toDateTimeLocal(new Date(Date.now() + 90 * 86400000)),
  });
  const [editingCouponId, setEditingCouponId] = useState<string | null>(null);
  const [newBanner, setNewBanner] = useState({
    title: '', subtitle: '', cta_text: 'Shop Now', cta_link: '/shop', image_url: '', placement: 'hero',
  });

  async function loadAdminData() {
    if (!isSupabaseConfigured) return;
    const [vRes, cRes, pRes, oRes, retRes, refRes, revRes, catRes, subcatRes, brRes, comRes, payRes, coupRes, banRes, nRes, tRes, setRes] =
      await Promise.all([
        supabase.from('vendors').select('*, profiles(full_name, email), stores(*), vendor_applications(*), vendor_documents(*)').order('created_at', { ascending: false }),
        supabase.from('profiles').select('*').eq('role', 'customer').order('created_at', { ascending: false }),
        supabase.from('products').select('*, categories(name), stores(name)').order('created_at', { ascending: false }),
        supabase.from('orders').select('*, profiles(full_name, email), suborders(*, stores(name))').order('created_at', { ascending: false }),
        supabase.from('returns').select('*, profiles(full_name, email), orders(order_number), suborders(suborder_number, stores(name)), order_items(product_name, quantity)').order('created_at', { ascending: false }),
        supabase.from('refunds').select('*, profiles(full_name, email), orders(order_number)').order('created_at', { ascending: false }),
        supabase.from('reviews').select('*, profiles(full_name, email), products(name, stores(name))').order('created_at', { ascending: false }),
        supabase.from('categories').select('*').order('display_order'),
        supabase.from('subcategories').select('*, categories(name)').order('display_order'),
        supabase.from('brands').select('*').order('name'),
        supabase.from('commissions').select('*, vendors(stores(name))').order('created_at', { ascending: false }),
        supabase.from('payouts').select('*, vendors(stores(name))').order('requested_at', { ascending: false }),
        supabase.from('coupons').select('*').order('created_at', { ascending: false }),
        supabase.from('banners').select('*').order('display_order'),
        supabase.from('notifications').select('*').eq('target_role', 'admin').order('created_at', { ascending: false }).limit(30),
        supabase.from('support_tickets').select('*, profiles(full_name, email)').order('created_at', { ascending: false }),
        supabase.from('website_settings').select('*').limit(1).single(),
      ]);

    if (vRes.data) setVendors(vRes.data);
    if (cRes.data) setCustomers(cRes.data);
    if (pRes.data) setProducts(pRes.data);
    if (oRes.data) setOrders(oRes.data);
    if (retRes.data) setReturns(retRes.data);
    if (refRes.data) setRefunds(refRes.data);
    if (revRes.data) setReviews(revRes.data);
    if (catRes.data) setCategories(catRes.data);
    if (subcatRes.data) setSubcategories(subcatRes.data as Subcategory[]);
    if (brRes.data) setBrands(brRes.data);
    if (comRes.data) setCommissions(comRes.data);
    if (payRes.data) setPayouts(payRes.data);
    if (coupRes.data) setCoupons(coupRes.data);
    if (banRes.data) setBanners(banRes.data);
    if (nRes.data) setNotifications(nRes.data);
    if (tRes.data) setTickets(tRes.data);
    if (setRes.data) setSettings(setRes.data);
  }

  useEffect(() => {
    if (isSupabaseConfigured) loadAdminData();
  }, []);

  const now = new Date();
  const rangeStart = new Date(now);
  if (dashboardRange === 'today') rangeStart.setHours(0, 0, 0, 0);
  else if (dashboardRange === 'week') { rangeStart.setDate(rangeStart.getDate() - 6); rangeStart.setHours(0, 0, 0, 0); }
  else if (dashboardRange === 'month') { rangeStart.setDate(1); rangeStart.setHours(0, 0, 0, 0); }
  else if (dashboardRange === 'year') { rangeStart.setMonth(0, 1); rangeStart.setHours(0, 0, 0, 0); }
  const dashboardOrders = orders.filter((order) => {
    const created = new Date(order.created_at);
    if (dashboardRange === 'custom') {
      const start = customFrom ? new Date(`${customFrom}T00:00:00`) : null;
      const end = customTo ? new Date(`${customTo}T23:59:59.999`) : null;
      return (!start || created >= start) && (!end || created <= end);
    }
    return created >= rangeStart && created <= now;
  });
  const dashboardCommissions = commissions.filter((commission) => {
    const created = new Date(commission.created_at);
    if (dashboardRange === 'custom') {
      const start = customFrom ? new Date(`${customFrom}T00:00:00`) : null;
      const end = customTo ? new Date(`${customTo}T23:59:59.999`) : null;
      return (!start || created >= start) && (!end || created <= end);
    }
    return created >= rangeStart && created <= now;
  });
  const totalRevenue = dashboardOrders.filter((o) => o.payment_status === 'paid' && o.order_status !== 'cancelled').reduce((s, o) => s + Number(o.total_amount), 0);
  const totalCommissions = dashboardCommissions.reduce((s, c) => s + Number(c.commission_amount), 0);
  const pendingPayoutsTotal = payouts.filter((p) => p.status === 'pending').reduce((s, p) => s + Number(p.amount), 0);
  const selectedCustomer = customers.find((customer) => customer.id === selectedCustomerId);
  const selectedCustomerOrders = orders.filter((order) => order.customer_id === selectedCustomerId);
  const trendMap = new Map<string, { orders: number; revenue: number }>();
  for (const order of dashboardOrders) {
    const day = new Date(order.created_at).toLocaleDateString('en-CA');
    const point = trendMap.get(day) ?? { orders: 0, revenue: 0 };
    point.orders += 1;
    if (order.payment_status === 'paid' && order.order_status !== 'cancelled') point.revenue += Number(order.total_amount);
    trendMap.set(day, point);
  }
  const trend = [...trendMap.entries()].sort(([a], [b]) => a.localeCompare(b)).slice(-14);
  const maxTrendRevenue = Math.max(1, ...trend.map(([, value]) => value.revenue));

  const handleVendorAction = async (
    vendorId: string,
    action: 'approve' | 'reject' | 'request_info' | 'suspend' | 'reactivate',
    reasonText?: string
  ) => {
    if (action === 'reject' && !reasonText?.trim()) {
      dispatch(addToast({ title: 'Please provide a rejection reason', type: 'error' }));
      return;
    }
    const { data, error } = await supabase.functions.invoke('vendor-approval', {
      body: { vendor_id: vendorId, action, reason: reasonText },
    });
    if (error || data?.error) {
      dispatch(addToast({ title: data?.error ?? error?.message ?? 'Action failed', type: 'error' }));
      return;
    }
    dispatch(addToast({ title: `Vendor ${action} completed`, type: 'success' }));
    setSelectedVendor(null);
    setRejectReason('');
    loadAdminData();
  };

  const handlePayoutAction = async (payoutId: string, action: 'approve' | 'reject' | 'mark_paid') => {
    const ref = payoutRefMap[payoutId];
    if (action === 'mark_paid' && !ref?.trim()) {
      dispatch(addToast({ title: 'Enter an authorized UTR / Payment Reference first', type: 'error' }));
      return;
    }
    const { data, error } = await supabase.functions.invoke('process-payout', {
      body: { payout_id: payoutId, action, payment_reference: ref },
    });
    if (error || data?.error) {
      dispatch(addToast({ title: data?.error ?? error?.message ?? 'Payout update failed', type: 'error' }));
      return;
    }
    dispatch(addToast({ title: `Payout ${action} succeeded`, type: 'success' }));
    loadAdminData();
  };

  const moderateProduct = async (productId: string, status: 'approved' | 'rejected', reason?: string) => {
    if (status === 'rejected' && !reason?.trim()) {
      dispatch(addToast({ title: 'Please provide a rejection reason', type: 'error' }));
      return;
    }
    const { data, error } = await supabase
      .from('products')
      .update({ approval_status: status, rejection_reason: status === 'rejected' ? reason!.trim() : null })
      .eq('id', productId)
      .select('id, approval_status, rejection_reason')
      .single();
    if (error || !data) {
      dispatch(addToast({ title: error?.message ?? 'Product moderation failed', type: 'error' }));
      return;
    }
    setProducts((prev) => prev.map((product) => product.id === productId ? { ...product, ...data } : product));
    setProductReject(null);
    invalidatePublicCatalogCache('products');
    dispatch(addToast({ title: `Product ${status}`, type: 'success' }));
  };

  const updateReturn = async (request: any, status: string) => {
    const notes = returnNotes[request.id]?.trim() ?? request.admin_notes ?? '';
    if (status === 'rejected' && notes.length < 4) {
      dispatch(addToast({ title: 'Add a reason before rejecting a return', type: 'error' }));
      return;
    }
    const { data, error } = await supabase.from('returns')
      .update({ status, admin_notes: notes || null })
      .eq('id', request.id)
      .select('*')
      .single();
    if (error || !data) {
      dispatch(addToast({ title: error?.message ?? 'Return update failed', type: 'error' }));
      return;
    }
    setReturns((prev) => prev.map((item) => item.id === request.id ? { ...item, ...data } : item));
  };

  const moderateReview = async (review: any, status: 'published' | 'hidden', reason = '') => {
    if (status === 'hidden' && reason.trim().length < 4) {
      dispatch(addToast({ title: 'Add a moderation reason before hiding a review', type: 'error' }));
      return;
    }
    const { data, error } = await supabase.from('reviews')
      .update({ moderation_status: status, moderation_reason: status === 'hidden' ? reason.trim() : null })
      .eq('id', review.id)
      .select('*')
      .single();
    if (error || !data) {
      dispatch(addToast({ title: error?.message ?? 'Review moderation failed', type: 'error' }));
      return;
    }
    setReviews((prev) => prev.map((item) => item.id === review.id ? { ...item, ...data } : item));
  };

  const navItems: { key: AdminTab; label: string; icon: any }[] = [
    { key: 'overview', label: 'Overview', icon: LayoutDashboard },
    { key: 'vendors', label: 'Vendor Management', icon: Store },
    { key: 'customers', label: 'Customers & Support', icon: Users },
    { key: 'products', label: 'Products', icon: Package },
    { key: 'orders', label: 'Orders', icon: ShoppingBag },
    { key: 'returns', label: 'Returns', icon: RotateCcw },
    { key: 'reviews', label: 'Reviews', icon: Star },
    { key: 'categories', label: 'Categories', icon: FolderTree },
    { key: 'brands', label: 'Brands', icon: Tag },
    { key: 'commissions', label: 'Commissions', icon: Percent },
    { key: 'payouts', label: 'Payouts', icon: Wallet },
    { key: 'coupons', label: 'Coupons', icon: Ticket },
    { key: 'banners', label: 'Banners', icon: ImageIcon },
    { key: 'reports', label: 'Reports & CSV', icon: BarChart3 },
    { key: 'settings', label: 'Website Settings', icon: Settings },
    { key: 'notifications', label: 'Notifications', icon: Bell },
  ];

  return (
    <div className="min-h-screen w-full px-3 py-4 sm:px-5 lg:px-8">
      <div className="grid min-h-[calc(100vh-2rem)] w-full grid-cols-1 gap-4 lg:grid-cols-[260px_minmax(0,1fr)] lg:gap-6">
        <aside className="self-start lg:sticky lg:top-4 lg:max-h-[calc(100vh-2rem)] lg:overflow-y-auto">
          <div className="card-surface space-y-1 p-4">
            <div className="border-b border-[#E9E3D8] px-3 pb-4 mb-2">
              <span className="rounded-full bg-[#D5A56D]/25 px-2.5 py-0.5 text-[10px] font-bold uppercase text-[#123C3A]">
                Super Admin
              </span>
              <p className="mt-1 font-display text-xl font-bold text-[#123C3A]">Marketplace Control</p>
            </div>
            {navItems.map((item) => (
              <button
                key={item.key}
                onClick={() => setTab(item.key)}
                className={`flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition ${
                  tab === item.key ? 'bg-[#123C3A] text-white' : 'text-[#202B2A] hover:bg-[#F7F4ED]'
                }`}
              >
                <item.icon className="h-4 w-4" />
                {item.label}
              </button>
            ))}
            <button
              onClick={() => {
                dispatch(signOutUser());
                navigate('/');
              }}
              className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-[#B95D50] hover:bg-[#B95D50]/10"
            >
              <LogOut className="h-4 w-4" /> Logout
            </button>
          </div>
        </aside>

        <main className="min-w-0 space-y-4">
          {tab === 'overview' && (
            <>
              <div className="card-surface flex flex-wrap items-end gap-3 p-4">
                <label className="text-xs font-semibold uppercase text-[#758B83]">Dashboard range
                  <select value={dashboardRange} onChange={(e) => setDashboardRange(e.target.value)} className="input-field mt-1 block w-auto py-2 normal-case">
                    <option value="today">Today</option><option value="week">Last 7 days</option><option value="month">This month</option><option value="year">This year</option><option value="custom">Custom range</option>
                  </select>
                </label>
                {dashboardRange === 'custom' && <>
                  <label className="text-xs font-semibold uppercase text-[#758B83]">From<input type="date" value={customFrom} onChange={(e) => setCustomFrom(e.target.value)} className="input-field mt-1 block" /></label>
                  <label className="text-xs font-semibold uppercase text-[#758B83]">To<input type="date" value={customTo} onChange={(e) => setCustomTo(e.target.value)} className="input-field mt-1 block" /></label>
                </>}
              </div>
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                <div className="card-surface p-5">
                  <p className="text-xs uppercase text-[#758B83]">Paid Revenue</p>
                  <p className="mt-1 font-display text-2xl font-bold text-[#123C3A]">{formatINR(totalRevenue)}</p>
                </div>
                <div className="card-surface p-5">
                  <p className="text-xs uppercase text-[#758B83]">Total Commissions</p>
                  <p className="mt-1 font-display text-2xl font-bold text-[#123C3A]">{formatINR(totalCommissions)}</p>
                </div>
                <div className="card-surface p-5">
                  <p className="text-xs uppercase text-[#758B83]">Pending Vendors</p>
                  <p className="mt-1 font-display text-2xl font-bold text-[#B95D50]">
                    {vendors.filter((v) => v.status === 'pending').length}
                  </p>
                </div>
                <div className="card-surface p-5">
                  <p className="text-xs uppercase text-[#758B83]">Pending Payouts</p>
                  <p className="mt-1 font-display text-2xl font-bold text-[#123C3A]">{formatINR(pendingPayoutsTotal)}</p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 text-sm">
                <div className="card-surface p-4"><span className="text-[#758B83]">Orders in range:</span> <strong>{dashboardOrders.length}</strong></div>
                <div className="card-surface p-4"><span className="text-[#758B83]">Pending orders:</span> <strong>{dashboardOrders.filter((order) => order.order_status === 'pending').length}</strong></div>
                <div className="card-surface p-4"><span className="text-[#758B83]">Customers:</span> <strong>{customers.length}</strong></div>
                <div className="card-surface p-4"><span className="text-[#758B83]">Approved Vendors:</span> <strong>{vendors.filter((v) => v.status === 'approved').length}</strong></div>
                <div className="card-surface p-4"><span className="text-[#758B83]">Live Products:</span> <strong>{products.length}</strong></div>
              </div>

              <div className="card-surface p-6">
                <h2 className="font-display text-xl font-bold text-[#123C3A]">Daily order and paid revenue trend</h2>
                {trend.length === 0 ? <p className="mt-4 text-sm text-[#758B83]">No order activity in this range.</p> : <div className="mt-4 flex items-end gap-2 overflow-x-auto pb-2" role="img" aria-label="Daily orders and paid revenue for the selected date range">
                  {trend.map(([day, value]) => <div key={day} className="flex min-w-10 flex-1 flex-col items-center gap-1" title={`${day}: ${value.orders} orders, ${formatINR(value.revenue)} paid`}>
                    <span className="text-[10px] font-semibold text-[#123C3A]">{value.orders}</span>
                    <div className="w-full rounded-t bg-[#D5A56D]" style={{ height: `${Math.max(4, (value.revenue / maxTrendRevenue) * 100)}px` }} />
                    <span className="text-[9px] text-[#758B83]">{day.slice(5)}</span>
                  </div>)}
                </div>}
              </div>

              <div className="card-surface p-6">
                <h2 className="font-display text-2xl font-bold text-[#123C3A]">Recent Vendor Applications</h2>
                <div className="mt-3 divide-y divide-[#E9E3D8] text-sm">
                  {vendors.slice(0, 5).map((v) => (
                    <div key={v.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                      <div>
                        <p className="font-bold text-[#123C3A]">{v.stores?.name ?? v.vendor_applications?.[0]?.store_name}</p>
                        <p className="text-xs text-[#758B83]">{v.profiles?.email}</p>
                      </div>
                      <span className="rounded-full bg-[#E9E3D8] px-2.5 py-0.5 text-xs font-bold uppercase">{v.status}</span>
                      <button onClick={() => { setSelectedVendor(v); setTab('vendors'); }} className="btn-outline py-1 text-xs">
                        Review
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}

          {tab === 'vendors' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-display text-2xl font-bold text-[#123C3A]">Vendor Management</h2>
                <select value={vendorFilter} onChange={(e) => setVendorFilter(e.target.value)} className="input-field w-auto py-1.5 text-xs">
                  <option value="all">All Statuses</option>
                  <option value="pending">Pending</option>
                  <option value="approved">Approved</option>
                  <option value="rejected">Rejected</option>
                  <option value="suspended">Suspended</option>
                  <option value="info_requested">Info Requested</option>
                </select>
              </div>

              <div className="card-surface overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-[#F7F4ED] text-xs uppercase text-[#758B83]">
                    <tr>
                      <th className="p-3.5">Store / Business</th>
                      <th className="p-3.5">Applicant</th>
                      <th className="p-3.5">Status</th>
                      <th className="p-3.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E9E3D8]">
                    {vendors
                      .filter((v) => vendorFilter === 'all' || v.status === vendorFilter)
                      .map((v) => (
                        <tr key={v.id}>
                          <td className="p-3.5">
                            <p className="font-bold text-[#123C3A]">{v.stores?.name ?? v.vendor_applications?.[0]?.store_name}</p>
                            <p className="text-xs text-[#758B83]">{v.vendor_applications?.[0]?.business_name}</p>
                          </td>
                          <td className="p-3.5 text-xs">{v.profiles?.full_name} ({v.profiles?.email})</td>
                          <td className="p-3.5">
                            <span className="rounded-full bg-[#E9E3D8] px-2.5 py-0.5 text-xs font-bold uppercase">{v.status}</span>
                          </td>
                          <td className="p-3.5 text-right space-x-2">
                            <button onClick={() => setSelectedVendor(v)} className="btn-outline py-1 px-2.5 text-xs">
                              Inspect
                            </button>
                            {v.status !== 'approved' && (
                              <button onClick={() => handleVendorAction(v.id, 'approve')} className="btn-primary py-1 px-2.5 text-xs">
                                <Check className="h-3.5 w-3.5" /> Approve
                              </button>
                            )}
                            {v.status === 'approved' && (
                              <button onClick={() => handleVendorAction(v.id, 'suspend', 'Admin review')} className="btn-outline py-1 px-2.5 text-xs text-[#B95D50]">
                                <Ban className="h-3.5 w-3.5" /> Suspend
                              </button>
                            )}
                            {v.status === 'suspended' && (
                              <button onClick={() => handleVendorAction(v.id, 'reactivate')} className="btn-outline py-1 px-2.5 text-xs">
                                <RefreshCw className="h-3.5 w-3.5" /> Reactivate
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {tab === 'customers' && (
            <div className="space-y-6">
              <div className="card-surface p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h2 className="font-display text-2xl font-bold text-[#123C3A]">Customers ({customers.length})</h2>
                  <input
                    placeholder="Search name or email..."
                    value={customerSearch}
                    onChange={(e) => setCustomerSearch(e.target.value)}
                    className="input-field w-64 py-1.5 text-xs"
                  />
                </div>
                <div className="divide-y divide-[#E9E3D8] text-sm">
                  {customers
                    .filter((c) => !customerSearch || c.full_name?.toLowerCase().includes(customerSearch.toLowerCase()) || c.email?.toLowerCase().includes(customerSearch.toLowerCase()))
                    .map((c) => (
                      <div key={c.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                        <div>
                          <p className="font-bold">{c.full_name || 'Unnamed'}</p>
                          <p className="text-xs text-[#758B83]">{c.email} • {c.phone || 'No phone'}</p>
                        </div>
                        <button
                          onClick={async () => {
                            if (!window.confirm(`${c.is_active ? 'Deactivate' : 'Reactivate'} ${c.full_name || c.email}?`)) return;
                            const { data, error } = await supabase.from('profiles').update({ is_active: !c.is_active }).eq('id', c.id).select('id,is_active').single();
                            if (error || !data) { dispatch(addToast({ title: error?.message ?? 'Customer status update failed', type: 'error' })); return; }
                            setCustomers((prev) => prev.map((x) => (x.id === c.id ? { ...x, is_active: data.is_active } : x)));
                            dispatch(addToast({ title: `Customer ${data.is_active ? 'activated' : 'deactivated'}`, type: 'success' }));
                          }}
                          className={`btn-outline py-1 text-xs ${c.is_active ? 'text-[#B95D50]' : 'text-[#123C3A]'}`}
                        >
                          {c.is_active ? 'Deactivate' : 'Activate'}
                        </button>
                        <button onClick={() => setSelectedCustomerId(selectedCustomerId === c.id ? null : c.id)} className="btn-outline py-1 text-xs">{selectedCustomerId === c.id ? 'Hide orders' : 'Order history'}</button>
                      </div>
                    ))}
                </div>
                {selectedCustomer && <div className="mt-5 border-t border-[#E9E3D8] pt-4">
                  <h3 className="font-display text-xl font-bold text-[#123C3A]">Orders for {selectedCustomer.full_name || selectedCustomer.email}</h3>
                  <div className="mt-2 divide-y divide-[#E9E3D8]">
                    {selectedCustomerOrders.map((order) => <div key={order.id} className="flex flex-wrap justify-between gap-2 py-3 text-sm"><span><strong>{order.order_number}</strong> · {order.order_status} · {order.payment_status}</span><span className="font-semibold">{formatINR(order.total_amount)}</span></div>)}
                    {selectedCustomerOrders.length === 0 && <p className="py-3 text-sm text-[#758B83]">No orders for this customer.</p>}
                  </div>
                </div>}
              </div>

              {tickets.length > 0 && (
                <div className="card-surface p-6">
                  <h3 className="font-display text-xl font-bold text-[#123C3A]">Support Tickets</h3>
                  <div className="mt-3 divide-y divide-[#E9E3D8] text-sm">
                    {tickets.map((t) => (
                      <div key={t.id} className="py-3">
                        <div className="flex justify-between">
                          <strong>{t.subject}</strong>
                          <select
                            value={t.status}
                            onChange={async (e) => {
                              await supabase.from('support_tickets').update({ status: e.target.value }).eq('id', t.id);
                              setTickets((prev) => prev.map((x) => (x.id === t.id ? { ...x, status: e.target.value } : x)));
                            }}
                            className="input-field w-auto py-1 text-xs"
                          >
                            <option value="open">Open</option>
                            <option value="in_progress">In Progress</option>
                            <option value="resolved">Resolved</option>
                            <option value="closed">Closed</option>
                          </select>
                        </div>
                        <p className="text-xs text-[#758B83]">{t.profiles?.email} — {t.message}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {tab === 'products' && (
            <div className="card-surface p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-display text-2xl font-bold text-[#123C3A]">Marketplace Products ({products.length})</h2>
                <select aria-label="Filter products by approval status" value={productFilter} onChange={(e) => setProductFilter(e.target.value)} className="input-field w-auto py-1.5 text-xs">
                  <option value="all">All approval statuses</option>
                  <option value="pending">Pending</option>
                  <option value="approved">Approved</option>
                  <option value="rejected">Rejected</option>
                </select>
              </div>
              <div className="mt-4 overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-[#F7F4ED] text-xs uppercase text-[#758B83]">
                    <tr>
                      <th className="p-3">Product</th>
                      <th className="p-3">Vendor</th>
                      <th className="p-3">Price</th>
                      <th className="p-3">Featured</th>
                      <th className="p-3 text-right">Moderation</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E9E3D8]">
                    {products.filter((p) => productFilter === 'all' || p.approval_status === productFilter).map((p) => (
                      <tr key={p.id}>
                        <td className="p-3 font-semibold">{p.name}{p.rejection_reason && <p className="mt-1 max-w-sm text-xs font-normal text-[#B95D50]">Rejection: {p.rejection_reason}</p>}</td>
                        <td className="p-3 text-xs text-[#758B83]">{p.stores?.name}</td>
                        <td className="p-3">{formatINR(p.sale_price ?? p.price)}</td>
                        <td className="p-3">
                          <button
                            onClick={async () => {
                              const { error } = await supabase.from('products').update({ is_featured: !p.is_featured }).eq('id', p.id);
                              if (error) { dispatch(addToast({ title: error.message, type: 'error' })); return; }
                              setProducts((prev) => prev.map((x) => (x.id === p.id ? { ...x, is_featured: !p.is_featured } : x)));
                              invalidatePublicCatalogCache('products');
                            }}
                            className="text-xs font-semibold text-[#123C3A] underline"
                          >
                            {p.is_featured ? 'Featured' : 'Feature'}
                          </button>
                        </td>
                        <td className="p-3 text-right space-x-2">
                          {p.approval_status === 'approved' ? (
                            <button onClick={() => setProductReject({ id: p.id, reason: '' })} className="btn-outline py-1 px-2 text-xs">Reject</button>
                          ) : (
                            <button onClick={() => void moderateProduct(p.id, 'approved')} className="btn-primary py-1 px-2 text-xs">Approve</button>
                          )}
                          <button
                            onClick={async () => {
                                if (!window.confirm(`Delete product ${p.name}?`)) return;
                                const { error } = await supabase.from('products').delete().eq('id', p.id);
                                if (error) { dispatch(addToast({ title: error.message, type: 'error' })); return; }
                              setProducts((prev) => prev.filter((x) => x.id !== p.id));
                              invalidatePublicCatalogCache('products');
                            }}
                            className="text-xs text-[#B95D50]"
                          >
                            Delete
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {productReject && (
                <form onSubmit={(e) => { e.preventDefault(); void moderateProduct(productReject.id, 'rejected', productReject.reason); }} className="mt-4 rounded-lg border border-[#E9E3D8] p-4">
                  <label className="block text-sm font-semibold text-[#123C3A]" htmlFor="product-rejection-reason">Reason for rejecting this product</label>
                  <textarea id="product-rejection-reason" required minLength={4} maxLength={1000} value={productReject.reason} onChange={(e) => setProductReject({ ...productReject, reason: e.target.value })} className="input-field mt-2" rows={3} />
                  <div className="mt-3 flex gap-2">
                    <button type="submit" className="btn-primary">Save rejection</button>
                    <button type="button" onClick={() => setProductReject(null)} className="btn-outline">Cancel</button>
                  </div>
                </form>
              )}
            </div>
          )}

          {tab === 'orders' && (
            <div className="card-surface p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-display text-2xl font-bold text-[#123C3A]">All Marketplace Orders ({orders.length})</h2>
                <input
                  placeholder="Search Order ID..."
                  value={orderSearch}
                  onChange={(e) => setOrderSearch(e.target.value)}
                  className="input-field w-56 py-1.5 text-xs"
                />
              </div>
              <div className="divide-y divide-[#E9E3D8] text-sm">
                {orders
                  .filter((o) => !orderSearch || o.order_number.toLowerCase().includes(orderSearch.toLowerCase()))
                  .map((o) => (
                    <div key={o.id} className="flex flex-wrap items-center justify-between gap-3 py-3.5">
                      <div>
                        <p className="font-bold text-[#123C3A]">{o.order_number}</p>
                        <p className="text-xs text-[#758B83]">
                          {o.profiles?.full_name} • {o.suborders?.length ?? 0} vendor suborder(s) • {o.payment_method.toUpperCase()}
                        </p>
                      </div>
                      <span className="font-bold">{formatINR(o.total_amount)}</span>
                      <select
                        value={o.order_status}
                        onChange={async (e) => {
                          await supabase.from('orders').update({ order_status: e.target.value }).eq('id', o.id);
                          setOrders((prev) => prev.map((x) => (x.id === o.id ? { ...x, order_status: e.target.value } : x)));
                        }}
                        className="input-field w-auto py-1 text-xs"
                      >
                        {['pending', 'confirmed', 'processing', 'packed', 'shipped', 'delivered', 'cancelled', 'refunded'].map((st) => (
                          <option key={st} value={st}>{st.toUpperCase()}</option>
                        ))}
                      </select>
                    </div>
                  ))}
              </div>
            </div>
          )}

          {tab === 'returns' && (
            <div className="space-y-5">
              <section className="card-surface p-6">
                <h2 className="font-display text-2xl font-bold text-[#123C3A]">Return requests ({returns.length})</h2>
                <p className="mt-1 text-sm text-[#758B83]">Status updates record the marketplace workflow. They do not move money or mark a refund as paid.</p>
                <div className="mt-4 divide-y divide-[#E9E3D8]">
                  {returns.map((request) => (
                    <article key={request.id} className="space-y-3 py-4 text-sm">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <p className="font-semibold text-[#123C3A]">{request.orders?.order_number ?? 'Order'} · {request.order_items?.product_name ?? 'Order item'}</p>
                          <p className="text-xs text-[#758B83]">{request.profiles?.full_name ?? 'Customer'} · {request.suborders?.stores?.name ?? 'Vendor'} · {new Date(request.created_at).toLocaleDateString()}</p>
                          <p className="mt-2">{request.reason}{request.description ? ` — ${request.description}` : ''}</p>
                          {request.admin_notes && <p className="mt-1 text-xs text-[#758B83]">Admin note: {request.admin_notes}</p>}
                        </div>
                        <span className="rounded-full bg-[#E9E3D8] px-3 py-1 text-xs font-bold uppercase">{request.status}</span>
                      </div>
                      {request.status !== 'rejected' && request.status !== 'completed' && (
                        <div className="flex flex-wrap items-end gap-2">
                          <label className="min-w-56 flex-1 text-xs font-semibold text-[#758B83]">Admin note / rejection reason
                            <input value={returnNotes[request.id] ?? request.admin_notes ?? ''} onChange={(e) => setReturnNotes((prev) => ({ ...prev, [request.id]: e.target.value }))} className="input-field mt-1" maxLength={1000} />
                          </label>
                          <button onClick={() => void updateReturn(request, 'approved')} className="btn-primary py-2 text-xs">Approve</button>
                          <button onClick={() => void updateReturn(request, 'rejected')} className="btn-outline py-2 text-xs text-[#B95D50]">Reject</button>
                          {request.status === 'approved' && <button onClick={() => void updateReturn(request, 'picked_up')} className="btn-outline py-2 text-xs">Mark received</button>}
                          {request.status === 'picked_up' && <button onClick={() => void updateReturn(request, 'completed')} className="btn-outline py-2 text-xs">Complete return</button>}
                        </div>
                      )}
                    </article>
                  ))}
                  {returns.length === 0 && <p className="py-6 text-sm text-[#758B83]">No return requests.</p>}
                </div>
              </section>
              <section className="card-surface p-6">
                <h3 className="font-display text-xl font-bold text-[#123C3A]">Refund records ({refunds.length})</h3>
                <p className="mt-1 text-xs text-[#758B83]">Refund records are displayed from the backend. This panel does not initiate payment-provider refunds.</p>
                <div className="mt-3 divide-y divide-[#E9E3D8] text-sm">
                  {refunds.map((refund) => <p key={refund.id} className="flex flex-wrap justify-between gap-2 py-2"><span>{refund.orders?.order_number ?? 'Order'} · {refund.reason}</span><strong>{formatINR(refund.amount)} · {refund.status}</strong></p>)}
                  {refunds.length === 0 && <p className="py-3 text-[#758B83]">No refund records.</p>}
                </div>
              </section>
            </div>
          )}

          {tab === 'reviews' && (
            <section className="card-surface p-6">
              <h2 className="font-display text-2xl font-bold text-[#123C3A]">Review moderation ({reviews.length})</h2>
              <div className="mt-4 divide-y divide-[#E9E3D8]">
                {reviews.map((review) => (
                  <article key={review.id} className="py-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <p className="font-semibold text-[#123C3A]">{review.products?.name ?? 'Product'} · {'★'.repeat(review.rating)} <span className="text-[#758B83]">{review.profiles?.full_name ?? 'Customer'}</span></p>
                        {review.title && <p className="mt-1 font-medium">{review.title}</p>}
                        <p className="mt-1 text-sm">{review.comment}</p>
                        {review.vendor_reply && <p className="mt-2 rounded bg-[#F7F4ED] p-2 text-xs">Vendor reply: {review.vendor_reply}</p>}
                        {review.moderation_reason && <p className="mt-1 text-xs text-[#B95D50]">Moderation note: {review.moderation_reason}</p>}
                      </div>
                      <span className="rounded-full bg-[#E9E3D8] px-3 py-1 text-xs font-bold uppercase">{review.moderation_status}</span>
                    </div>
                    <div className="mt-3 flex flex-wrap gap-2">
                      {review.moderation_status !== 'published' && <button onClick={() => void moderateReview(review, 'published')} className="btn-primary py-1.5 text-xs">Publish</button>}
                      {review.moderation_status !== 'hidden' && <button onClick={() => { const reason = window.prompt('Reason for hiding this review'); if (reason?.trim()) void moderateReview(review, 'hidden', reason); }} className="btn-outline py-1.5 text-xs">Hide</button>}
                      <button onClick={async () => { if (!window.confirm('Permanently delete this review?')) return; const { error } = await supabase.from('reviews').delete().eq('id', review.id); if (error) dispatch(addToast({ title: error.message, type: 'error' })); else setReviews((prev) => prev.filter((item) => item.id !== review.id)); }} className="btn-outline py-1.5 text-xs text-[#B95D50]">Delete</button>
                    </div>
                  </article>
                ))}
                {reviews.length === 0 && <p className="py-6 text-sm text-[#758B83]">No reviews to moderate.</p>}
              </div>
            </section>
          )}

          {tab === 'categories' && (
            <div className="card-surface p-5 space-y-4">
              <h2 className="font-display text-xl font-bold text-[#123C3A]">Category Management</h2>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const payload = {
                    name: newCat.name.trim(),
                    slug: slugify(newCat.name),
                    description: newCat.description.trim() || null,
                    image_url: newCat.image_url.trim() || null,
                    commission_rate: Number(newCat.commission_rate),
                  };
                  const result = editingCategoryId
                    ? await supabase.from('categories').update(payload).eq('id', editingCategoryId).select().single()
                    : await supabase.from('categories').insert(payload).select().single();
                  if (result.error || !result.data) {
                    dispatch(addToast({ title: result.error?.message ?? 'Category save failed', type: 'error' }));
                    return;
                  }
                  if (editingCategoryId) setCategories((prev) => prev.map((category) => category.id === editingCategoryId ? result.data : category));
                  else setCategories((prev) => [...prev, result.data]);
                  invalidatePublicCatalogCache('categories');
                  if (result.data) {
                    setEditingCategoryId(null);
                    setNewCat({ name: '', description: '', image_url: '', commission_rate: '12' });
                    dispatch(addToast({ title: editingCategoryId ? 'Category updated' : 'Category added', type: 'success' }));
                  }
                }}
                className="grid grid-cols-1 gap-3 sm:grid-cols-4"
              >
                <input required placeholder="Category Name" value={newCat.name} onChange={(e) => setNewCat({ ...newCat, name: e.target.value })} className="input-field" />
                <input placeholder="Commission %" type="number" value={newCat.commission_rate} onChange={(e) => setNewCat({ ...newCat, commission_rate: e.target.value })} className="input-field" />
                <input placeholder="Image URL" value={newCat.image_url} onChange={(e) => setNewCat({ ...newCat, image_url: e.target.value })} className="input-field" />
                <button type="submit" className="btn-primary">{editingCategoryId ? 'Save Category' : 'Add Category'}</button>
                {editingCategoryId && <button type="button" onClick={() => { setEditingCategoryId(null); setNewCat({ name: '', description: '', image_url: '', commission_rate: '12' }); }} className="btn-outline">Cancel edit</button>}
              </form>
              <div className="divide-y divide-[#E9E3D8] text-sm">
                {categories.map((c) => (
                  <div key={c.id} className="flex items-center justify-between py-2.5">
                    <span><strong>{c.name}</strong> ({c.commission_rate ?? 12}% commission)</span>
                    <button
                      onClick={async () => {
                        const { error } = await supabase.from('categories').update({ is_visible: !c.is_visible }).eq('id', c.id);
                        if (error) { dispatch(addToast({ title: error.message, type: 'error' })); return; }
                        setCategories((prev) => prev.map((x) => (x.id === c.id ? { ...x, is_visible: !c.is_visible } : x)));
                        invalidatePublicCatalogCache('categories');
                      }}
                      className="text-xs font-semibold text-[#123C3A] underline"
                    >
                      {c.is_visible ? 'Visible' : 'Hidden'}
                    </button>
                    <button onClick={() => { setEditingCategoryId(c.id); setNewCat({ name: c.name, description: c.description ?? '', image_url: c.image_url ?? '', commission_rate: String(c.commission_rate ?? 12) }); }} className="ml-3 text-xs font-semibold text-[#123C3A] underline">Edit</button>
                    <button onClick={async () => {
                      const [{ count: productCount, error: productError }, { count: childCount, error: childError }] = await Promise.all([
                        supabase.from('products').select('id', { count: 'exact', head: true }).eq('category_id', c.id),
                        supabase.from('subcategories').select('id', { count: 'exact', head: true }).eq('category_id', c.id),
                      ]);
                      if (productError || childError) { dispatch(addToast({ title: productError?.message ?? childError?.message ?? 'Could not check category dependencies', type: 'error' })); return; }
                      if ((productCount ?? 0) > 0 || (childCount ?? 0) > 0) { dispatch(addToast({ title: 'This category has products or subcategories. Hide it instead of deleting it.', type: 'error' })); return; }
                      if (!window.confirm(`Delete category ${c.name}?`)) return;
                      const { error } = await supabase.from('categories').delete().eq('id', c.id);
                      if (error) dispatch(addToast({ title: error.message, type: 'error' })); else {
                        setCategories((prev) => prev.filter((category) => category.id !== c.id));
                        invalidatePublicCatalogCache('categories');
                      }
                    }} className="ml-3 text-xs text-[#B95D50] underline">Delete</button>
                  </div>
                ))}
              </div>
              <form onSubmit={async (e) => {
                e.preventDefault();
                if (!newSubcategory.category_id) return;
                const { data, error } = await supabase.from('subcategories').insert({
                  category_id: newSubcategory.category_id,
                  name: newSubcategory.name.trim(),
                  slug: slugify(`${categories.find((category) => category.id === newSubcategory.category_id)?.name ?? ''}-${newSubcategory.name}`),
                  description: newSubcategory.description.trim() || null,
                  is_visible: true,
                }).select().single();
                if (error || !data) { dispatch(addToast({ title: error?.message ?? 'Subcategory save failed', type: 'error' })); return; }
                setSubcategories((prev) => [...prev, data as Subcategory]);
                setNewSubcategory({ category_id: '', name: '', description: '' });
              }} className="grid grid-cols-1 gap-3 border-t border-[#E9E3D8] pt-5 sm:grid-cols-4">
                <h3 className="font-display text-xl font-bold text-[#123C3A] sm:col-span-4">Subcategories</h3>
                <select required value={newSubcategory.category_id} onChange={(e) => setNewSubcategory({ ...newSubcategory, category_id: e.target.value })} className="input-field"><option value="">Select category</option>{categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}</select>
                <input required placeholder="Subcategory name" value={newSubcategory.name} onChange={(e) => setNewSubcategory({ ...newSubcategory, name: e.target.value })} className="input-field" />
                <input placeholder="Description" value={newSubcategory.description} onChange={(e) => setNewSubcategory({ ...newSubcategory, description: e.target.value })} className="input-field" />
                <button type="submit" className="btn-primary">Add Subcategory</button>
                <div className="divide-y divide-[#E9E3D8] sm:col-span-4">
                  {subcategories.map((subcategory) => <div key={subcategory.id} className="flex flex-wrap items-center justify-between gap-3 py-2 text-sm"><span><strong>{subcategory.name}</strong> · {categories.find((category) => category.id === subcategory.category_id)?.name ?? ''}</span><button type="button" onClick={async () => { const { data, error } = await supabase.from('subcategories').update({ is_visible: !subcategory.is_visible }).eq('id', subcategory.id).select().single(); if (error || !data) dispatch(addToast({ title: error?.message ?? 'Subcategory update failed', type: 'error' })); else setSubcategories((prev) => prev.map((item) => item.id === subcategory.id ? data as Subcategory : item)); }} className="text-xs font-semibold text-[#123C3A] underline">{subcategory.is_visible ? 'Visible' : 'Hidden'}</button></div>)}
                  {subcategories.length === 0 && <p className="py-3 text-sm text-[#758B83]">No subcategories added.</p>}
                </div>
              </form>
            </div>
          )}

          {tab === 'brands' && (
            <div className="card-surface p-6 space-y-5">
              <h2 className="font-display text-2xl font-bold text-[#123C3A]">Brand Management</h2>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const { data, error } = await supabase
                    .from('brands')
                    .insert({ name: newBrand.name, slug: slugify(newBrand.name), description: newBrand.description })
                    .select()
                    .single();
                  if (!error && data) {
                    setBrands((prev) => [...prev, data]);
                    setNewBrand({ name: '', description: '' });
                    dispatch(addToast({ title: 'Brand added', type: 'success' }));
                  }
                }}
                className="grid grid-cols-1 gap-3 sm:grid-cols-3"
              >
                <input required placeholder="Brand Name" value={newBrand.name} onChange={(e) => setNewBrand({ ...newBrand, name: e.target.value })} className="input-field" />
                <input placeholder="Description" value={newBrand.description} onChange={(e) => setNewBrand({ ...newBrand, description: e.target.value })} className="input-field" />
                <button type="submit" className="btn-primary">Add Brand</button>
              </form>
              <div className="divide-y divide-[#E9E3D8] text-sm">
                {brands.map((b) => (
                  <div key={b.id} className="flex items-center justify-between py-2.5">
                    <span className="font-semibold">{b.name}</span>
                    <button
                      onClick={async () => {
                        if (!window.confirm(`Delete brand ${b.name}?`)) return;
                        await supabase.from('brands').delete().eq('id', b.id);
                        setBrands((prev) => prev.filter((x) => x.id !== b.id));
                      }}
                      className="text-xs text-[#B95D50]"
                    >
                      Delete
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'commissions' && (
            <div className="card-surface p-6 space-y-4">
              <h2 className="font-display text-2xl font-bold text-[#123C3A]">Commission Ledger</h2>
              <div className="divide-y divide-[#E9E3D8] text-sm">
                {commissions.map((c) => (
                  <div key={c.id} className="flex flex-wrap justify-between gap-2 py-2.5">
                    <span>{c.vendors?.stores?.name ?? 'Vendor'} • Rate: {c.commission_rate}%</span>
                    <span>Order: {formatINR(c.order_amount)} • Fee: <strong className="text-[#123C3A]">{formatINR(c.commission_amount)}</strong></span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'payouts' && (
            <div className="card-surface p-6 space-y-4">
              <h2 className="font-display text-2xl font-bold text-[#123C3A]">Vendor Payout Management</h2>
              <div className="divide-y divide-[#E9E3D8] text-sm">
                {payouts.map((p) => (
                  <div key={p.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                    <div>
                      <p className="font-bold text-[#123C3A]">{p.vendors?.stores?.name} — {formatINR(p.amount)}</p>
                      <p className="text-xs text-[#758B83]">Status: {p.status.toUpperCase()} {p.payment_reference ? `• Ref: ${p.payment_reference}` : ''}</p>
                    </div>
                    {p.status !== 'paid' && p.status !== 'rejected' && (
                      <div className="flex flex-wrap items-center gap-2">
                        <input
                          placeholder="UTR / Payment Ref"
                          value={payoutRefMap[p.id] ?? ''}
                          onChange={(e) => setPayoutRefMap((prev) => ({ ...prev, [p.id]: e.target.value }))}
                          className="input-field w-40 py-1 text-xs"
                        />
                        <button onClick={() => handlePayoutAction(p.id, 'mark_paid')} className="btn-primary py-1 px-3 text-xs">
                          Mark Paid
                        </button>
                        <button onClick={() => handlePayoutAction(p.id, 'reject')} className="btn-outline py-1 px-3 text-xs text-[#B95D50]">
                          Reject
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'coupons' && (
            <div className="card-surface p-6 space-y-5">
              <h2 className="font-display text-2xl font-bold text-[#123C3A]">Coupon Management</h2>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const payload = {
                    code: newCoupon.code.trim().toUpperCase(),
                    description: newCoupon.description.trim() || null,
                    discount_type: newCoupon.discount_type,
                    discount_value: Number(newCoupon.discount_value),
                    min_order_value: Number(newCoupon.min_order_value),
                    max_discount: newCoupon.discount_type === 'percentage' && newCoupon.max_discount ? Number(newCoupon.max_discount) : null,
                    usage_limit: newCoupon.usage_limit ? Number(newCoupon.usage_limit) : null,
                    start_date: new Date(newCoupon.start_date).toISOString(),
                    expiry_date: new Date(newCoupon.expiry_date).toISOString(),
                  };
                  const result = editingCouponId
                    ? await supabase.from('coupons').update(payload).eq('id', editingCouponId).select().single()
                    : await supabase.from('coupons').insert(payload).select().single();
                  if (result.error || !result.data) {
                    dispatch(addToast({ title: result.error?.message ?? 'Coupon save failed', type: 'error' }));
                    return;
                  }
                  setCoupons((prev) => editingCouponId ? prev.map((coupon) => coupon.id === editingCouponId ? result.data : coupon) : [result.data, ...prev]);
                  setEditingCouponId(null);
                  setNewCoupon({ code: '', description: '', discount_type: 'percentage', discount_value: '15', min_order_value: '1500', max_discount: '1000', usage_limit: '100', start_date: toDateTimeLocal(new Date()), expiry_date: toDateTimeLocal(new Date(Date.now() + 90 * 86400000)) });
                  dispatch(addToast({ title: editingCouponId ? 'Coupon updated' : 'Coupon created', type: 'success' }));
                }}
                className="grid grid-cols-1 gap-3 sm:grid-cols-3"
              >
                <input required placeholder="CODE (e.g. SILK20)" value={newCoupon.code} onChange={(e) => setNewCoupon({ ...newCoupon, code: e.target.value })} className="input-field uppercase" />
                <input placeholder="Description" value={newCoupon.description} onChange={(e) => setNewCoupon({ ...newCoupon, description: e.target.value })} className="input-field" />
                <select value={newCoupon.discount_type} onChange={(e) => setNewCoupon({ ...newCoupon, discount_type: e.target.value })} className="input-field">
                  <option value="percentage">Percentage (%)</option>
                  <option value="fixed">Fixed (₹)</option>
                </select>
                <label className="text-xs text-[#758B83]">Discount value<input required type="number" min="0.01" step="0.01" value={newCoupon.discount_value} onChange={(e) => setNewCoupon({ ...newCoupon, discount_value: e.target.value })} className="input-field mt-1" /></label>
                <label className="text-xs text-[#758B83]">Minimum order (₹)<input type="number" min="0" step="0.01" value={newCoupon.min_order_value} onChange={(e) => setNewCoupon({ ...newCoupon, min_order_value: e.target.value })} className="input-field mt-1" /></label>
                <label className="text-xs text-[#758B83]">Max discount (₹)<input type="number" min="0" step="0.01" disabled={newCoupon.discount_type !== 'percentage'} value={newCoupon.max_discount} onChange={(e) => setNewCoupon({ ...newCoupon, max_discount: e.target.value })} className="input-field mt-1" /></label>
                <label className="text-xs text-[#758B83]">Usage limit (blank = unlimited)<input type="number" min="1" step="1" value={newCoupon.usage_limit} onChange={(e) => setNewCoupon({ ...newCoupon, usage_limit: e.target.value })} className="input-field mt-1" /></label>
                <label className="text-xs text-[#758B83]">Starts at<input required type="datetime-local" value={newCoupon.start_date} onChange={(e) => setNewCoupon({ ...newCoupon, start_date: e.target.value })} className="input-field mt-1" /></label>
                <label className="text-xs text-[#758B83]">Expires at<input required type="datetime-local" min={newCoupon.start_date} value={newCoupon.expiry_date} onChange={(e) => setNewCoupon({ ...newCoupon, expiry_date: e.target.value })} className="input-field mt-1" /></label>
                <div className="flex items-end gap-2"><button type="submit" className="btn-primary">{editingCouponId ? 'Save Coupon' : 'Create Coupon'}</button>{editingCouponId && <button type="button" onClick={() => setEditingCouponId(null)} className="btn-outline">Cancel</button>}</div>
              </form>
              <div className="divide-y divide-[#E9E3D8] text-sm">
                {coupons.map((c) => (
                  <div key={c.id} className="flex items-center justify-between py-2.5">
                    <span><strong>{c.code}</strong> ({c.discount_value}{c.discount_type === 'percentage' ? '%' : '₹'} off) · {c.used_count}{c.usage_limit ? `/${c.usage_limit}` : ''} uses · expires {new Date(c.expiry_date).toLocaleDateString()}</span>
                    <div className="flex gap-3">
                      <button onClick={() => { setEditingCouponId(c.id); setNewCoupon({ code: c.code, description: c.description ?? '', discount_type: c.discount_type, discount_value: String(c.discount_value), min_order_value: String(c.min_order_value ?? 0), max_discount: c.max_discount == null ? '' : String(c.max_discount), usage_limit: c.usage_limit == null ? '' : String(c.usage_limit), start_date: toDateTimeLocal(c.start_date), expiry_date: toDateTimeLocal(c.expiry_date) }); }} className="text-xs font-semibold text-[#123C3A] underline">Edit</button>
                      <button onClick={async () => { const { data, error } = await supabase.from('coupons').update({ is_active: !c.is_active }).eq('id', c.id).select('id,is_active').single(); if (error || !data) { dispatch(addToast({ title: error?.message ?? 'Coupon update failed', type: 'error' })); return; } setCoupons((prev) => prev.map((x) => (x.id === c.id ? { ...x, is_active: data.is_active } : x))); }} className="text-xs font-semibold text-[#123C3A] underline">{c.is_active ? 'Disable' : 'Enable'}</button>
                      <button onClick={async () => { if (!window.confirm(`Delete coupon ${c.code}?`)) return; const { error } = await supabase.from('coupons').delete().eq('id', c.id); if (error) dispatch(addToast({ title: error.message, type: 'error' })); else setCoupons((prev) => prev.filter((x) => x.id !== c.id)); }} className="text-xs text-[#B95D50] underline">Delete</button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'banners' && (
            <div className="card-surface p-6 space-y-5">
              <h2 className="font-display text-2xl font-bold text-[#123C3A]">Homepage Banners</h2>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const { data, error } = await supabase.from('banners').insert(newBanner).select().single();
                  if (!error && data) {
                    setBanners((prev) => [...prev, data]);
                    dispatch(addToast({ title: 'Banner created', type: 'success' }));
                  }
                }}
                className="grid grid-cols-1 gap-3 sm:grid-cols-2"
              >
                <input required placeholder="Headline" value={newBanner.title} onChange={(e) => setNewBanner({ ...newBanner, title: e.target.value })} className="input-field" />
                <input required placeholder="Image URL" value={newBanner.image_url} onChange={(e) => setNewBanner({ ...newBanner, image_url: e.target.value })} className="input-field" />
                <input placeholder="Subtitle" value={newBanner.subtitle} onChange={(e) => setNewBanner({ ...newBanner, subtitle: e.target.value })} className="input-field" />
                <button type="submit" className="btn-primary">Add Banner</button>
              </form>
              <div className="divide-y divide-[#E9E3D8] text-sm">
                {banners.map((b) => (
                  <div key={b.id} className="flex items-center justify-between py-2.5">
                    <span><strong>{b.title}</strong> ({b.placement})</span>
                    <button
                      onClick={async () => {
                        if (!window.confirm(`Delete banner ${b.title}?`)) return;
                        await supabase.from('banners').delete().eq('id', b.id);
                        setBanners((prev) => prev.filter((x) => x.id !== b.id));
                      }}
                      className="text-xs text-[#B95D50]"
                    >
                      Delete
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'reports' && (
            <div className="card-surface p-6 space-y-4">
              <h2 className="font-display text-2xl font-bold text-[#123C3A]">Export Marketplace Reports (CSV)</h2>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <button onClick={() => exportToCSV('orders-report.csv', orders)} className="btn-outline"><Download className="h-4 w-4" /> Orders Report</button>
                <button onClick={() => exportToCSV('commissions-report.csv', commissions)} className="btn-outline"><Download className="h-4 w-4" /> Commissions Report</button>
                <button onClick={() => exportToCSV('payouts-report.csv', payouts)} className="btn-outline"><Download className="h-4 w-4" /> Payouts Report</button>
                <button onClick={() => exportToCSV('vendors-report.csv', vendors)} className="btn-outline"><Download className="h-4 w-4" /> Vendors Report</button>
                <button onClick={() => exportToCSV('customers-report.csv', customers)} className="btn-outline"><Download className="h-4 w-4" /> Customers Report</button>
                <button onClick={() => exportToCSV('products-report.csv', products)} className="btn-outline"><Download className="h-4 w-4" /> Products Report</button>
              </div>
            </div>
          )}

          {tab === 'settings' && settings && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const { error } = await supabase.from('website_settings').update(settings).eq('id', settings.id);
                if (!error) dispatch(addToast({ title: 'Website settings saved', type: 'success' }));
              }}
              className="card-surface p-6 space-y-4"
            >
              <h2 className="font-display text-2xl font-bold text-[#123C3A]">Website Settings</h2>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <input value={settings.site_name} onChange={(e) => setSettings({ ...settings, site_name: e.target.value })} className="input-field" placeholder="Site Name" />
                <input value={settings.contact_email} onChange={(e) => setSettings({ ...settings, contact_email: e.target.value })} className="input-field" placeholder="Contact Email" />
                <input type="number" value={settings.default_commission_rate} onChange={(e) => setSettings({ ...settings, default_commission_rate: Number(e.target.value) })} className="input-field" placeholder="Default Commission %" />
                <input type="number" value={settings.flat_shipping_fee} onChange={(e) => setSettings({ ...settings, flat_shipping_fee: Number(e.target.value) })} className="input-field" placeholder="Flat Shipping ₹" />
                <input type="number" value={settings.free_shipping_threshold} onChange={(e) => setSettings({ ...settings, free_shipping_threshold: Number(e.target.value) })} className="input-field" placeholder="Free Shipping Threshold ₹" />
                <input type="number" value={settings.tax_rate} onChange={(e) => setSettings({ ...settings, tax_rate: Number(e.target.value) })} className="input-field" placeholder="GST %" />
                <textarea rows={2} value={settings.return_policy} onChange={(e) => setSettings({ ...settings, return_policy: e.target.value })} className="input-field sm:col-span-2" placeholder="Return Policy" />
              </div>
              <button type="submit" className="btn-primary">Save Settings</button>
            </form>
          )}

          {tab === 'notifications' && (
            <div className="card-surface p-6">
              <h2 className="font-display text-2xl font-bold text-[#123C3A]">Admin Notifications</h2>
              <div className="mt-4 divide-y divide-[#E9E3D8] text-sm">
                {notifications.map((n) => (
                  <div key={n.id} className="py-3">
                    <p className="font-bold text-[#123C3A]">{n.title}</p>
                    <p className="text-[#758B83]">{n.message}</p>
                  </div>
                ))}
                {notifications.length === 0 && <p className="py-4 text-[#758B83]">No admin notifications.</p>}
              </div>
            </div>
          )}
        </main>
      </div>

      {/* Vendor Application Review Modal */}
      {selectedVendor && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="card-surface w-full max-w-2xl p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-[#E9E3D8] pb-3">
              <h3 className="font-display text-2xl font-bold text-[#123C3A]">
                Review Vendor: {selectedVendor.stores?.name ?? selectedVendor.vendor_applications?.[0]?.store_name}
              </h3>
              <button onClick={() => setSelectedVendor(null)}><X className="h-5 w-5" /></button>
            </div>

            {selectedVendor.vendor_applications?.[0] && (
              <div className="grid grid-cols-1 gap-2 text-sm sm:grid-cols-2">
                <p><strong>Business:</strong> {selectedVendor.vendor_applications[0].business_name}</p>
                <p><strong>Applicant:</strong> {selectedVendor.vendor_applications[0].full_name}</p>
                <p><strong>Email:</strong> {selectedVendor.vendor_applications[0].email}</p>
                <p><strong>Mobile:</strong> {selectedVendor.vendor_applications[0].mobile}</p>
                <p><strong>GST:</strong> {selectedVendor.vendor_applications[0].gst_number || 'N/A'}</p>
                <p><strong>PAN:</strong> {selectedVendor.vendor_applications[0].pan_number || 'N/A'}</p>
                <p className="sm:col-span-2">
                  <strong>Bank:</strong> {selectedVendor.vendor_applications[0].bank_name} • {selectedVendor.vendor_applications[0].bank_account_number} ({selectedVendor.vendor_applications[0].bank_ifsc})
                </p>
              </div>
            )}

            <div>
              <label className="text-xs font-semibold uppercase text-[#758B83]">Review Note / Rejection Reason</label>
              <textarea
                rows={2}
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder="Required when rejecting or requesting additional documents..."
                className="input-field mt-1"
              />
            </div>

            <div className="flex flex-wrap justify-end gap-2 pt-2">
              <button onClick={() => handleVendorAction(selectedVendor.id, 'request_info', rejectReason)} className="btn-outline text-xs">
                <RefreshCw className="h-3.5 w-3.5" /> Request Info
              </button>
              <button onClick={() => handleVendorAction(selectedVendor.id, 'reject', rejectReason)} className="btn-outline text-xs text-[#B95D50]">
                <X className="h-3.5 w-3.5" /> Reject
              </button>
              <button onClick={() => handleVendorAction(selectedVendor.id, 'approve', rejectReason)} className="btn-primary text-xs">
                <Check className="h-3.5 w-3.5" /> Approve Vendor
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
