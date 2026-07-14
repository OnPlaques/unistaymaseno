
-- 1) Add landlord_name to hostels + hostels_public
ALTER TABLE public.hostels ADD COLUMN IF NOT EXISTS landlord_name text;
ALTER TABLE public.hostels_public ADD COLUMN IF NOT EXISTS landlord_name text;

-- 2) Update sync trigger fn to include landlord_name
CREATE OR REPLACE FUNCTION public.sync_hostels_public()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF TG_OP = 'DELETE' THEN
    DELETE FROM public.hostels_public WHERE id = OLD.id;
    RETURN OLD;
  END IF;
  INSERT INTO public.hostels_public (
    id, landlord_id, title, description, campus, location_text, latitude, longitude,
    rent, deposit, billing_period, amenities, photos, status, approval_status,
    verified, is_full, room_type, available_rooms, people_per_room, services,
    created_at, updated_at, listing_expires_at, listing_fee_paid, landlord_name
  ) VALUES (
    NEW.id, NEW.landlord_id, NEW.title, NEW.description, NEW.campus, NEW.location_text,
    NEW.latitude, NEW.longitude, NEW.rent, NEW.deposit, NEW.billing_period, NEW.amenities,
    NEW.photos, NEW.status, NEW.approval_status, NEW.verified, NEW.is_full,
    NEW.room_type, NEW.available_rooms, NEW.people_per_room, NEW.services,
    NEW.created_at, NEW.updated_at, NEW.listing_expires_at, NEW.listing_fee_paid,
    NEW.landlord_name
  )
  ON CONFLICT (id) DO UPDATE SET
    landlord_id = EXCLUDED.landlord_id, title = EXCLUDED.title, description = EXCLUDED.description,
    campus = EXCLUDED.campus, location_text = EXCLUDED.location_text, latitude = EXCLUDED.latitude,
    longitude = EXCLUDED.longitude, rent = EXCLUDED.rent, deposit = EXCLUDED.deposit,
    billing_period = EXCLUDED.billing_period, amenities = EXCLUDED.amenities, photos = EXCLUDED.photos,
    status = EXCLUDED.status, approval_status = EXCLUDED.approval_status, verified = EXCLUDED.verified,
    is_full = EXCLUDED.is_full, room_type = EXCLUDED.room_type, available_rooms = EXCLUDED.available_rooms,
    people_per_room = EXCLUDED.people_per_room, services = EXCLUDED.services, updated_at = EXCLUDED.updated_at,
    listing_expires_at = EXCLUDED.listing_expires_at, listing_fee_paid = EXCLUDED.listing_fee_paid,
    landlord_name = EXCLUDED.landlord_name;
  RETURN NEW;
END;
$function$;

-- Backfill hostels_public.landlord_name from existing hostels rows
UPDATE public.hostels_public hp
SET landlord_name = h.landlord_name
FROM public.hostels h
WHERE hp.id = h.id;

-- 3) Lock down hostels_public: premium-only access. Drop old permissive policy.
DROP POLICY IF EXISTS "Anyone can view approved public hostels" ON public.hostels_public;

CREATE POLICY "Approved hostels_public premium read"
ON public.hostels_public
FOR SELECT
TO authenticated
USING (
  (auth.uid() = landlord_id)
  OR public.has_role(auth.uid(), 'admin'::app_role)
  OR (approval_status = 'approved'::approval_status AND public.is_premium_student(auth.uid()))
);

-- Revoke anon SELECT (belt & suspenders — RLS will already block)
REVOKE SELECT ON public.hostels_public FROM anon;

-- 4) Create a minimal public teaser view for free / guest browsing.
--    Contains only photos + filter columns; no title, description, location, rent-per-listing display metadata beyond what's needed for filtering.
CREATE OR REPLACE VIEW public.hostels_teaser
WITH (security_invoker = off) AS
SELECT
  id,
  photos,
  campus,
  billing_period,
  rent,
  approval_status,
  listing_expires_at,
  is_full,
  status,
  created_at,
  room_type
FROM public.hostels
WHERE approval_status = 'approved'::approval_status;

GRANT SELECT ON public.hostels_teaser TO anon, authenticated;
