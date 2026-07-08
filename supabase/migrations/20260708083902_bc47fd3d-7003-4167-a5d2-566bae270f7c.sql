-- Tighten hostel_reviews: no more public (anonymous) SELECT of reviewer_name / user_id.
DROP POLICY IF EXISTS "Reviews viewable by everyone" ON public.hostel_reviews;

CREATE POLICY "Reviews viewable by authenticated users"
ON public.hostel_reviews FOR SELECT
TO authenticated
USING (true);

REVOKE SELECT ON public.hostel_reviews FROM anon;

-- Anonymous-safe aggregate view: numeric ratings only, no PII columns.
CREATE OR REPLACE VIEW public.hostel_reviews_ratings
WITH (security_invoker = on) AS
SELECT
  id,
  hostel_id,
  rating,
  cleanliness,
  water,
  security,
  wifi,
  created_at
FROM public.hostel_reviews;

GRANT SELECT ON public.hostel_reviews_ratings TO anon, authenticated;