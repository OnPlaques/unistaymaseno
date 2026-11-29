import { useDelayedFlag } from "@/hooks/useDelayedFlag";
import { PageSkeleton } from "@/components/PageSkeleton";

/**
 * Suspense / loading fallback. For the first ~300ms it renders an empty block that already holds
 * the page's space (no flash, no jump); only if loading is slow does the skeleton fade in.
 */
export const DelayedFallback = ({ variant = "cards", delay = 300 }: { variant?: "cards" | "dashboard"; delay?: number }) => {
  const show = useDelayedFlag(true, delay);
  return (
    <div style={{ minHeight: "60vh" }}>
      {show && <div className="animate-in fade-in-0 duration-200"><PageSkeleton variant={variant} /></div>}
    </div>
  );
};
