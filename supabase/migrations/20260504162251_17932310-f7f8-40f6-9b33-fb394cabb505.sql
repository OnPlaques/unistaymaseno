
DROP POLICY IF EXISTS "hostel-photos approved read" ON storage.objects;
DROP POLICY IF EXISTS "hostel-photos owner read" ON storage.objects;
DROP POLICY IF EXISTS "hostel-photos owner write" ON storage.objects;
DROP POLICY IF EXISTS "hostel-photos owner update" ON storage.objects;
DROP POLICY IF EXISTS "hostel-photos owner delete" ON storage.objects;

-- Authenticated users can read a photo when the folder owner (landlord) has any approved hostel referencing it
CREATE POLICY "hostel-photos approved read"
ON storage.objects
FOR SELECT
TO authenticated
USING (
  bucket_id = 'hostel-photos'
  AND EXISTS (
    SELECT 1 FROM public.hostels h
    WHERE h.approval_status = 'approved'::approval_status
      AND h.landlord_id::text = (storage.foldername(name))[1]
      AND ('hostel-photos/' || name) = ANY (
        SELECT regexp_replace(p, '^.*/object/public/', '') FROM unnest(h.photos) AS p
        UNION ALL SELECT regexp_replace(p, '^.*/object/sign/', '') FROM unnest(h.photos) AS p
        UNION ALL SELECT 'hostel-photos/' || name
      )
  )
);

-- Owning landlord (folder owner) can manage their own files
CREATE POLICY "hostel-photos owner read"
ON storage.objects
FOR SELECT
TO authenticated
USING (
  bucket_id = 'hostel-photos'
  AND auth.uid()::text = (storage.foldername(name))[1]
);

CREATE POLICY "hostel-photos owner write"
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'hostel-photos'
  AND auth.uid()::text = (storage.foldername(name))[1]
);

CREATE POLICY "hostel-photos owner update"
ON storage.objects
FOR UPDATE
TO authenticated
USING (
  bucket_id = 'hostel-photos'
  AND auth.uid()::text = (storage.foldername(name))[1]
);

CREATE POLICY "hostel-photos owner delete"
ON storage.objects
FOR DELETE
TO authenticated
USING (
  bucket_id = 'hostel-photos'
  AND auth.uid()::text = (storage.foldername(name))[1]
);
