
CREATE OR REPLACE FUNCTION public.get_roommate_whatsapp(_target_user_id uuid)
RETURNS text
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  me public.roommate_profiles%ROWTYPE;
  them public.roommate_profiles%ROWTYPE;
  s numeric := 0;
  m numeric := 0;
  overlap numeric;
  range_a numeric;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  SELECT * INTO me FROM public.roommate_profiles WHERE user_id = auth.uid();
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Create your roommate profile first';
  END IF;

  SELECT * INTO them FROM public.roommate_profiles WHERE user_id = _target_user_id AND active = true;
  IF NOT FOUND THEN
    RETURN NULL;
  END IF;

  -- campus 30
  m := m + 30; IF me.campus = them.campus THEN s := s + 30; END IF;
  -- budget overlap 25
  m := m + 25;
  overlap := GREATEST(0, LEAST(me.budget_max, them.budget_max) - GREATEST(me.budget_min, them.budget_min));
  range_a := GREATEST(1, me.budget_max - me.budget_min);
  s := s + LEAST(25, (overlap / range_a) * 25);
  -- social 15, sleep 10
  m := m + 15; IF me.social = them.social THEN s := s + 15; END IF;
  m := m + 10; IF me.sleep = them.sleep THEN s := s + 10; END IF;
  -- cleanliness 10
  m := m + 10; IF me.cleanliness = them.cleanliness THEN s := s + 10; END IF;
  -- smoking 5, drinking 5
  m := m + 5; IF me.smoking = them.smoking THEN s := s + 5; END IF;
  m := m + 5; IF me.drinking = them.drinking THEN s := s + 5; END IF;

  IF ROUND((s / m) * 100) < 70 THEN
    RETURN NULL;
  END IF;

  RETURN them.whatsapp;
END;
$$;

REVOKE ALL ON FUNCTION public.get_roommate_whatsapp(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_roommate_whatsapp(uuid) TO authenticated;
