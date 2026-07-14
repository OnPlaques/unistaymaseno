
-- 1. Tighten hostels SELECT: full row only to owner, admin, or premium student
DROP POLICY IF EXISTS "Authenticated users view hostels" ON public.hostels;

CREATE POLICY "Full hostel row for owner admin or premium"
ON public.hostels
FOR SELECT
TO authenticated
USING (
  auth.uid() = landlord_id
  OR public.has_role(auth.uid(), 'admin'::public.app_role)
  OR (
    approval_status = 'approved'::approval_status
    AND public.is_premium_student(auth.uid())
  )
);

-- 2. Enforce ban across remaining writable tables
CREATE POLICY "block_banned_write" ON public.favorites
  AS RESTRICTIVE FOR ALL TO authenticated
  USING (NOT public.is_banned(auth.uid()))
  WITH CHECK (NOT public.is_banned(auth.uid()));

CREATE POLICY "block_banned_write" ON public.notifications
  AS RESTRICTIVE FOR ALL TO authenticated
  USING (NOT public.is_banned(auth.uid()))
  WITH CHECK (NOT public.is_banned(auth.uid()));

CREATE POLICY "block_banned_write" ON public.profiles
  AS RESTRICTIVE FOR ALL TO authenticated
  USING (NOT public.is_banned(auth.uid()))
  WITH CHECK (NOT public.is_banned(auth.uid()));

CREATE POLICY "block_banned_write" ON public.roommate_profiles
  AS RESTRICTIVE FOR ALL TO authenticated
  USING (NOT public.is_banned(auth.uid()))
  WITH CHECK (NOT public.is_banned(auth.uid()));
