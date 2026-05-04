
DROP VIEW IF EXISTS public.hostels_public;

CREATE VIEW public.hostels_public
WITH (security_invoker = true) AS
SELECT
  id, created_at, updated_at, fraud_flags, rent, longitude, latitude,
  location_text, campus, description, title, landlord_id, verified,
  approval_status, status, photos, amenities, billing_period, deposit
FROM public.hostels
WHERE approval_status = 'approved'::approval_status;

-- Anon needs SELECT on safe columns only (no whatsapp) to read via the view
GRANT SELECT (
  id, created_at, updated_at, fraud_flags, rent, longitude, latitude,
  location_text, campus, description, title, landlord_id, verified,
  approval_status, status, photos, amenities, billing_period, deposit
) ON public.hostels TO anon;

GRANT SELECT ON public.hostels_public TO anon, authenticated;

-- Anon RLS policy: only approved rows, only via the safe column grants above
CREATE POLICY "Anon view approved hostels (safe columns only)"
ON public.hostels
FOR SELECT
TO anon
USING (approval_status = 'approved'::approval_status);
