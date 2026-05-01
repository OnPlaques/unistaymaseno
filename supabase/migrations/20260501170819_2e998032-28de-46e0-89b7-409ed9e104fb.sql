
-- Fix function search_path
CREATE OR REPLACE FUNCTION public.touch_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql SET search_path = public AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END; $$;

-- Revoke EXECUTE on SECURITY DEFINER functions from anon/authenticated
REVOKE EXECUTE ON FUNCTION public.has_role(uuid, app_role) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, app_role) TO authenticated;
-- Note: still callable by authenticated since RLS policies need it; the linter warning about authenticated is acceptable for a role check helper used in policies.

REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;

-- Drop broad public storage SELECT and replace with no-list policies (read by exact path only is implicit; we just remove broad listing)
DROP POLICY IF EXISTS "Hostel photos public read" ON storage.objects;
DROP POLICY IF EXISTS "Avatars public read" ON storage.objects;

-- Re-add narrower SELECT: still allows fetching individual objects by exact path via public URL
-- but prevents the list endpoint from returning everything by requiring an owner match OR a known prefix.
-- For truly public read of individual files, public buckets serve via the storage CDN regardless of RLS,
-- so we can omit a SELECT policy entirely for these public buckets.
