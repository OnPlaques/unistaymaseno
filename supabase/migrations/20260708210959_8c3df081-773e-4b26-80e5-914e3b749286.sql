
-- 1. booking_requests: expand status set & add reservation columns
ALTER TABLE public.booking_requests DROP CONSTRAINT IF EXISTS booking_requests_status_check;
ALTER TABLE public.booking_requests
  ADD CONSTRAINT booking_requests_status_check
  CHECK (status = ANY (ARRAY['pending','active','declined','ended','expired','cancelled']::text[]));
ALTER TABLE public.booking_requests ADD COLUMN IF NOT EXISTS reservation_expires_at timestamptz;
ALTER TABLE public.booking_requests ADD COLUMN IF NOT EXISTS cancelled_at timestamptz;
ALTER TABLE public.booking_requests ADD COLUMN IF NOT EXISTS cancellation_reason text;

-- 2. waiting_list table
CREATE TABLE IF NOT EXISTS public.waiting_list (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  hostel_id uuid NOT NULL REFERENCES public.hostels(id) ON DELETE CASCADE,
  student_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  notified boolean NOT NULL DEFAULT false,
  UNIQUE (hostel_id, student_id)
);
GRANT SELECT, INSERT, DELETE ON public.waiting_list TO authenticated;
GRANT ALL ON public.waiting_list TO service_role;
ALTER TABLE public.waiting_list ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Students manage own waiting list" ON public.waiting_list;
CREATE POLICY "Students manage own waiting list"
  ON public.waiting_list FOR ALL TO authenticated
  USING (auth.uid() = student_id)
  WITH CHECK (auth.uid() = student_id);

DROP POLICY IF EXISTS "Landlord sees waiting list for own hostels" ON public.waiting_list;
CREATE POLICY "Landlord sees waiting list for own hostels"
  ON public.waiting_list FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.hostels h WHERE h.id = hostel_id AND h.landlord_id = auth.uid()));

DROP POLICY IF EXISTS "Admins manage all waiting list" ON public.waiting_list;
CREATE POLICY "Admins manage all waiting list"
  ON public.waiting_list FOR ALL TO authenticated
  USING (has_role(auth.uid(),'admin'::app_role))
  WITH CHECK (has_role(auth.uid(),'admin'::app_role));

CREATE INDEX IF NOT EXISTS waiting_list_hostel_idx ON public.waiting_list(hostel_id);
CREATE INDEX IF NOT EXISTS booking_requests_expires_idx ON public.booking_requests(reservation_expires_at) WHERE status = 'pending';

