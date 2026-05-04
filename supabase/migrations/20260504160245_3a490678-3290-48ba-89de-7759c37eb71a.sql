
REVOKE EXECUTE ON FUNCTION public.sync_hostels_public() FROM anon, authenticated, public;
REVOKE EXECUTE ON FUNCTION public.sync_roommate_profile_card() FROM anon, authenticated, public;
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM anon, authenticated, public;
REVOKE EXECUTE ON FUNCTION public.touch_updated_at() FROM anon, authenticated, public;
