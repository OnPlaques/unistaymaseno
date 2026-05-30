
-- 1. Make hostel-media bucket private (admin/landlord use signed URLs)
UPDATE storage.buckets SET public = false WHERE id = 'hostel-media';

-- Drop any broad public select policies for hostel-media bucket
DO $$
DECLARE
  pol record;
BEGIN
  FOR pol IN
    SELECT policyname FROM pg_policies
    WHERE schemaname = 'storage' AND tablename = 'objects'
      AND qual LIKE '%hostel-media%'
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON storage.objects', pol.policyname);
  END LOOP;
END $$;

CREATE POLICY "hostel-media landlord read own"
ON storage.objects FOR SELECT TO authenticated
USING (
  bucket_id = 'hostel-media'
  AND (auth.uid()::text = (storage.foldername(name))[1] OR has_role(auth.uid(), 'admin'::app_role))
);

CREATE POLICY "hostel-media landlord write own"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (
  bucket_id = 'hostel-media'
  AND auth.uid()::text = (storage.foldername(name))[1]
);

CREATE POLICY "hostel-media landlord update own"
ON storage.objects FOR UPDATE TO authenticated
USING (
  bucket_id = 'hostel-media'
  AND (auth.uid()::text = (storage.foldername(name))[1] OR has_role(auth.uid(), 'admin'::app_role))
);

CREATE POLICY "hostel-media landlord delete own"
ON storage.objects FOR DELETE TO authenticated
USING (
  bucket_id = 'hostel-media'
  AND (auth.uid()::text = (storage.foldername(name))[1] OR has_role(auth.uid(), 'admin'::app_role))
);

-- 2. Tighten hostel_media table: remove public/approved read, restrict to landlord+admin
DROP POLICY IF EXISTS "Public views media of approved hostels" ON public.hostel_media;

CREATE POLICY "Landlord or admin views hostel media"
ON public.hostel_media FOR SELECT TO authenticated
USING (landlord_id = auth.uid() OR has_role(auth.uid(), 'admin'::app_role));

-- 3. Revoke EXECUTE on auth-required SECURITY DEFINER functions from anon
REVOKE EXECUTE ON FUNCTION public.get_hostel_landlord_phone(uuid) FROM anon, public;
REVOKE EXECUTE ON FUNCTION public.get_roommate_phone(uuid) FROM anon, public;
REVOKE EXECUTE ON FUNCTION public.get_roommate_whatsapp(uuid) FROM anon, public;
REVOKE EXECUTE ON FUNCTION public.upsert_roommate_matches(uuid) FROM anon, public;
REVOKE EXECUTE ON FUNCTION public.confirm_booking(uuid) FROM anon, public;

GRANT EXECUTE ON FUNCTION public.get_hostel_landlord_phone(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_roommate_phone(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_roommate_whatsapp(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.upsert_roommate_matches(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.confirm_booking(uuid) TO authenticated;
