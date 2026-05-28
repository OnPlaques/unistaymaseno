-- ============================================================
-- 1. roommate_profiles: add phone column
-- ============================================================
ALTER TABLE public.roommate_profiles ADD COLUMN IF NOT EXISTS phone text;
UPDATE public.roommate_profiles SET phone = whatsapp WHERE phone IS NULL;
ALTER TABLE public.roommate_profiles ALTER COLUMN phone SET NOT NULL;

-- phone must NOT appear in the public cards view (it already doesn't,
-- but re-assert the sync trigger does not propagate it).

-- ============================================================
-- 2. roommate_matches table
-- ============================================================
CREATE TABLE IF NOT EXISTS public.roommate_matches (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_a uuid NOT NULL,
  student_b uuid NOT NULL,
  match_score integer NOT NULL CHECK (match_score BETWEEN 0 AND 100),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (student_a, student_b)
);

GRANT SELECT ON public.roommate_matches TO authenticated;
GRANT ALL ON public.roommate_matches TO service_role;

ALTER TABLE public.roommate_matches ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users view matches they are part of"
  ON public.roommate_matches
  FOR SELECT
  TO authenticated
  USING (auth.uid() = student_a OR auth.uid() = student_b);

CREATE INDEX IF NOT EXISTS idx_roommate_matches_a ON public.roommate_matches(student_a);
CREATE INDEX IF NOT EXISTS idx_roommate_matches_b ON public.roommate_matches(student_b);

-- ============================================================
-- 3. profiles: flagged / banned / onboarding_complete
-- ============================================================
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS flagged boolean NOT NULL DEFAULT false;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS banned boolean NOT NULL DEFAULT false;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS onboarding_complete boolean NOT NULL DEFAULT false;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS onboarding_lat double precision;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS onboarding_lng double precision;

-- Allow admins to view & update all profiles for admin dashboard
DROP POLICY IF EXISTS "Admins view all profiles" ON public.profiles;
CREATE POLICY "Admins view all profiles"
  ON public.profiles
  FOR SELECT
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::app_role));

DROP POLICY IF EXISTS "Admins update all profiles" ON public.profiles;
CREATE POLICY "Admins update all profiles"
  ON public.profiles
  FOR UPDATE
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (public.has_role(auth.uid(), 'admin'::app_role));

-- ============================================================
-- 4. hostel_media table
-- ============================================================
CREATE TABLE IF NOT EXISTS public.hostel_media (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  hostel_id uuid NOT NULL,
  landlord_id uuid NOT NULL,
  url text NOT NULL,
  media_type text NOT NULL CHECK (media_type IN ('photo','video')),
  exif_lat double precision,
  exif_lng double precision,
  is_live_capture boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT ON public.hostel_media TO anon;
GRANT SELECT, INSERT, DELETE ON public.hostel_media TO authenticated;
GRANT ALL ON public.hostel_media TO service_role;

ALTER TABLE public.hostel_media ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public views media of approved hostels"
  ON public.hostel_media
  FOR SELECT
  TO anon, authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.hostels h
      WHERE h.id = hostel_media.hostel_id
        AND h.approval_status = 'approved'::approval_status
    )
    OR landlord_id = auth.uid()
    OR public.has_role(auth.uid(), 'admin'::app_role)
  );

CREATE POLICY "Landlord inserts own hostel media"
  ON public.hostel_media
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = landlord_id);

CREATE POLICY "Landlord or admin deletes hostel media"
  ON public.hostel_media
  FOR DELETE
  TO authenticated
  USING (auth.uid() = landlord_id OR public.has_role(auth.uid(), 'admin'::app_role));

CREATE INDEX IF NOT EXISTS idx_hostel_media_hostel ON public.hostel_media(hostel_id);

-- ============================================================
-- 5. Storage bucket: hostel-media
-- ============================================================
INSERT INTO storage.buckets (id, name, public)
VALUES ('hostel-media', 'hostel-media', true)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "hostel-media public read" ON storage.objects;
CREATE POLICY "hostel-media public read"
  ON storage.objects
  FOR SELECT
  USING (bucket_id = 'hostel-media');

DROP POLICY IF EXISTS "hostel-media landlord upload" ON storage.objects;
CREATE POLICY "hostel-media landlord upload"
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (bucket_id = 'hostel-media' AND auth.uid()::text = (storage.foldername(name))[1]);

