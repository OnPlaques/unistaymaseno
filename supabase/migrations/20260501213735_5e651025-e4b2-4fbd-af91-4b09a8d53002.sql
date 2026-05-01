-- Harden role assignment so users cannot self-promote to landlord/admin
DROP POLICY IF EXISTS "Users self-assign student or landlord on signup" ON public.user_roles;
DROP POLICY IF EXISTS "Users self-assign student on signup" ON public.user_roles;
DROP POLICY IF EXISTS "Users self-assign initial student role" ON public.user_roles;
DROP POLICY IF EXISTS "Only admins can insert elevated roles" ON public.user_roles;
DROP POLICY IF EXISTS "Admins manage roles" ON public.user_roles;
DROP POLICY IF EXISTS "Users view own roles" ON public.user_roles;

CREATE POLICY "Users view own roles"
ON public.user_roles
FOR SELECT
TO authenticated
USING (auth.uid() = user_id OR public.has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins manage roles"
ON public.user_roles
FOR ALL
TO authenticated
USING (public.has_role(auth.uid(), 'admin'::app_role))
WITH CHECK (public.has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Users self-assign initial student role"
ON public.user_roles
FOR INSERT
TO authenticated
WITH CHECK (
  auth.uid() = user_id
  AND role = 'student'::app_role
  AND NOT public.has_role(auth.uid(), 'student'::app_role)
  AND NOT public.has_role(auth.uid(), 'landlord'::app_role)
  AND NOT public.has_role(auth.uid(), 'admin'::app_role)
);

CREATE POLICY "Only admins can insert elevated roles"
ON public.user_roles
AS RESTRICTIVE
FOR INSERT
TO authenticated
WITH CHECK (
  role = 'student'::app_role
  OR public.has_role(auth.uid(), 'admin'::app_role)
);

-- Keep signup role creation constrained to student only; landlord/admin promotion must be admin-managed.
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  INSERT INTO public.profiles (id, full_name, phone, whatsapp)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', ''),
    COALESCE(NEW.raw_user_meta_data->>'phone', ''),
    COALESCE(NEW.raw_user_meta_data->>'whatsapp', '')
  )
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.user_roles (user_id, role)
  VALUES (NEW.id, 'student'::app_role)
  ON CONFLICT DO NOTHING;

  RETURN NEW;
END;
$function$;

REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;

-- Replace broad roommate profile reads with owner-only table access.
DROP POLICY IF EXISTS "Active roommate profiles viewable by authenticated" ON public.roommate_profiles;
DROP POLICY IF EXISTS "Users view own roommate profile" ON public.roommate_profiles;

CREATE POLICY "Users view own roommate profile"
ON public.roommate_profiles
FOR SELECT
TO authenticated
USING (auth.uid() = user_id);

-- Safe browsing function: lists active roommate profiles without WhatsApp numbers.
CREATE OR REPLACE FUNCTION public.list_roommate_profiles(_campus campus DEFAULT NULL)
RETURNS TABLE (
  id uuid,
  user_id uuid,
  campus campus,
  gender text,
  budget_min numeric,
  budget_max numeric,
  cleanliness text,
  social text,
  sleep text,
  smoking boolean,
  drinking boolean,
  study_style text,
  bio text,
  active boolean,
  created_at timestamp with time zone,
  updated_at timestamp with time zone
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
  SELECT
    rp.id,
    rp.user_id,
    rp.campus,
    rp.gender,
    rp.budget_min,
    rp.budget_max,
    rp.cleanliness,
    rp.social,
    rp.sleep,
    rp.smoking,
    rp.drinking,
    rp.study_style,
    rp.bio,
    rp.active,
    rp.created_at,
    rp.updated_at
  FROM public.roommate_profiles rp
  WHERE auth.uid() IS NOT NULL
    AND rp.active = true
    AND (_campus IS NULL OR rp.campus = _campus);
$function$;

REVOKE EXECUTE ON FUNCTION public.list_roommate_profiles(campus) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.list_roommate_profiles(campus) TO authenticated;

-- Explicit contact reveal: authenticated users need an active same-campus profile.
CREATE OR REPLACE FUNCTION public.get_roommate_whatsapp(_profile_id uuid)
RETURNS text
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  requester_campus campus;
  target_whatsapp text;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE = '42501';
  END IF;

  SELECT rp.campus
  INTO requester_campus
  FROM public.roommate_profiles rp
  WHERE rp.user_id = auth.uid()
    AND rp.active = true
  LIMIT 1;

  IF requester_campus IS NULL THEN
    RAISE EXCEPTION 'Create an active roommate profile before revealing contacts' USING ERRCODE = '42501';
  END IF;

  SELECT rp.whatsapp
  INTO target_whatsapp
  FROM public.roommate_profiles rp
  WHERE rp.id = _profile_id
    AND rp.active = true
    AND rp.user_id <> auth.uid()
    AND rp.campus = requester_campus
  LIMIT 1;

  IF target_whatsapp IS NULL THEN
    RAISE EXCEPTION 'Contact is unavailable for this profile' USING ERRCODE = '42501';
  END IF;

  RETURN target_whatsapp;
END;
$function$;

REVOKE EXECUTE ON FUNCTION public.get_roommate_whatsapp(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_roommate_whatsapp(uuid) TO authenticated;