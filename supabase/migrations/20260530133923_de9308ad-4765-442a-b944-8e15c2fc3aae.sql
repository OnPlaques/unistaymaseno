
-- Add gender to profiles for students
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS gender text;

-- Replace roommate_profile_cards SELECT policy with strict campus+gender filtering
DROP POLICY IF EXISTS "Authenticated users browse active roommate cards" ON public.roommate_profile_cards;

CREATE POLICY "Browse roommate cards filtered by campus and gender"
ON public.roommate_profile_cards
FOR SELECT
TO authenticated
USING (
  auth.uid() = user_id
  OR (
    active = true
    AND campus = (SELECT p.campus FROM public.profiles p WHERE p.id = auth.uid())
    AND gender IS NOT NULL
    AND gender = (SELECT p.gender FROM public.profiles p WHERE p.id = auth.uid())
  )
);
