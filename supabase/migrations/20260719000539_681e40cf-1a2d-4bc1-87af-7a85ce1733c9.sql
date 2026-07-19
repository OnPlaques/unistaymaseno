
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS free_preview_used boolean NOT NULL DEFAULT false;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS free_preview_hostel_id uuid REFERENCES public.hostels(id) ON DELETE SET NULL;

-- Helper: has this student already claimed this hostel as their free preview?
CREATE OR REPLACE FUNCTION public.has_free_preview(_user_id uuid, _hostel_id uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = _user_id
      AND free_preview_used = true
      AND free_preview_hostel_id = _hostel_id
  );
$$;

REVOKE ALL ON FUNCTION public.has_free_preview(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_free_preview(uuid, uuid) TO authenticated, service_role;

-- Atomic claim: sets the free preview to this hostel if not already used.
-- Idempotent: returns true if the user may view (either same hostel already
-- claimed, or just now claimed). Returns false if they already used their
-- preview on a DIFFERENT hostel.
CREATE OR REPLACE FUNCTION public.claim_free_preview(_hostel_id uuid)
RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE v_used boolean; v_hostel uuid;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  -- Only real approved hostels are claimable.
  IF NOT EXISTS (
    SELECT 1 FROM public.hostels
    WHERE id = _hostel_id AND approval_status = 'approved'::approval_status
  ) THEN
    RAISE EXCEPTION 'Hostel not available';
  END IF;

  SELECT free_preview_used, free_preview_hostel_id
    INTO v_used, v_hostel
  FROM public.profiles WHERE id = auth.uid() FOR UPDATE;

  IF v_used AND v_hostel IS DISTINCT FROM _hostel_id THEN
    RETURN false;
  END IF;

  IF NOT v_used OR v_hostel IS NULL THEN
    UPDATE public.profiles
      SET free_preview_used = true, free_preview_hostel_id = _hostel_id
      WHERE id = auth.uid();
  END IF;

  RETURN true;
END; $$;

REVOKE ALL ON FUNCTION public.claim_free_preview(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.claim_free_preview(uuid) TO authenticated;

-- Extend the full-row RLS on hostels to include the claimed free preview.
DROP POLICY IF EXISTS "Full hostel row for owner admin or premium" ON public.hostels;
CREATE POLICY "Full hostel row for owner admin premium or free preview"
ON public.hostels FOR SELECT
USING (
  auth.uid() = landlord_id
  OR has_role(auth.uid(), 'admin'::app_role)
  OR (approval_status = 'approved'::approval_status AND is_premium_student(auth.uid()))
  OR (approval_status = 'approved'::approval_status AND has_free_preview(auth.uid(), id))
);

-- Contact RPCs also honor the free preview claim.
CREATE OR REPLACE FUNCTION public.get_hostel_whatsapp(_hostel_id uuid)
RETURNS text LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public
AS $$
DECLARE v_wa text; v_owner uuid;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  SELECT h.whatsapp, h.landlord_id INTO v_wa, v_owner
  FROM public.hostels h
  WHERE h.id = _hostel_id AND h.approval_status = 'approved'::approval_status;
  IF v_owner IS NULL THEN RETURN NULL; END IF;
  IF auth.uid() = v_owner
     OR public.has_role(auth.uid(), 'admin'::app_role)
     OR public.is_premium_student(auth.uid())
     OR public.has_free_preview(auth.uid(), _hostel_id) THEN
    RETURN v_wa;
  END IF;
  RETURN NULL;
END; $$;

CREATE OR REPLACE FUNCTION public.get_hostel_landlord_phone(_hostel_id uuid)
RETURNS text LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public
AS $$
DECLARE v_phone text; v_owner uuid;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  SELECT p.phone, h.landlord_id INTO v_phone, v_owner
  FROM public.hostels h
  JOIN public.profiles p ON p.id = h.landlord_id
  WHERE h.id = _hostel_id AND h.approval_status = 'approved'::approval_status;
  IF v_owner IS NULL THEN RETURN NULL; END IF;
  IF auth.uid() = v_owner
     OR public.has_role(auth.uid(), 'admin'::app_role)
     OR public.is_premium_student(auth.uid())
     OR public.has_free_preview(auth.uid(), _hostel_id) THEN
    RETURN v_phone;
  END IF;
  RETURN NULL;
END; $$;
