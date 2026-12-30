import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import {
  LayoutDashboard, Store as StoreIcon, Package, ShoppingBag, Wallet, Settings,
  Plus, Trash2, Edit3, Download, LogOut, Star
} from 'lucide-react';
import { RootState, AppDispatch } from '@/store';
import { supabase } from '@/lib/supabase';
import { exportToCSV, formatINR, slugify } from '@/lib/format';
import { addToast } from '@/store/slices/uiSlice';
import { setStore, signOutUser } from '@/store/slices/authSlice';
import type { Brand, Category, Product } from '@/types/database';
import { invalidatePublicCatalogCache } from '@/lib/catalogApi';

export type VendorTab = 'overview' | 'store' | 'products' | 'orders' | 'reviews' | 'earnings' | 'settings';

export function VendorDashboard({ initialTab = 'overview' }: { initialTab?: VendorTab }) {
  const navigate = useNavigate();
  const dispatch = useDispatch<AppDispatch>();
  const { user, profile, vendor, store } = useSelector((s: RootState) => s.auth);

  const [tab, setTab] = useState<VendorTab>(initialTab);
  const [dashboardRange, setDashboardRange] = useState('30d');
  const [customFrom, setCustomFrom] = useState('');
  const [customTo, setCustomTo] = useState('');
  const [products, setProducts] = useState<Product[]>([]);
  const [suborders, setSuborders] = useState<any[]>([]);
  const [commissions, setCommissions] = useState<any[]>([]);
  const [payouts, setPayouts] = useState<any[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [brands, setBrands] = useState<Brand[]>([]);
  const [returns, setReturns] = useState<any[]>([]);
  const [reviews, setReviews] = useState<any[]>([]);
  const [reviewReplies, setReviewReplies] = useState<Record<string, string>>({});

  // Store form
  const [storeForm, setStoreForm] = useState({
    name: store?.name ?? '',
    description: store?.description ?? '',
    contact_email: store?.contact_email ?? '',
    contact_phone: store?.contact_phone ?? '',
    address: store?.address ?? '',
    city: store?.city ?? '',
    state: store?.state ?? '',
    pin_code: store?.pin_code ?? '',
    is_active: store?.is_active ?? true,
  });

  // Product modal
  const [productModalOpen, setProductModalOpen] = useState(false);
  const [editingProductId, setEditingProductId] = useState<string | null>(null);
  const [prodForm, setProdForm] = useState({
    name: '',
    category_id: '',
    brand_id: '',
    description: '',
    price: '',
    sale_price: '',
    sku: '',
    size: 'M',
    color_name: 'Forest Teal',
    color_hex: '#123C3A',
    stock_qty: '15',
    image_url: '',
    is_published: true,
  });
  const [imageFiles, setImageFiles] = useState<FileList | null>(null);

  // Payout request
  const [payoutAmount, setPayoutAmount] = useState('');

  // Shipping update
  const [trackingInputs, setTrackingInputs] = useState<Record<string, { courier: string; tracking: string }>>({});

  // Password
  const [newPassword, setNewPassword] = useState('');

  useEffect(() => {
    if (!vendor) return;
    async function loadVendorData() {
      const [pRes, sRes, cRes, payRes, catRes, brRes, retRes, revRes] = await Promise.all([
        supabase
          .from('products')
          .select('*, product_images(*), product_variants(*), categories(name), brands(name)')
          .eq('vendor_id', vendor!.id)
          .order('created_at', { ascending: false }),
        supabase
          .from('suborders')
          .select('*, orders(order_number, payment_method, payment_status, address_snapshot), order_items(*)')
          .eq('vendor_id', vendor!.id)
          .order('created_at', { ascending: false }),
        supabase.from('commissions').select('*').eq('vendor_id', vendor!.id).order('created_at', { ascending: false }),
        supabase.from('payouts').select('*').eq('vendor_id', vendor!.id).order('requested_at', { ascending: false }),
        supabase.from('categories').select('*').order('name'),
        supabase.from('brands').select('*').order('name'),
        supabase.from('returns').select('*').eq('vendor_id', vendor!.id).order('created_at', { ascending: false }),
        supabase.from('reviews').select('*, products!inner(name)').eq('products.vendor_id', vendor!.id).eq('moderation_status', 'published').order('created_at', { ascending: false }),
      ]);
      if (pRes.data) setProducts(pRes.data as Product[]);
      if (sRes.data) setSuborders(sRes.data);
      if (cRes.data) setCommissions(cRes.data);
      if (payRes.data) setPayouts(payRes.data);
      if (catRes.data) setCategories(catRes.data);
      if (brRes.data) setBrands(brRes.data);
      if (retRes.data) setReturns(retRes.data);
      if (revRes.data) setReviews(revRes.data);
    }
    loadVendorData();
  }, [vendor]);

  if (!vendor || !store) {
    return (
      <div className="flex min-h-screen w-full items-center justify-center px-4 py-8 sm:px-6 lg:px-10">
        <div className="card-surface w-full max-w-4xl p-6 text-center sm:p-10">
          <StoreIcon className="mx-auto h-10 w-10 text-[#123C3A]" />
          <p className="mt-4 text-xs font-bold uppercase tracking-widest text-[#B8794A]">Vendor Portal</p>
          <h1 className="mt-1 font-display text-3xl font-bold text-[#123C3A]">Welcome, {profile?.full_name || 'Vendor'}</h1>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link to="/vendor" className="btn-outline">Sign In as Vendor</Link>
            <Link to="/vendor/register" className="btn-primary">Apply as Vendor</Link>
          </div>
        </div>
      </div>
    );
  }

  const now = new Date();
  const rangeStart = new Date(now);
  if (dashboardRange === 'today') rangeStart.setHours(0, 0, 0, 0);
  else if (dashboardRange === 'yesterday') { rangeStart.setDate(rangeStart.getDate() - 1); rangeStart.setHours(0, 0, 0, 0); }
  else if (dashboardRange === '7d') { rangeStart.setDate(rangeStart.getDate() - 6); rangeStart.setHours(0, 0, 0, 0); }
  else if (dashboardRange === '30d') { rangeStart.setDate(rangeStart.getDate() - 29); rangeStart.setHours(0, 0, 0, 0); }
  else if (dashboardRange === '90d') { rangeStart.setDate(rangeStart.getDate() - 89); rangeStart.setHours(0, 0, 0, 0); }
  else if (dashboardRange === 'this_month') { rangeStart.setDate(1); rangeStart.setHours(0, 0, 0, 0); }
  else if (dashboardRange === 'last_month') { rangeStart.setMonth(rangeStart.getMonth() - 1, 1); rangeStart.setHours(0, 0, 0, 0); }
  else if (dashboardRange === 'this_year') { rangeStart.setMonth(0, 1); rangeStart.setHours(0, 0, 0, 0); }
  const inDashboardRange = (createdAt?: string) => {
    if (!createdAt) return false;
    const created = new Date(createdAt);
    if (dashboardRange === 'custom') {
      const start = customFrom ? new Date(`${customFrom}T00:00:00`) : null;
      const end = customTo ? new Date(`${customTo}T23:59:59.999`) : null;
      return (!start || created >= start) && (!end || created <= end);
    }
    return created >= rangeStart && created <= now;
  };
  const rangeSuborders = suborders.filter((suborder) => inDashboardRange(suborder.created_at));
  const rangeCommissions = commissions.filter((commission) => inDashboardRange(commission.created_at));
  const totalSales = rangeSuborders
    .filter((s) => s.status !== 'cancelled')
    .reduce((sum, s) => sum + Number(s.total_amount), 0);
  const grossEarnings = rangeCommissions.reduce((sum, c) => sum + Number(c.order_amount), 0);
  const totalCommission = rangeCommissions.reduce((sum, c) => sum + Number(c.commission_amount), 0);
  const netEarnings = rangeCommissions.reduce((sum, c) => sum + Number(c.net_vendor_amount), 0);
  const allTimeNetEarnings = commissions.reduce((sum, c) => sum + Number(c.net_vendor_amount), 0);
  const paidPayouts = payouts.filter((p) => p.status === 'paid').reduce((s, p) => s + Number(p.amount), 0);
  const pendingPayouts = payouts.filter((p) => p.status === 'pending' || p.status === 'approved').reduce((s, p) => s + Number(p.amount), 0);
  const availableToWithdraw = Math.max(0, allTimeNetEarnings - paidPayouts - pendingPayouts);

  const lowStockProducts = products.filter((p) =>
    (p.product_variants ?? []).some((v) => v.stock_qty <= 5)
  );

  const handleSaveStore = async (e: React.FormEvent) => {
    e.preventDefault();
    const { data, error } = await supabase
      .from('stores')
      .update(storeForm)
      .eq('id', store.id)
      .select()
      .single();
    if (error) {
      dispatch(addToast({ title: error.message, type: 'error' }));
    } else if (data) {
      dispatch(setStore(data));
      dispatch(addToast({ title: 'Store details updated', type: 'success' }));
    }
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    const slug = `${slugify(prodForm.name)}-${Math.random().toString(36).slice(2, 6)}`;
    const payload = {
      vendor_id: vendor.id,
      store_id: store.id,
      category_id: prodForm.category_id || categories[0]?.id,
      brand_id: prodForm.brand_id || null,
      name: prodForm.name,
      ...(editingProductId ? {} : { slug }),
      description: prodForm.description,
      price: Number(prodForm.price),
      sale_price: prodForm.sale_price ? Number(prodForm.sale_price) : null,
      sku: prodForm.sku,
      is_published: prodForm.is_published,
      ...(editingProductId ? {} : { approval_status: 'pending' }),
    };

    let productId = editingProductId;
    if (editingProductId) {
      const { error } = await supabase.from('products').update(payload).eq('id', editingProductId);
      if (error) {
        dispatch(addToast({ title: error.message, type: 'error' }));
        return;
      }
    } else {
      const { data: created, error } = await supabase.from('products').insert(payload).select().single();
      if (error || !created) {
        dispatch(addToast({ title: error?.message ?? 'Failed to create product', type: 'error' }));
        return;
      }
      productId = created.id;

      await supabase.from('product_variants').insert({
        product_id: productId,
        size: prodForm.size,
        color_name: prodForm.color_name,
        color_hex: prodForm.color_hex,
        sku: `${prodForm.sku}-${prodForm.size}`,
        stock_qty: Number(prodForm.stock_qty),
      });
    }

    // Upload multiple images or URL
    if (productId && imageFiles && imageFiles.length > 0) {
      for (let i = 0; i < imageFiles.length; i++) {
        const file = imageFiles[i];
        const path = `${vendor.id}/${productId}-${Date.now()}-${file.name}`;
        const { error: upErr } = await supabase.storage.from('product-images').upload(path, file);
        if (!upErr) {
          const url = supabase.storage.from('product-images').getPublicUrl(path).data.publicUrl;
          await supabase.from('product_images').insert({
            product_id: productId,
            image_url: url,
            display_order: i,
            is_primary: i === 0,
          });
        }
      }
    } else if (productId && prodForm.image_url.trim() && !editingProductId) {
      await supabase.from('product_images').insert({
        product_id: productId,
        image_url: prodForm.image_url.trim(),
        display_order: 0,
        is_primary: true,
      });
    }

    const { data: refreshed } = await supabase
      .from('products')
      .select('*, product_images(*), product_variants(*), categories(name), brands(name)')
      .eq('vendor_id', vendor.id)
      .order('created_at', { ascending: false });
    if (refreshed) setProducts(refreshed as Product[]);
    invalidatePublicCatalogCache('products');

    setProductModalOpen(false);
    setEditingProductId(null);
    dispatch(addToast({ title: editingProductId ? 'Product submitted for review' : 'Product submitted for review', type: 'success' }));
  };

  const saveReviewReply = async (review: any) => {
    const reply = (reviewReplies[review.id] ?? review.vendor_reply ?? '').trim();
    if (!reply) {
      dispatch(addToast({ title: 'Enter a reply or use Remove reply', type: 'error' }));
      return;
    }
    const { data, error } = await supabase.from('reviews')
      .update({ vendor_reply: reply })
      .eq('id', review.id)
      .select('id, vendor_reply, vendor_replied_at')
      .single();
    if (error || !data) {
      dispatch(addToast({ title: error?.message ?? 'Could not save review reply', type: 'error' }));
      return;
    }
    setReviews((prev) => prev.map((item) => item.id === review.id ? { ...item, ...data } : item));
    dispatch(addToast({ title: 'Reply saved', type: 'success' }));
  };

  const removeReviewReply = async (review: any) => {
    if (!window.confirm('Remove your reply from this review?')) return;
    const { data, error } = await supabase.from('reviews')
      .update({ vendor_reply: null })
      .eq('id', review.id)
      .select('id, vendor_reply, vendor_replied_at')
      .single();
    if (error || !data) {
      dispatch(addToast({ title: error?.message ?? 'Could not remove review reply', type: 'error' }));
      return;
    }
    setReviews((prev) => prev.map((item) => item.id === review.id ? { ...item, ...data } : item));
    setReviewReplies((prev) => ({ ...prev, [review.id]: '' }));
  };

  const handleUpdateSuborderStatus = async (subId: string, status: string) => {
    const track = trackingInputs[subId];
    const { data, error } = await supabase
      .from('suborders')
      .update({
        status,
        ...(track?.courier ? { courier_name: track.courier } : {}),
        ...(track?.tracking ? { tracking_number: track.tracking } : {}),
      })
      .eq('id', subId)
      .select('*, orders(order_number, payment_method, payment_status, address_snapshot), order_items(*)')
      .single();

    if (error) {
      dispatch(addToast({ title: error.message, type: 'error' }));
    } else if (data) {
      setSuborders((prev) => prev.map((s) => (s.id === subId ? data : s)));
      dispatch(addToast({ title: `Suborder updated to ${status}`, type: 'success' }));
    }
  };

  const handleRequestPayout = async (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(payoutAmount);
    if (amt <= 0 || amt > availableToWithdraw) {
      dispatch(addToast({ title: `Enter an amount up to ${formatINR(availableToWithdraw)}`, type: 'error' }));
      return;
    }
    const { data: app } = await supabase
      .from('vendor_applications')
      .select('bank_account_name, bank_account_number, bank_ifsc, bank_name')
      .eq('vendor_id', vendor.id)
      .maybeSingle();

    const { data, error } = await supabase
      .from('payouts')
      .insert({
        vendor_id: vendor.id,
        amount: amt,
        status: 'pending',
        bank_details_snapshot: app ?? { note: 'Vendor bank details' },
      })
      .select()
      .single();
    if (error) {
      dispatch(addToast({ title: error.message, type: 'error' }));
    } else if (data) {
      setPayouts((prev) => [data, ...prev]);
      setPayoutAmount('');
      dispatch(addToast({ title: 'Payout request submitted to Admin', type: 'success' }));
    }
  };

  const navItems: { key: VendorTab; label: string; icon: any }[] = [
    { key: 'overview', label: 'Dashboard', icon: LayoutDashboard },
    { key: 'store', label: 'Store Management', icon: StoreIcon },
    { key: 'products', label: 'Products & Inventory', icon: Package },
    { key: 'orders', label: 'Orders & Returns', icon: ShoppingBag },
    { key: 'reviews', label: 'Customer Reviews', icon: Star },
    { key: 'earnings', label: 'Earnings & Payouts', icon: Wallet },
    { key: 'settings', label: 'Vendor Settings', icon: Settings },
  ];

  return (
    <div className="min-h-screen w-full px-3 py-4 sm:px-5 lg:px-8">
      <div className="grid min-h-[calc(100vh-2rem)] w-full grid-cols-1 gap-4 lg:grid-cols-[260px_minmax(0,1fr)] lg:gap-6">
        <aside className="self-start lg:sticky lg:top-4 lg:max-h-[calc(100vh-2rem)] lg:overflow-y-auto">
          <div className="card-surface p-4 space-y-1">
            <div className="border-b border-[#E9E3D8] px-3 pb-4 mb-2">
              <span className="rounded-full bg-[#123C3A]/10 px-2.5 py-0.5 text-[10px] font-bold uppercase text-[#123C3A]">
                Approved Vendor
              </span>
              <p className="mt-1.5 font-display text-xl font-bold text-[#123C3A]">{store.name}</p>
              <p className="text-xs text-[#758B83]">{profile?.email}</p>
            </div>
            {navItems.map((item) => (
              <button
                key={item.key}
                onClick={() => {
                  setTab(item.key);
                  const routes: Record<VendorTab, string> = { overview: '/vendor/dashboard', store: '/vendor/store', products: '/vendor/products', orders: '/vendor/orders', reviews: '/vendor/reviews', earnings: '/vendor/earnings', settings: '/vendor/settings' };
                  navigate(routes[item.key]);
                }}
                className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition ${
                  tab === item.key ? 'bg-[#123C3A] text-white' : 'text-[#202B2A] hover:bg-[#F7F4ED]'
                }`}
              >
                <item.icon className="h-4 w-4" />
                {item.label}
              </button>
            ))}
            <Link to="/vendor/notifications" className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-[#202B2A] hover:bg-[#F7F4ED]"><Package className="h-4 w-4" /> Notifications</Link>
            <button
              onClick={() => {
                dispatch(signOutUser());
                navigate('/');
              }}
              className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-[#B95D50] hover:bg-[#B95D50]/10"
            >
              <LogOut className="h-4 w-4" /> Logout
            </button>
          </div>
        </aside>

        <main className="min-w-0 space-y-6">
          {tab === 'overview' && (
            <>
              <div className="card-surface flex flex-wrap items-end gap-3 p-4">
                <label className="text-xs font-semibold uppercase text-[#758B83]">Dashboard range
                  <select value={dashboardRange} onChange={(e) => setDashboardRange(e.target.value)} className="input-field mt-1 block w-auto py-2 normal-case">
                    <option value="today">Today</option><option value="yesterday">Yesterday</option><option value="7d">Last 7 days</option><option value="30d">Last 30 days</option><option value="90d">Last 90 days</option><option value="this_month">This month</option><option value="last_month">Last month</option><option value="this_year">This year</option><option value="custom">Custom range</option>
                  </select>
                </label>
                {dashboardRange === 'custom' && <>
                  <label className="text-xs font-semibold uppercase text-[#758B83]">From<input type="date" value={customFrom} onChange={(e) => setCustomFrom(e.target.value)} className="input-field mt-1 block" /></label>
                  <label className="text-xs font-semibold uppercase text-[#758B83]">To<input type="date" value={customTo} onChange={(e) => setCustomTo(e.target.value)} className="input-field mt-1 block" /></label>
                </>}
              </div>
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                <div className="card-surface p-5">
                  <p className="text-xs uppercase text-[#758B83]">Total Sales</p>
                  <p className="mt-1 font-display text-2xl font-bold text-[#123C3A]">{formatINR(totalSales)}</p>
                </div>
                <div className="card-surface p-5">
                  <p className="text-xs uppercase text-[#758B83]">Net Earnings</p>
                  <p className="mt-1 font-display text-2xl font-bold text-[#123C3A]">{formatINR(netEarnings)}</p>
                </div>
                <div className="card-surface p-5">
                  <p className="text-xs uppercase text-[#758B83]">Suborders</p>
                  <p className="mt-1 font-display text-2xl font-bold text-[#123C3A]">{rangeSuborders.length}</p>
                </div>
                <div className="card-surface p-5">
                  <p className="text-xs uppercase text-[#758B83]">Low Stock Alerts</p>
                  <p className="mt-1 font-display text-2xl font-bold text-[#B95D50]">{lowStockProducts.length}</p>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="card-surface p-4 text-sm">
                  <span className="text-[#758B83]">Pending / Processing:</span>{' '}
                  <strong>{rangeSuborders.filter((s) => ['pending', 'confirmed', 'processing', 'packed'].includes(s.status)).length}</strong>
                </div>
                <div className="card-surface p-4 text-sm">
                  <span className="text-[#758B83]">Products awaiting review:</span>{' '}
                  <strong>{products.filter((p) => p.approval_status === 'pending').length}</strong>
                </div>
                <div className="card-surface p-4 text-sm">
                  <span className="text-[#758B83]">Completed / Delivered:</span>{' '}
                  <strong>{rangeSuborders.filter((s) => s.status === 'delivered').length}</strong>
                </div>
                <div className="card-surface p-4 text-sm">
                  <span className="text-[#758B83]">Cancelled:</span>{' '}
                  <strong>{rangeSuborders.filter((s) => s.status === 'cancelled').length}</strong>
                </div>
              </div>

              <div className="card-surface p-6">
                <h2 className="font-display text-2xl font-bold text-[#123C3A]">Recent Store Orders</h2>
                <div className="mt-4 divide-y divide-[#E9E3D8] text-sm">
                  {rangeSuborders.slice(0, 5).map((s) => (
                    <div key={s.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                      <span className="font-bold text-[#123C3A]">{s.suborder_number}</span>
                      <span className="rounded-full bg-[#E9E3D8] px-2.5 py-0.5 text-xs uppercase">{s.status}</span>
                      <span className="font-semibold">{formatINR(s.net_earnings)} net</span>
                    </div>
                  ))}
                  {suborders.length === 0 && <p className="py-4 text-[#758B83]">No orders received yet.</p>}
                </div>
              </div>
            </>
          )}

          {tab === 'store' && (
            <form onSubmit={handleSaveStore} className="card-surface p-6 space-y-4">
              <h2 className="font-display text-2xl font-bold text-[#123C3A]">Store Management</h2>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <input placeholder="Store Name" value={storeForm.name} onChange={(e) => setStoreForm({ ...storeForm, name: e.target.value })} className="input-field" required />
                <input placeholder="Contact Email" value={storeForm.contact_email} onChange={(e) => setStoreForm({ ...storeForm, contact_email: e.target.value })} className="input-field" />
                <input placeholder="Contact Phone" value={storeForm.contact_phone} onChange={(e) => setStoreForm({ ...storeForm, contact_phone: e.target.value })} className="input-field" />
                <input placeholder="City" value={storeForm.city} onChange={(e) => setStoreForm({ ...storeForm, city: e.target.value })} className="input-field" />
                <textarea rows={3} placeholder="Store Description" value={storeForm.description} onChange={(e) => setStoreForm({ ...storeForm, description: e.target.value })} className="input-field sm:col-span-2" />
              </div>
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={storeForm.is_active} onChange={(e) => setStoreForm({ ...storeForm, is_active: e.target.checked })} />
                Store Active & Visible to Shoppers
              </label>
              <button type="submit" className="btn-primary">Save Store Profile</button>
            </form>
          )}

          {tab === 'products' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-2xl font-bold text-[#123C3A]">Products ({products.length})</h2>
                <button
                  onClick={() => {
                    setEditingProductId(null);
                    setProdForm({
                      name: '', category_id: categories[0]?.id ?? '', brand_id: '', description: '',
                      price: '', sale_price: '', sku: `VL-${Date.now().toString().slice(-4)}`,
                      size: 'M', color_name: 'Forest Teal', color_hex: '#123C3A', stock_qty: '15',
                      image_url: '', is_published: true,
                    });
                    setProductModalOpen(true);
                  }}
                  className="btn-primary"
                >
                  <Plus className="h-4 w-4" /> Add Product
                </button>
              </div>

              <div className="card-surface overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-[#F7F4ED] text-xs uppercase text-[#758B83]">
                    <tr>
                      <th className="p-3.5">Product</th>
                      <th className="p-3.5">Category</th>
                      <th className="p-3.5">Price</th>
                      <th className="p-3.5">Stock</th>
                      <th className="p-3.5">Status</th>
                      <th className="p-3.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E9E3D8]">
                    {products.map((p) => {
                      const stock = (p.product_variants ?? []).reduce((s, v) => s + v.stock_qty, 0);
                      return (
                        <tr key={p.id}>
                          <td className="p-3.5 font-semibold">{p.name}</td>
                          <td className="p-3.5 text-[#758B83]">{p.categories?.name}</td>
                          <td className="p-3.5 font-semibold">{formatINR(p.sale_price ?? p.price)}</td>
                          <td className="p-3.5">{stock}</td>
                          <td className="p-3.5">
                            <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${p.approval_status === 'approved' && p.is_published ? 'bg-[#123C3A]/10 text-[#123C3A]' : 'bg-[#E9E3D8]'}`}>
                              {p.approval_status === 'pending' ? 'Pending review' : p.approval_status === 'rejected' ? 'Rejected' : p.is_published ? 'Published' : 'Draft'}
                            </span>
                            {p.rejection_reason && <p className="mt-1 max-w-xs text-xs text-[#B95D50]">{p.rejection_reason}</p>}
                          </td>
                          <td className="p-3.5 text-right space-x-2">
                            <button
                              onClick={() => {
                                setEditingProductId(p.id);
                                setProdForm({
                                  name: p.name, category_id: p.category_id, brand_id: p.brand_id ?? '',
                                  description: p.description, price: String(p.price),
                                  sale_price: p.sale_price ? String(p.sale_price) : '',
                                  sku: p.sku, size: 'M', color_name: 'Classic', color_hex: '#123C3A',
                                  stock_qty: '15', image_url: '', is_published: p.is_published,
                                });
                                setProductModalOpen(true);
                              }}
                              className="text-[#123C3A] hover:underline"
                            >
                              <Edit3 className="inline h-4 w-4" />
                            </button>
                            <button
                              onClick={async () => {
                                if (!window.confirm(`Delete product ${p.name}?`)) return;
                                const { error } = await supabase.from('products').delete().eq('id', p.id);
                                if (error) { dispatch(addToast({ title: error.message, type: 'error' })); return; }
                                setProducts((prev) => prev.filter((x) => x.id !== p.id));
                                invalidatePublicCatalogCache('products');
                                dispatch(addToast({ title: 'Product deleted', type: 'info' }));
                              }}
                              className="text-[#B95D50]"
                            >
                              <Trash2 className="inline h-4 w-4" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {tab === 'orders' && (
            <div className="space-y-4">
              <h2 className="font-display text-2xl font-bold text-[#123C3A]">Store Suborders ({suborders.length})</h2>
              {suborders.map((s) => (
                <div key={s.id} className="card-surface p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E9E3D8] pb-3">
                    <div>
                      <p className="font-bold text-[#123C3A]">{s.suborder_number}</p>
                      <p className="text-xs text-[#758B83]">
                        Parent: {s.orders?.order_number} • Payment: {s.orders?.payment_method?.toUpperCase()}
                      </p>
                    </div>
                    <span className="rounded-full bg-[#E9E3D8] px-3 py-1 text-xs font-bold uppercase">{s.status}</span>
                  </div>

                  <div className="space-y-1 text-sm">
                    {(s.order_items ?? []).map((it: any) => (
                      <div key={it.id} className="flex justify-between">
                        <span>{it.product_name} ({it.size} / {it.color}) × {it.quantity}</span>
                        <span className="font-semibold">{formatINR(it.line_total)}</span>
                      </div>
                    ))}
                  </div>

                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-3 pt-2 border-t border-[#E9E3D8]">
                    <input
                      placeholder="Courier Name (e.g. BlueDart)"
                      value={trackingInputs[s.id]?.courier ?? s.courier_name ?? ''}
                      onChange={(e) =>
                        setTrackingInputs((prev) => ({
                          ...prev,
                          [s.id]: { courier: e.target.value, tracking: prev[s.id]?.tracking ?? s.tracking_number ?? '' },
                        }))
                      }
                      className="input-field py-1.5 text-xs"
                    />
                    <input
                      placeholder="Tracking Number"
                      value={trackingInputs[s.id]?.tracking ?? s.tracking_number ?? ''}
                      onChange={(e) =>
                        setTrackingInputs((prev) => ({
                          ...prev,
                          [s.id]: { courier: prev[s.id]?.courier ?? s.courier_name ?? '', tracking: e.target.value },
                        }))
                      }
                      className="input-field py-1.5 text-xs"
                    />
                    <select
                      value={s.status}
                      onChange={(e) => handleUpdateSuborderStatus(s.id, e.target.value)}
                      className="input-field py-1.5 text-xs font-semibold"
                    >
                      {['pending', 'confirmed', 'processing', 'packed', 'shipped', 'delivered', 'cancelled'].map((st) => (
                        <option key={st} value={st}>Status: {st.toUpperCase()}</option>
                      ))}
                    </select>
                  </div>
                </div>
              ))}

              {returns.length > 0 && (
                <div className="card-surface p-5">
                  <h3 className="font-display text-xl font-bold text-[#123C3A]">Customer Return Requests</h3>
                  <div className="mt-3 divide-y divide-[#E9E3D8] text-sm">
                    {returns.map((r) => (
                      <div key={r.id} className="flex items-center justify-between py-2.5">
                        <span>{r.reason}</span>
                        <select
                          value={r.status}
                          onChange={async (e) => {
                            const { data, error } = await supabase.from('returns').update({ status: e.target.value }).eq('id', r.id).select('*').single();
                            if (error || !data) {
                              dispatch(addToast({ title: error?.message ?? 'Return status update failed', type: 'error' }));
                              return;
                            }
                            setReturns((prev) => prev.map((x) => (x.id === r.id ? data : x)));
                          }}
                          className="input-field w-auto py-1 text-xs"
                        >
                          <option value={r.status}>{r.status.replace('_', ' ')}</option>
                          {r.status === 'approved' && <option value="picked_up">Mark Picked Up</option>}
                          {r.status === 'picked_up' && <option value="completed">Complete Vendor Return</option>}
                        </select>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {tab === 'reviews' && (
            <div className="card-surface p-6">
              <h2 className="font-display text-2xl font-bold text-[#123C3A]">Customer Reviews ({reviews.length})</h2>
              <div className="mt-4 divide-y divide-[#E9E3D8]">
                {reviews.map((review) => (
                  <article key={review.id} className="space-y-3 py-4">
                    <div>
                      <p className="font-semibold text-[#123C3A]">{review.products?.name} · {'★'.repeat(review.rating)}</p>
                      {review.title && <p className="mt-1 font-medium">{review.title}</p>}
                      <p className="mt-1 text-sm">{review.comment}</p>
                      {review.vendor_replied_at && <p className="mt-1 text-xs text-[#758B83]">Replied {new Date(review.vendor_replied_at).toLocaleDateString()}</p>}
                    </div>
                    <label className="block text-xs font-semibold uppercase text-[#758B83]" htmlFor={`reply-${review.id}`}>Your reply</label>
                    <textarea id={`reply-${review.id}`} rows={3} maxLength={1000} value={reviewReplies[review.id] ?? review.vendor_reply ?? ''} onChange={(e) => setReviewReplies((prev) => ({ ...prev, [review.id]: e.target.value }))} className="input-field" placeholder="Reply to this customer" />
                    <div className="flex flex-wrap gap-2">
                      <button onClick={() => void saveReviewReply(review)} className="btn-primary py-2 text-xs">Save reply</button>
                      {review.vendor_reply && <button onClick={() => void removeReviewReply(review)} className="btn-outline py-2 text-xs">Remove reply</button>}
                    </div>
                  </article>
                ))}
                {reviews.length === 0 && <p className="py-5 text-sm text-[#758B83]">No published reviews for your products yet.</p>}
              </div>
            </div>
          )}

          {tab === 'earnings' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
                <div className="card-surface p-5">
                  <p className="text-xs uppercase text-[#758B83]">Gross Earnings</p>
                  <p className="mt-1 font-display text-2xl font-bold">{formatINR(grossEarnings)}</p>
                </div>
                <div className="card-surface p-5">
                  <p className="text-xs uppercase text-[#758B83]">Marketplace Commission</p>
                  <p className="mt-1 font-display text-2xl font-bold text-[#B95D50]">{formatINR(totalCommission)}</p>
                </div>
                <div className="card-surface p-5">
                  <p className="text-xs uppercase text-[#758B83]">Completed Payouts</p>
                  <p className="mt-1 font-display text-2xl font-bold text-[#123C3A]">{formatINR(paidPayouts)}</p>
                </div>
                <div className="card-surface p-5">
                  <p className="text-xs uppercase text-[#758B83]">Available Balance</p>
                  <p className="mt-1 font-display text-2xl font-bold text-[#123C3A]">{formatINR(availableToWithdraw)}</p>
                </div>
              </div>

              <div className="card-surface p-6 flex flex-wrap items-end justify-between gap-4">
                <form onSubmit={handleRequestPayout} className="flex flex-wrap items-end gap-3">
                  <div>
                    <label className="text-xs font-semibold uppercase text-[#758B83]">Request Payout (₹)</label>
                    <input
                      type="number"
                      min={1}
                      max={availableToWithdraw}
                      value={payoutAmount}
                      onChange={(e) => setPayoutAmount(e.target.value)}
                      className="input-field mt-1 w-48"
                      placeholder="Amount in INR"
                    />
                  </div>
                  <button type="submit" className="btn-primary">Request Payout</button>
                </form>
                <button
                  onClick={() => exportToCSV(`vendor-earnings-${store.slug}.csv`, commissions)}
                  className="btn-outline"
                >
                  <Download className="h-4 w-4" /> Download Payment Report
                </button>
              </div>

              <div className="card-surface p-6">
                <h3 className="font-display text-xl font-bold text-[#123C3A]">Payout History</h3>
                <div className="mt-3 divide-y divide-[#E9E3D8] text-sm">
                  {payouts.map((p) => (
                    <div key={p.id} className="flex justify-between py-2.5">
                      <span>{new Date(p.requested_at).toLocaleDateString()} • Ref: {p.payment_reference || 'Pending'}</span>
                      <span className="font-bold">{formatINR(p.amount)} ({p.status})</span>
                    </div>
                  ))}
                  {payouts.length === 0 && <p className="py-4 text-[#758B83]">No payout requests yet.</p>}
                </div>
              </div>
            </div>
          )}

          {tab === 'settings' && (
            <div className="card-surface p-6 space-y-4 max-w-md">
              <h2 className="font-display text-2xl font-bold text-[#123C3A]">Vendor Security Settings</h2>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const { error } = await supabase.auth.updateUser({ password: newPassword });
                  if (error) dispatch(addToast({ title: error.message, type: 'error' }));
                  else {
                    setNewPassword('');
                    dispatch(addToast({ title: 'Password updated', type: 'success' }));
                  }
                }}
                className="space-y-3"
              >
                <input
                  type="password"
                  required
                  minLength={8}
                  placeholder="New Password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="input-field"
                />
                <button type="submit" className="btn-primary">Update Password</button>
              </form>
            </div>
          )}
        </main>
      </div>

      {/* Add / Edit Product Modal */}
      {productModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 overflow-y-auto">
          <form onSubmit={handleSaveProduct} className="card-surface w-full max-w-xl p-6 space-y-4 my-8">
            <h3 className="font-display text-2xl font-bold text-[#123C3A]">
              {editingProductId ? 'Edit Product' : 'Add New Product'}
            </h3>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <input required placeholder="Product Name *" value={prodForm.name} onChange={(e) => setProdForm({ ...prodForm, name: e.target.value })} className="input-field sm:col-span-2" />
              <select value={prodForm.category_id} onChange={(e) => setProdForm({ ...prodForm, category_id: e.target.value })} className="input-field" required>
                <option value="">Select Category</option>
                {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
              <select value={prodForm.brand_id} onChange={(e) => setProdForm({ ...prodForm, brand_id: e.target.value })} className="input-field">
                <option value="">Select Brand (Optional)</option>
                {brands.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
              </select>
              <input required type="number" placeholder="MRP Price (₹) *" value={prodForm.price} onChange={(e) => setProdForm({ ...prodForm, price: e.target.value })} className="input-field" />
              <input type="number" placeholder="Sale Price (₹)" value={prodForm.sale_price} onChange={(e) => setProdForm({ ...prodForm, sale_price: e.target.value })} className="input-field" />
              <input required placeholder="SKU *" value={prodForm.sku} onChange={(e) => setProdForm({ ...prodForm, sku: e.target.value })} className="input-field" />
              {!editingProductId && (
                <>
                  <input required placeholder="Initial Stock Qty" type="number" value={prodForm.stock_qty} onChange={(e) => setProdForm({ ...prodForm, stock_qty: e.target.value })} className="input-field" />
                  <input required placeholder="Size (e.g. M)" value={prodForm.size} onChange={(e) => setProdForm({ ...prodForm, size: e.target.value })} className="input-field" />
                  <input required placeholder="Colour Name" value={prodForm.color_name} onChange={(e) => setProdForm({ ...prodForm, color_name: e.target.value })} className="input-field" />
                </>
              )}
              <textarea required rows={3} placeholder="Description *" value={prodForm.description} onChange={(e) => setProdForm({ ...prodForm, description: e.target.value })} className="input-field sm:col-span-2" />
              <input placeholder="Or Image URL (https://...)" value={prodForm.image_url} onChange={(e) => setProdForm({ ...prodForm, image_url: e.target.value })} className="input-field sm:col-span-2" />
              <div className="sm:col-span-2">
                <label className="text-xs font-semibold text-[#758B83]">Upload Product Images (Multiple)</label>
                <input type="file" multiple accept="image/*" onChange={(e) => setImageFiles(e.target.files)} className="mt-1 block w-full text-xs" />
              </div>
              <label className="flex items-center gap-2 text-sm sm:col-span-2">
                <input type="checkbox" checked={prodForm.is_published} onChange={(e) => setProdForm({ ...prodForm, is_published: e.target.checked })} />
                Publish immediately
              </label>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setProductModalOpen(false)} className="btn-outline">Cancel</button>
              <button type="submit" className="btn-primary">Save Product</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
