DROP POLICY IF EXISTS "hostel-media public read photos and videos" ON storage.objects;

CREATE POLICY "hostel-media signed-in read photos and videos"
ON storage.objects FOR SELECT TO authenticated
USING (
  bucket_id = 'hostel-media'
  AND (storage.foldername(name))[2] IN ('photos','videos')
);