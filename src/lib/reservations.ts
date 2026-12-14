/**
 * Client wrappers around the reservation-flow RPCs. All logic is enforced
 * server-side in Supabase functions (see supabase/migrations); these helpers
 * exist to keep component code short and typed.
 */
import { supabase } from "@/integrations/supabase/client";

export type ContactState = "none" | "contacted" | "spoke";

/** Recorded when the student taps Call or WhatsApp. Reserving stays locked until they also confirm they spoke. */
export const logLandlordContact = (hostelId: string, method: "call" | "whatsapp") =>
  (supabase as any).rpc("log_landlord_contact", { _hostel_id: hostelId, _method: method });

export const confirmSpokeWithLandlord = (hostelId: string) =>
  (supabase as any).rpc("confirm_spoke_with_landlord", { _hostel_id: hostelId });

export const getContactState = async (hostelId: string, studentId: string): Promise<ContactState> => {
  const { data } = await (supabase as any)
    .from("landlord_contacts").select("spoke_confirmed_at")
    .eq("hostel_id", hostelId).eq("student_id", studentId).maybeSingle();
  if (!data) return "none";
  return data.spoke_confirmed_at ? "spoke" : "contacted";
};

export const requestReservation = (hostelId: string, roomTypeId?: string | null) =>
  (supabase as any).rpc("request_reservation", { _hostel_id: hostelId, _room_type_id: roomTypeId ?? null });

export const cancelReservation = (bookingId: string, reason: string) =>
  (supabase as any).rpc("student_cancel_reservation", {
    _booking_id: bookingId,
    _reason: reason,
  });

export const landlordConfirmReservation = (bookingId: string) =>
  (supabase as any).rpc("landlord_confirm_reservation", { _booking_id: bookingId });

export const landlordDeclineReservation = (bookingId: string) =>
  (supabase as any).rpc("landlord_decline_reservation", { _booking_id: bookingId });

export const landlordMarkMovedIn = (bookingId: string) =>
  (supabase as any).rpc("landlord_mark_moved_in", { _booking_id: bookingId });

export const joinWaitingList = (hostelId: string) =>
  (supabase as any).rpc("join_waiting_list", { _hostel_id: hostelId });

export const leaveWaitingList = (hostelId: string) =>
  (supabase as any).rpc("leave_waiting_list", { _hostel_id: hostelId });

/** Human-readable countdown from now → target date. */
export const formatCountdown = (target: string | Date | null | undefined) => {
  if (!target) return null;
  const t = typeof target === "string" ? new Date(target) : target;
  const ms = t.getTime() - Date.now();
  if (ms <= 0) return "Expired";
  const h = Math.floor(ms / 3_600_000);
  const m = Math.floor((ms % 3_600_000) / 60_000);
  if (h >= 1) return `${h}h ${m}m left`;
  return `${m}m left`;
};
