
-- 1) Profiles: replace broad authenticated SELECT with self-only
DROP POLICY IF EXISTS "Authenticated users view profiles" ON public.profiles;

CREATE POLICY "Users view own profile"
ON public.profiles
FOR SELECT
TO authenticated
USING (auth.uid() = id);

-- 2) Hostels: restrict SELECT to authenticated users (protects whatsapp from anon)
DROP POLICY IF EXISTS "Anyone can view approved hostels" ON public.hostels;

CREATE POLICY "Authenticated users view hostels"
ON public.hostels
FOR SELECT
TO authenticated
USING (
  (approval_status = 'approved'::approval_status)
  OR (auth.uid() = landlord_id)
  OR (EXISTS (
    SELECT 1 FROM user_roles
    WHERE user_roles.user_id = auth.uid()
      AND user_roles.role = 'admin'::app_role
  ))
);

-- 3) Public sanitized view of approved hostels (no whatsapp) for anonymous browsing
CREATE OR REPLACE VIEW public.hostels_public
WITH (security_invoker = true) AS
SELECT
  id, created_at, updated_at, fraud_flags, rent, longitude, latitude,
  location_text, campus, description, title, landlord_id, verified,
  approval_status, status, photos, amenities, billing_period, deposit
FROM public.hostels
WHERE approval_status = 'approved'::approval_status;

-- security_invoker=true means RLS applies; we need a policy allowing anon/auth to see approved rows.
-- Add a permissive policy specifically for the public view's filter.
CREATE POLICY "Public can view approved hostels (no contact)"
ON public.hostels
FOR SELECT
TO anon
USING (approval_status = 'approved'::approval_status);

-- Note: anon SELECT through the table still exposes whatsapp. Revoke whatsapp column for anon.
REVOKE SELECT ON public.hostels FROM anon;
GRANT SELECT (
  id, created_at, updated_at, fraud_flags, rent, longitude, latitude,
  location_text, campus, description, title, landlord_id, verified,
  approval_status, status, photos, amenities, billing_period, deposit
) ON public.hostels TO anon;

GRANT SELECT ON public.hostels_public TO anon, authenticated;
