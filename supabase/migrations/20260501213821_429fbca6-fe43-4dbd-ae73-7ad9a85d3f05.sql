-- Remove callable SECURITY DEFINER contact/list functions to satisfy security linter.
DROP FUNCTION IF EXISTS public.get_roommate_whatsapp(uuid);
DROP FUNCTION IF EXISTS public.list_roommate_profiles(campus);

-- Expose active roommate browsing data without contact numbers.
DROP VIEW IF EXISTS public.roommate_profile_cards;
CREATE VIEW public.roommate_profile_cards
WITH (security_barrier = true)
AS
SELECT
  id,
  user_id,
  campus,
  gender,
  budget_min,
  budget_max,
  cleanliness,
  social,
  sleep,
  smoking,
  drinking,
  study_style,
  bio,
  active,
  created_at,
  updated_at
FROM public.roommate_profiles
WHERE active = true;

REVOKE ALL ON public.roommate_profile_cards FROM PUBLIC, anon;
GRANT SELECT ON public.roommate_profile_cards TO authenticated;