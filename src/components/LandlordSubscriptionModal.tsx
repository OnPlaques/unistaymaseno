import { supabase } from "@/integrations/supabase/client";
import { PaymentModal } from "@/components/PaymentModal";
import { LANDLORD_SUBSCRIPTION_PRICE } from "@/lib/payments";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmitted?: () => void;
}

export const LandlordSubscriptionModal = ({ open, onOpenChange, onSubmitted }: Props) => (
  <PaymentModal
    open={open}
    onOpenChange={onOpenChange}
    title="Upgrade to UniStay Landlord Premium"
    amount={LANDLORD_SUBSCRIPTION_PRICE}
    description="Publish unlimited listings for 30 days. Your subscription activates as soon as admin verifies your M-Pesa payment."
    onSubmit={async (code) => {
      const { error } = await (supabase as any).rpc("submit_landlord_subscription_payment", {
        _transaction_code: code,
      });
      if (error) throw error;
      onSubmitted?.();
    }}
  />
);
