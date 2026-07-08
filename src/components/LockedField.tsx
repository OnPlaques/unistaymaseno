import { ReactNode, useState } from "react";
import { Lock } from "lucide-react";
import { PremiumUpgradeModal } from "@/components/PremiumUpgradeModal";
import { STUDENT_PREMIUM_PRICE } from "@/lib/payments";
import { usePremium } from "@/hooks/usePremium";

/**
 * Renders `children` when the student is premium, otherwise shows a blurred
 * overlay with a lock and upgrade prompt.
 */
export const LockedField = ({
  children,
  label = "Upgrade to UniStay+ to unlock",
  className = "",
  block = false,
}: {
  children: ReactNode;
  label?: string;
  className?: string;
  block?: boolean;
}) => {
  const { isPremium, refresh } = usePremium();
  const [open, setOpen] = useState(false);

  if (isPremium) return <>{children}</>;

  return (
    <>
      <button
        type="button"
        onClick={(e) => { e.preventDefault(); e.stopPropagation(); setOpen(true); }}
        className={`group relative inline-flex ${block ? "w-full" : ""} items-center justify-center overflow-hidden rounded-lg border border-dashed border-primary/40 bg-primary/5 px-3 py-2 text-left ${className}`}
      >
        <span className="pointer-events-none select-none blur-sm">{children}</span>
        <span className="absolute inset-0 flex items-center justify-center gap-1.5 rounded-lg bg-background/60 px-2 text-[11px] font-semibold text-primary backdrop-blur-sm">
          <Lock className="h-3.5 w-3.5" /> {label} — KES {STUDENT_PREMIUM_PRICE}/month
        </span>
      </button>
      <PremiumUpgradeModal open={open} onOpenChange={setOpen} onSubmitted={refresh} />
    </>
  );
};
