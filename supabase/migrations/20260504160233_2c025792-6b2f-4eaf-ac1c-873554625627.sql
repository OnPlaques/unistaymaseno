
-- Drop the view
DROP VIEW IF EXISTS public.hostels_public;

-- Create a synced public table (no whatsapp column)
CREATE TABLE public.hostels_public (
  id uuid PRIMARY KEY,
  landlord_id uuid NOT NULL,
  title text NOT NULL,
  description text,
  campus campus NOT NULL,
  location_text text,
  latitude double precision,
  longitude double precision,
  rent numeric NOT NULL,
  deposit numeric,
  billing_period billing_period NOT NULL,
  amenities text[] NOT NULL DEFAULT '{}',
  photos text[] NOT NULL DEFAULT '{}',
  status hostel_status NOT NULL,
  approval_status approval_status NOT NULL,
  verified boolean NOT NULL,
  fraud_flags text[] NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL,
  updated_at timestamptz NOT NULL
);

ALTER TABLE public.hostels_public ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view approved public hostels"
ON public.hostels_public
FOR SELECT
TO anon, authenticated
USING (approval_status = 'approved'::approval_status);

-- Sync trigger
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
    verified, fraud_flags, created_at, updated_at
  ) VALUES (
    NEW.id, NEW.landlord_id, NEW.title, NEW.description, NEW.campus, NEW.location_text,
    NEW.latitude, NEW.longitude, NEW.rent, NEW.deposit, NEW.billing_period, NEW.amenities,
    NEW.photos, NEW.status, NEW.approval_status, NEW.verified, NEW.fraud_flags,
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
    fraud_flags = EXCLUDED.fraud_flags,
    updated_at = EXCLUDED.updated_at;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS sync_hostels_public_trigger ON public.hostels;
CREATE TRIGGER sync_hostels_public_trigger
AFTER INSERT OR UPDATE OR DELETE ON public.hostels
FOR EACH ROW EXECUTE FUNCTION public.sync_hostels_public();

-- Backfill
INSERT INTO public.hostels_public (
  id, landlord_id, title, description, campus, location_text, latitude, longitude,
  rent, deposit, billing_period, amenities, photos, status, approval_status,
  verified, fraud_flags, created_at, updated_at
)
SELECT id, landlord_id, title, description, campus, location_text, latitude, longitude,
  rent, deposit, billing_period, amenities, photos, status, approval_status,
  verified, fraud_flags, created_at, updated_at
FROM public.hostels
ON CONFLICT (id) DO NOTHING;
