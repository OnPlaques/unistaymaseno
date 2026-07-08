import { supabase } from "@/integrations/supabase/client";
import { PaymentModal } from "@/components/PaymentModal";
import { LISTING_FEE_PRICE } from "@/lib/payments";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  hostelId: string;
  hostelTitle?: string;
  onSubmitted?: () => void;
}

export const ListingFeeModal = ({ open, onOpenChange, hostelId, hostelTitle, onSubmitted }: Props) => (
  <PaymentModal
    open={open}
    onOpenChange={onOpenChange}
    title={hostelTitle ? `Publish "${hostelTitle}"` : "Publish your listing"}
    amount={LISTING_FEE_PRICE}
    description="Pay the listing fee to publish. Your listing will go live for 30 days after admin verifies your payment."
    onSubmit={async (code) => {
      const { error } = await (supabase as any).rpc("submit_listing_fee_payment", {
        _hostel_id: hostelId,
        _transaction_code: code,
      });
      if (error) throw error;
      onSubmitted?.();
    }}
  />
);
