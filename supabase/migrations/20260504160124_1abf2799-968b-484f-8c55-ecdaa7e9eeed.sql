
DROP VIEW IF EXISTS public.hostels_public;

CREATE VIEW public.hostels_public
WITH (security_invoker = true, security_barrier = true) AS
SELECT
  id, created_at, updated_at, fraud_flags, rent, longitude, latitude,
  location_text, campus, description, title, landlord_id, verified,
  approval_status, status, photos, amenities, billing_period, deposit
FROM public.hostels
WHERE approval_status = 'approved'::approval_status;

GRANT SELECT ON public.hostels_public TO anon, authenticated;

-- Column-level grants for anon on base table (NO whatsapp)
GRANT SELECT (
  id, created_at, updated_at, fraud_flags, rent, longitude, latitude,
  location_text, campus, description, title, landlord_id, verified,
  approval_status, status, photos, amenities, billing_period, deposit
) ON public.hostels TO anon;

-- RLS policy for anon: only approved rows. Combined with column grants above,
-- anon physically cannot SELECT the whatsapp column (Postgres column-level privileges).
CREATE POLICY "Anon view approved hostels"
ON public.hostels
FOR SELECT
TO anon
USING (approval_status = 'approved'::approval_status);
