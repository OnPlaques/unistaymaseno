-- Add per-category score columns
ALTER TABLE public.hostel_reviews
  ADD COLUMN IF NOT EXISTS cleanliness integer,
  ADD COLUMN IF NOT EXISTS water integer,
  ADD COLUMN IF NOT EXISTS security integer,
  ADD COLUMN IF NOT EXISTS wifi integer;

-- Range checks 1-5
DO $$ BEGIN
  ALTER TABLE public.hostel_reviews ADD CONSTRAINT hostel_reviews_cleanliness_chk CHECK (cleanliness BETWEEN 1 AND 5);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE public.hostel_reviews ADD CONSTRAINT hostel_reviews_water_chk CHECK (water BETWEEN 1 AND 5);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE public.hostel_reviews ADD CONSTRAINT hostel_reviews_security_chk CHECK (security BETWEEN 1 AND 5);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE public.hostel_reviews ADD CONSTRAINT hostel_reviews_wifi_chk CHECK (wifi BETWEEN 1 AND 5);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE public.hostel_reviews ADD CONSTRAINT hostel_reviews_comment_len CHECK (comment IS NULL OR char_length(comment) <= 300);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Make the legacy single rating optional (we now compute from categories)
ALTER TABLE public.hostel_reviews ALTER COLUMN rating DROP NOT NULL;

-- One review per (hostel, student)
DO $$ BEGIN
  ALTER TABLE public.hostel_reviews ADD CONSTRAINT hostel_reviews_hostel_user_unique UNIQUE (hostel_id, user_id);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Replace the INSERT policy so only students can create reviews on approved hostels
DROP POLICY IF EXISTS "Authenticated users create reviews" ON public.hostel_reviews;
CREATE POLICY "Students create reviews on approved hostels"
ON public.hostel_reviews
FOR INSERT
TO authenticated
WITH CHECK (
  auth.uid() = user_id
  AND public.has_role(auth.uid(), 'student'::public.app_role)
  AND EXISTS (
    SELECT 1 FROM public.hostels h
    WHERE h.id = hostel_reviews.hostel_id
      AND h.approval_status = 'approved'::public.approval_status
  )
);