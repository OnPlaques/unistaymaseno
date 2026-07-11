-- Harden SECURITY DEFINER functions: revoke EXECUTE from anon on functions that require authentication.
-- Keep anon EXECUTE only on functions intended for public/unauthenticated use.

REVOKE EXECUTE ON FUNCTION public.notify_waiting_list_on_release(uuid) FROM anon, public;
REVOKE EXECUTE ON FUNCTION public.landlord_mark_moved_in(uuid) FROM anon, public;
REVOKE EXECUTE ON FUNCTION public.get_roommate_whatsapp(uuid) FROM anon, public;
REVOKE EXECUTE ON FUNCTION public.join_waiting_list(uuid) FROM anon, public;
REVOKE EXECUTE ON FUNCTION public.leave_waiting_list(uuid) FROM anon, public;
REVOKE EXECUTE ON FUNCTION public.admin_cancel_reservation(uuid, text) FROM anon, public;
REVOKE EXECUTE ON FUNCTION public.landlord_confirm_reservation(uuid) FROM anon, public;
REVOKE EXECUTE ON FUNCTION public.landlord_decline_reservation(uuid) FROM anon, public;
REVOKE EXECUTE ON FUNCTION public.landlord_decline_booking(uuid) FROM anon, public;
REVOKE EXECUTE ON FUNCTION public.landlord_end_booking(uuid) FROM anon, public;
REVOKE EXECUTE ON FUNCTION public.student_cancel_reservation(uuid, text) FROM anon, public;
REVOKE EXECUTE ON FUNCTION public.request_reservation(uuid) FROM anon, public;
REVOKE EXECUTE ON FUNCTION public.notify_booking_counterparty(uuid, text, text, text) FROM anon, public;
REVOKE EXECUTE ON FUNCTION public.confirm_booking(uuid) FROM anon, public;
REVOKE EXECUTE ON FUNCTION public.upsert_roommate_matches(uuid) FROM anon, public;
REVOKE EXECUTE ON FUNCTION public.submit_listing_fee_payment(uuid, text) FROM anon, public;
REVOKE EXECUTE ON FUNCTION public.submit_student_premium_payment(text) FROM anon, public;
REVOKE EXECUTE ON FUNCTION public.approve_payment_request(uuid) FROM anon, public;
REVOKE EXECUTE ON FUNCTION public.reject_payment_request(uuid, text) FROM anon, public;
REVOKE EXECUTE ON FUNCTION public.create_landlord_id_admin_alert(text, text) FROM anon, public;
REVOKE EXECUTE ON FUNCTION public.get_roommate_phone(uuid) FROM anon, public;
REVOKE EXECUTE ON FUNCTION public.expire_pending_reservations() FROM anon, public;
REVOKE EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) FROM anon, public;
REVOKE EXECUTE ON FUNCTION public.is_premium_student(uuid) FROM anon, public;

GRANT EXECUTE ON FUNCTION public.notify_waiting_list_on_release(uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.landlord_mark_moved_in(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_roommate_whatsapp(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.join_waiting_list(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.leave_waiting_list(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_cancel_reservation(uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.landlord_confirm_reservation(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.landlord_decline_reservation(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.landlord_decline_booking(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.landlord_end_booking(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.student_cancel_reservation(uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.request_reservation(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.notify_booking_counterparty(uuid, text, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.confirm_booking(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.upsert_roommate_matches(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.submit_listing_fee_payment(uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.submit_student_premium_payment(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.approve_payment_request(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.reject_payment_request(uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.create_landlord_id_admin_alert(text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_roommate_phone(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.expire_pending_reservations() TO service_role;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.is_premium_student(uuid) TO authenticated, service_role;

-- Intentionally leaves anon EXECUTE on public-read helpers:
--   get_hostel_whatsapp(uuid), get_hostel_landlord_phone(uuid)
-- These expose approved-hostel contact info to public visitors by design.