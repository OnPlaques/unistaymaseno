
DROP POLICY IF EXISTS "hostel-photos approved read" ON storage.objects;

CREATE POLICY "hostel-photos approved read"
ON storage.objects
FOR SELECT
TO anon, authenticated
USING (
  bucket_id = 'hostel-photos'
  AND EXISTS (
    SELECT 1 FROM public.hostels h
    WHERE h.approval_status = 'approved'::approval_status
      AND h.landlord_id::text = (storage.foldername(name))[1]
  )
);
