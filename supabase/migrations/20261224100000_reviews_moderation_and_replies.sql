-- Reviews: admin approval before a review shows, landlord replies, and a "lived here" flag.
ALTER TABLE public.hostel_reviews
  ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'pending',
  ADD COLUMN IF NOT EXISTS lived_here boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS landlord_reply text,
  ADD COLUMN IF NOT EXISTS landlord_replied_at timestamptz;

DO $$ BEGIN
  ALTER TABLE public.hostel_reviews
    ADD CONSTRAINT hostel_reviews_status_chk CHECK (status IN ('pending','approved','rejected'));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Reviews that already exist were live before this change, so they stay live.
UPDATE public.hostel_reviews SET status = 'approved', lived_here = true WHERE status = 'pending';

-- Only approved reviews are public; a student always sees their own; admins see all.
DROP POLICY IF EXISTS "Reviews viewable by authenticated users" ON public.hostel_reviews;
CREATE POLICY "Approved reviews viewable, own and admin always"
  ON public.hostel_reviews FOR SELECT TO authenticated
  USING (status = 'approved' OR auth.uid() = user_id OR public.has_role(auth.uid(), 'admin'::app_role));

DROP POLICY IF EXISTS "Admins moderate reviews" ON public.hostel_reviews;
CREATE POLICY "Admins moderate reviews"
  ON public.hostel_reviews FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (public.has_role(auth.uid(), 'admin'::app_role));

-- Students cannot approve their own review or write a landlord reply; editing text sends it back for approval.
CREATE OR REPLACE FUNCTION public.guard_hostel_review()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NULL
     OR public.has_role(auth.uid(), 'admin'::app_role)
     OR current_setting('app.review_admin_op', true) = '1' THEN
    RETURN NEW;
  END IF;
  IF TG_OP = 'INSERT' THEN
    NEW.status := 'pending';
    NEW.landlord_reply := NULL;
    NEW.landlord_replied_at := NULL;
  ELSE
    NEW.landlord_reply := OLD.landlord_reply;
    NEW.landlord_replied_at := OLD.landlord_replied_at;
    IF NEW.comment IS DISTINCT FROM OLD.comment
       OR NEW.cleanliness IS DISTINCT FROM OLD.cleanliness
       OR NEW.water IS DISTINCT FROM OLD.water
       OR NEW.security IS DISTINCT FROM OLD.security
       OR NEW.wifi IS DISTINCT FROM OLD.wifi THEN
      NEW.status := 'pending';
    ELSE
      NEW.status := OLD.status;
    END IF;
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS guard_hostel_review_trg ON public.hostel_reviews;
CREATE TRIGGER guard_hostel_review_trg
  BEFORE INSERT OR UPDATE ON public.hostel_reviews
  FOR EACH ROW EXECUTE FUNCTION public.guard_hostel_review();

-- The landlord of a house can reply once to an approved review (and edit or clear the reply).
CREATE OR REPLACE FUNCTION public.landlord_reply_to_review(_review_id uuid, _reply text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_hostel uuid; v_text text := nullif(left(btrim(coalesce(_reply, '')), 300), '');
BEGIN
  SELECT hostel_id INTO v_hostel FROM public.hostel_reviews WHERE id = _review_id AND status = 'approved';
  IF v_hostel IS NULL THEN RAISE EXCEPTION 'Review not found'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.hostels WHERE id = v_hostel AND landlord_id = auth.uid()) THEN
    RAISE EXCEPTION 'Only the landlord of this house can reply';
  END IF;
  PERFORM set_config('app.review_admin_op', '1', true);
  UPDATE public.hostel_reviews
     SET landlord_reply = v_text,
         landlord_replied_at = CASE WHEN v_text IS NULL THEN NULL ELSE now() END
   WHERE id = _review_id;
END $$;
REVOKE ALL ON FUNCTION public.landlord_reply_to_review(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.landlord_reply_to_review(uuid, text) TO authenticated;

-- Star averages on cards and for visitors count approved reviews only.
CREATE OR REPLACE VIEW public.hostel_reviews_ratings AS
  SELECT id, hostel_id, rating, cleanliness, water, security, wifi, created_at
    FROM public.hostel_reviews
   WHERE status = 'approved';
