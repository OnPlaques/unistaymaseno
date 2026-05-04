
-- 1. Enforce reviews can only be created for approved hostels
CREATE OR REPLACE FUNCTION public.enforce_review_on_approved_hostel()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_status approval_status;
BEGIN
  SELECT approval_status INTO v_status FROM public.hostels WHERE id = NEW.hostel_id;
  IF v_status IS NULL THEN
    RAISE EXCEPTION 'Hostel does not exist';
  END IF;
  IF v_status <> 'approved'::approval_status THEN
    RAISE EXCEPTION 'Reviews can only be added for approved hostels';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS enforce_review_on_approved_hostel_trg ON public.hostel_reviews;
CREATE TRIGGER enforce_review_on_approved_hostel_trg
BEFORE INSERT OR UPDATE ON public.hostel_reviews
FOR EACH ROW EXECUTE FUNCTION public.enforce_review_on_approved_hostel();

-- Add FK to hostels for referential integrity (cascade delete with hostel)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'hostel_reviews_hostel_id_fkey'
  ) THEN
    ALTER TABLE public.hostel_reviews
      ADD CONSTRAINT hostel_reviews_hostel_id_fkey
      FOREIGN KEY (hostel_id) REFERENCES public.hostels(id) ON DELETE CASCADE;
  END IF;
END$$;

-- Tighten INSERT policy to require auth + approved hostel check is via trigger
DROP POLICY IF EXISTS "Authenticated users create reviews" ON public.hostel_reviews;
CREATE POLICY "Authenticated users create reviews"
ON public.hostel_reviews
FOR INSERT
TO authenticated
WITH CHECK (
  auth.uid() = user_id
  AND EXISTS (
    SELECT 1 FROM public.hostels h
    WHERE h.id = hostel_id AND h.approval_status = 'approved'::approval_status
  )
);

-- 2. Remove fraud_flags from public browsing surface
-- Update sync function to skip fraud_flags
CREATE OR REPLACE FUNCTION public.sync_hostels_public()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    DELETE FROM public.hostels_public WHERE id = OLD.id;
    RETURN OLD;
  END IF;

  INSERT INTO public.hostels_public (
    id, landlord_id, title, description, campus, location_text, latitude, longitude,
    rent, deposit, billing_period, amenities, photos, status, approval_status,
    verified, created_at, updated_at
  ) VALUES (
    NEW.id, NEW.landlord_id, NEW.title, NEW.description, NEW.campus, NEW.location_text,
    NEW.latitude, NEW.longitude, NEW.rent, NEW.deposit, NEW.billing_period, NEW.amenities,
    NEW.photos, NEW.status, NEW.approval_status, NEW.verified,
    NEW.created_at, NEW.updated_at
  )
  ON CONFLICT (id) DO UPDATE SET
    landlord_id = EXCLUDED.landlord_id,
    title = EXCLUDED.title,
    description = EXCLUDED.description,
    campus = EXCLUDED.campus,
    location_text = EXCLUDED.location_text,
    latitude = EXCLUDED.latitude,
    longitude = EXCLUDED.longitude,
    rent = EXCLUDED.rent,
    deposit = EXCLUDED.deposit,
    billing_period = EXCLUDED.billing_period,
    amenities = EXCLUDED.amenities,
    photos = EXCLUDED.photos,
    status = EXCLUDED.status,
    approval_status = EXCLUDED.approval_status,
    verified = EXCLUDED.verified,
    updated_at = EXCLUDED.updated_at;

  RETURN NEW;
END;
$$;

-- Drop the column from public mirror
ALTER TABLE public.hostels_public DROP COLUMN IF EXISTS fraud_flags;

-- 3. Lock down hostel-photos bucket and add safe read policies
UPDATE storage.buckets SET public = false WHERE id = 'hostel-photos';

-- Drop any existing object policies on hostel-photos
DO $$
DECLARE pol record;
BEGIN
  FOR pol IN
    SELECT policyname FROM pg_policies
    WHERE schemaname = 'storage' AND tablename = 'objects'
      AND policyname IN (
        'hostel-photos public read',
        'hostel-photos approved read',
        'hostel-photos owner read',
        'hostel-photos owner write',
        'hostel-photos owner update',
        'hostel-photos owner delete',
        'hostel-photos admin all'
      )
  LOOP
    EXECUTE format('DROP POLICY %I ON storage.objects', pol.policyname);
  END LOOP;
END$$;

-- Authenticated users can read a photo if its parent hostel is approved
CREATE POLICY "hostel-photos approved read"
ON storage.objects
FOR SELECT
TO authenticated
USING (
  bucket_id = 'hostel-photos'
  AND EXISTS (
    SELECT 1 FROM public.hostels h
    WHERE h.approval_status = 'approved'::approval_status
      AND (storage.foldername(name))[1] = h.id::text
  )
);

-- Owning landlord can read their own photos regardless of approval
CREATE POLICY "hostel-photos owner read"
ON storage.objects
FOR SELECT
TO authenticated
USING (
  bucket_id = 'hostel-photos'
  AND EXISTS (
    SELECT 1 FROM public.hostels h
    WHERE h.landlord_id = auth.uid()
      AND (storage.foldername(name))[1] = h.id::text
  )
);

-- Owning landlord can upload/update/delete their photos (folder = hostel id)
CREATE POLICY "hostel-photos owner write"
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'hostel-photos'
  AND EXISTS (
    SELECT 1 FROM public.hostels h
    WHERE h.landlord_id = auth.uid()
      AND (storage.foldername(name))[1] = h.id::text
  )
);

CREATE POLICY "hostel-photos owner update"
ON storage.objects
FOR UPDATE
TO authenticated
USING (
  bucket_id = 'hostel-photos'
  AND EXISTS (
    SELECT 1 FROM public.hostels h
    WHERE h.landlord_id = auth.uid()
      AND (storage.foldername(name))[1] = h.id::text
  )
);

CREATE POLICY "hostel-photos owner delete"
ON storage.objects
FOR DELETE
TO authenticated
USING (
  bucket_id = 'hostel-photos'
  AND EXISTS (
    SELECT 1 FROM public.hostels h
    WHERE h.landlord_id = auth.uid()
      AND (storage.foldername(name))[1] = h.id::text
  )
);

-- Admins full access
CREATE POLICY "hostel-photos admin all"
ON storage.objects
FOR ALL
TO authenticated
USING (bucket_id = 'hostel-photos' AND public.has_role(auth.uid(), 'admin'::app_role))
WITH CHECK (bucket_id = 'hostel-photos' AND public.has_role(auth.uid(), 'admin'::app_role));

-- Resync the public mirror
DELETE FROM public.hostels_public;
INSERT INTO public.hostels_public (
  id, landlord_id, title, description, campus, location_text, latitude, longitude,
  rent, deposit, billing_period, amenities, photos, status, approval_status,
  verified, created_at, updated_at
)
SELECT id, landlord_id, title, description, campus, location_text, latitude, longitude,
  rent, deposit, billing_period, amenities, photos, status, approval_status,
  verified, created_at, updated_at
FROM public.hostels;
