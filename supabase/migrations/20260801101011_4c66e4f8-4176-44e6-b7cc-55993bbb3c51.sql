DROP POLICY IF EXISTS "hostel-media signed-in read photos and videos" ON storage.objects;

CREATE POLICY "hostel-media read approved listing media"
ON storage.objects FOR SELECT TO authenticated
USING (
  bucket_id = 'hostel-media'
  AND (storage.foldername(name))[2] = ANY (ARRAY['photos','videos'])
  AND (
    (auth.uid())::text = (storage.foldername(name))[1]
    OR public.has_role(auth.uid(), 'admin'::public.app_role)
    OR EXISTS (
      SELECT 1
      FROM public.hostel_media hm
      JOIN public.hostels h ON h.id = hm.hostel_id
      WHERE h.approval_status = 'approved'::public.approval_status
        AND hm.url LIKE '%' || name
    )
  )
);