const configuredApiUrl = import.meta.env.VITE_API_URL?.replace(/\/+$/, '');

// Production uses the same-origin Vercel rewrite in vercel.json. This keeps
// browser requests on the storefront origin and avoids backend CORS blocking.
export const apiBaseUrl = configuredApiUrl || (import.meta.env.PROD ? window.location.origin : '');
export const hasMarketplaceApi = Boolean(configuredApiUrl) || import.meta.env.PROD;