-- 3. Helper: notify waiting list on release
CREATE OR REPLACE FUNCTION public.notify_waiting_list_on_release(_hostel_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE r record; v_title text;
BEGIN
  SELECT title INTO v_title FROM public.hostels WHERE id = _hostel_id;
  FOR r IN SELECT student_id FROM public.waiting_list WHERE hostel_id = _hostel_id LOOP
    INSERT INTO public.notifications (user_id, title, body, link)
    VALUES (
      r.student_id,
      'Good news — house available',
      'Good news! ' || coalesce(v_title,'A hostel you were watching') || ' is now available again. Contact the landlord before someone else does.',
      '/hostels/' || _hostel_id::text
    );
  END LOOP;
  UPDATE public.waiting_list SET notified = true WHERE hostel_id = _hostel_id;
END; $$;

-- 4. request_reservation (student, premium)
CREATE OR REPLACE FUNCTION public.request_reservation(_hostel_id uuid)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_h public.hostels%ROWTYPE; v_id uuid; v_exp timestamptz;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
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
END; $$;

-- 5. landlord_confirm_reservation
CREATE OR REPLACE FUNCTION public.landlord_confirm_reservation(_booking_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_b public.booking_requests%ROWTYPE; v_active int; v_title text;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  SELECT * INTO v_b FROM public.booking_requests WHERE id = _booking_id FOR UPDATE;
  IF NOT FOUND OR v_b.landlord_id <> auth.uid() THEN RAISE EXCEPTION 'Not allowed'; END IF;
  IF v_b.status <> 'pending' THEN RAISE EXCEPTION 'Reservation is not pending'; END IF;
  SELECT count(*) INTO v_active FROM public.booking_requests
    WHERE hostel_id = v_b.hostel_id AND status = 'active' AND id <> _booking_id;
  IF v_active > 0 THEN
    RAISE EXCEPTION 'You already have an active reservation for this listing. Mark the current student as moved in or cancel the reservation before accepting another.';
  END IF;
  UPDATE public.booking_requests
    SET status='active', landlord_confirmed=true, confirmed_at=now()
    WHERE id = _booking_id;
  UPDATE public.hostels SET status='reserved'::hostel_status WHERE id = v_b.hostel_id;
  SELECT title INTO v_title FROM public.hostels WHERE id = v_b.hostel_id;
  INSERT INTO public.notifications (user_id, title, body, link)
  VALUES (v_b.student_id, 'Reservation confirmed',
    'Your reservation for ' || v_title || ' has been confirmed by the landlord. Please arrange to move in as soon as possible.',
    '/hostels/' || v_b.hostel_id::text);
END; $$;

-- 6. landlord_decline_reservation
CREATE OR REPLACE FUNCTION public.landlord_decline_reservation(_booking_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_b public.booking_requests%ROWTYPE; v_title text;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  SELECT * INTO v_b FROM public.booking_requests WHERE id = _booking_id FOR UPDATE;
  IF NOT FOUND OR v_b.landlord_id <> auth.uid() THEN RAISE EXCEPTION 'Not allowed'; END IF;
  IF v_b.status NOT IN ('pending','active') THEN RAISE EXCEPTION 'Cannot decline this reservation'; END IF;
  UPDATE public.booking_requests SET status='declined' WHERE id = _booking_id;
  UPDATE public.hostels SET status='available'::hostel_status, is_full=false WHERE id = v_b.hostel_id;
  SELECT title INTO v_title FROM public.hostels WHERE id = v_b.hostel_id;
  INSERT INTO public.notifications (user_id, title, body, link)
  VALUES (v_b.student_id, 'Reservation declined',
    'Your reservation for ' || v_title || ' was declined by the landlord. The house is now available for others.',
    '/hostels/' || v_b.hostel_id::text);
  PERFORM public.notify_waiting_list_on_release(v_b.hostel_id);
END; $$;

-- 7. landlord_mark_moved_in
CREATE OR REPLACE FUNCTION public.landlord_mark_moved_in(_booking_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_b public.booking_requests%ROWTYPE;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  SELECT * INTO v_b FROM public.booking_requests WHERE id = _booking_id FOR UPDATE;
  IF NOT FOUND OR v_b.landlord_id <> auth.uid() THEN RAISE EXCEPTION 'Not allowed'; END IF;
  IF v_b.status <> 'active' THEN RAISE EXCEPTION 'Confirm the reservation first'; END IF;
  UPDATE public.hostels SET status='booked'::hostel_status, is_full=true WHERE id = v_b.hostel_id;
  INSERT INTO public.notifications (user_id, title, body, link)
  VALUES (v_b.student_id, 'Move-in confirmed 🎉',
    'The landlord has confirmed you have moved in. Enjoy your new home!',
    '/hostels/' || v_b.hostel_id::text);
END; $$;

-- 8. student_cancel_reservation
CREATE OR REPLACE FUNCTION public.student_cancel_reservation(_booking_id uuid, _reason text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_b public.booking_requests%ROWTYPE; v_title text;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  SELECT * INTO v_b FROM public.booking_requests WHERE id = _booking_id FOR UPDATE;
  IF NOT FOUND OR v_b.student_id <> auth.uid() THEN RAISE EXCEPTION 'Not allowed'; END IF;
  IF v_b.status NOT IN ('pending','active') THEN RAISE EXCEPTION 'Cannot cancel this reservation'; END IF;
  UPDATE public.booking_requests
    SET status='cancelled', cancelled_at=now(),
        cancellation_reason=left(coalesce(_reason,''),500)
    WHERE id = _booking_id;
  UPDATE public.hostels SET status='available'::hostel_status, is_full=false WHERE id = v_b.hostel_id;
  SELECT title INTO v_title FROM public.hostels WHERE id = v_b.hostel_id;
  INSERT INTO public.notifications (user_id, title, body, link)
  VALUES (v_b.landlord_id, 'Reservation cancelled',
    'A student has cancelled their reservation for ' || v_title || '.',
    '/landlord/dashboard');
  PERFORM public.notify_waiting_list_on_release(v_b.hostel_id);
END; $$;

-- 9. admin_cancel_reservation
CREATE OR REPLACE FUNCTION public.admin_cancel_reservation(_booking_id uuid, _reason text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_b public.booking_requests%ROWTYPE; v_title text;
BEGIN
  IF auth.uid() IS NULL OR NOT has_role(auth.uid(),'admin'::app_role) THEN RAISE EXCEPTION 'Admins only'; END IF;
  SELECT * INTO v_b FROM public.booking_requests WHERE id = _booking_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Not found'; END IF;
  UPDATE public.booking_requests
    SET status='cancelled', cancelled_at=now(),
        cancellation_reason=left(coalesce(_reason,'Cancelled by admin'),500)
    WHERE id = _booking_id;
  UPDATE public.hostels SET status='available'::hostel_status, is_full=false WHERE id = v_b.hostel_id;
  SELECT title INTO v_title FROM public.hostels WHERE id = v_b.hostel_id;
  INSERT INTO public.notifications (user_id, title, body, link) VALUES
    (v_b.student_id, 'Reservation cancelled by admin',
     'Your reservation for ' || v_title || ' was cancelled by an administrator.',
     '/hostels/' || v_b.hostel_id::text),
    (v_b.landlord_id, 'Reservation cancelled by admin',
     'A reservation for ' || v_title || ' was cancelled by an administrator.',
     '/landlord/dashboard');
  PERFORM public.notify_waiting_list_on_release(v_b.hostel_id);
END; $$;

-- 10. expire_pending_reservations (cron)
CREATE OR REPLACE FUNCTION public.expire_pending_reservations()
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE r record; cnt int := 0; v_title text;
BEGIN
  FOR r IN SELECT * FROM public.booking_requests
    WHERE status='pending' AND reservation_expires_at IS NOT NULL
      AND reservation_expires_at < now()
  LOOP
    UPDATE public.booking_requests SET status='expired' WHERE id = r.id;
    UPDATE public.hostels SET status='available'::hostel_status WHERE id = r.hostel_id;
    SELECT title INTO v_title FROM public.hostels WHERE id = r.hostel_id;
    INSERT INTO public.notifications (user_id, title, body, link)
    VALUES (r.student_id, 'Reservation expired',
      'Your reservation for ' || v_title || ' has expired as the landlord did not respond in time. The house is now available again.',
      '/hostels/' || r.hostel_id::text);
    PERFORM public.notify_waiting_list_on_release(r.hostel_id);
    cnt := cnt + 1;
  END LOOP;
  RETURN cnt;
END; $$;

-- 11. Waiting list helpers
CREATE OR REPLACE FUNCTION public.join_waiting_list(_hostel_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  INSERT INTO public.waiting_list (hostel_id, student_id) VALUES (_hostel_id, auth.uid())
  ON CONFLICT (hostel_id, student_id) DO NOTHING;
END; $$;

CREATE OR REPLACE FUNCTION public.leave_waiting_list(_hostel_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  DELETE FROM public.waiting_list WHERE hostel_id = _hostel_id AND student_id = auth.uid();
END; $$;

-- 12. Drop legacy student_confirm_booking
DROP FUNCTION IF EXISTS public.student_confirm_booking(uuid);

-- 13. Schedule expiry every 5 minutes
CREATE EXTENSION IF NOT EXISTS pg_cron;
DO $$
BEGIN
  PERFORM cron.unschedule('unistay-expire-reservations');
EXCEPTION WHEN OTHERS THEN NULL; END $$;
SELECT cron.schedule(
  'unistay-expire-reservations',
  '*/5 * * * *',
  $$SELECT public.expire_pending_reservations();$$
);
