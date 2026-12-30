import type { Category, Product, ProductImage, Store } from '@/types/database';
import { apiBaseUrl } from '@/lib/apiBase';

const PUBLIC_CATALOG_TTL_MS = 30_000;
const catalogRequests = new Map<string, { expiresAt: number; request: Promise<unknown> }>();

interface ApiCategory {
  id: number | string;
  parent_id?: number | string | null;
  name: string;
  slug: string;
  description?: string | null;
  image?: string | null;
  sort_order?: number;
  children?: ApiCategory[];
}

interface ApiProduct {
  id: number | string;
  name: string;
  slug: string;
  description?: string | null;
  price: number | string;
  compare_at_price?: number | string | null;
  stock?: number;
  is_new?: boolean;
  rating_avg?: number | string | null;
  rating_count?: number;
  image?: string | null;
  images?: Array<{ id?: number | string; url: string; is_primary?: boolean; sort_order?: number }>;
  category?: { id: number | string; name: string; slug: string } | null;
  vendor?: { id: number | string; business_name: string } | null;
  created_at?: string;
};

async function getData<T>(path: string): Promise<T[]> {
  const cached = catalogRequests.get(path);
  if (cached && cached.expiresAt > Date.now()) return cached.request as Promise<T[]>;
  if (!apiBaseUrl) throw new Error('VITE_API_URL is not configured.');
  const request = (async () => {
    let response: Response;
    try {
      response = await fetch(`${apiBaseUrl}/api/v1/${path}`);
    } catch {
      throw new Error(`Could not reach the marketplace API for ${path}. Check that VITE_API_URL points to a running API and that its CORS settings allow this site.`);
    }
    if (!response.ok) throw new Error(`Catalog request failed (${response.status}): ${path}`);
    const result = (await response.json()) as { data?: T[] };
    if (!Array.isArray(result.data)) throw new Error(`Unexpected catalog response: ${path}`);
    return result.data;
  })();
  catalogRequests.set(path, { expiresAt: Date.now() + PUBLIC_CATALOG_TTL_MS, request });
  try {
    return await request;
  } catch (error) {
    catalogRequests.delete(path);
    throw error;
  }
}

export async function fetchApiCategories(): Promise<Category[]> {
  const rows = await getData<ApiCategory>('categories');
  const categories = rows.flatMap((parent) => [parent, ...(parent.children ?? [])]);
  return categories.map((category, index) => ({
    id: String(category.id),
    parent_id: category.parent_id == null ? null : String(category.parent_id),
    name: category.name,
    slug: category.slug,
    description: category.description ?? null,
    image_url: category.image ?? null,
    commission_rate: null,
    is_visible: true,
    display_order: category.sort_order ?? index,
  }));
}

export async function fetchApiProducts(): Promise<Product[]> {
  const rows = await getData<ApiProduct>('products');
  return rows.map((row) => {
    const listedPrice = Number(row.price ?? 0);
    const compareAt = row.compare_at_price == null ? null : Number(row.compare_at_price);
    const hasDiscount = compareAt != null && compareAt > listedPrice;
    const vendorId = String(row.vendor?.id ?? '');
    const store: Store | undefined = row.vendor
      ? {
          id: `api-vendor-${vendorId}`,
          vendor_id: vendorId,
          name: row.vendor.business_name,
          slug: row.vendor.business_name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, ''),
          description: null,
          logo_url: null,
          banner_url: null,
          contact_email: null,
          contact_phone: null,
          address: null,
          city: null,
          state: null,
          pin_code: null,
          is_active: true,
          is_featured: false,
          rating_avg: 0,
          total_sales: 0,
        }
      : undefined;
    const images: ProductImage[] = (row.images?.length ? row.images : row.image ? [{ url: row.image, is_primary: true }] : [])
      .map((image, index) => ({
        id: String(image.id ?? `${row.id}-${index}`),
        product_id: String(row.id),
        image_url: image.url,
        alt_text: row.name,
        display_order: image.sort_order ?? index,
        is_primary: image.is_primary ?? index === 0,
      }));

    return {
      id: String(row.id),
      vendor_id: vendorId,
      store_id: store?.id ?? '',
      category_id: row.category ? String(row.category.id) : '',
      subcategory_id: null,
      brand_id: null,
      name: row.name,
      slug: row.slug,
      description: row.description ?? '',
      specifications: {},
      price: hasDiscount ? compareAt! : listedPrice,
      sale_price: hasDiscount ? listedPrice : null,
      sku: '',
      is_published: true,
      is_featured: false,
      is_trending: false,
      is_new_arrival: Boolean(row.is_new),
      is_bestseller: false,
      approval_status: 'approved',
      rejection_reason: null,
      rating_avg: Number(row.rating_avg ?? 0),
      review_count: Number(row.rating_count ?? 0),
      sales_count: 0,
      created_at: row.created_at ?? '',
      categories: row.category
        ? {
            id: String(row.category.id),
            name: row.category.name,
            slug: row.category.slug,
            description: null,
            image_url: null,
            commission_rate: null,
            is_visible: true,
            display_order: 0,
          }
        : undefined,
      stores: store,
      product_images: images,
      product_variants: [],
    };
  });
}
