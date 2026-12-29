-- Base role permissions only. Catalog, user, coupon, banner, and editorial
-- content must come from the configured marketplace backend or real admins.
INSERT INTO public.roles_permissions (role, permission_key, description) VALUES
  ('customer', 'catalog:read', 'Browse the public catalog'),
  ('customer', 'cart:manage', 'Manage own shopping cart and wishlist'),
  ('customer', 'orders:own', 'Manage own orders and return requests'),
  ('vendor', 'store:manage', 'Manage own approved storefront'),
  ('vendor', 'products:manage', 'Manage own products'),
  ('vendor', 'suborders:fulfill', 'Fulfill own suborders'),
  ('vendor', 'payouts:request', 'Request payouts'),
  ('admin', 'marketplace:full', 'Manage marketplace operations')
ON CONFLICT (role, permission_key) DO NOTHING;
