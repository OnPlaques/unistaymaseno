import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import type { Campus } from "@/lib/unistay";

export type BrowseHostel = Omit<Database["public"]["Tables"]["hostels"]["Row"], "whatsapp"> & { whatsapp?: string | null; is_full?: boolean | null };

/** Budget choices. The key is what appears in the page address, e.g. /houses?budget=6-8k */
export const BUDGETS = [
  { key: "under-4k", label: "Under KSh 4,000", min: 0, max: 3999 },
  { key: "4-6k", label: "KSh 4,000–6,000", min: 4000, max: 6000 },
  { key: "6-8k", label: "KSh 6,001–8,000", min: 6001, max: 8000 },
  { key: "8-12k", label: "KSh 8,001–12,000", min: 8001, max: 12000 },
  { key: "12k-plus", label: "Above KSh 12,000", min: 12001, max: null as number | null },
] as const;
export type BudgetKey = typeof BUDGETS[number]["key"];

export const ACCOMMODATION_TYPES = ["All types", "Student hostel", "Bedsitter", "Single Room", "Shared Room", "One Bedroom"] as const;
export type AccommodationType = typeof ACCOMMODATION_TYPES[number];

export type BrowseParams = {
  campus?: Campus | "all";
  type?: AccommodationType;
  budget?: BudgetKey | "";
  period?: "monthly" | "semester" | "all";
  q?: string;
  page?: number;
  pageSize: number;
};

// Characters that would break a PostgREST filter expression.
const safe = (s: string) => s.replace(/[,()%*\\"']/g, " ").replace(/\s+/g, " ").trim();

/**
 * One place that reads approved listings for both the home page preview and the full /houses page.
 * Guests can call this: it only reads the public view.
 */
export async function fetchBrowse(p: BrowseParams) {
  const page = Math.max(1, p.page ?? 1);
  const from = (page - 1) * p.pageSize;
  const to = from + p.pageSize - 1;

  let qb = (supabase as any).from("hostels_public").select("*", { count: "exact" })
    .eq("approval_status", "approved")
    .or(`listing_expires_at.is.null,listing_expires_at.gt.${new Date().toISOString()}`)
    .order("is_full", { ascending: true, nullsFirst: true })
    .order("created_at", { ascending: false })
    .range(from, to);

  if (p.period && p.period !== "all") qb = qb.eq("billing_period", p.period);
  if (p.campus && p.campus !== "all") qb = qb.eq("campus", p.campus);

  const budget = BUDGETS.find((b) => b.key === p.budget);
  if (budget) {
    qb = qb.gte("rent", budget.min);
    if (budget.max != null) qb = qb.lte("rent", budget.max);
  }

  if (p.type && p.type !== "All types") {
    if (p.type === "Student hostel") qb = qb.eq("listing_kind", "hostel");
    else {
      const t = safe(p.type);
      qb = qb.or(`title.ilike.%${t}%,room_type.ilike.%${t}%,location_text.ilike.%${t}%`);
    }
  }
  const q = safe(p.q ?? "");
  if (q) qb = qb.or(`title.ilike.%${q}%,location_text.ilike.%${q}%`);

  const { data: rows, count, error } = await qb;
  if (error) throw error;
  const list = (rows ?? []) as BrowseHostel[];

  const ratings: Record<string, { avg: number; count: number }> = {};
  if (list.length) {
    const { data: reviews } = await (supabase as any).from("hostel_reviews_ratings")
      .select("hostel_id, cleanliness, water, security, wifi, rating").in("hostel_id", list.map((i) => i.id));
    const totals: Record<string, { sum: number; count: number }> = {};
    for (const review of reviews ?? []) {
      const values = [review.cleanliness, review.water, review.security, review.wifi].filter((v: unknown) => typeof v === "number") as number[];
      const average = values.length ? values.reduce((s, v) => s + v, 0) / values.length : (typeof review.rating === "number" ? review.rating : null);
      if (average == null) continue;
      (totals[review.hostel_id] ||= { sum: 0, count: 0 });
      totals[review.hostel_id].sum += average;
      totals[review.hostel_id].count += 1;
    }
    Object.entries(totals).forEach(([id, v]) => { ratings[id] = { avg: v.sum / v.count, count: v.count }; });
  }
  return { list, count: count ?? 0, ratings };
}
