
DROP POLICY IF EXISTS "Public can view approved hostels (no contact)" ON public.hostels;

-- Ensure anon cannot select from base table at all
REVOKE SELECT ON public.hostels FROM anon;

-- Make hostels_public usable by anon: it needs to bypass base-table RLS for anon.
-- Recreate as security_invoker = false so it runs with view owner's privileges.
DROP VIEW IF EXISTS public.hostels_public;

CREATE VIEW public.hostels_public
WITH (security_invoker = false) AS
SELECT
  id, created_at, updated_at, fraud_flags, rent, longitude, latitude,
  location_text, campus, description, title, landlord_id, verified,
  approval_status, status, photos, amenities, billing_period, deposit
FROM public.hostels
WHERE approval_status = 'approved'::approval_status;

GRANT SELECT ON public.hostels_public TO anon, authenticated;
