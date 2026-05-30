
-- Fix: prevent landlords from self-approving / self-verifying their hostels
DROP POLICY IF EXISTS "Landlord updates own hostel basics" ON public.hostels;
CREATE POLICY "Landlord updates own hostel basics"
ON public.hostels
FOR UPDATE
TO authenticated
USING (auth.uid() = landlord_id)
WITH CHECK (
  auth.uid() = landlord_id
  AND approval_status = (SELECT h.approval_status FROM public.hostels h WHERE h.id = hostels.id)
  AND verified        = (SELECT h.verified        FROM public.hostels h WHERE h.id = hostels.id)
  AND fraud_flags     = (SELECT h.fraud_flags     FROM public.hostels h WHERE h.id = hostels.id)
);

-- Defence in depth: explicitly deny direct client writes on roommate_profile_cards.
-- This table is a read-only projection synced via the SECURITY DEFINER trigger sync_roommate_profile_card().
REVOKE INSERT, UPDATE, DELETE ON public.roommate_profile_cards FROM anon, authenticated;
