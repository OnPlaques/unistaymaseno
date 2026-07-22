import { useEffect, useMemo, useState } from "react";
import { Link, Navigate } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import { useQuery, keepPreviousData } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Header } from "@/components/Header";
import { CampusSelect } from "@/components/CampusSelect";
import { HostelCard } from "@/components/HostelCard";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { X, ChevronLeft, ChevronRight } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Campus } from "@/lib/unistay";
import type { Database } from "@/integrations/supabase/types";
import heroAsset from "@/assets/hero.webp.asset.json";
const heroImg = heroAsset.url;
import { Search, Users, ShieldCheck, Sparkles, ArrowRight, LayoutGrid, Map as MapIcon } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { Skeleton } from "@/components/ui/skeleton";
import { HostelsMap } from "@/components/HostelsMap";
import { PremiumBanner } from "@/components/PremiumBanner";
import { usePremium } from "@/hooks/usePremium";
import { TeaserCard } from "@/components/TeaserCard";
import { Footer } from "@/components/Footer";

type Hostel = Omit<Database["public"]["Tables"]["hostels"]["Row"], "whatsapp"> & { whatsapp?: string | null };

const PAGE_SIZE = 12;

const Index = () => {
  const { role, loading: authLoading } = useAuth();
  const { isPremium, loading: premiumLoading } = usePremium();
  const canSeeDetails = isPremium; // students only reach Index; landlords/admins redirected below
  const [campus, setCampus] = useState<Campus | "all">("all");
  const [billingPeriod, setBillingPeriod] = useState<"monthly" | "semester" | "all">("all");
  const [q, setQ] = useState("");
  const [heroLoaded, setHeroLoaded] = useState(false);
  const [view, setView] = useState<"grid" | "map">("grid");
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [page, setPage] = useState(1);

  useEffect(() => {
    document.title = "UNISTAY Maseno | Student Hostels, Bedsitters & Roommate Finder";
  }, []);

  // Reset price bounds when switching billing period so semester presets don't collide with monthly inputs.
  useEffect(() => { setMinPrice(""); setMaxPrice(""); }, [billingPeriod]);

  // Reset to page 1 whenever a filter changes.
  useEffect(() => { setPage(1); }, [campus, billingPeriod, minPrice, maxPrice, q]);

  // Cached, paginated query. React Query caches by filter key so popular
  // searches (e.g. "monthly + Main Campus") return instantly on revisit.
  const filterKey = { canSeeDetails, campus, billingPeriod, minPrice, maxPrice, page };
  const { data, isLoading } = useQuery({
    queryKey: ["hostels_browse", filterKey],
    placeholderData: keepPreviousData,
    enabled: !premiumLoading,
    staleTime: 60_000, // 1 min — treat popular searches as fresh
    gcTime: 5 * 60_000,
    queryFn: async () => {
      const from = (page - 1) * PAGE_SIZE;
      const to = from + PAGE_SIZE - 1;
      // Non-premium users query the locked-down teaser view which only exposes
      // id/photos + filter columns. Premium users get the full public row.
      const source = canSeeDetails ? "hostels_public" : "hostels_teaser";
      let qb = (supabase as any)
        .from(source)
        .select("*", { count: "exact" })
        .eq("approval_status", "approved")
        .or(`listing_expires_at.is.null,listing_expires_at.gt.${new Date().toISOString()}`)
        .order("created_at", { ascending: false })
        .range(from, to);
      if (billingPeriod !== "all") qb = qb.eq("billing_period", billingPeriod);
      if (campus !== "all") qb = qb.eq("campus", campus);
      const minN = minPrice ? Number(minPrice) : NaN;
      const maxN = maxPrice ? Number(maxPrice) : NaN;
      if (!Number.isNaN(minN)) qb = qb.gte("rent", minN);
      if (!Number.isNaN(maxN)) qb = qb.lte("rent", maxN);
      const { data, count } = await qb;
      const list = (data ?? []) as Hostel[];

      // Ratings for the current page only (premium only — free users don't see them).
      let ratings: Record<string, { avg: number; count: number }> = {};
      if (canSeeDetails && list.length) {
        const ids = list.map((x) => x.id);
        const { data: revs } = await (supabase as any)
          .from("hostel_reviews_ratings")
          .select("hostel_id, cleanliness, water, security, wifi, rating")
          .in("hostel_id", ids);
        const agg: Record<string, { sum: number; count: number }> = {};
        for (const r of revs ?? []) {
          const vals = [r.cleanliness, r.water, r.security, r.wifi].filter((v: any) => typeof v === "number");
          const a = vals.length ? vals.reduce((s: number, v: number) => s + v, 0) / vals.length : (typeof r.rating === "number" ? r.rating : null);
          if (a == null) continue;
          (agg[r.hostel_id] ||= { sum: 0, count: 0 });
          agg[r.hostel_id].sum += a;
          agg[r.hostel_id].count += 1;
        }
        for (const id of Object.keys(agg)) ratings[id] = { avg: agg[id].sum / agg[id].count, count: agg[id].count };
      }
      return { list, count: count ?? 0, ratings };
    },
  });

  const hostels = data?.list ?? [];
  const ratings = data?.ratings ?? {};
  const totalCount = data?.count ?? 0;
  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));
  const loading = isLoading;

  // Search is client-side within the current page (title/location) — only when
  // details are visible. For free users the teaser has no title/location.
  const filtered = useMemo(() => hostels
    .filter((h) => !canSeeDetails || !q || h.title?.toLowerCase().includes(q.toLowerCase()) || h.location_text?.toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => Number((a as any).is_full ?? false) - Number((b as any).is_full ?? false)),
  [hostels, q, canSeeDetails]);

  // Route landlords/admins to their dashboards — student landing is for students/guests only.
  if (!authLoading && role === "admin") return <Navigate to="/admin/dashboard" replace />;
  if (!authLoading && role === "landlord") return <Navigate to="/landlord/dashboard" replace />;

  return (
    <div className="min-h-screen bg-background">
      <Helmet>
        <title>UNISTAY Maseno | Student Hostels, Bedsitters & Roommate Finder</title>
        <meta name="description" content="Find verified hostels, bedsitters, rentals and trusted roommates around Maseno University. UNISTAY helps students find affordable accommodation quickly and safely." />
        <link rel="canonical" href="https://unistaymaseno.com/" />
        <link rel="preload" as="image" href={heroImg} />
        <meta property="og:title" content="UNISTAY Maseno" />
        <meta property="og:description" content="Find verified hostels and roommates around Maseno University." />
        <meta property="og:url" content="https://unistaymaseno.com/" />
        <script type="application/ld+json">{JSON.stringify({
          "@context": "https://schema.org",
          "@type": "WebSite",
          name: "UNISTAY Maseno",
          url: "https://unistaymaseno.com/",
          potentialAction: {
            "@type": "SearchAction",
            target: "https://unistaymaseno.com/?q={search_term_string}",
            "query-input": "required name=search_term_string",
          },
        })}</script>
      </Helmet>
      <Header />

      <main>
      {/* Hero */}
      <section className="relative overflow-hidden bg-gradient-hero text-primary-foreground">
        <div className="container relative grid gap-8 py-12 md:grid-cols-2 md:py-20">
          <div className="space-y-6">
            <span className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-xs font-medium backdrop-blur">
              <Sparkles className="h-3.5 w-3.5" /> For Maseno University students
            </span>
            <h1 className="text-4xl font-extrabold leading-tight md:text-5xl">
              Find your safe stay & perfect roommate.
            </h1>
            <p className="text-base text-white/90 md:text-lg">
              Verified hostels, transparent prices, and smart roommate matching across all three Maseno campuses.
            </p>

            <Card className="space-y-3 p-4 text-foreground shadow-glow">
              <CampusSelect value={campus} onChange={setCampus} />
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input id="hostel-search" aria-label="Search hostels" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search hostels…" className="pl-9" />
                </div>
                <Button asChild className="bg-gradient-primary"><Link to="/roommates">Find roommate</Link></Button>
              </div>
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-muted-foreground">Billing period</span>
                </div>
                <div className="inline-flex w-full rounded-lg border bg-secondary/40 p-1">
                  <button
                    type="button"
                    onClick={() => setBillingPeriod("all")}
                    className={`flex-1 rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${billingPeriod === "all" ? "bg-background shadow-sm text-foreground" : "text-muted-foreground hover:text-foreground"}`}
                    aria-pressed={billingPeriod === "all"}
                  >
                    All
                  </button>
                  <button
                    type="button"
                    onClick={() => setBillingPeriod("monthly")}
                    className={`flex-1 rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${billingPeriod === "monthly" ? "bg-background shadow-sm text-foreground" : "text-muted-foreground hover:text-foreground"}`}
                    aria-pressed={billingPeriod === "monthly"}
                  >
                    Monthly
                  </button>
                  <button
                    type="button"
                    onClick={() => setBillingPeriod("semester")}
                    className={`flex-1 rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${billingPeriod === "semester" ? "bg-background shadow-sm text-foreground" : "text-muted-foreground hover:text-foreground"}`}
                    aria-pressed={billingPeriod === "semester"}
                  >
                    Per Semester
                  </button>
                </div>
              </div>

              {billingPeriod !== "semester" ? (
                <>
                  <div className="flex gap-2">
                    <Input
                      type="number"
                      min={0}
                      value={minPrice}
                      onChange={(e) => setMinPrice(e.target.value)}
                      placeholder="Min (KES)"
                      aria-label="Minimum price in KES"
                      className="flex-1"
                    />
                    <Input
                      type="number"
                      min={0}
                      value={maxPrice}
                      onChange={(e) => setMaxPrice(e.target.value)}
                      placeholder="Max (KES)"
                      aria-label="Maximum price in KES"
                      className="flex-1"
                    />
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {[
                      { label: "Under 3K", min: "0", max: "3000" },
                      { label: "3K–6K", min: "3000", max: "6000" },
                      { label: "6K–10K", min: "6000", max: "10000" },
                      { label: "10K+", min: "10000", max: "" },
                    ].map((preset) => (
                      <Button
                        key={preset.label}
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => { setMinPrice(preset.min); setMaxPrice(preset.max); }}
                      >
                        {preset.label}
                      </Button>
                    ))}
                    {(minPrice || maxPrice) && (
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={() => { setMinPrice(""); setMaxPrice(""); }}
                        className="gap-1 text-muted-foreground hover:text-foreground"
                      >
                        <X className="h-3.5 w-3.5" /> Clear
                      </Button>
                    )}
                  </div>
                </>
              ) : (
                <div className="flex flex-wrap items-center gap-2">
                  {[
                    { label: "10K – 15K", min: "10000", max: "15000" },
                    { label: "15K – 20K", min: "15000", max: "20000" },
                    { label: "20K – 30K", min: "20000", max: "30000" },
                    { label: "30K – 40K", min: "30000", max: "40000" },
                    { label: "40K – 50K", min: "40000", max: "50000" },
                    { label: "50K+", min: "50000", max: "" },
                  ].map((preset) => {
                    const active = minPrice === preset.min && maxPrice === preset.max;
                    return (
                      <Button
                        key={preset.label}
                        type="button"
                        size="sm"
                        variant={active ? "default" : "outline"}
                        onClick={() => { setMinPrice(preset.min); setMaxPrice(preset.max); }}
                      >
                        {preset.label}
                      </Button>
                    );
                  })}
                  {(minPrice || maxPrice) && (
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => { setMinPrice(""); setMaxPrice(""); }}
                      className="gap-1 text-muted-foreground hover:text-foreground"
                    >
                      <X className="h-3.5 w-3.5" /> Clear
                    </Button>
                  )}
                </div>
              )}
            </Card>

            <div className="flex flex-wrap gap-4 text-sm">
              <span className="flex items-center gap-1.5"><ShieldCheck className="h-4 w-4" /> Verified landlords</span>
              <span className="flex items-center gap-1.5"><Users className="h-4 w-4" /> Smart matching</span>
              <span className="flex items-center gap-1.5"><Sparkles className="h-4 w-4" /> Transparent pricing</span>
            </div>
          </div>

          <div className="relative hidden md:block">
            <div className="relative w-full overflow-hidden rounded-3xl" style={{ aspectRatio: "1536 / 1024" }}>
              {!heroLoaded && (
                <Skeleton className="absolute inset-0 h-full w-full rounded-3xl" />
              )}
              <img
                src={heroImg}
                alt="Maseno University students at their hostel"
                width={1536}
                height={1024}
                loading="eager"
                fetchPriority="high"
                onLoad={() => setHeroLoaded(true)}
                className={`h-full w-full rounded-3xl shadow-glow object-cover transition-opacity duration-700 ${heroLoaded ? "opacity-100" : "opacity-0"}`}
              />
            </div>
          </div>
        </div>
      </section>

      {/* Listings */}
      <section className="container py-12">
        <PremiumBanner />
        <div className="mb-6 flex items-end justify-between gap-4">
          <div>
            <h2 className="text-2xl font-extrabold md:text-3xl">Featured hostels</h2>
            <p className="text-sm text-muted-foreground">Approved & verified listings near campus</p>
          </div>
          <div className="flex items-center gap-2">
            <div className="inline-flex rounded-lg border bg-card p-1">
              <Button
                type="button"
                size="sm"
                variant={view === "grid" ? "default" : "ghost"}
                onClick={() => setView("grid")}
                className="h-8 gap-1.5"
              >
                <LayoutGrid className="h-4 w-4" /> Grid
              </Button>
              <Button
                type="button"
                size="sm"
                variant={view === "map" ? "default" : "ghost"}
                onClick={() => setView("map")}
                className="h-8 gap-1.5"
              >
                <MapIcon className="h-4 w-4" /> Map
              </Button>
            </div>
            <Link to="/roommates" className="hidden text-sm font-semibold text-primary hover:underline md:flex md:items-center">
              Browse roommates <ArrowRight className="ml-1 h-4 w-4" />
            </Link>
          </div>
        </div>

        {loading ? (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="aspect-[4/3] animate-pulse rounded-2xl bg-muted" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <Card className="p-12 text-center">
            {(minPrice || maxPrice) ? (
              <p className="text-muted-foreground">No hostels found in this price range. Try adjusting your budget.</p>
            ) : (
              <>
                <p className="text-muted-foreground">No hostels yet for this campus. Check back soon!</p>
                <Button asChild variant="link" className="mt-2"><Link to="/auth?mode=signup&role=landlord">Are you a landlord? List a hostel →</Link></Button>
              </>
            )}
          </Card>
        ) : view === "map" && canSeeDetails ? (
          <HostelsMap hostels={filtered as any} campus={campus} />
        ) : (
          <>
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {filtered.map((h) => canSeeDetails
                ? <HostelCard key={h.id} h={h as any} rating={ratings[h.id]} />
                : <TeaserCard key={h.id} h={h as any} />)}
            </div>

            {totalPages > 1 && (
              <nav className="mt-8 flex flex-wrap items-center justify-center gap-2" aria-label="Pagination">
                <Button
                  variant="outline" size="sm"
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={page === 1}
                >
                  <ChevronLeft className="h-4 w-4" /> Prev
                </Button>
                {Array.from({ length: totalPages }).map((_, i) => {
                  const n = i + 1;
                  // Compact window: first, last, current +/-1
                  const show = n === 1 || n === totalPages || Math.abs(n - page) <= 1;
                  const showEllipsis = !show && (n === 2 || n === totalPages - 1);
                  if (showEllipsis) return <span key={n} className="px-1 text-muted-foreground">…</span>;
                  if (!show) return null;
                  return (
                    <Button
                      key={n}
                      size="sm"
                      variant={n === page ? "default" : "outline"}
                      onClick={() => setPage(n)}
                      aria-current={n === page ? "page" : undefined}
                      className="min-w-9"
                    >
                      {n}
                    </Button>
                  );
                })}
                <Button
                  variant="outline" size="sm"
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  disabled={page === totalPages}
                >
                  Next <ChevronRight className="h-4 w-4" />
                </Button>
                <span className="ml-2 text-xs text-muted-foreground">
                  Page {page} of {totalPages} · {totalCount} listings
                </span>
              </nav>
            )}
          </>
        )}
      </section>
      </main>


      <Footer />
    </div>
  );
};

export default Index;
