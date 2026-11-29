import { supabase } from "@/integrations/supabase/client";

/** Shared query definition for a single listing, so hover/touch prefetch and the page use the same cache entry. */
export const hostelQuery = (id: string) => ({
  queryKey: ["hostel", id] as const,
  staleTime: 60_000,
  queryFn: async () => {
    // Publicly approved listings are fully viewable without an account.
    const { data } = await (supabase as any).from("hostels_public").select("*").eq("id", id).maybeSingle();
    return (data ?? null) as any;
  },
});
