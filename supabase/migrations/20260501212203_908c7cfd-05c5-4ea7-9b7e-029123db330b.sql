
-- 1) Restrict roommate_profiles SELECT to authenticated users only
DROP POLICY IF EXISTS "Active roommate profiles viewable by authenticated" ON public.roommate_profiles;

CREATE POLICY "Active roommate profiles viewable by authenticated"
ON public.roommate_profiles
FOR SELECT
TO authenticated
USING (active = true OR auth.uid() = user_id);

-- 2) Prevent landlords from modifying fraud_flags / verified / approval_status on their own hostels
DROP POLICY IF EXISTS "Landlord updates own hostels" ON public.hostels;

CREATE POLICY "Landlord updates own hostels"
ON public.hostels
FOR UPDATE
USING (
  auth.uid() = landlord_id
  OR EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role = 'admin'::app_role)
)
WITH CHECK (
  EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role = 'admin'::app_role)
  OR (
    auth.uid() = landlord_id
    AND fraud_flags IS NOT DISTINCT FROM (SELECT h.fraud_flags FROM public.hostels h WHERE h.id = hostels.id)
    AND verified IS NOT DISTINCT FROM (SELECT h.verified FROM public.hostels h WHERE h.id = hostels.id)
    AND approval_status IS NOT DISTINCT FROM (SELECT h.approval_status FROM public.hostels h WHERE h.id = hostels.id)
  )
);
