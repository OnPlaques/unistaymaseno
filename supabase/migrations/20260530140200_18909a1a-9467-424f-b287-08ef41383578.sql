
-- ============ booking_requests ============
CREATE TABLE public.booking_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  hostel_id uuid NOT NULL REFERENCES public.hostels(id) ON DELETE CASCADE,
  student_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  landlord_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  student_confirmed boolean NOT NULL DEFAULT false,
  landlord_confirmed boolean NOT NULL DEFAULT false,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','active','declined','ended')),
  created_at timestamptz NOT NULL DEFAULT now(),
  confirmed_at timestamptz,
  UNIQUE (hostel_id, student_id)
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.booking_requests TO authenticated;
GRANT ALL ON public.booking_requests TO service_role;

ALTER TABLE public.booking_requests ENABLE ROW LEVEL SECURITY;

CREATE POLICY "View own booking requests"
ON public.booking_requests FOR SELECT TO authenticated
USING (
  auth.uid() = student_id
  OR auth.uid() = landlord_id
  OR public.has_role(auth.uid(), 'admin'::app_role)
);

CREATE POLICY "Students create own booking request"
ON public.booking_requests FOR INSERT TO authenticated
WITH CHECK (
  auth.uid() = student_id
  AND public.has_role(auth.uid(), 'student'::app_role)
  AND landlord_id = (SELECT h.landlord_id FROM public.hostels h WHERE h.id = hostel_id)
);

CREATE POLICY "Student updates own booking"
ON public.booking_requests FOR UPDATE TO authenticated
USING (auth.uid() = student_id)
WITH CHECK (auth.uid() = student_id);

CREATE POLICY "Landlord updates own hostel booking"
ON public.booking_requests FOR UPDATE TO authenticated
USING (auth.uid() = landlord_id)
WITH CHECK (auth.uid() = landlord_id);

CREATE POLICY "Admins manage all bookings"
ON public.booking_requests FOR ALL TO authenticated
USING (public.has_role(auth.uid(), 'admin'::app_role))
WITH CHECK (public.has_role(auth.uid(), 'admin'::app_role));

-- ============ notifications ============
CREATE TABLE public.notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title text,
  body text NOT NULL,
  link text,
  read boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.notifications TO authenticated;
GRANT ALL ON public.notifications TO service_role;

ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users view own notifications"
ON public.notifications FOR SELECT TO authenticated
USING (auth.uid() = user_id);

CREATE POLICY "Users update own notifications"
ON public.notifications FOR UPDATE TO authenticated
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Authenticated insert notifications"
ON public.notifications FOR INSERT TO authenticated
WITH CHECK (auth.uid() IS NOT NULL);

CREATE POLICY "Users delete own notifications"
ON public.notifications FOR DELETE TO authenticated
USING (auth.uid() = user_id);

-- ============ helper: landlord phone for approved hostel ============
CREATE OR REPLACE FUNCTION public.get_hostel_landlord_phone(_hostel_id uuid)
RETURNS text
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_phone text;
BEGIN
  SELECT p.phone INTO v_phone
  FROM public.hostels h
  JOIN public.profiles p ON p.id = h.landlord_id
  WHERE h.id = _hostel_id AND h.approval_status = 'approved'::approval_status;
  RETURN v_phone;
END;
$$;

-- ============ atomic landlord confirm ============
CREATE OR REPLACE FUNCTION public.confirm_booking(_booking_id uuid)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_booking public.booking_requests%ROWTYPE;
  v_existing int;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  SELECT * INTO v_booking FROM public.booking_requests WHERE id = _booking_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Booking not found';
  END IF;
  IF v_booking.landlord_id <> auth.uid() THEN
    RAISE EXCEPTION 'Only the landlord can confirm this booking';
  END IF;
  IF NOT v_booking.student_confirmed THEN
    RAISE EXCEPTION 'Student has not confirmed yet';
  END IF;

  SELECT count(*) INTO v_existing
  FROM public.booking_requests
  WHERE hostel_id = v_booking.hostel_id AND status = 'active' AND id <> _booking_id;

  IF v_existing > 0 THEN
    RETURN jsonb_build_object('ok', false, 'error', 'already_active');
  END IF;

  UPDATE public.booking_requests
  SET landlord_confirmed = true, status = 'active', confirmed_at = now()
  WHERE id = _booking_id;

  UPDATE public.hostels SET is_full = true WHERE id = v_booking.hostel_id;

  INSERT INTO public.notifications (user_id, title, body, link)
  SELECT v_booking.student_id,
         'Booking confirmed',
         'Your booking for ' || h.title || ' has been confirmed by the landlord. Congratulations!',
         '/hostels/' || h.id
  FROM public.hostels h WHERE h.id = v_booking.hostel_id;

  RETURN jsonb_build_object('ok', true);
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_hostel_landlord_phone(uuid) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.confirm_booking(uuid) TO authenticated;
