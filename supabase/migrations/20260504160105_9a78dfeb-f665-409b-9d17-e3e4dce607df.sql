
-- Remove anon's direct policy and column grants on hostels base table
DROP POLICY IF EXISTS "Anon view approved hostels (safe columns only)" ON public.hostels;
REVOKE SELECT ON public.hostels FROM anon;

-- Recreate the public view to run with the view owner's privileges (bypasses RLS for anon)
DROP VIEW IF EXISTS public.hostels_public;

CREATE VIEW public.hostels_public
WITH (security_invoker = false, security_barrier = true) AS
SELECT
  id, created_at, updated_at, fraud_flags, rent, longitude, latitude,
  location_text, campus, description, title, landlord_id, verified,
  approval_status, status, photos, amenities, billing_period, deposit
FROM public.hostels
WHERE approval_status = 'approved'::approval_status;

GRANT SELECT ON public.hostels_public TO anon, authenticated;
