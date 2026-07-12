
-- 1) has_role_enum: revoke broad EXECUTE. Function already self-restricts internally,
-- but anon should not be able to probe it at all.
REVOKE EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) FROM anon;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO authenticated, service_role;

-- 2) banned_not_enforced: helper + restrictive policies + RPC guards.
CREATE OR REPLACE FUNCTION public.is_banned(_uid uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE((SELECT banned FROM public.profiles WHERE id = _uid), false);
$$;
REVOKE EXECUTE ON FUNCTION public.is_banned(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_banned(uuid) TO authenticated, service_role;

-- Restrictive policies: block writes from banned users on all user-write tables.
DROP POLICY IF EXISTS "block_banned_write" ON public.hostels;
CREATE POLICY "block_banned_write" ON public.hostels
  AS RESTRICTIVE FOR ALL TO authenticated
  USING (NOT public.is_banned(auth.uid()))
  WITH CHECK (NOT public.is_banned(auth.uid()));

DROP POLICY IF EXISTS "block_banned_write" ON public.booking_requests;
CREATE POLICY "block_banned_write" ON public.booking_requests
  AS RESTRICTIVE FOR ALL TO authenticated
  USING (NOT public.is_banned(auth.uid()))
  WITH CHECK (NOT public.is_banned(auth.uid()));

DROP POLICY IF EXISTS "block_banned_write" ON public.hostel_reviews;
CREATE POLICY "block_banned_write" ON public.hostel_reviews
  AS RESTRICTIVE FOR ALL TO authenticated
  USING (NOT public.is_banned(auth.uid()))
  WITH CHECK (NOT public.is_banned(auth.uid()));

DROP POLICY IF EXISTS "block_banned_write" ON public.waiting_list;
CREATE POLICY "block_banned_write" ON public.waiting_list
  AS RESTRICTIVE FOR ALL TO authenticated
  USING (NOT public.is_banned(auth.uid()))
  WITH CHECK (NOT public.is_banned(auth.uid()));

DROP POLICY IF EXISTS "block_banned_write" ON public.payment_requests;
CREATE POLICY "block_banned_write" ON public.payment_requests
  AS RESTRICTIVE FOR ALL TO authenticated
  USING (NOT public.is_banned(auth.uid()))
  WITH CHECK (NOT public.is_banned(auth.uid()));

DROP POLICY IF EXISTS "block_banned_write" ON public.hostel_media;
CREATE POLICY "block_banned_write" ON public.hostel_media
  AS RESTRICTIVE FOR ALL TO authenticated
  USING (NOT public.is_banned(auth.uid()))
  WITH CHECK (NOT public.is_banned(auth.uid()));

-- SECURITY DEFINER RPCs bypass RLS; add explicit banned checks.
CREATE OR REPLACE FUNCTION public.request_reservation(_hostel_id uuid)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE v_h public.hostels%ROWTYPE; v_id uuid; v_exp timestamptz;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  IF public.is_banned(auth.uid()) THEN RAISE EXCEPTION 'Account suspended'; END IF;
  IF NOT has_role(auth.uid(),'student'::app_role) THEN RAISE EXCEPTION 'Students only'; END IF;
  IF NOT public.is_premium_student(auth.uid()) THEN RAISE EXCEPTION 'UniStay+ premium required to reserve'; END IF;
  SELECT * INTO v_h FROM public.hostels WHERE id = _hostel_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Hostel not found'; END IF;
  IF v_h.status <> 'available'::hostel_status OR v_h.is_full THEN
    RAISE EXCEPTION 'This hostel is not available for reservation';
  END IF;
  v_exp := now() + interval '48 hours';
  INSERT INTO public.booking_requests
    (hostel_id, student_id, landlord_id, status, student_confirmed, reservation_expires_at)
  VALUES (_hostel_id, auth.uid(), v_h.landlord_id, 'pending', true, v_exp)
  ON CONFLICT (hostel_id, student_id) DO UPDATE
    SET status='pending', student_confirmed=true, landlord_confirmed=false,
        reservation_expires_at=v_exp, confirmed_at=NULL,
        cancelled_at=NULL, cancellation_reason=NULL
  RETURNING id INTO v_id;
  UPDATE public.hostels SET status='reserved'::hostel_status WHERE id = _hostel_id;
  INSERT INTO public.notifications (user_id, title, body, link)
  VALUES (v_h.landlord_id, 'New reservation request',
    'A student has requested to reserve your hostel ' || v_h.title ||
    '. Please confirm or decline within 48 hours.',
    '/landlord/dashboard');
  RETURN v_id;
END; $function$;

CREATE OR REPLACE FUNCTION public.submit_listing_fee_payment(_hostel_id uuid, _transaction_code text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE v_id uuid; v_code text; v_owner uuid;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  IF public.is_banned(auth.uid()) THEN RAISE EXCEPTION 'Account suspended'; END IF;
  SELECT landlord_id INTO v_owner FROM public.hostels WHERE id = _hostel_id;
  IF v_owner IS NULL OR v_owner <> auth.uid() THEN RAISE EXCEPTION 'Not the owner of this listing'; END IF;
  v_code := upper(btrim(coalesce(_transaction_code,'')));
  IF length(v_code) < 6 OR length(v_code) > 20 THEN RAISE EXCEPTION 'Invalid transaction code'; END IF;
  INSERT INTO public.payment_requests (user_id, hostel_id, amount, transaction_code, type)
  VALUES (auth.uid(), _hostel_id, 550, v_code, 'listing_fee')
  RETURNING id INTO v_id;
  RETURN v_id;
END; $function$;

CREATE OR REPLACE FUNCTION public.submit_student_premium_payment(_transaction_code text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE v_id uuid; v_code text;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  IF public.is_banned(auth.uid()) THEN RAISE EXCEPTION 'Account suspended'; END IF;
  v_code := upper(btrim(coalesce(_transaction_code,'')));
  IF length(v_code) < 6 OR length(v_code) > 20 THEN RAISE EXCEPTION 'Invalid transaction code'; END IF;
  INSERT INTO public.payment_requests (user_id, amount, transaction_code, type)
  VALUES (auth.uid(), 350, v_code, 'student_premium')
  RETURNING id INTO v_id;
  RETURN v_id;
END; $function$;

CREATE OR REPLACE FUNCTION public.join_waiting_list(_hostel_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  IF public.is_banned(auth.uid()) THEN RAISE EXCEPTION 'Account suspended'; END IF;
  INSERT INTO public.waiting_list (hostel_id, student_id) VALUES (_hostel_id, auth.uid())
  ON CONFLICT (hostel_id, student_id) DO NOTHING;
END; $function$;
