
-- profiles: restrict to authenticated
DROP POLICY IF EXISTS "Users insert own profile" ON public.profiles;
CREATE POLICY "Users insert own profile" ON public.profiles
  FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS "Users update own profile" ON public.profiles;
CREATE POLICY "Users update own profile" ON public.profiles
  FOR UPDATE TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

-- hostel_reviews: add WITH CHECK to prevent reassignment
DROP POLICY IF EXISTS "Users update own reviews" ON public.hostel_reviews;
CREATE POLICY "Users update own reviews" ON public.hostel_reviews
  FOR UPDATE TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (
    auth.uid() = user_id
    AND hostel_id = (SELECT hr.hostel_id FROM public.hostel_reviews hr WHERE hr.id = hostel_reviews.id)
  );

DROP POLICY IF EXISTS "Users delete own reviews" ON public.hostel_reviews;
CREATE POLICY "Users delete own reviews" ON public.hostel_reviews
  FOR DELETE TO authenticated
  USING (
    auth.uid() = user_id
    OR has_role(auth.uid(), 'admin'::app_role)
  );

-- roommate_profiles: restrict to authenticated
DROP POLICY IF EXISTS "Users insert own roommate profile" ON public.roommate_profiles;
CREATE POLICY "Users insert own roommate profile" ON public.roommate_profiles
  FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users update own roommate profile" ON public.roommate_profiles;
CREATE POLICY "Users update own roommate profile" ON public.roommate_profiles
  FOR UPDATE TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users delete own roommate profile" ON public.roommate_profiles;
CREATE POLICY "Users delete own roommate profile" ON public.roommate_profiles
  FOR DELETE TO authenticated
  USING (auth.uid() = user_id);

-- landlord_verifications: restrict to authenticated
DROP POLICY IF EXISTS "Landlord creates own verification" ON public.landlord_verifications;
CREATE POLICY "Landlord creates own verification" ON public.landlord_verifications
  FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Admins delete verifications" ON public.landlord_verifications;
CREATE POLICY "Admins delete verifications" ON public.landlord_verifications
  FOR DELETE TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role));
