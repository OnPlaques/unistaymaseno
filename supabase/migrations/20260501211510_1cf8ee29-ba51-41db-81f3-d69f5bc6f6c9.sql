
-- Rewrite policies that reference has_role() to use inline subqueries instead

-- hostels
DROP POLICY IF EXISTS "Anyone can view approved hostels" ON public.hostels;
CREATE POLICY "Anyone can view approved hostels" ON public.hostels
FOR SELECT USING (
  approval_status = 'approved'::approval_status
  OR auth.uid() = landlord_id
  OR EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role = 'admin'::app_role)
);

DROP POLICY IF EXISTS "Landlord or admin deletes hostels" ON public.hostels;
CREATE POLICY "Landlord or admin deletes hostels" ON public.hostels
FOR DELETE USING (
  auth.uid() = landlord_id
  OR EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role = 'admin'::app_role)
);

DROP POLICY IF EXISTS "Landlord updates own hostels" ON public.hostels;
CREATE POLICY "Landlord updates own hostels" ON public.hostels
FOR UPDATE USING (
  auth.uid() = landlord_id
  OR EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role = 'admin'::app_role)
);

DROP POLICY IF EXISTS "Verified landlords create hostels" ON public.hostels;
CREATE POLICY "Verified landlords create hostels" ON public.hostels
FOR INSERT WITH CHECK (
  auth.uid() = landlord_id
  AND EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role = 'landlord'::app_role)
);

-- hostel_reviews
DROP POLICY IF EXISTS "Users delete own reviews" ON public.hostel_reviews;
CREATE POLICY "Users delete own reviews" ON public.hostel_reviews
FOR DELETE USING (
  auth.uid() = user_id
  OR EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role = 'admin'::app_role)
);

-- landlord_verifications
DROP POLICY IF EXISTS "Admins delete verifications" ON public.landlord_verifications;
CREATE POLICY "Admins delete verifications" ON public.landlord_verifications
FOR DELETE USING (
  EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role = 'admin'::app_role)
);

DROP POLICY IF EXISTS "Landlord updates own verification" ON public.landlord_verifications;
CREATE POLICY "Landlord updates own verification" ON public.landlord_verifications
FOR UPDATE USING (
  auth.uid() = user_id
  OR EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role = 'admin'::app_role)
);

DROP POLICY IF EXISTS "Landlord views own verification" ON public.landlord_verifications;
CREATE POLICY "Landlord views own verification" ON public.landlord_verifications
FOR SELECT USING (
  auth.uid() = user_id
  OR EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role = 'admin'::app_role)
);

-- user_roles
DROP POLICY IF EXISTS "Admins manage roles" ON public.user_roles;
CREATE POLICY "Admins manage roles" ON public.user_roles
FOR ALL
USING (EXISTS (SELECT 1 FROM public.user_roles ur WHERE ur.user_id = auth.uid() AND ur.role = 'admin'::app_role))
WITH CHECK (EXISTS (SELECT 1 FROM public.user_roles ur WHERE ur.user_id = auth.uid() AND ur.role = 'admin'::app_role));

DROP POLICY IF EXISTS "Users view own roles" ON public.user_roles;
CREATE POLICY "Users view own roles" ON public.user_roles
FOR SELECT USING (
  auth.uid() = user_id
  OR EXISTS (SELECT 1 FROM public.user_roles ur WHERE ur.user_id = auth.uid() AND ur.role = 'admin'::app_role)
);

-- Now fully revoke EXECUTE on has_role from clients
REVOKE EXECUTE ON FUNCTION public.has_role(uuid, app_role) FROM PUBLIC, anon, authenticated;
