ALTER TABLE public.hostels ADD COLUMN IF NOT EXISTS is_full boolean NOT NULL DEFAULT false;
ALTER TABLE public.hostels_public ADD COLUMN IF NOT EXISTS is_full boolean NOT NULL DEFAULT false;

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
    verified, is_full, created_at, updated_at
  ) VALUES (
    NEW.id, NEW.landlord_id, NEW.title, NEW.description, NEW.campus, NEW.location_text,
    NEW.latitude, NEW.longitude, NEW.rent, NEW.deposit, NEW.billing_period, NEW.amenities,
    NEW.photos, NEW.status, NEW.approval_status, NEW.verified, NEW.is_full,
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
    updated_at = EXCLUDED.updated_at;

  RETURN NEW;
END;
$function$;

UPDATE public.hostels_public hp
SET is_full = h.is_full
FROM public.hostels h
WHERE hp.id = h.id;