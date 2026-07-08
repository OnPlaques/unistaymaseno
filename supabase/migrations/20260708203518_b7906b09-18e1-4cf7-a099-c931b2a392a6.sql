
-- Payment requests table
CREATE TABLE IF NOT EXISTS public.payment_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  hostel_id uuid REFERENCES public.hostels(id) ON DELETE CASCADE,
  amount integer NOT NULL,
  transaction_code text NOT NULL,
  type text NOT NULL CHECK (type IN ('student_premium','listing_fee')),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected')),
  admin_note text,
  created_at timestamptz NOT NULL DEFAULT now(),
  approved_at timestamptz
);

GRANT SELECT, INSERT ON public.payment_requests TO authenticated;
GRANT ALL ON public.payment_requests TO service_role;

ALTER TABLE public.payment_requests ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users insert own payment requests"
  ON public.payment_requests FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users view own payment requests"
  ON public.payment_requests FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Admins view all payment requests"
  ON public.payment_requests FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins update payment requests"
  ON public.payment_requests FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (public.has_role(auth.uid(), 'admin'::app_role));

CREATE INDEX IF NOT EXISTS payment_requests_status_idx ON public.payment_requests(status, created_at DESC);
CREATE INDEX IF NOT EXISTS payment_requests_user_idx ON public.payment_requests(user_id, created_at DESC);

-- Profile subscription columns
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS subscription_tier text NOT NULL DEFAULT 'free';
DO $$ BEGIN
  ALTER TABLE public.profiles ADD CONSTRAINT profiles_subscription_tier_check CHECK (subscription_tier IN ('free','premium'));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS premium_expires_at timestamptz;

-- Hostel listing fee columns
ALTER TABLE public.hostels ADD COLUMN IF NOT EXISTS listing_expires_at timestamptz;
ALTER TABLE public.hostels ADD COLUMN IF NOT EXISTS listing_fee_paid boolean NOT NULL DEFAULT false;

-- Mirror to hostels_public
ALTER TABLE public.hostels_public ADD COLUMN IF NOT EXISTS listing_expires_at timestamptz;
ALTER TABLE public.hostels_public ADD COLUMN IF NOT EXISTS listing_fee_paid boolean NOT NULL DEFAULT false;

-- Update sync trigger to include new columns
CREATE OR REPLACE FUNCTION public.sync_hostels_public()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF TG_OP = 'DELETE' THEN
    DELETE FROM public.hostels_public WHERE id = OLD.id;
    RETURN OLD;
  END IF;
  INSERT INTO public.hostels_public (
    id, landlord_id, title, description, campus, location_text, latitude, longitude,
    rent, deposit, billing_period, amenities, photos, status, approval_status,
    verified, is_full, room_type, available_rooms, people_per_room, services,
    created_at, updated_at, listing_expires_at, listing_fee_paid
  ) VALUES (
    NEW.id, NEW.landlord_id, NEW.title, NEW.description, NEW.campus, NEW.location_text,
    NEW.latitude, NEW.longitude, NEW.rent, NEW.deposit, NEW.billing_period, NEW.amenities,
    NEW.photos, NEW.status, NEW.approval_status, NEW.verified, NEW.is_full,
    NEW.room_type, NEW.available_rooms, NEW.people_per_room, NEW.services,
    NEW.created_at, NEW.updated_at, NEW.listing_expires_at, NEW.listing_fee_paid
  )
  ON CONFLICT (id) DO UPDATE SET
    landlord_id = EXCLUDED.landlord_id, title = EXCLUDED.title, description = EXCLUDED.description,
    campus = EXCLUDED.campus, location_text = EXCLUDED.location_text, latitude = EXCLUDED.latitude,
    longitude = EXCLUDED.longitude, rent = EXCLUDED.rent, deposit = EXCLUDED.deposit,
    billing_period = EXCLUDED.billing_period, amenities = EXCLUDED.amenities, photos = EXCLUDED.photos,
    status = EXCLUDED.status, approval_status = EXCLUDED.approval_status, verified = EXCLUDED.verified,
    is_full = EXCLUDED.is_full, room_type = EXCLUDED.room_type, available_rooms = EXCLUDED.available_rooms,
    people_per_room = EXCLUDED.people_per_room, services = EXCLUDED.services, updated_at = EXCLUDED.updated_at,
    listing_expires_at = EXCLUDED.listing_expires_at, listing_fee_paid = EXCLUDED.listing_fee_paid;
  RETURN NEW;
END;
$function$;

-- Backfill hostels_public new cols
UPDATE public.hostels_public hp
SET listing_expires_at = h.listing_expires_at, listing_fee_paid = h.listing_fee_paid
FROM public.hostels h WHERE hp.id = h.id;

