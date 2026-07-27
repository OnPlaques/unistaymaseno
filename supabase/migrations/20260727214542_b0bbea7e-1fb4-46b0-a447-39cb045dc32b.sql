DROP POLICY IF EXISTS "Users update own reviews" ON public.hostel_reviews;
CREATE POLICY "Users update own reviews" ON public.hostel_reviews
FOR UPDATE
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);