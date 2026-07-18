
-- Landlord subscription model (2 free listings, then KES 550/month unlimited)

-- 1. Profile columns for landlord subscription
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS landlord_subscription_active boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS landlord_subscription_expires_at timestamptz;

-- 2. Helper: is landlord currently subscribed?
CREATE OR REPLACE FUNCTION public.is_subscribed_landlord(_uid uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = _uid
      AND landlord_subscription_active = true
      AND landlord_subscription_expires_at IS NOT NULL
      AND landlord_subscription_expires_at > now()
  );
$$;
REVOKE EXECUTE ON FUNCTION public.is_subscribed_landlord(uuid) FROM anon;

-- 3. Helper: current active listing count for a landlord
CREATE OR REPLACE FUNCTION public.landlord_active_listing_count(_uid uuid)
RETURNS integer LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT count(*)::int FROM public.hostels
  WHERE landlord_id = _uid
    AND approval_status IN ('pending'::approval_status, 'approved'::approval_status);
$$;
REVOKE EXECUTE ON FUNCTION public.landlord_active_listing_count(uuid) FROM anon;

-- 4. BEFORE INSERT trigger: enforce 2-listing free cap unless subscribed or admin
CREATE OR REPLACE FUNCTION public.enforce_landlord_listing_limit()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_count int;
BEGIN
  -- Admins bypass the cap (used by AdminHostelForm)
  IF auth.uid() IS NOT NULL AND public.has_role(auth.uid(), 'admin'::app_role) THEN
    RETURN NEW;
  END IF;

  -- Subscribed landlords bypass the cap
  IF public.is_subscribed_landlord(NEW.landlord_id) THEN
    RETURN NEW;
  END IF;

  SELECT count(*)::int INTO v_count FROM public.hostels
  WHERE landlord_id = NEW.landlord_id
    AND approval_status IN ('pending'::approval_status, 'approved'::approval_status);

  IF v_count >= 2 THEN
    RAISE EXCEPTION 'FREE_LISTING_LIMIT_REACHED: You have used your 2 free listings. Subscribe to UniStay Landlord Premium (KES 550/month) to publish more.'
      USING ERRCODE = 'check_violation';
  END IF;

  RETURN NEW;
END; $$;

DROP TRIGGER IF EXISTS trg_enforce_landlord_listing_limit ON public.hostels;
CREATE TRIGGER trg_enforce_landlord_listing_limit
  BEFORE INSERT ON public.hostels
  FOR EACH ROW EXECUTE FUNCTION public.enforce_landlord_listing_limit();

-- 5. Submit landlord subscription payment
CREATE OR REPLACE FUNCTION public.submit_landlord_subscription_payment(_transaction_code text)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_id uuid; v_code text;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  IF public.is_banned(auth.uid()) THEN RAISE EXCEPTION 'Account suspended'; END IF;
  IF NOT public.has_role(auth.uid(), 'landlord'::app_role) THEN RAISE EXCEPTION 'Landlords only'; END IF;
  v_code := upper(btrim(coalesce(_transaction_code,'')));
  IF length(v_code) < 6 OR length(v_code) > 20 THEN RAISE EXCEPTION 'Invalid transaction code'; END IF;
  INSERT INTO public.payment_requests (user_id, amount, transaction_code, type)
  VALUES (auth.uid(), 550, v_code, 'landlord_subscription')
  RETURNING id INTO v_id;
  RETURN v_id;
END; $$;
REVOKE EXECUTE ON FUNCTION public.submit_landlord_subscription_payment(text) FROM anon;
GRANT EXECUTE ON FUNCTION public.submit_landlord_subscription_payment(text) TO authenticated;

-- 6. Extend approve_payment_request to handle landlord_subscription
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
  ELSIF r.type = 'landlord_subscription' THEN
    SELECT GREATEST(now(), COALESCE(landlord_subscription_expires_at, now())) + interval '30 days'
      INTO v_new_expiry FROM public.profiles WHERE id = r.user_id;
    UPDATE public.profiles
      SET landlord_subscription_active = true, landlord_subscription_expires_at = v_new_expiry
      WHERE id = r.user_id;
    INSERT INTO public.notifications (user_id, title, body, link)
    VALUES (r.user_id, 'Landlord Premium activated',
      'Your landlord subscription is active until ' || to_char(v_new_expiry, 'DD Mon YYYY') || '. You can now publish unlimited listings.',
      '/landlord/dashboard');
  END IF;
END; $$;
REVOKE EXECUTE ON FUNCTION public.approve_payment_request(uuid) FROM anon;
