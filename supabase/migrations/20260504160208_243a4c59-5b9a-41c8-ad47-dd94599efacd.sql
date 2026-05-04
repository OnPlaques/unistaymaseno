
-- 1) Remove anon access to hostels base table entirely
DROP POLICY IF EXISTS "Anon view approved hostels" ON public.hostels;
REVOKE SELECT ON public.hostels FROM anon;
REVOKE SELECT (
  id, created_at, updated_at, fraud_flags, rent, longitude, latitude,
  location_text, campus, description, title, landlord_id, verified,
  approval_status, status, photos, amenities, billing_period, deposit
) ON public.hostels FROM anon;

-- Recreate hostels_public to bypass RLS so anon can use it (safe: no whatsapp column)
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

-- 2) Prevent landlords from tampering with verification status/admin_notes
DROP POLICY IF EXISTS "Landlord updates own verification" ON public.landlord_verifications;

CREATE POLICY "Landlord updates own verification documents"
ON public.landlord_verifications
FOR UPDATE
TO authenticated
USING (auth.uid() = user_id AND status = 'pending'::verification_status)
WITH CHECK (
  auth.uid() = user_id
  AND status = 'pending'::verification_status
  AND admin_notes IS NOT DISTINCT FROM (
    SELECT lv.admin_notes FROM public.landlord_verifications lv WHERE lv.id = landlord_verifications.id
  )
);

CREATE POLICY "Admins update any verification"
ON public.landlord_verifications
FOR UPDATE
TO authenticated
USING (has_role(auth.uid(), 'admin'::app_role))
WITH CHECK (has_role(auth.uid(), 'admin'::app_role));
