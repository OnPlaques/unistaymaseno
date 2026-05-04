CREATE OR REPLACE FUNCTION public.get_hostel_whatsapp(_hostel_id uuid)
RETURNS text
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_wa text;
BEGIN
  SELECT h.whatsapp INTO v_wa
  FROM public.hostels h
  WHERE h.id = _hostel_id
    AND h.approval_status = 'approved'::approval_status;
  RETURN v_wa;
END;
$$;

REVOKE ALL ON FUNCTION public.get_hostel_whatsapp(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_hostel_whatsapp(uuid) TO anon, authenticated;