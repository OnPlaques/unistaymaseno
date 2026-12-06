import { Skeleton } from "@/components/ui/skeleton";

/** Skeleton shaped like the final page so nothing jumps when real content arrives. */
export const PageSkeleton = ({ variant = "cards" }: { variant?: "cards" | "dashboard" }) => {
  if (variant === "dashboard") {
    // Same shape as the sidebar dashboards (student, landlord, admin): dark menu on the left, content on the right.
    return (
      <div className="min-h-screen bg-[#f4f5f9] lg:flex" aria-busy="true" aria-label="Loading">
        <div className="hidden h-screen w-[260px] shrink-0 bg-[#0f2740] lg:block" />
        <div className="h-14 bg-[#0f2740] lg:hidden" />
        <div className="min-w-0 flex-1 space-y-6 px-4 py-6 sm:px-6 lg:px-9 lg:py-8">
          <Skeleton className="hidden h-9 w-56 lg:block" />
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-24 rounded-xl" />)}
          </div>
          <Skeleton className="h-40 rounded-xl" />
        </div>
      </div>
    );
  }
  return (
    <div className="container space-y-6 py-8" aria-busy="true" aria-label="Loading">
      <div className="space-y-2">
        <Skeleton className="h-9 w-64 max-w-full" />
        <Skeleton className="h-4 w-80 max-w-full" />
      </div>
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="overflow-hidden rounded-xl border bg-card">
            <Skeleton className="aspect-[4/3] w-full rounded-none" />
            <div className="space-y-2 p-4">
              <Skeleton className="h-4 w-3/4" />
              <Skeleton className="h-3 w-1/2" />
              <Skeleton className="h-5 w-1/3" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
