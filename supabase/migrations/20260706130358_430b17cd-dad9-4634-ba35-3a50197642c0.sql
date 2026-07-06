
-- Add room categorization + occupancy + services to hostels
ALTER TABLE public.hostels
  ADD COLUMN IF NOT EXISTS room_type text,
  ADD COLUMN IF NOT EXISTS available_rooms integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS people_per_room integer NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS services text[] NOT NULL DEFAULT '{}'::text[];

ALTER TABLE public.hostels
  ADD CONSTRAINT hostels_room_type_check
  CHECK (room_type IS NULL OR room_type IN ('single_room','bedsitter','one_bedroom','two_bedroom'));

-- Mirror onto public denormalized table
ALTER TABLE public.hostels_public
  ADD COLUMN IF NOT EXISTS room_type text,
  ADD COLUMN IF NOT EXISTS available_rooms integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS people_per_room integer NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS services text[] NOT NULL DEFAULT '{}'::text[];

-- Backfill public from source
UPDATE public.hostels_public hp
SET room_type = h.room_type,
    available_rooms = h.available_rooms,
    people_per_room = h.people_per_room,
    services = h.services
FROM public.hostels h
WHERE hp.id = h.id;

-- Update sync function to keep new columns in sync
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
    created_at, updated_at
  ) VALUES (
    NEW.id, NEW.landlord_id, NEW.title, NEW.description, NEW.campus, NEW.location_text,
    NEW.latitude, NEW.longitude, NEW.rent, NEW.deposit, NEW.billing_period, NEW.amenities,
    NEW.photos, NEW.status, NEW.approval_status, NEW.verified, NEW.is_full,
    NEW.room_type, NEW.available_rooms, NEW.people_per_room, NEW.services,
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
    is_full = EXCLUDED.is_full,
    room_type = EXCLUDED.room_type,
    available_rooms = EXCLUDED.available_rooms,
    people_per_room = EXCLUDED.people_per_room,
    services = EXCLUDED.services,
    updated_at = EXCLUDED.updated_at;

  RETURN NEW;
END;
$function$;

-- Allow admins to insert hostels manually (any landlord_id)
DROP POLICY IF EXISTS "Admins create hostels" ON public.hostels;
CREATE POLICY "Admins create hostels"
ON public.hostels
FOR INSERT
TO authenticated
WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));