-- Helper: is student premium currently
CREATE OR REPLACE FUNCTION public.is_premium_student(_user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = _user_id
      AND subscription_tier = 'premium'
      AND (premium_expires_at IS NULL OR premium_expires_at > now())
  );
$$;

-- Submit payment request (student premium)
CREATE OR REPLACE FUNCTION public.submit_student_premium_payment(_transaction_code text)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_id uuid; v_code text;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  v_code := upper(btrim(coalesce(_transaction_code,'')));
  IF length(v_code) < 6 OR length(v_code) > 20 THEN RAISE EXCEPTION 'Invalid transaction code'; END IF;
  INSERT INTO public.payment_requests (user_id, amount, transaction_code, type)
  VALUES (auth.uid(), 350, v_code, 'student_premium')
  RETURNING id INTO v_id;
  RETURN v_id;
END; $$;

-- Submit payment request (listing fee)
CREATE OR REPLACE FUNCTION public.submit_listing_fee_payment(_hostel_id uuid, _transaction_code text)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_id uuid; v_code text; v_owner uuid;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  SELECT landlord_id INTO v_owner FROM public.hostels WHERE id = _hostel_id;
  IF v_owner IS NULL OR v_owner <> auth.uid() THEN RAISE EXCEPTION 'Not the owner of this listing'; END IF;
  v_code := upper(btrim(coalesce(_transaction_code,'')));
  IF length(v_code) < 6 OR length(v_code) > 20 THEN RAISE EXCEPTION 'Invalid transaction code'; END IF;
  INSERT INTO public.payment_requests (user_id, hostel_id, amount, transaction_code, type)
  VALUES (auth.uid(), _hostel_id, 550, v_code, 'listing_fee')
  RETURNING id INTO v_id;
  RETURN v_id;
END; $$;

-- Admin approve
CREATE OR REPLACE FUNCTION public.approve_payment_request(_request_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE r public.payment_requests%ROWTYPE; v_new_expiry timestamptz;
BEGIN
  IF auth.uid() IS NULL OR NOT has_role(auth.uid(), 'admin'::app_role) THEN RAISE EXCEPTION 'Admins only'; END IF;
  SELECT * INTO r FROM public.payment_requests WHERE id = _request_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Not found'; END IF;
  IF r.status <> 'pending' THEN RAISE EXCEPTION 'Already processed'; END IF;

  UPDATE public.payment_requests SET status = 'approved', approved_at = now() WHERE id = _request_id;

  IF r.type = 'student_premium' THEN
    SELECT GREATEST(now(), COALESCE(premium_expires_at, now())) + interval '30 days'
      INTO v_new_expiry FROM public.profiles WHERE id = r.user_id;
    UPDATE public.profiles SET subscription_tier = 'premium', premium_expires_at = v_new_expiry
      WHERE id = r.user_id;
    INSERT INTO public.notifications (user_id, title, body, link)
    VALUES (r.user_id, 'UniStay+ Premium activated',
      'Your premium subscription is active until ' || to_char(v_new_expiry, 'DD Mon YYYY') || '.', '/student/dashboard');
  ELSIF r.type = 'listing_fee' THEN
    SELECT GREATEST(now(), COALESCE(listing_expires_at, now())) + interval '30 days'
      INTO v_new_expiry FROM public.hostels WHERE id = r.hostel_id;
    UPDATE public.hostels
      SET approval_status = 'approved'::approval_status, listing_expires_at = v_new_expiry, listing_fee_paid = true
      WHERE id = r.hostel_id;
    INSERT INTO public.notifications (user_id, title, body, link)
    VALUES (r.user_id, 'Listing approved',
      'Your listing is live until ' || to_char(v_new_expiry, 'DD Mon YYYY') || '.',
      '/hostels/' || r.hostel_id);
  END IF;
END; $$;

-- Admin reject
CREATE OR REPLACE FUNCTION public.reject_payment_request(_request_id uuid, _reason text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE r public.payment_requests%ROWTYPE;
BEGIN
  IF auth.uid() IS NULL OR NOT has_role(auth.uid(), 'admin'::app_role) THEN RAISE EXCEPTION 'Admins only'; END IF;
  SELECT * INTO r FROM public.payment_requests WHERE id = _request_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Not found'; END IF;
  IF r.status <> 'pending' THEN RAISE EXCEPTION 'Already processed'; END IF;
  UPDATE public.payment_requests SET status = 'rejected', admin_note = left(coalesce(_reason,''),500) WHERE id = _request_id;
  INSERT INTO public.notifications (user_id, title, body, link)
  VALUES (r.user_id, 'Payment rejected',
    'Your M-Pesa payment (' || r.transaction_code || ') could not be verified. ' || coalesce(_reason,'Please resubmit the correct code.'),
    CASE WHEN r.type = 'student_premium' THEN '/student/dashboard' ELSE '/landlord/dashboard' END);
END; $$;
