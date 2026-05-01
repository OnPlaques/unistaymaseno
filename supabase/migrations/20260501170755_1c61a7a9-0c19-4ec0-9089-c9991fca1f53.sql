
-- Enums
CREATE TYPE public.app_role AS ENUM ('student', 'landlord', 'admin');
CREATE TYPE public.campus AS ENUM ('main', 'kisumu', 'yala');
CREATE TYPE public.hostel_status AS ENUM ('available', 'reserved', 'booked');
CREATE TYPE public.approval_status AS ENUM ('pending', 'approved', 'rejected');
CREATE TYPE public.billing_period AS ENUM ('monthly', 'semester');
CREATE TYPE public.verification_status AS ENUM ('pending', 'approved', 'rejected');

-- Profiles
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT,
  phone TEXT,
  whatsapp TEXT,
  avatar_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

-- User roles
CREATE TABLE public.user_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role app_role NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(user_id, role)
);
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

-- has_role security definer
CREATE OR REPLACE FUNCTION public.has_role(_user_id UUID, _role app_role)
RETURNS BOOLEAN
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = _user_id AND role = _role
  )
$$;

-- Landlord verification
CREATE TABLE public.landlord_verifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  id_document_url TEXT,
  selfie_url TEXT,
  status verification_status NOT NULL DEFAULT 'pending',
  admin_notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.landlord_verifications ENABLE ROW LEVEL SECURITY;

