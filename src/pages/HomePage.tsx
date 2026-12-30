import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight, BadgeCheck, RotateCcw, Sparkles, Truck } from 'lucide-react';
import { supabase, isSupabaseConfigured } from '@/lib/supabase';
import type { Category, Product, WebsiteSettings } from '@/types/database';
import { ProductCard } from '@/components/common/ProductCard';
import { fetchApiCategories, fetchApiProducts } from '@/lib/catalogApi';
import { getFallbackFashionImage } from '@/lib/fallbackFashionImage';
import { hasMarketplaceApi } from '@/lib/apiBase';

type HomeBanner = {
  id: string;
  title: string;
  subtitle: string | null;
  cta_text: string | null;
  cta_link: string | null;
  image_url: string;
  placement: string;
  display_order: number;
};

export function HomePage() {
  const [banners, setBanners] = useState<HomeBanner[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [settings, setSettings] = useState<WebsiteSettings | null>(null);
  const [activeHero, setActiveHero] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function loadHomepage() {
      setLoading(true);
      setLoadError(false);

      try {
        let catalogLoaded = false;
        if (hasMarketplaceApi) {
          try {
            const [apiCategories, apiProducts] = await Promise.all([
              fetchApiCategories(),
              fetchApiProducts(),
            ]);
            if (!cancelled) {
              setCategories(apiCategories);
              setProducts(apiProducts);
            }
            catalogLoaded = true;
          } catch (error) {
            console.error('Could not load the API catalog; trying configured Supabase catalog:', error);
          }
        }
        if (!catalogLoaded && isSupabaseConfigured) {
          const [categoryResult, productResult] = await Promise.all([
            supabase.from('categories').select('*').eq('is_visible', true).order('display_order'),
            supabase
              .from('products')
              .select('*, product_images(*), product_variants(*), categories(*), brands(*), stores(*)')
              .eq('is_published', true)
              .eq('approval_status', 'approved')
              .order('created_at', { ascending: false })
              .limit(48),
          ]);
          if (categoryResult.error) throw categoryResult.error;
          if (productResult.error) throw productResult.error;
          if (!cancelled) {
            setCategories((categoryResult.data ?? []) as Category[]);
            setProducts((productResult.data ?? []) as Product[]);
          }
          catalogLoaded = true;
        }
        if (!catalogLoaded && !cancelled) setLoadError(true);

        // Campaign content and store policy values are available from this
        // project's Supabase schema. They are optional; never invent a banner.
        if (isSupabaseConfigured) {
          const [bannerResult, settingsResult] = await Promise.all([
            supabase.from('banners').select('id,title,subtitle,cta_text,cta_link,image_url,placement,display_order').eq('is_active', true).order('display_order'),
            supabase.from('website_settings').select('*').limit(1).maybeSingle(),
          ]);
          if (bannerResult.error) throw bannerResult.error;
          if (!cancelled) {
            setBanners((bannerResult.data ?? []) as HomeBanner[]);
            setSettings((settingsResult.data as WebsiteSettings | null) ?? null);
          }
        }
      } catch (error) {
        console.error('Could not load live homepage content:', error);
        if (!cancelled) setLoadError(true);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void loadHomepage();
    return () => { cancelled = true; };
  }, []);

  const heroBanners = useMemo(() => banners.filter((banner) => banner.placement === 'hero'), [banners]);
  const parentCategories = useMemo(() => categories.filter((category) => !category.parent_id), [categories]);
  const newArrivals = useMemo(() => products
    .filter((product) => product.is_new_arrival)
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
    .slice(0, 4), [products]);
  const markdowns = useMemo(() => products
    .filter((product) => product.sale_price != null && Number(product.sale_price) < Number(product.price))
    .sort((a, b) => Number(b.price) - Number(b.sale_price) - (Number(a.price) - Number(a.sale_price)))
    .slice(0, 4), [products]);
  const hasLiveHero = heroBanners.length > 0;
  const currentHero: HomeBanner = hasLiveHero
    ? heroBanners[activeHero % heroBanners.length]
    : {
        id: 'madora-editorial-hero',
        title: 'Timeless Everyday Style',
        subtitle: 'Curated fashion for modern wardrobes — from everyday essentials to statement pieces.',
        cta_text: 'Shop New Arrivals',
        cta_link: '/shop?sort=newest',
        image_url: `${import.meta.env.BASE_URL}images/madora-home-hero.jpg?v=1`,
        placement: 'hero',
        display_order: 0,
      };
  const categoryTiles = categories.slice(0, 15);

  const moveHero = (step: number) => {
    setActiveHero((current) => (current + step + heroBanners.length) % heroBanners.length);
  };

  return (
    <main className="pb-8 sm:pb-12">
      {currentHero && <section className="relative border-y border-[#E9E3D8] bg-[#EFE7DA]">
        <div className="mx-auto grid min-h-[360px] max-w-7xl lg:min-h-[430px] lg:grid-cols-2">
          <div className="flex flex-col justify-center px-6 py-12 sm:px-12 lg:py-16 xl:px-16">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#52625D]">{hasLiveHero ? currentHero.placement.replace('_', ' ') : 'The atelier collection'}</p>
            <h1 className="mt-3 max-w-xl font-display text-4xl font-semibold leading-[1.02] text-[#123C3A] sm:text-5xl lg:text-6xl">{currentHero.title}</h1>
            {currentHero.subtitle && <p className="mt-5 max-w-lg text-sm leading-6 text-[#52625D] sm:text-base">{currentHero.subtitle}</p>}
            <div className="mt-6 flex flex-wrap gap-3">
              {currentHero.cta_text && <Link to={currentHero.cta_link || '/shop'} className="btn-primary px-6 py-3">{currentHero.cta_text}<ArrowRight className="h-4 w-4" /></Link>}
              <Link to="/shop" className="btn-outline border-[#123C3A]/40 bg-transparent px-6 py-3">Explore Collections</Link>
            </div>
            {!hasLiveHero && <div className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-3 text-xs font-medium text-[#52625D]">
              <span className="inline-flex items-center gap-2"><Truck className="h-4 w-4 text-[#123C3A]" />Complimentary shipping</span>
              <span className="inline-flex items-center gap-2"><RotateCcw className="h-4 w-4 text-[#123C3A]" />Easy returns</span>
              <span className="inline-flex items-center gap-2"><BadgeCheck className="h-4 w-4 text-[#123C3A]" />Secure checkout</span>
            </div>}
            {heroBanners.length > 1 && <div className="mt-7 flex items-center gap-2" aria-label="Hero slides">
              {heroBanners.map((banner, index) => <button key={banner.id} type="button" onClick={() => setActiveHero(index)} aria-label={`Show campaign ${index + 1}`} aria-current={activeHero === index} className={`h-2 rounded-full transition-all ${activeHero === index ? 'w-7 bg-[#123C3A]' : 'w-2 bg-[#758B83]/40'}`} />)}
            </div>}
          </div>
          <div className="relative min-h-[250px] overflow-hidden bg-[#E1D5C5] lg:min-h-full">
            <img src={currentHero.image_url} alt={currentHero.title} fetchPriority="high" decoding="async" width="1672" height="941" className="absolute inset-0 h-full w-full object-cover" />
            {hasLiveHero && heroBanners.length > 1 && <div className="absolute inset-x-0 top-1/2 flex -translate-y-1/2 justify-between px-4">
              <button type="button" onClick={() => moveHero(-1)} aria-label="Previous campaign" className="grid h-10 w-10 place-items-center rounded-full bg-white/90 text-[#123C3A] shadow"><ArrowLeft className="h-4 w-4" /></button>
              <button type="button" onClick={() => moveHero(1)} aria-label="Next campaign" className="grid h-10 w-10 place-items-center rounded-full bg-white/90 text-[#123C3A] shadow"><ArrowRight className="h-4 w-4" /></button>
            </div>}
          </div>
        </div>
      </section>}

      {loading && !currentHero && <div className="mx-auto max-w-7xl px-4 pt-8 sm:px-6 lg:px-8"><div className="h-72 animate-pulse rounded-2xl bg-[#E9E3D8]" /></div>}

      {parentCategories.length > 0 && <nav aria-label="Shop departments" className="mx-auto max-w-7xl overflow-x-auto px-4 py-5 sm:px-6 lg:px-8">
        <ul className="flex min-w-max justify-between gap-4 sm:gap-7">
          {parentCategories.slice(0, 8).map((category) => <li key={category.id}>
            <Link to={`/shop?category=${encodeURIComponent(category.slug)}`} className="group flex w-[76px] flex-col items-center gap-2 text-center sm:w-24">
              <span className="h-[68px] w-[68px] overflow-hidden rounded-full border border-[#E9E3D8] bg-[#EFE7DA] sm:h-[82px] sm:w-[82px]">
                {category.image_url
                  ? <img src={category.image_url} alt="" className="h-full w-full object-cover transition group-hover:scale-105" />
                  : <span aria-hidden="true" className="block h-full w-full transition group-hover:scale-105" style={getFallbackFashionImage(category.name)} />}
              </span>
              <span className="text-xs font-medium text-[#202B2A]">{category.name}</span>
            </Link>
          </li>)}
        </ul>
      </nav>}

      {loading && categories.length === 0 && <section aria-label="Loading categories" className="mx-auto max-w-7xl px-4 pt-5 sm:px-6 lg:px-8">
        <div className="mb-5 h-8 w-52 animate-pulse rounded-lg bg-[#E9E3D8]" />
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-5">
          {Array.from({ length: 10 }, (_, index) => <div key={index} className="overflow-hidden rounded-xl border border-[#E9E3D8] bg-white">
            <div className="aspect-[1.45] animate-pulse bg-[#E9E3D8]" />
            <div className="h-9 animate-pulse border-t border-[#E9E3D8] bg-[#F0ECE4]" />
          </div>)}
        </div>
      </section>}

      {categoryTiles.length > 0 && <section className="mx-auto max-w-7xl px-4 pt-5 sm:px-6 lg:px-8">
        <SectionHeading eyebrow="Explore departments" title="Shop by Category" link="/shop" />
        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-5">
          {categoryTiles.map((category) => <Link key={category.id} to={`/shop?category=${encodeURIComponent(category.slug)}`} className="group overflow-hidden rounded-xl border border-[#E9E3D8] bg-white">
            <div className="aspect-[1.45] overflow-hidden bg-[#EFE7DA]">
              {category.image_url
                ? <img src={category.image_url} alt={category.name} loading="lazy" className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.03]" />
                : <span aria-label={`${category.name} collection image`} role="img" className="block h-full w-full transition duration-300 group-hover:scale-[1.03]" style={getFallbackFashionImage(category.name)} />}
            </div>
            <p className="border-t border-[#E9E3D8] px-2 py-2 text-center text-xs font-semibold text-[#202B2A] sm:text-sm">{category.name}</p>
          </Link>)}
        </div>
      </section>}

      {newArrivals.length > 0 && <ProductRow eyebrow="Just landed" title="New Arrivals" link="/shop?sort=newest" products={newArrivals} />}
      {markdowns.length > 0 && <ProductRow eyebrow="Limited privileges" title="Curated Markdowns" link="/shop?filter=sale" products={markdowns} />}

      {loading && products.length === 0 && <section aria-label="Loading products" className="mx-auto mt-9 max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mb-4 h-8 w-48 animate-pulse rounded-lg bg-[#E9E3D8]" />
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
          {Array.from({ length: 4 }, (_, index) => <div key={index} className="overflow-hidden rounded-xl border border-[#E9E3D8] bg-white">
            <div className="aspect-[4/5] animate-pulse bg-[#E9E3D8]" />
            <div className="space-y-2 p-3"><div className="h-3 w-2/3 animate-pulse rounded bg-[#E9E3D8]" /><div className="h-4 w-full animate-pulse rounded bg-[#F0ECE4]" /><div className="h-4 w-1/2 animate-pulse rounded bg-[#E9E3D8]" /></div>
          </div>)}
        </div>
      </section>}

      {(settings?.free_shipping_threshold != null || settings?.return_policy) && <section className="mx-auto mt-8 grid max-w-7xl gap-3 px-4 sm:grid-cols-2 sm:px-6 lg:px-8">
        {settings?.free_shipping_threshold != null && <ValueCard icon={<Truck className="h-5 w-5" />} title="Complimentary shipping" detail={`On orders above ₹${Number(settings.free_shipping_threshold).toLocaleString('en-IN')}`} />}
        {settings?.return_policy && <ValueCard icon={<RotateCcw className="h-5 w-5" />} title="Returns & refunds" detail={settings.return_policy} />}
      </section>}

      {!loading && loadError && categories.length === 0 && products.length === 0 && <section className="mx-auto max-w-7xl px-4 py-12 text-center sm:px-6 lg:px-8">
        <BadgeCheck className="mx-auto h-8 w-8 text-[#758B83]" />
        <h1 className="mt-3 font-display text-2xl font-semibold text-[#123C3A]">Store collections are temporarily unavailable</h1>
        <p className="mx-auto mt-2 max-w-lg text-sm text-[#758B83]">We couldn’t load current categories or products. Please try again later.</p>
      </section>}
      {!loading && !loadError && categories.length === 0 && products.length === 0 && !currentHero && <section className="mx-auto max-w-7xl px-4 py-12 text-center sm:px-6 lg:px-8">
        <Sparkles className="mx-auto h-8 w-8 text-[#758B83]" />
        <h1 className="mt-3 font-display text-2xl font-semibold text-[#123C3A]">Collections are being prepared</h1>
        <p className="mt-2 text-sm text-[#758B83]">Check back soon to explore the latest pieces.</p>
      </section>}
    </main>
  );
}

function SectionHeading({ eyebrow, title, link }: { eyebrow: string; title: string; link: string }) {
  return <header className="flex items-end justify-between gap-4">
    <div><p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#758B83]">{eyebrow}</p><h2 className="mt-1 font-display text-2xl font-semibold text-[#123C3A] sm:text-3xl">{title}</h2></div>
    <Link to={link} className="shrink-0 text-xs font-semibold text-[#123C3A] hover:underline sm:text-sm">View All <ArrowRight className="ml-1 inline h-3.5 w-3.5" /></Link>
  </header>;
}

function ProductRow({ eyebrow, title, link, products }: { eyebrow: string; title: string; link: string; products: Product[] }) {
  return <section className="mx-auto mt-9 max-w-7xl px-4 sm:px-6 lg:px-8">
    <SectionHeading eyebrow={eyebrow} title={title} link={link} />
    <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
      {products.map((product) => <ProductCard key={product.id} product={product} />)}
    </div>
  </section>;
}

function ValueCard({ icon, title, detail }: { icon: React.ReactNode; title: string; detail: string }) {
  return <div className="flex min-w-0 items-start gap-3 rounded-xl border border-[#E9E3D8] bg-white px-4 py-4">
    <span className="mt-0.5 shrink-0 text-[#123C3A]">{icon}</span>
    <div className="min-w-0"><h2 className="text-sm font-semibold text-[#202B2A]">{title}</h2><p className="mt-1 line-clamp-2 text-xs leading-5 text-[#758B83]">{detail}</p></div>
  </div>;
}