DROP POLICY IF EXISTS "hostel-media landlord delete" ON storage.objects;
CREATE POLICY "hostel-media landlord delete"
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (bucket_id = 'hostel-media' AND (auth.uid()::text = (storage.foldername(name))[1] OR public.has_role(auth.uid(), 'admin'::app_role)));

-- ============================================================
-- 6. RPC: get_roommate_phone — only if persisted match_score >= 75
-- ============================================================
CREATE OR REPLACE FUNCTION public.get_roommate_phone(_target_user_id uuid)
RETURNS text
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_score integer;
  v_phone text;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  SELECT match_score INTO v_score
  FROM public.roommate_matches
  WHERE (student_a = auth.uid() AND student_b = _target_user_id)
     OR (student_b = auth.uid() AND student_a = _target_user_id)
  LIMIT 1;

  IF v_score IS NULL OR v_score < 75 THEN
    RETURN NULL;
  END IF;

  SELECT phone INTO v_phone
  FROM public.roommate_profiles
  WHERE user_id = _target_user_id AND active = true;

  RETURN v_phone;
END;
$$;

-- Also update get_roommate_whatsapp to 75% threshold to match
CREATE OR REPLACE FUNCTION public.get_roommate_whatsapp(_target_user_id uuid)
RETURNS text
LANGUAGE plpgsql
STABLE SECURITY DEFINER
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

  m := m + 30; IF me.campus = them.campus THEN s := s + 30; END IF;
  m := m + 25;
  overlap := GREATEST(0, LEAST(me.budget_max, them.budget_max) - GREATEST(me.budget_min, them.budget_min));
  range_a := GREATEST(1, me.budget_max - me.budget_min);
  s := s + LEAST(25, (overlap / range_a) * 25);
  m := m + 15; IF me.social = them.social THEN s := s + 15; END IF;
  m := m + 10; IF me.sleep = them.sleep THEN s := s + 10; END IF;
  m := m + 10; IF me.cleanliness = them.cleanliness THEN s := s + 10; END IF;
  m := m + 5; IF me.smoking = them.smoking THEN s := s + 5; END IF;
  m := m + 5; IF me.drinking = them.drinking THEN s := s + 5; END IF;

  IF ROUND((s / m) * 100) < 75 THEN
    RETURN NULL;
  END IF;

  RETURN them.whatsapp;
END;
$$;

-- ============================================================
-- 7. RPC: upsert_roommate_matches — recompute caller's matches
-- Weights per spec (Section 1): campus 25, gender 20, sleep (study schedule) 15,
-- cleanliness 15, social (noise tolerance) 15, budget overlap 10 = 100
-- ============================================================
CREATE OR REPLACE FUNCTION public.upsert_roommate_matches(_user_id uuid)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  me public.roommate_profiles%ROWTYPE;
  other public.roommate_profiles%ROWTYPE;
  s numeric;
  overlap numeric;
  range_a numeric;
  score integer;
  cnt integer := 0;
  a uuid;
  b uuid;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;
  IF auth.uid() <> _user_id THEN
    RAISE EXCEPTION 'Can only recompute your own matches';
  END IF;

  SELECT * INTO me FROM public.roommate_profiles WHERE user_id = _user_id;
  IF NOT FOUND THEN
    RETURN 0;
  END IF;

  FOR other IN
    SELECT * FROM public.roommate_profiles
    WHERE active = true AND user_id <> _user_id
  LOOP
    s := 0;
    IF me.campus = other.campus THEN s := s + 25; END IF;
    IF me.gender IS NOT NULL AND other.gender IS NOT NULL AND me.gender = other.gender THEN s := s + 20; END IF;
    IF me.sleep = other.sleep THEN s := s + 15; END IF;
    IF me.cleanliness = other.cleanliness THEN s := s + 15; END IF;
    IF me.social = other.social THEN s := s + 15; END IF;
    overlap := GREATEST(0, LEAST(me.budget_max, other.budget_max) - GREATEST(me.budget_min, other.budget_min));
    range_a := GREATEST(1, me.budget_max - me.budget_min);
    s := s + LEAST(10, (overlap / range_a) * 10);
    score := ROUND(s);

    -- canonical order so (a,b) unique
    IF _user_id < other.user_id THEN a := _user_id; b := other.user_id; ELSE a := other.user_id; b := _user_id; END IF;

    INSERT INTO public.roommate_matches (student_a, student_b, match_score)
    VALUES (a, b, score)
    ON CONFLICT (student_a, student_b) DO UPDATE SET match_score = EXCLUDED.match_score, updated_at = now();
    cnt := cnt + 1;
  END LOOP;

  RETURN cnt;
END;
$$;