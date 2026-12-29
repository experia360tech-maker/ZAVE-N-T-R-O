-- Remove template contact details from existing databases.
ALTER TABLE public.website_settings
  ALTER COLUMN contact_email DROP DEFAULT,
  ALTER COLUMN contact_phone DROP DEFAULT,
  ALTER COLUMN contact_address DROP DEFAULT,
  ALTER COLUMN social_links SET DEFAULT '{}'::JSONB,
  ALTER COLUMN default_commission_rate DROP DEFAULT,
  ALTER COLUMN flat_shipping_fee DROP DEFAULT,
  ALTER COLUMN free_shipping_threshold DROP DEFAULT,
  ALTER COLUMN tax_rate DROP DEFAULT,
  ALTER COLUMN return_policy DROP DEFAULT,
  ALTER COLUMN terms_conditions DROP DEFAULT,
  ALTER COLUMN privacy_policy DROP DEFAULT;

UPDATE public.website_settings
SET contact_email = '', contact_phone = '', contact_address = ''
WHERE contact_email = 'concierge@verveandloom.in'
  AND contact_phone = '+91 22 4890 1200'
  AND contact_address = '14 Kala Ghoda Heritage Lane, Fort, Mumbai 400001';
