-- Count house page views (one per visitor per house per day) so the admin can see the most viewed houses.
CREATE TABLE IF NOT EXISTS public.hostel_views (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  hostel_id uuid NOT NULL REFERENCES public.hostels(id) ON DELETE CASCADE,
  visitor text NOT NULL,
  viewed_on date NOT NULL DEFAULT ((now() AT TIME ZONE 'Africa/Nairobi')::date),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (hostel_id, visitor, viewed_on)
);
CREATE INDEX IF NOT EXISTS hostel_views_hostel_created_idx ON public.hostel_views (hostel_id, created_at);
ALTER TABLE public.hostel_views ENABLE ROW LEVEL SECURITY;

-- Only admins can read. Nobody writes directly: views are recorded through the function below.
DROP POLICY IF EXISTS "Admins read hostel views" ON public.hostel_views;
CREATE POLICY "Admins read hostel views" ON public.hostel_views FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::app_role));

CREATE OR REPLACE FUNCTION public.record_hostel_view(_hostel_id uuid, _visitor text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF _visitor IS NULL OR length(_visitor) < 8 OR length(_visitor) > 64 THEN RETURN; END IF;
  -- The landlord and admins looking at a house do not count as views.
  IF EXISTS (SELECT 1 FROM public.hostels h WHERE h.id = _hostel_id AND h.landlord_id = auth.uid()) THEN RETURN; END IF;
  IF auth.uid() IS NOT NULL AND public.has_role(auth.uid(), 'admin'::app_role) THEN RETURN; END IF;
  INSERT INTO public.hostel_views (hostel_id, visitor)
  SELECT _hostel_id, _visitor
   WHERE EXISTS (SELECT 1 FROM public.hostels h WHERE h.id = _hostel_id AND h.approval_status = 'approved')
  ON CONFLICT DO NOTHING;
END $$;
REVOKE ALL ON FUNCTION public.record_hostel_view(uuid, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.record_hostel_view(uuid, text) TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.admin_most_viewed(_days integer DEFAULT 30)
RETURNS TABLE (hostel_id uuid, title text, views bigint, visitors bigint)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin'::app_role) THEN RAISE EXCEPTION 'Admins only'; END IF;
  RETURN QUERY
  SELECT v.hostel_id, h.title, count(*)::bigint, count(DISTINCT v.visitor)::bigint
    FROM public.hostel_views v JOIN public.hostels h ON h.id = v.hostel_id
   WHERE v.created_at >= now() - make_interval(days => GREATEST(1, LEAST(_days, 365)))
   GROUP BY v.hostel_id, h.title
   ORDER BY 3 DESC, 4 DESC
   LIMIT 10;
END $$;
REVOKE ALL ON FUNCTION public.admin_most_viewed(integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_most_viewed(integer) TO authenticated;
