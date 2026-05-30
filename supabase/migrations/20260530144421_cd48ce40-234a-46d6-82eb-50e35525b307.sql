
-- 1. NOTIFICATIONS: restrict direct INSERT to self only; cross-user notifications via RPCs
DROP POLICY IF EXISTS "Authenticated insert notifications" ON public.notifications;
CREATE POLICY "Users insert own notifications"
  ON public.notifications FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);

-- RPC: notify the other party of a booking (student <-> landlord)
CREATE OR REPLACE FUNCTION public.notify_booking_counterparty(
  _booking_id uuid, _title text, _body text, _link text
) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_b public.booking_requests%ROWTYPE; v_target uuid;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  SELECT * INTO v_b FROM public.booking_requests WHERE id = _booking_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Booking not found'; END IF;
  IF auth.uid() = v_b.student_id THEN v_target := v_b.landlord_id;
  ELSIF auth.uid() = v_b.landlord_id THEN v_target := v_b.student_id;
  ELSE RAISE EXCEPTION 'Not a party to this booking'; END IF;
  INSERT INTO public.notifications (user_id, title, body, link)
  VALUES (v_target, left(coalesce(_title,''),200), left(coalesce(_body,''),1000), left(coalesce(_link,''),500));
END; $$;
REVOKE ALL ON FUNCTION public.notify_booking_counterparty(uuid,text,text,text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.notify_booking_counterparty(uuid,text,text,text) TO authenticated;

-- 2. BOOKING_REQUESTS: remove broad UPDATE policies, expose controlled RPCs
DROP POLICY IF EXISTS "Student updates own booking" ON public.booking_requests;
DROP POLICY IF EXISTS "Landlord updates own hostel booking" ON public.booking_requests;

CREATE OR REPLACE FUNCTION public.student_confirm_booking(_booking_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_b public.booking_requests%ROWTYPE;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  SELECT * INTO v_b FROM public.booking_requests WHERE id = _booking_id;
  IF NOT FOUND OR v_b.student_id <> auth.uid() THEN RAISE EXCEPTION 'Not allowed'; END IF;
  IF v_b.status <> 'pending' THEN RAISE EXCEPTION 'Booking not pending'; END IF;
  UPDATE public.booking_requests SET student_confirmed = true WHERE id = _booking_id;
END; $$;
REVOKE ALL ON FUNCTION public.student_confirm_booking(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.student_confirm_booking(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.landlord_decline_booking(_booking_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_b public.booking_requests%ROWTYPE;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  SELECT * INTO v_b FROM public.booking_requests WHERE id = _booking_id;
  IF NOT FOUND OR v_b.landlord_id <> auth.uid() THEN RAISE EXCEPTION 'Not allowed'; END IF;
  IF v_b.status NOT IN ('pending') THEN RAISE EXCEPTION 'Cannot decline a non-pending booking'; END IF;
  UPDATE public.booking_requests SET status = 'declined' WHERE id = _booking_id;
END; $$;
REVOKE ALL ON FUNCTION public.landlord_decline_booking(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.landlord_decline_booking(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.landlord_end_booking(_booking_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_b public.booking_requests%ROWTYPE;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  SELECT * INTO v_b FROM public.booking_requests WHERE id = _booking_id;
  IF NOT FOUND OR v_b.landlord_id <> auth.uid() THEN RAISE EXCEPTION 'Not allowed'; END IF;
  UPDATE public.booking_requests SET status = 'ended' WHERE id = _booking_id;
  UPDATE public.hostels SET is_full = false WHERE id = v_b.hostel_id;
END; $$;
REVOKE ALL ON FUNCTION public.landlord_end_booking(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.landlord_end_booking(uuid) TO authenticated;

-- 3. ADMIN_NOTIFICATIONS: restrict INSERT to admins; landlord events via RPC
DROP POLICY IF EXISTS "Authenticated users create admin notifications" ON public.admin_notifications;
CREATE POLICY "Admins insert admin notifications"
  ON public.admin_notifications FOR INSERT TO authenticated
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

CREATE OR REPLACE FUNCTION public.create_landlord_id_admin_alert(_kind text, _reason text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_name text; v_email text; v_title text; v_message text; v_type text;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  IF NOT has_role(auth.uid(), 'landlord'::app_role) THEN RAISE EXCEPTION 'Landlords only'; END IF;
  IF _kind NOT IN ('gallery_upload','skipped') THEN RAISE EXCEPTION 'Invalid kind'; END IF;

  SELECT p.full_name, u.email INTO v_name, v_email
  FROM public.profiles p JOIN auth.users u ON u.id = p.id
  WHERE p.id = auth.uid();

  IF _kind = 'gallery_upload' THEN
    v_type := 'info';
    v_title := 'Landlord uploaded ID from gallery';
    v_message := coalesce(v_name,'Landlord') || ' (' || coalesce(v_email,'') || ') uploaded their ID from their gallery instead of a live capture. Manual verification recommended.';
  ELSE
    v_type := 'warning';
    v_title := 'Landlord skipped ID verification';
    v_message := coalesce(v_name,'Landlord') || ' (' || coalesce(v_email,'') || ') skipped the ID verification step. Reason given: ' || left(coalesce(_reason,''), 500);
  END IF;

  INSERT INTO public.admin_notifications (type, title, message, link)
  VALUES (v_type, v_title, v_message, '/admin?user=' || auth.uid()::text);
END; $$;
REVOKE ALL ON FUNCTION public.create_landlord_id_admin_alert(text,text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.create_landlord_id_admin_alert(text,text) TO authenticated;
