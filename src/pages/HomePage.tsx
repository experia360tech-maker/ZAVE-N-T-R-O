import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { ArrowRight, Sparkles } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import type { Category, Brand, Product, Store } from '@/types/database';
import { ProductCard } from '@/components/common/ProductCard';
import { RootState } from '@/store';
import { isSupabaseConfigured } from '@/lib/supabase';
import { fetchApiCategories, fetchApiProducts } from '@/lib/catalogApi';

export function HomePage() {
  const recentlyViewedIds = useSelector((s: RootState) => s.ui.recentlyViewedIds);
  const [banners, setBanners] = useState<any[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [brands, setBrands] = useState<Brand[]>([]);
  const [stores, setStores] = useState<Store[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [blogs, setBlogs] = useState<any[]>([]);
  const [activeHero, setActiveHero] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadHomepage() {
      setLoading(true);
      if (import.meta.env.VITE_API_URL) {
        try {
          const [apiCategories, apiProducts] = await Promise.all([
            fetchApiCategories(),
            fetchApiProducts(),
          ]);
          setCategories(apiCategories);
          setProducts(apiProducts);
          setStores(Array.from(new Map(apiProducts.flatMap((product) => product.stores ? [[product.stores.id, product.stores] as const] : [])).values()));
          setLoading(false);
          return;
        } catch (error) {
          console.error('Could not load the live marketplace catalog:', error);
        }
      }
      if (!isSupabaseConfigured) {
        setCategories([]);
        setBrands([]);
        setStores([]);
        setProducts([]);
        setLoading(false);
        return;
      }
      const [bRes, cRes, brRes, stRes, pRes, blRes] = await Promise.all([
        supabase.from('banners').select('*').eq('is_active', true).order('display_order'),
        supabase.from('categories').select('*').eq('is_visible', true).order('display_order'),
        supabase.from('brands').select('*').eq('is_active', true),
        supabase.from('stores').select('*').eq('is_active', true).eq('is_featured', true).limit(6),
        supabase
          .from('products')
          .select('*, product_images(*), product_variants(*), categories(*), brands(*), stores(*)')
          .eq('is_published', true)
          .eq('approval_status', 'approved')
          .order('created_at', { ascending: false })
          .limit(32),
        supabase.from('fashion_blogs').select('*').eq('is_published', true).order('published_at', { ascending: false }).limit(3),
      ]);
      if (bRes.data) setBanners(bRes.data);
      if (cRes.data) setCategories(cRes.data);
      if (brRes.data) setBrands(brRes.data);
      if (stRes.data) setStores(stRes.data);
      if (pRes.data) setProducts(pRes.data as Product[]);
      if (blRes.data) setBlogs(blRes.data);
      setLoading(false);
    }
    loadHomepage();
  }, []);

  const heroBanners = banners.filter((b) => b.placement === 'hero');
  const seasonalBanners = banners.filter((b) => b.placement === 'seasonal');
  const trending = products.filter((p) => p.is_trending).slice(0, 4);
  const newArrivals = products.filter((p) => p.is_new_arrival).slice(0, 4);
  const bestSellers = products.filter((p) => p.is_bestseller).slice(0, 4);
  const discounted = products.filter((p) => p.sale_price && p.sale_price < p.price).slice(0, 4);
  const recentlyViewed = products.filter((p) => recentlyViewedIds.includes(p.id)).slice(0, 4);
  const featuredStores = stores.filter((store) => store.is_featured);

  const currentHero = heroBanners[activeHero];

  return (
    <div className="space-y-10 pb-10 sm:space-y-16 sm:pb-16">
      {currentHero && <section className="relative overflow-hidden bg-[#123C3A]">
        <div className="mx-auto grid max-w-7xl items-center gap-8 px-4 py-12 sm:px-6 lg:grid-cols-12 lg:px-8 lg:py-20">
          <div className="z-10 space-y-6 lg:col-span-6">
            <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3.5 py-1 text-xs font-semibold uppercase tracking-widest text-[#D5A56D]">
              <Sparkles className="h-3.5 w-3.5" /> Curated Multi-Vendor Marketplace
            </span>
            <h1 className="font-display text-4xl font-bold leading-tight text-white sm:text-5xl lg:text-6xl">
              {currentHero.title}
            </h1>
            <p className="max-w-lg text-base text-[#E9E3D8]/90 sm:text-lg">
              {currentHero.subtitle}
            </p>
            <div className="flex flex-wrap items-center gap-4">
              <Link to={currentHero.cta_link || '/shop'} className="btn-secondary px-7 py-3 text-sm">
                {currentHero.cta_text || 'Shop Now'} <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/vendor/register"
                className="rounded-lg border border-white/30 px-6 py-3 text-sm font-semibold text-white transition hover:bg-white/10"
              >
                Open Your Atelier
              </Link>
            </div>
            {heroBanners.length > 1 && (
              <div className="flex gap-2 pt-2">
                {heroBanners.map((_, i) => (
                  <button
                    key={i}
                    onClick={() => setActiveHero(i)}
                    className={`h-2 rounded-full transition-all ${
                      i === activeHero ? 'w-8 bg-[#D5A56D]' : 'w-2 bg-white/40'
                    }`}
                    aria-label={`Slide ${i + 1}`}
                  />
                ))}
              </div>
            )}
          </div>
          <div className="lg:col-span-6">
            <div className="relative aspect-[4/3] overflow-hidden rounded-2xl border border-white/15 shadow-2xl">
              <img
                src={currentHero.image_url}
                alt={currentHero.title}
                className="h-full w-full object-cover"
              />
            </div>
          </div>
        </div>
      </section>}

      {/* Shop by Category */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex items-end justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-[#758B83]">Explore Departments</p>
            <h2 className="mt-1 font-display text-3xl font-bold text-[#123C3A]">Shop by Category</h2>
          </div>
          <Link to="/shop" className="text-sm font-semibold text-[#123C3A] hover:underline">
            View All →
          </Link>
        </div>
        <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-5">
          {categories.map((cat) => (
            (() => {
              const isWomen = /women/i.test(`${cat.name} ${cat.slug}`);
              const isMen = !isWomen && /\bmen(?:'s|s)?\b/i.test(`${cat.name} ${cat.slug}`);
              const genderSymbol = isWomen ? '♀' : isMen ? '♂' : null;

              return (
                <Link
                  key={cat.id}
                  to={`/shop?category=${cat.slug}`}
                  className="group relative overflow-hidden rounded-xl border border-[#E9E3D8] bg-white"
                >
                  <div className="relative aspect-[4/5] overflow-hidden bg-[#E9E3D8]">
                    {cat.image_url && (
                      <img
                        src={cat.image_url}
                        alt={cat.name}
                        className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                      />
                    )}
                    {genderSymbol && (
                      <span className="absolute left-3 top-3 flex h-10 w-10 items-center justify-center rounded-full bg-white/90 text-[#123C3A] shadow-sm backdrop-blur-sm">
                        <span className="text-2xl leading-none" aria-hidden="true">{genderSymbol}</span>
                      </span>
                    )}
                  </div>
                  <div className="p-3 text-center">
                    <span className="text-sm font-semibold text-[#202B2A] group-hover:text-[#123C3A]">
                      {cat.name}
                    </span>
                  </div>
                </Link>
              );
            })()
          ))}
        </div>
      </section>

      {/* Trending Products */}
      {trending.length > 0 && <ProductRow
        eyebrow="In Demand Now"
        title="Trending Pieces"
        link="/shop?sort=rating"
        products={trending}
        loading={loading}
      />}

      {/* Seasonal Collection Banner */}
      {seasonalBanners[0] && (
        <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid overflow-hidden rounded-2xl bg-[#E9E3D8] lg:grid-cols-12">
            <div className="flex flex-col justify-center p-8 sm:p-12 lg:col-span-6">
              <span className="text-xs font-bold uppercase tracking-widest text-[#B95D50]">
                Seasonal Collection
              </span>
              <h2 className="mt-2 font-display text-3xl font-bold text-[#123C3A] sm:text-4xl">
                {seasonalBanners[0].title}
              </h2>
              <p className="mt-3 text-sm text-[#202B2A]/80">{seasonalBanners[0].subtitle}</p>
              <div className="mt-6">
                <Link to={seasonalBanners[0].cta_link || '/shop'} className="btn-primary">
                  {seasonalBanners[0].cta_text || 'Explore Edit'} <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </div>
            <div className="lg:col-span-6">
              <img
                src={seasonalBanners[0].image_url}
                alt={seasonalBanners[0].title}
                className="h-72 w-full object-cover lg:h-full"
              />
            </div>
          </div>
        </section>
      )}

      {/* New Arrivals */}
      {newArrivals.length > 0 && <ProductRow
        eyebrow="Just Landed"
        title="New Arrivals"
        link="/shop?sort=newest"
        products={newArrivals}
        loading={loading}
      />}

      {/* Best Sellers */}
      {bestSellers.length > 0 && <ProductRow
        eyebrow="Collector Favorites"
        title="Best Sellers"
        link="/shop?sort=bestselling"
        products={bestSellers}
        loading={loading}
      />}

      {/* Discount / Sale Products */}
      {discounted.length > 0 && (
        <ProductRow
          eyebrow="Limited Privileges"
          title="Curated Markdowns"
          link="/shop?filter=sale"
          products={discounted}
          loading={loading}
        />
      )}

      {/* Featured Vendors */}
      {featuredStores.length > 0 && (
        <section className="bg-[#E9E3D8]/60 py-14">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="flex items-end justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-widest text-[#758B83]">
                  Independent Boutiques
                </p>
                <h2 className="mt-1 font-display text-3xl font-bold text-[#123C3A]">
                  Featured Ateliers & Vendors
                </h2>
              </div>
              <Link to="/shop" className="text-sm font-semibold text-[#123C3A] hover:underline">
                Browse All →
              </Link>
            </div>
            <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {featuredStores.map((st) => (
                <Link
                  key={st.id}
                  to={`/shop?vendor=${st.vendor_id}`}
                  className="card-surface overflow-hidden transition hover:shadow-md"
                >
                  <div className="h-36 bg-[#123C3A]">
                    {st.banner_url && (
                      <img src={st.banner_url} alt={st.name} className="h-full w-full object-cover" />
                    )}
                  </div>
                  <div className="p-5">
                    <div className="flex items-center gap-3">
                      {st.logo_url && (
                        <img
                          src={st.logo_url}
                          alt={st.name}
                          className="h-12 w-12 rounded-full border-2 border-white object-cover shadow"
                        />
                      )}
                      <div>
                        <h3 className="font-display text-xl font-bold text-[#123C3A]">{st.name}</h3>
                        <p className="text-xs text-[#758B83]">
                          {[st.city, st.state].filter(Boolean).join(', ')}
                          {Number(st.rating_avg) > 0 && ` • ★ ${Number(st.rating_avg).toFixed(1)}`}
                        </p>
                      </div>
                    </div>
                    <p className="mt-3 line-clamp-2 text-sm text-[#202B2A]/80">{st.description}</p>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Featured Brands */}
      {brands.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <h2 className="font-display text-3xl font-bold text-[#123C3A]">Featured Labels</h2>
          <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-4 lg:grid-cols-8">
            {brands.map((br) => (
              <Link
                key={br.id}
                to={`/shop?brand=${br.slug}`}
                className="card-surface flex flex-col items-center justify-center p-4 text-center transition hover:border-[#123C3A]"
              >
                <span className="font-display text-base font-bold text-[#123C3A]">{br.name}</span>
                <span className="mt-1 text-[11px] text-[#758B83]">Explore</span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Recently Viewed */}
      {recentlyViewed.length > 0 && (
        <ProductRow
          eyebrow="Continue Exploring"
          title="Recently Viewed"
          link="/shop"
          products={recentlyViewed}
          loading={false}
        />
      )}

      {/* Fashion Blogs */}
      {blogs.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex items-end justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-widest text-[#758B83]">The Journal</p>
              <h2 className="mt-1 font-display text-3xl font-bold text-[#123C3A]">
                Fashion & Craft Stories
              </h2>
            </div>
          </div>
          <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-3">
            {blogs.map((blog) => (
              <article key={blog.id} className="card-surface overflow-hidden">
                <img
                  src={blog.cover_image}
                  alt={blog.title}
                  className="h-52 w-full object-cover"
                />
                <div className="p-5">
                  <span className="text-xs font-semibold uppercase tracking-wider text-[#B95D50]">
                    {blog.category}
                  </span>
                  <h3 className="mt-1.5 font-display text-xl font-bold text-[#202B2A]">
                    {blog.title}
                  </h3>
                  <p className="mt-2 line-clamp-3 text-sm text-[#758B83]">{blog.excerpt}</p>
                  <p className="mt-4 text-xs font-medium text-[#123C3A]">By {blog.author_name}</p>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

function ProductRow({
  eyebrow,
  title,
  link,
  products,
  loading,
}: {
  eyebrow: string;
  title: string;
  link: string;
  products: Product[];
  loading: boolean;
}) {
  return (
    <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
      <div className="flex items-end justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-[#758B83]">{eyebrow}</p>
          <h2 className="mt-1 font-display text-3xl font-bold text-[#123C3A]">{title}</h2>
        </div>
        <Link to={link} className="text-sm font-semibold text-[#123C3A] hover:underline">
          View All →
        </Link>
      </div>
      {loading ? (
        <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-80 animate-pulse rounded-xl bg-[#E9E3D8]" />
          ))}
        </div>
      ) : products.length === 0 ? (
        <div className="mt-6 rounded-xl border border-dashed border-[#758B83]/40 p-8 text-center text-sm text-[#758B83]">
          No products are available in this section yet.
        </div>
      ) : (
        <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {products.map((p) => (
            <ProductCard key={p.id} product={p} />
          ))}
        </div>
      )}
    </section>
  );
}
