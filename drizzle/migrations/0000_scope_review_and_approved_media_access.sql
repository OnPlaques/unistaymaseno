ALTER POLICY "Reviews viewable by authenticated users"
ON public.hostel_reviews
TO authenticated
USING (
  (SELECT auth.uid()) IS NOT NULL
  AND (
    user_id = (SELECT auth.uid())
    OR public.has_role((SELECT auth.uid()), 'admin'::public.app_role)
    OR EXISTS (
      SELECT 1 FROM public.hostels_teaser h
      WHERE h.id = hostel_reviews.hostel_id
        AND h.approval_status = 'approved'::public.approval_status
    )
  )
);

CREATE OR REPLACE FUNCTION public.can_read_approved_hostel_media(_object_name text, _viewer_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $function$
  SELECT
    _viewer_id IS NOT NULL
    AND _viewer_id = (SELECT auth.uid())
    AND split_part(_object_name, '/', 2) IN ('photos', 'videos')
    AND EXISTS (
      SELECT 1 FROM public.profiles viewer
      WHERE viewer.id = _viewer_id AND NOT viewer.banned
    )
    AND EXISTS (
      SELECT 1 FROM public.hostels h
      WHERE h.approval_status = 'approved'::public.approval_status
        AND h.landlord_id::text = split_part(_object_name, '/', 1)
        AND (
          EXISTS (
            SELECT 1 FROM unnest(h.photos) AS photo(reference)
            WHERE photo.reference = _object_name
               OR photo.reference = 'hostel-media/' || _object_name
               OR split_part(split_part(photo.reference, '/object/public/hostel-media/', 2), '?', 1) = _object_name
               OR split_part(split_part(photo.reference, '/object/sign/hostel-media/', 2), '?', 1) = _object_name
          )
          OR EXISTS (
            SELECT 1 FROM public.hostel_media hm
            WHERE hm.hostel_id = h.id
              AND hm.landlord_id = h.landlord_id
              AND hm.media_type IN ('photo', 'video')
              AND (
                hm.url = _object_name
                OR hm.url = 'hostel-media/' || _object_name
                OR split_part(split_part(hm.url, '/object/public/hostel-media/', 2), '?', 1) = _object_name
                OR split_part(split_part(hm.url, '/object/sign/hostel-media/', 2), '?', 1) = _object_name
              )
          )
        )
    );
$function$;
REVOKE ALL ON FUNCTION public.can_read_approved_hostel_media(text, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_read_approved_hostel_media(text, uuid) TO authenticated, service_role;

ALTER POLICY "hostel-media read approved listing media"
ON storage.objects
TO authenticated
USING (
  bucket_id = 'hostel-media'
  AND (SELECT auth.uid()) IS NOT NULL
  AND public.can_read_approved_hostel_media(name, (SELECT auth.uid()))
);