
-- Update handle_new_user to auto-promote admin email
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  desired_role app_role;
BEGIN
  INSERT INTO public.profiles (id, full_name, phone, whatsapp)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', ''),
    COALESCE(NEW.raw_user_meta_data->>'phone', ''),
    COALESCE(NEW.raw_user_meta_data->>'whatsapp', '')
  );

  IF NEW.email = 'melvinsingi122@gmail.com' THEN
    desired_role := 'admin';
  ELSE
    desired_role := COALESCE((NEW.raw_user_meta_data->>'role')::app_role, 'student');
    IF desired_role NOT IN ('student','landlord') THEN
      desired_role := 'student';
    END IF;
  END IF;

  INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, desired_role)
  ON CONFLICT DO NOTHING;

  RETURN NEW;
END; $$;

REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;

-- If the admin already exists, promote them
INSERT INTO public.user_roles (user_id, role)
SELECT id, 'admin'::app_role FROM auth.users WHERE email = 'melvinsingi122@gmail.com'
ON CONFLICT DO NOTHING;