-- Hostels
CREATE TABLE public.hostels (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  landlord_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT,
  campus campus NOT NULL,
  location_text TEXT,
  latitude DOUBLE PRECISION,
  longitude DOUBLE PRECISION,
  rent NUMERIC(10,2) NOT NULL CHECK (rent >= 0),
  deposit NUMERIC(10,2) CHECK (deposit IS NULL OR deposit >= 0),
  billing_period billing_period NOT NULL DEFAULT 'monthly',
  amenities TEXT[] NOT NULL DEFAULT '{}',
  photos TEXT[] NOT NULL DEFAULT '{}',
  status hostel_status NOT NULL DEFAULT 'available',
  approval_status approval_status NOT NULL DEFAULT 'pending',
  verified BOOLEAN NOT NULL DEFAULT false,
  fraud_flags TEXT[] NOT NULL DEFAULT '{}',
  whatsapp TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.hostels ENABLE ROW LEVEL SECURITY;

-- Reviews
CREATE TABLE public.hostel_reviews (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  hostel_id UUID NOT NULL REFERENCES public.hostels(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  rating INT NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.hostel_reviews ENABLE ROW LEVEL SECURITY;

-- Roommate profiles
CREATE TABLE public.roommate_profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  campus campus NOT NULL,
  gender TEXT,
  budget_min NUMERIC(10,2) NOT NULL,
  budget_max NUMERIC(10,2) NOT NULL,
  cleanliness TEXT NOT NULL, -- low/medium/high
  social TEXT NOT NULL, -- quiet/social
  sleep TEXT NOT NULL, -- early/night
  smoking BOOLEAN NOT NULL DEFAULT false,
  drinking BOOLEAN NOT NULL DEFAULT false,
  study_style TEXT NOT NULL, -- silent/music/group
  bio TEXT,
  whatsapp TEXT NOT NULL,
  active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.roommate_profiles ENABLE ROW LEVEL SECURITY;

-- ============ RLS POLICIES ============

-- profiles
CREATE POLICY "Profiles viewable by everyone" ON public.profiles FOR SELECT USING (true);
CREATE POLICY "Users update own profile" ON public.profiles FOR UPDATE USING (auth.uid() = id);
CREATE POLICY "Users insert own profile" ON public.profiles FOR INSERT WITH CHECK (auth.uid() = id);

-- user_roles
CREATE POLICY "Users view own roles" ON public.user_roles FOR SELECT USING (auth.uid() = user_id OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins manage roles" ON public.user_roles FOR ALL USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Users self-assign student or landlord on signup" ON public.user_roles FOR INSERT WITH CHECK (auth.uid() = user_id AND role IN ('student','landlord'));

-- landlord_verifications
CREATE POLICY "Landlord views own verification" ON public.landlord_verifications FOR SELECT USING (auth.uid() = user_id OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Landlord creates own verification" ON public.landlord_verifications FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Landlord updates own verification" ON public.landlord_verifications FOR UPDATE USING (auth.uid() = user_id OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins delete verifications" ON public.landlord_verifications FOR DELETE USING (public.has_role(auth.uid(), 'admin'));

-- hostels
CREATE POLICY "Anyone can view approved hostels" ON public.hostels FOR SELECT USING (approval_status = 'approved' OR auth.uid() = landlord_id OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Verified landlords create hostels" ON public.hostels FOR INSERT WITH CHECK (auth.uid() = landlord_id AND public.has_role(auth.uid(), 'landlord'));
CREATE POLICY "Landlord updates own hostels" ON public.hostels FOR UPDATE USING (auth.uid() = landlord_id OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Landlord or admin deletes hostels" ON public.hostels FOR DELETE USING (auth.uid() = landlord_id OR public.has_role(auth.uid(), 'admin'));

-- reviews
CREATE POLICY "Reviews viewable by everyone" ON public.hostel_reviews FOR SELECT USING (true);
CREATE POLICY "Authenticated users create reviews" ON public.hostel_reviews FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users update own reviews" ON public.hostel_reviews FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Users delete own reviews" ON public.hostel_reviews FOR DELETE USING (auth.uid() = user_id OR public.has_role(auth.uid(), 'admin'));

-- roommate profiles
CREATE POLICY "Active roommate profiles viewable by authenticated" ON public.roommate_profiles FOR SELECT USING (active = true OR auth.uid() = user_id);
CREATE POLICY "Users insert own roommate profile" ON public.roommate_profiles FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users update own roommate profile" ON public.roommate_profiles FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Users delete own roommate profile" ON public.roommate_profiles FOR DELETE USING (auth.uid() = user_id);

-- updated_at trigger
CREATE OR REPLACE FUNCTION public.touch_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END; $$;

CREATE TRIGGER profiles_touch BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
CREATE TRIGGER hostels_touch BEFORE UPDATE ON public.hostels FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
CREATE TRIGGER roommates_touch BEFORE UPDATE ON public.roommate_profiles FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
CREATE TRIGGER verif_touch BEFORE UPDATE ON public.landlord_verifications FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- Auto profile + role on signup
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

  desired_role := COALESCE((NEW.raw_user_meta_data->>'role')::app_role, 'student');
  IF desired_role NOT IN ('student','landlord') THEN
    desired_role := 'student';
  END IF;

  INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, desired_role)
  ON CONFLICT DO NOTHING;

  RETURN NEW;
END; $$;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Storage buckets
INSERT INTO storage.buckets (id, name, public) VALUES
  ('hostel-photos', 'hostel-photos', true),
  ('avatars', 'avatars', true),
  ('verifications', 'verifications', false);

-- Storage policies: hostel-photos (public read, landlord write own folder)
CREATE POLICY "Hostel photos public read" ON storage.objects FOR SELECT USING (bucket_id = 'hostel-photos');
CREATE POLICY "Landlords upload hostel photos" ON storage.objects FOR INSERT WITH CHECK (
  bucket_id = 'hostel-photos' AND auth.uid()::text = (storage.foldername(name))[1]
);
CREATE POLICY "Landlords update own hostel photos" ON storage.objects FOR UPDATE USING (
  bucket_id = 'hostel-photos' AND auth.uid()::text = (storage.foldername(name))[1]
);
CREATE POLICY "Landlords delete own hostel photos" ON storage.objects FOR DELETE USING (
  bucket_id = 'hostel-photos' AND auth.uid()::text = (storage.foldername(name))[1]
);

-- avatars (public)
CREATE POLICY "Avatars public read" ON storage.objects FOR SELECT USING (bucket_id = 'avatars');
CREATE POLICY "Users upload own avatar" ON storage.objects FOR INSERT WITH CHECK (
  bucket_id = 'avatars' AND auth.uid()::text = (storage.foldername(name))[1]
);
CREATE POLICY "Users update own avatar" ON storage.objects FOR UPDATE USING (
  bucket_id = 'avatars' AND auth.uid()::text = (storage.foldername(name))[1]
);

-- verifications (private; user + admin)
CREATE POLICY "Users view own verification files" ON storage.objects FOR SELECT USING (
  bucket_id = 'verifications' AND (auth.uid()::text = (storage.foldername(name))[1] OR public.has_role(auth.uid(), 'admin'))
);
CREATE POLICY "Users upload own verification files" ON storage.objects FOR INSERT WITH CHECK (
  bucket_id = 'verifications' AND auth.uid()::text = (storage.foldername(name))[1]
);
