import { useEffect, useState, useCallback, useMemo } from "react";
import { supabase } from "@/integrations/supabase/client";

import { useAuth } from "@/contexts/AuthContext";

/** No payments are collected for now. Flip to false to bring the paid tiers back. */
export const FREE_MODE = true;

export interface PremiumState {
  loading: boolean;
  isPremium: boolean;
  expiresAt: Date | null;
  daysLeft: number;
  freePreviewUsed: boolean;
  freePreviewHostelId: string | null;
  refresh: () => Promise<void>;
}

/** Returns the current signed-in student's premium subscription state. */
export const usePremium = (): PremiumState => {
  const { user, role } = useAuth();
  const [loading, setLoading] = useState(true);
  const [isPremium, setIsPremium] = useState(false);
  const [expiresAt, setExpiresAt] = useState<Date | null>(null);
  const [freePreviewUsed, setFreePreviewUsed] = useState(false);
  const [freePreviewHostelId, setFreePreviewHostelId] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    // Free mode: UniStay charges nothing, so every signed-in student has full access.
    if (FREE_MODE) {
      setLoading(false); setIsPremium(!!user); setExpiresAt(null);
      setFreePreviewUsed(false); setFreePreviewHostelId(null);
      return;
    }
    if (!user || role !== "student") {
      setLoading(false); setIsPremium(false); setExpiresAt(null);
      setFreePreviewUsed(false); setFreePreviewHostelId(null);
      return;
    }
    setLoading(true);
    const { data } = await (supabase as any)
      .from("profiles")
      .select("subscription_tier, premium_expires_at, free_preview_used, free_preview_hostel_id")
      .eq("id", user.id).maybeSingle();
    const tier = data?.subscription_tier ?? "free";
    const exp = data?.premium_expires_at ? new Date(data.premium_expires_at) : null;
    const active = tier === "premium" && (!exp || exp.getTime() > Date.now());
    setIsPremium(active);
    setExpiresAt(exp);
    setFreePreviewUsed(!!data?.free_preview_used);
    setFreePreviewHostelId(data?.free_preview_hostel_id ?? null);
    setLoading(false);
  }, [user, role]);

  useEffect(() => { refresh(); }, [refresh]);

  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 60 * 60 * 1000);
    return () => clearInterval(t);
  }, []);

  const daysLeft = useMemo(() => expiresAt
    ? Math.max(0, Math.ceil((expiresAt.getTime() - now) / (24 * 3600 * 1000)))
    : 0, [expiresAt, now]);

  // Free mode is decided synchronously so no "Upgrade" prompt flashes before the first effect runs.
  if (FREE_MODE) {
    return { loading: false, isPremium: !!user, expiresAt: null, daysLeft: 0, freePreviewUsed: false, freePreviewHostelId: null, refresh };
  }
  return { loading, isPremium, expiresAt, daysLeft, freePreviewUsed, freePreviewHostelId, refresh };
};


