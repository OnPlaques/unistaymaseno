CREATE POLICY "hostel-media public read photos and videos"
ON storage.objects
FOR SELECT
TO anon, authenticated
USING (
  bucket_id = 'hostel-media'
  AND (
    (storage.foldername(name))[2] = 'photos'
    OR (storage.foldername(name))[2] = 'videos'
  )
);