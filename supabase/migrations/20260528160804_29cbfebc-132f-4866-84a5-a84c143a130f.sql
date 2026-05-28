CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  desired_role public.app_role := 'student'::public.app_role;
  requested_role text;
BEGIN
  INSERT INTO public.profiles (id, full_name, phone, whatsapp)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', ''),
    COALESCE(NEW.raw_user_meta_data->>'phone', ''),
    COALESCE(NEW.raw_user_meta_data->>'whatsapp', '')
  )
  ON CONFLICT (id) DO NOTHING;

  requested_role := lower(COALESCE(NEW.raw_user_meta_data->>'role', 'student'));
  IF requested_role IN ('student', 'landlord') THEN
    desired_role := requested_role::public.app_role;
  END IF;

  INSERT INTO public.user_roles (user_id, role)
  VALUES (NEW.id, desired_role)
  ON CONFLICT DO NOTHING;

  IF desired_role = 'landlord'::public.app_role THEN
    DELETE FROM public.user_roles
    WHERE user_id = NEW.id
      AND role = 'student'::public.app_role;
  END IF;

  RETURN NEW;
END;
$function$;

WITH landlord_users AS (
  SELECT id
  FROM auth.users
  WHERE lower(COALESCE(raw_user_meta_data->>'role', '')) = 'landlord'
)
INSERT INTO public.user_roles (user_id, role)
SELECT id, 'landlord'::public.app_role
FROM landlord_users
ON CONFLICT DO NOTHING;

DELETE FROM public.user_roles ur
USING auth.users au
WHERE ur.user_id = au.id
  AND ur.role = 'student'::public.app_role
  AND lower(COALESCE(au.raw_user_meta_data->>'role', '')) = 'landlord'
  AND NOT EXISTS (
    SELECT 1
    FROM public.user_roles admin_role
    WHERE admin_role.user_id = ur.user_id
      AND admin_role.role = 'admin'::public.app_role
  );