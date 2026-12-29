import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell, Check, ChevronLeft } from 'lucide-react';
import { useSelector } from 'react-redux';
import type { RootState } from '@/store';
import { supabase } from '@/lib/supabase';
import { addToast } from '@/store/slices/uiSlice';
import { useDispatch } from 'react-redux';

type Notice = { id: string; title: string; message: string; type: string; link: string | null; is_read: boolean; created_at: string };

export function VendorNotificationsPage() {
  const user = useSelector((s: RootState) => s.auth.user);
  const dispatch = useDispatch();
  const [notices, setNotices] = useState<Notice[]>([]);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    const { data, error } = await supabase.from('notifications').select('id,title,message,type,link,is_read,created_at').eq('user_id', user.id).order('created_at', { ascending: false }).limit(100);
    if (error) dispatch(addToast({ title: `Could not load notifications: ${error.message}`, type: 'error' }));
    else setNotices((data ?? []) as Notice[]);
    setLoading(false);
  }, [dispatch, user]);

  useEffect(() => { void refresh(); }, [refresh]);

  const markRead = async (notice: Notice) => {
    if (notice.is_read) return;
    const { error } = await supabase.from('notifications').update({ is_read: true }).eq('id', notice.id).eq('user_id', user?.id);
    if (error) dispatch(addToast({ title: error.message, type: 'error' }));
    else setNotices((rows) => rows.map((row) => row.id === notice.id ? { ...row, is_read: true } : row));
  };

  const markAllRead = async () => {
    if (!user) return;
    const { error } = await supabase.from('notifications').update({ is_read: true }).eq('user_id', user.id).eq('is_read', false);
    if (error) dispatch(addToast({ title: error.message, type: 'error' }));
    else setNotices((rows) => rows.map((row) => ({ ...row, is_read: true })));
  };

  return <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
    <Link to="/vendor/dashboard" className="mb-5 inline-flex items-center gap-1 text-sm text-[#758B83] hover:text-[#123C3A]"><ChevronLeft className="h-4 w-4" /> Dashboard</Link>
    <header className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div><p className="text-xs font-bold uppercase tracking-widest text-[#B8794A]">Vendor Portal</p><h1 className="font-display text-3xl font-bold text-[#123C3A]">Notifications</h1><p className="mt-1 text-sm text-[#758B83]">Application, product, order, return and settlement updates.</p></div>
      {notices.some((n) => !n.is_read) && <button className="btn-outline" onClick={() => void markAllRead()}><Check className="h-4 w-4" /> Mark all as read</button>}
    </header>
    <section className="card-surface divide-y divide-[#E9E3D8] overflow-hidden">
      {loading ? <p className="p-6 text-sm text-[#758B83]">Loading notifications…</p> : notices.length === 0 ? <div className="p-10 text-center"><Bell className="mx-auto h-8 w-8 text-[#758B83]"/><p className="mt-3 font-semibold text-[#123C3A]">You’re all caught up</p><p className="mt-1 text-sm text-[#758B83]">New updates will appear here.</p></div> : notices.map((n) => <article key={n.id} className={`flex gap-3 p-4 sm:p-5 ${n.is_read ? '' : 'bg-[#F7F4ED]/70'}`}>
        <span className={`mt-1 h-2.5 w-2.5 shrink-0 rounded-full ${n.is_read ? 'bg-[#D8D4CA]' : 'bg-[#B8794A]'}`} />
        <div className="min-w-0 flex-1"><div className="flex flex-wrap justify-between gap-2"><h2 className="font-semibold text-[#123C3A]">{n.title}</h2><time className="text-xs text-[#758B83]">{new Date(n.created_at).toLocaleString()}</time></div><p className="mt-1 text-sm leading-6 text-[#52625D]">{n.message}</p>{n.link && <Link to={n.link} className="mt-2 inline-block text-xs font-semibold text-[#123C3A] underline">View details</Link>}</div>
        {!n.is_read && <button aria-label={`Mark ${n.title} as read`} onClick={() => void markRead(n)} className="self-start rounded-lg p-2 text-[#123C3A] hover:bg-white"><Check className="h-4 w-4" /></button>}
      </article>)}
    </section>
  </div>;
}
