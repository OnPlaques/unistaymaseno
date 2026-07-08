import { supabase } from "@/integrations/supabase/client";
import { PaymentModal } from "@/components/PaymentModal";
import { STUDENT_PREMIUM_PRICE } from "@/lib/payments";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmitted?: () => void;
}

export const PremiumUpgradeModal = ({ open, onOpenChange, onSubmitted }: Props) => (
  <PaymentModal
    open={open}
    onOpenChange={onOpenChange}
    title="Upgrade to UniStay+ Premium"
    amount={STUDENT_PREMIUM_PRICE}
    description={`Unlock full listings, unlimited roommate matches and premium features for 30 days.`}
    onSubmit={async (code) => {
      const { error } = await (supabase as any).rpc("submit_student_premium_payment", {
        _transaction_code: code,
      });
      if (error) throw error;
      onSubmitted?.();
    }}
  />
);
