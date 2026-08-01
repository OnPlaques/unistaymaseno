-- 1. booking_mode on hostels + hostels_public
ALTER TABLE public.hostels
  ADD COLUMN IF NOT EXISTS booking_mode text NOT NULL DEFAULT 'direct';
ALTER TABLE public.hostels
  DROP CONSTRAINT IF EXISTS hostels_booking_mode_check;
ALTER TABLE public.hostels
  ADD CONSTRAINT hostels_booking_mode_check CHECK (booking_mode IN ('direct','contact_only'));

ALTER TABLE public.hostels_public
  ADD COLUMN IF NOT EXISTS booking_mode text NOT NULL DEFAULT 'direct';

-- 2. sync trigger includes booking_mode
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
    created_at, updated_at, listing_expires_at, listing_fee_paid, landlord_name, booking_mode
  ) VALUES (
    NEW.id, NEW.landlord_id, NEW.title, NEW.description, NEW.campus, NEW.location_text,
    NEW.latitude, NEW.longitude, NEW.rent, NEW.deposit, NEW.billing_period, NEW.amenities,
    NEW.photos, NEW.status, NEW.approval_status, NEW.verified, NEW.is_full,
    NEW.room_type, NEW.available_rooms, NEW.people_per_room, NEW.services,
    NEW.created_at, NEW.updated_at, NEW.listing_expires_at, NEW.listing_fee_paid,
    NEW.landlord_name, NEW.booking_mode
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
    landlord_name = EXCLUDED.landlord_name, booking_mode = EXCLUDED.booking_mode;
  RETURN NEW;
END;
$function$;

UPDATE public.hostels_public hp
  SET booking_mode = h.booking_mode
  FROM public.hostels h WHERE h.id = hp.id;

-- 3. Agent RLS policies on hostels
DROP POLICY IF EXISTS "Agents create hostels" ON public.hostels;
CREATE POLICY "Agents create hostels"
ON public.hostels FOR INSERT TO authenticated
WITH CHECK (auth.uid() = landlord_id AND public.has_role(auth.uid(), 'agent'::app_role));

DROP POLICY IF EXISTS "Agents read own hostels" ON public.hostels;
CREATE POLICY "Agents read own hostels"
ON public.hostels FOR SELECT TO authenticated
USING (auth.uid() = landlord_id AND public.has_role(auth.uid(), 'agent'::app_role));

DROP POLICY IF EXISTS "Agents update own hostels" ON public.hostels;
CREATE POLICY "Agents update own hostels"
ON public.hostels FOR UPDATE TO authenticated
USING (auth.uid() = landlord_id AND public.has_role(auth.uid(), 'agent'::app_role))
WITH CHECK (auth.uid() = landlord_id AND public.has_role(auth.uid(), 'agent'::app_role));

-- 4. Admin-only role assignment insert policy on user_roles
DROP POLICY IF EXISTS "Admins assign roles" ON public.user_roles;
CREATE POLICY "Admins assign roles"
ON public.user_roles FOR INSERT TO authenticated
WITH CHECK (public.has_role(auth.uid(), 'admin'::app_role));

-- 5. Admin-only user lookup by email
CREATE OR REPLACE FUNCTION public.admin_find_user_by_email(_email text)
RETURNS TABLE (id uuid, email text, full_name text, phone text, roles text[])
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(), 'admin'::app_role) THEN
    RAISE EXCEPTION 'Admins only';
  END IF;
  RETURN QUERY
  SELECT u.id,
         u.email::text,
         p.full_name,
         p.phone,
         COALESCE(ARRAY(SELECT ur.role::text FROM public.user_roles ur WHERE ur.user_id = u.id), ARRAY[]::text[])
  FROM auth.users u
  LEFT JOIN public.profiles p ON p.id = u.id
  WHERE lower(u.email) = lower(btrim(_email))
  LIMIT 1;
END;
$function$;

REVOKE ALL ON FUNCTION public.admin_find_user_by_email(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_find_user_by_email(text) TO authenticated;