
-- ============================================================
-- 1) Fix SECURITY DEFINER view (hostels_teaser)
--    Replace with a proper base table synced from hostels,
--    with public read for approved rows and only teaser columns.
-- ============================================================
DROP VIEW IF EXISTS public.hostels_teaser;

CREATE TABLE public.hostels_teaser (
  id uuid PRIMARY KEY,
  photos text[] NOT NULL DEFAULT '{}',
  campus public.campus NOT NULL,
  billing_period public.billing_period NOT NULL,
  rent numeric NOT NULL,
  approval_status public.approval_status NOT NULL,
  listing_expires_at timestamptz,
  is_full boolean NOT NULL DEFAULT false,
  status public.hostel_status NOT NULL DEFAULT 'available'::public.hostel_status,
  created_at timestamptz NOT NULL DEFAULT now(),
  room_type text
);

GRANT SELECT ON public.hostels_teaser TO anon, authenticated;
GRANT ALL ON public.hostels_teaser TO service_role;

ALTER TABLE public.hostels_teaser ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Approved teaser is publicly readable"
  ON public.hostels_teaser FOR SELECT
  TO anon, authenticated
  USING (approval_status = 'approved'::public.approval_status);

-- Seed with existing approved hostels
INSERT INTO public.hostels_teaser (id, photos, campus, billing_period, rent, approval_status, listing_expires_at, is_full, status, created_at, room_type)
SELECT id, photos, campus, billing_period, rent, approval_status, listing_expires_at, is_full, status, created_at, room_type
FROM public.hostels;

-- Trigger to keep hostels_teaser in sync
CREATE OR REPLACE FUNCTION public.sync_hostels_teaser()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    DELETE FROM public.hostels_teaser WHERE id = OLD.id;
    RETURN OLD;
  END IF;
  INSERT INTO public.hostels_teaser (id, photos, campus, billing_period, rent, approval_status, listing_expires_at, is_full, status, created_at, room_type)
  VALUES (NEW.id, NEW.photos, NEW.campus, NEW.billing_period, NEW.rent, NEW.approval_status, NEW.listing_expires_at, NEW.is_full, NEW.status, NEW.created_at, NEW.room_type)
  ON CONFLICT (id) DO UPDATE SET
    photos = EXCLUDED.photos,
    campus = EXCLUDED.campus,
    billing_period = EXCLUDED.billing_period,
    rent = EXCLUDED.rent,
    approval_status = EXCLUDED.approval_status,
    listing_expires_at = EXCLUDED.listing_expires_at,
    is_full = EXCLUDED.is_full,
    status = EXCLUDED.status,
    room_type = EXCLUDED.room_type;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_sync_hostels_teaser ON public.hostels;
CREATE TRIGGER trg_sync_hostels_teaser
  AFTER INSERT OR UPDATE OR DELETE ON public.hostels
  FOR EACH ROW EXECUTE FUNCTION public.sync_hostels_teaser();

-- ============================================================
-- 2) Premium paywall — close server-side bypass paths.
--    Existing SELECT RLS on hostels/hostels_public already gates
--    on premium, BUT two SECURITY DEFINER RPCs return sensitive
--    contact info without a premium check. Fix them.
-- ============================================================
CREATE OR REPLACE FUNCTION public.get_hostel_whatsapp(_hostel_id uuid)
RETURNS text
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE v_wa text; v_owner uuid;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;
  SELECT h.whatsapp, h.landlord_id INTO v_wa, v_owner
  FROM public.hostels h
  WHERE h.id = _hostel_id
    AND h.approval_status = 'approved'::approval_status;
  IF v_owner IS NULL THEN RETURN NULL; END IF;
  IF auth.uid() = v_owner
     OR public.has_role(auth.uid(), 'admin'::app_role)
     OR public.is_premium_student(auth.uid()) THEN
    RETURN v_wa;
  END IF;
  RETURN NULL;
END;
$$;

CREATE OR REPLACE FUNCTION public.get_hostel_landlord_phone(_hostel_id uuid)
RETURNS text
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE v_phone text; v_owner uuid;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;
  SELECT p.phone, h.landlord_id INTO v_phone, v_owner
  FROM public.hostels h
  JOIN public.profiles p ON p.id = h.landlord_id
  WHERE h.id = _hostel_id AND h.approval_status = 'approved'::approval_status;
  IF v_owner IS NULL THEN RETURN NULL; END IF;
  IF auth.uid() = v_owner
     OR public.has_role(auth.uid(), 'admin'::app_role)
     OR public.is_premium_student(auth.uid()) THEN
    RETURN v_phone;
  END IF;
  RETURN NULL;
END;
$$;

-- ============================================================
-- 3) Banned-user write block: add RESTRICTIVE policies on
--    every user-writable table that was missing one.
-- ============================================================
CREATE POLICY "block_banned_write"
  ON public.user_roles
  AS RESTRICTIVE
  FOR ALL
  TO authenticated
  USING (NOT public.is_banned(auth.uid()))
  WITH CHECK (NOT public.is_banned(auth.uid()));

CREATE POLICY "block_banned_write"
  ON public.landlord_verifications
  AS RESTRICTIVE
  FOR ALL
  TO authenticated
  USING (NOT public.is_banned(auth.uid()))
  WITH CHECK (NOT public.is_banned(auth.uid()));

-- ============================================================
-- 4) Role-escalation hardening on user_roles.
--    Add a RESTRICTIVE policy that blocks non-admins from ever
--    UPDATE-ing or DELETE-ing role rows, regardless of any
--    future permissive policy that might be added.
-- ============================================================
CREATE POLICY "Only admins mutate existing roles"
  ON public.user_roles
  AS RESTRICTIVE
  FOR UPDATE
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (public.has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Only admins delete roles"
  ON public.user_roles
  AS RESTRICTIVE
  FOR DELETE
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::app_role));
