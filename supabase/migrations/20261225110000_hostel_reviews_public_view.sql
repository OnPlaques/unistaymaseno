-- Visitors who are not signed in can read approved reviews (first name, ratings, comment and landlord reply).
-- No user ids or contact details are exposed.
CREATE OR REPLACE VIEW public.hostel_reviews_public AS
  SELECT id, hostel_id, rating, cleanliness, water, security, wifi, comment, reviewer_name,
         landlord_reply, created_at
    FROM public.hostel_reviews
   WHERE status = 'approved';
GRANT SELECT ON public.hostel_reviews_public TO anon, authenticated;
