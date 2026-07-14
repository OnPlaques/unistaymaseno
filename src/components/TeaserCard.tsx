import { useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Lock, Smartphone } from "lucide-react";
import { HostelPhoto } from "@/components/HostelPhoto";
import { PremiumUpgradeModal } from "@/components/PremiumUpgradeModal";
import { STUDENT_PREMIUM_PRICE } from "@/lib/payments";
import { usePremium } from "@/hooks/usePremium";
import { useAuth } from "@/contexts/AuthContext";
import { useNavigate } from "react-router-dom";

interface TeaserHostel {
  id: string;
  photos: string[] | null;
}

/**
 * Card shown to free users / guests. Displays ONLY the property photo — every
 * other listing detail (title, rent, location, amenities, contact) is hidden
 * behind an upgrade paywall enforced on the backend.
 */
export const TeaserCard = ({ h }: { h: TeaserHostel }) => {
  const { user } = useAuth();
  const { refresh } = usePremium();
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();

  const onUpgrade = () => {
    if (!user) {
      navigate("/auth");
      return;
    }
    setOpen(true);
  };

  return (
    <>
      <Card className="group overflow-hidden border-0 shadow-card transition-base hover:-translate-y-1 hover:shadow-glow">
        <div className="relative aspect-[4/3] overflow-hidden bg-muted">
          {h.photos?.[0] ? (
            <HostelPhoto
              src={h.photos[0]}
              alt="Hostel preview"
              loading="lazy"
              className="h-full w-full object-cover transition-base group-hover:scale-105"
            />
          ) : (
            <div className="flex h-full items-center justify-center bg-gradient-soft text-muted-foreground">
              No photo
            </div>
          )}
        </div>
        <div className="space-y-3 p-4">
          <div className="flex items-center gap-2 text-sm font-bold">
            <Lock className="h-4 w-4 text-primary" /> Unlock Full Property Details
          </div>
          <p className="text-xs text-muted-foreground">
            Subscribe to UniStay+ for KSh {STUDENT_PREMIUM_PRICE}/month to view all house
            details and contact landlords.
          </p>
          <Button onClick={onUpgrade} className="w-full bg-gradient-primary">
            <Smartphone className="mr-1.5 h-3.5 w-3.5" /> Subscribe with M-Pesa
          </Button>
        </div>
      </Card>
      <PremiumUpgradeModal open={open} onOpenChange={setOpen} onSubmitted={refresh} />
    </>
  );
};
