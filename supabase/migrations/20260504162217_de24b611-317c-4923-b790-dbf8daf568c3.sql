
REVOKE EXECUTE ON FUNCTION public.enforce_review_on_approved_hostel() FROM anon, authenticated, public;
REVOKE EXECUTE ON FUNCTION public.sync_hostels_public() FROM anon, authenticated, public;
REVOKE EXECUTE ON FUNCTION public.sync_roommate_profile_card() FROM anon, authenticated, public;
