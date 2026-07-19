import { useState } from "react";
import { Link } from "react-router-dom";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Lock, Smartphone, ChevronLeft, ChevronRight, Sparkles } from "lucide-react";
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
 * Card shown to free users / guests. Displays ALL property photos in a simple
 * carousel — every other listing detail (title, rent, location, amenities,
 * contact) is hidden behind an upgrade paywall enforced on the backend.
 */
export const TeaserCard = ({ h }: { h: TeaserHostel }) => {
  const { user } = useAuth();
  const { refresh } = usePremium();
  const [open, setOpen] = useState(false);
  const [idx, setIdx] = useState(0);
  const navigate = useNavigate();

  const photos = h.photos ?? [];
  const total = photos.length;
  const prev = () => setIdx((i) => (i - 1 + total) % total);
  const next = () => setIdx((i) => (i + 1) % total);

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
          {photos[idx] ? (
            <HostelPhoto
              src={photos[idx]}
              alt={`Hostel preview ${idx + 1} of ${total}`}
              loading="lazy"
              className="h-full w-full object-cover transition-base group-hover:scale-105"
            />
          ) : (
            <div className="flex h-full items-center justify-center bg-gradient-soft text-muted-foreground">
              No photo
            </div>
          )}
          {total > 1 && (
            <>
              <button
                type="button"
                aria-label="Previous photo"
                onClick={(e) => { e.stopPropagation(); prev(); }}
                className="absolute left-2 top-1/2 -translate-y-1/2 rounded-full bg-black/50 p-1.5 text-white opacity-0 transition-opacity group-hover:opacity-100"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                aria-label="Next photo"
                onClick={(e) => { e.stopPropagation(); next(); }}
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full bg-black/50 p-1.5 text-white opacity-0 transition-opacity group-hover:opacity-100"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
              <div className="absolute bottom-2 left-1/2 flex -translate-x-1/2 gap-1">
                {photos.map((_, i) => (
                  <span
                    key={i}
                    className={`h-1.5 rounded-full transition-all ${i === idx ? "w-4 bg-white" : "w-1.5 bg-white/60"}`}
                  />
                ))}
              </div>
              <div className="absolute right-2 top-2 rounded-full bg-black/60 px-2 py-0.5 text-[10px] font-medium text-white">
                {idx + 1}/{total}
              </div>
            </>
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
