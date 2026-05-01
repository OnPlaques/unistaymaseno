-- Replace the previous sanitized view with a regular table so browsing does not rely on a security-definer view.
DROP VIEW IF EXISTS public.roommate_profile_cards;

CREATE TABLE IF NOT EXISTS public.roommate_profile_cards (
  id uuid PRIMARY KEY,
  user_id uuid NOT NULL UNIQUE,
  campus campus NOT NULL,
  gender text,
  budget_min numeric NOT NULL,
  budget_max numeric NOT NULL,
  cleanliness text NOT NULL,
  social text NOT NULL,
  sleep text NOT NULL,
  smoking boolean NOT NULL DEFAULT false,
  drinking boolean NOT NULL DEFAULT false,
  study_style text NOT NULL,
  bio text,
  active boolean NOT NULL DEFAULT true,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

ALTER TABLE public.roommate_profile_cards ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Authenticated users browse active roommate cards" ON public.roommate_profile_cards;
DROP POLICY IF EXISTS "Users view own roommate card" ON public.roommate_profile_cards;

CREATE POLICY "Authenticated users browse active roommate cards"
ON public.roommate_profile_cards
FOR SELECT
TO authenticated
USING (active = true OR auth.uid() = user_id);

CREATE OR REPLACE FUNCTION public.sync_roommate_profile_card()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  IF TG_OP = 'DELETE' THEN
    DELETE FROM public.roommate_profile_cards WHERE id = OLD.id;
    RETURN OLD;
  END IF;

  INSERT INTO public.roommate_profile_cards (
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
  )
  VALUES (
    NEW.id,
    NEW.user_id,
    NEW.campus,
    NEW.gender,
    NEW.budget_min,
    NEW.budget_max,
    NEW.cleanliness,
    NEW.social,
    NEW.sleep,
    NEW.smoking,
    NEW.drinking,
    NEW.study_style,
    NEW.bio,
    NEW.active,
    NEW.created_at,
    NEW.updated_at
  )
  ON CONFLICT (id) DO UPDATE SET
    user_id = EXCLUDED.user_id,
    campus = EXCLUDED.campus,
    gender = EXCLUDED.gender,
    budget_min = EXCLUDED.budget_min,
    budget_max = EXCLUDED.budget_max,
    cleanliness = EXCLUDED.cleanliness,
    social = EXCLUDED.social,
    sleep = EXCLUDED.sleep,
    smoking = EXCLUDED.smoking,
    drinking = EXCLUDED.drinking,
    study_style = EXCLUDED.study_style,
    bio = EXCLUDED.bio,
    active = EXCLUDED.active,
    updated_at = EXCLUDED.updated_at;

  RETURN NEW;
END;
$function$;

REVOKE EXECUTE ON FUNCTION public.sync_roommate_profile_card() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS sync_roommate_profile_card_trigger ON public.roommate_profiles;
CREATE TRIGGER sync_roommate_profile_card_trigger
AFTER INSERT OR UPDATE OR DELETE ON public.roommate_profiles
FOR EACH ROW EXECUTE FUNCTION public.sync_roommate_profile_card();

INSERT INTO public.roommate_profile_cards (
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
)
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
ON CONFLICT (id) DO UPDATE SET
  user_id = EXCLUDED.user_id,
  campus = EXCLUDED.campus,
  gender = EXCLUDED.gender,
  budget_min = EXCLUDED.budget_min,
  budget_max = EXCLUDED.budget_max,
  cleanliness = EXCLUDED.cleanliness,
  social = EXCLUDED.social,
  sleep = EXCLUDED.sleep,
  smoking = EXCLUDED.smoking,
  drinking = EXCLUDED.drinking,
  study_style = EXCLUDED.study_style,
  bio = EXCLUDED.bio,
  active = EXCLUDED.active,
  updated_at = EXCLUDED.updated_at;