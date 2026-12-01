import { useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Crown, Sparkles } from "lucide-react";
import { usePremium, FREE_MODE } from "@/hooks/usePremium";
import { useAuth } from "@/contexts/AuthContext";
import { PremiumUpgradeModal } from "@/components/PremiumUpgradeModal";
import { STUDENT_PREMIUM_PRICE } from "@/lib/payments";

/** Prompts a free student to upgrade. Hidden if user isn't a student or is already premium. */
export const PremiumBanner = ({ compact = false }: { compact?: boolean }) => {
  const { role } = useAuth();
  const { isPremium, loading, refresh, daysLeft } = usePremium();
  const [open, setOpen] = useState(false);

  if (FREE_MODE) return null;
  if (role !== "student") return null;
  if (loading) return null;

  if (isPremium) {
    return (
      <Card className="mb-4 flex flex-wrap items-center justify-between gap-3 border-0 bg-gradient-primary p-4 text-primary-foreground shadow-glow">
        <div className="flex items-center gap-3">
          <Crown className="h-5 w-5" />
          <div>
            <div className="text-sm font-bold">UniStay+ Premium active</div>
            <div className="text-xs opacity-90">{daysLeft} {daysLeft === 1 ? "day" : "days"} left · full access unlocked</div>
          </div>
        </div>
      </Card>
    );
  }

  return (
    <>
      <Card className={`mb-4 flex flex-wrap items-center justify-between gap-3 border-0 bg-gradient-primary text-primary-foreground shadow-glow ${compact ? "p-3" : "p-4"}`}>
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-white/20">
            <Sparkles className="h-5 w-5" />
          </div>
          <div>
            <div className="text-sm font-bold">Unlock UniStay+ Premium</div>
            <div className="text-xs opacity-90">See rent, full location, phone & WhatsApp for every listing. KES {STUDENT_PREMIUM_PRICE}/month.</div>
          </div>
        </div>
        <Button size="sm" variant="secondary" onClick={() => setOpen(true)}>
          Upgrade for KES {STUDENT_PREMIUM_PRICE}
        </Button>
      </Card>
      <PremiumUpgradeModal open={open} onOpenChange={setOpen} onSubmitted={refresh} />
    </>
  );
};
