import { PageSkeleton } from "@/components/PageSkeleton";
import { Suspense, useEffect, useMemo, useState } from "react";
import { Link, Navigate } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import { useQuery, keepPreviousData } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { CampusSelect } from "@/components/CampusSelect";
import { HostelCard } from "@/components/HostelCard";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Campus, campusLabel } from "@/lib/unistay";
import type { Database } from "@/integrations/supabase/types";
import { Search, Users, ShieldCheck, MapPin, ArrowRight, ChevronLeft, ChevronRight, Home, Eye, SlidersHorizontal, LayoutGrid, Map as MapIcon, X } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { Skeleton } from "@/components/ui/skeleton";
import { lazyNamed } from "@/lib/lazy";
import { Reveal } from "@/components/Reveal";

// Leaflet is heavy and only needed when the map view is opened.
const HostelsMap = lazyNamed(() => import("@/components/HostelsMap"), "HostelsMap");

const heroImg = "/unistay-hero.webp";
type Hostel = Omit<Database["public"]["Tables"]["hostels"]["Row"], "whatsapp"> & { whatsapp?: string | null; is_full?: boolean | null };
const PAGE_SIZE = 12;
const BUDGET_LABELS: Record<string, string> = { "4000:5000": "KSh 4,000–5,000", "0:6000": "Under KSh 6,000", "6001:10000": "KSh 6,000–10,000", "10001:": "KSh 10,000+" };
const accommodationTypes = ["All types", "Student hostel", "Bedsitter", "Single Room", "Shared Room", "One Bedroom"] as const;
type AccommodationType = typeof accommodationTypes[number];

const Index = () => {
  const { role, loading: authLoading } = useAuth();
  const [campus, setCampus] = useState<Campus | "all">("all");
  const [billingPeriod, setBillingPeriod] = useState<"monthly" | "semester" | "all">("all");
  const [accommodationType, setAccommodationType] = useState<AccommodationType>("All types");
  const [q, setQ] = useState("");
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [page, setPage] = useState(1);
  const [view, setView] = useState<"grid" | "map">("grid");

  useEffect(() => { document.title = "UniStay | Find Student Accommodation Around Maseno University"; }, []);
  useEffect(() => { setPage(1); }, [campus, billingPeriod, minPrice, maxPrice, q, accommodationType]);

  // Guest browsing is intentionally open. The public view supplies approved listing details
  // without requiring an account; authentication remains necessary for protected actions.
  const { data, isLoading } = useQuery({
    queryKey: ["hostels_public_browse", campus, billingPeriod, minPrice, maxPrice, page],
    placeholderData: keepPreviousData,
    staleTime: 60_000,
    gcTime: 5 * 60_000,
    queryFn: async () => {
      const from = (page - 1) * PAGE_SIZE;
      const to = from + PAGE_SIZE - 1;
      let qb = (supabase as any).from("hostels_public").select("*", { count: "exact" })
        .eq("approval_status", "approved")
        .or(`listing_expires_at.is.null,listing_expires_at.gt.${new Date().toISOString()}`)
        .order("created_at", { ascending: false }).range(from, to);
      if (billingPeriod !== "all") qb = qb.eq("billing_period", billingPeriod);
      if (campus !== "all") qb = qb.eq("campus", campus);
      const minN = minPrice ? Number(minPrice) : NaN;
      const maxN = maxPrice ? Number(maxPrice) : NaN;
      if (!Number.isNaN(minN)) qb = qb.gte("rent", minN);
      if (!Number.isNaN(maxN)) qb = qb.lte("rent", maxN);
      const { data: rows, count, error } = await qb;
      if (error) throw error;
      const list = (rows ?? []) as Hostel[];
      const ratings: Record<string, { avg: number; count: number }> = {};
      if (list.length) {
        const ids = list.map((item) => item.id);
        const { data: reviews } = await (supabase as any).from("hostel_reviews_ratings")
          .select("hostel_id, cleanliness, water, security, wifi, rating").in("hostel_id", ids);
        const totals: Record<string, { sum: number; count: number }> = {};
        for (const review of reviews ?? []) {
          const values = [review.cleanliness, review.water, review.security, review.wifi].filter((v: unknown) => typeof v === "number") as number[];
          const average = values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : (typeof review.rating === "number" ? review.rating : null);
          if (average == null) continue;
          (totals[review.hostel_id] ||= { sum: 0, count: 0 });
          totals[review.hostel_id].sum += average;
          totals[review.hostel_id].count += 1;
        }
        Object.entries(totals).forEach(([id, value]) => { ratings[id] = { avg: value.sum / value.count, count: value.count }; });
      }
      return { list, count: count ?? 0, ratings };
    },
  });

  const hostels = data?.list ?? [];
  const ratings = data?.ratings ?? {};
  const totalCount = data?.count ?? 0;
  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));
  const filtered = useMemo(() => hostels.filter((hostel) => {
    const text = `${hostel.title ?? ""} ${hostel.location_text ?? ""} ${hostel.room_type ?? ""}`.toLowerCase();
    const matchesSearch = !q || text.includes(q.toLowerCase());
    const matchesType = accommodationType === "All types" || (accommodationType === "Student hostel" ? (hostel as any).listing_kind === "hostel" : text.includes(accommodationType.toLowerCase()));
    return matchesSearch && matchesType;
  }).sort((a, b) => Number(!!a.is_full) - Number(!!b.is_full)), [hostels, q, accommodationType]);

  const resetFilters = () => { setCampus("all"); setAccommodationType("All types"); setBillingPeriod("all"); setMinPrice(""); setMaxPrice(""); setQ(""); };
  const budgetLabel = BUDGET_LABELS[`${minPrice}:${maxPrice}`] ?? (minPrice && maxPrice ? `KSh ${Number(minPrice).toLocaleString()}–${Number(maxPrice).toLocaleString()}` : maxPrice ? `Under KSh ${Number(maxPrice).toLocaleString()}` : minPrice ? `KSh ${Number(minPrice).toLocaleString()}+` : "");
  const chips = [
    campus !== "all" && { key: "campus", label: campusLabel(campus), clear: () => setCampus("all") },
    accommodationType !== "All types" && { key: "type", label: accommodationType, clear: () => setAccommodationType("All types") },
    budgetLabel && { key: "budget", label: budgetLabel, clear: () => { setMinPrice(""); setMaxPrice(""); } },
    q && { key: "q", label: `"${q}"`, clear: () => setQ("") },
    billingPeriod !== "all" && { key: "period", label: billingPeriod === "semester" ? "Per semester" : "Monthly", clear: () => setBillingPeriod("all") },
  ].filter(Boolean) as { key: string; label: string; clear: () => void }[];

  // A returning landlord/admin would otherwise see the student home page flash before being redirected.
  if (authLoading && hasStoredSession()) return <PageSkeleton variant="cards" />;
  if (!authLoading && role === "admin") return <Navigate to="/admin/dashboard" replace />;
  if (!authLoading && role === "landlord") return <Navigate to="/landlord/dashboard" replace />;

  return (
    <div className="min-h-screen bg-white text-slate-900">
      <Helmet>
        <title>UniStay Maseno | Student Hostels, Bedsitters &amp; Roommate Finder</title>
        <meta name="description" content="Find verified student hostels, bedsitters and single rooms near Maseno University, Kisumu City and Odera Akang’o campuses. Compare prices and photos, contact landlords, and match with roommates on UniStay." />
        <link rel="canonical" href="https://unistaymaseno.com/" />
        <link rel="preload" as="image" href={heroImg} />
        <meta property="og:title" content="UniStay Maseno | Verified student hostels and roommates" />
        <meta property="og:description" content="Find verified hostels, bedsitters and trusted roommates around Maseno University." />
        <meta property="og:image" content="https://unistaymaseno.com/og-image.png" />
        <meta name="twitter:image" content="https://unistaymaseno.com/og-image.png" />
      </Helmet>

      <main>
        {/* Hero photo is text-free; the headline below is real, responsive page text. */}
        <section className="relative isolate bg-gradient-to-b from-slate-100 to-white">
          <div className="relative mx-auto max-w-[1600px] overflow-hidden">
            <img src={heroImg} alt="A bright, comfortable student bedroom and study space" fetchPriority="high" className="h-[390px] w-full animate-hero-zoom object-cover object-[30%_center] sm:object-center sm:h-[460px] lg:h-[540px]" />
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-white/5 via-transparent to-slate-950/25" />
            <div className="absolute bottom-0 left-0 right-0 h-16 bg-gradient-to-t from-slate-950/20 to-transparent" />
            <div className="absolute inset-x-0 top-0 mx-auto flex h-[65%] max-w-6xl flex-col justify-center px-5 sm:px-8 lg:h-[70%]">
              <h1 className="max-w-[16ch] text-4xl font-extrabold leading-[1.05] tracking-tight text-[#0b1f4d] sm:max-w-[20ch] sm:text-5xl lg:text-6xl">
                Find Your <span className="block text-[#0a1a6b]">Perfect Space</span>
              </h1>
              <p className="mt-3 max-w-[26ch] text-sm font-medium leading-snug text-slate-700 sm:max-w-md sm:text-lg lg:text-xl">
                Hostels, rooms &amp; roommates for Maseno University students
              </p>
            </div>
          </div>
          <div className="relative z-10 mx-auto -mt-2 max-w-6xl px-4 pb-8 sm:px-6 lg:-mt-12 lg:pb-12">
            <Card className="border border-slate-200/80 bg-white p-4 shadow-[0_18px_55px_rgba(15,23,42,0.16)] transition-shadow duration-300 focus-within:shadow-[0_22px_65px_rgba(15,23,42,0.24)] sm:p-5">
              <div className="grid gap-3 lg:grid-cols-[1.2fr_.9fr_1fr_1fr_auto] lg:items-end">
                <div className="space-y-2">
                  <label className="flex items-center gap-2 text-xs font-semibold text-slate-600"><MapPin className="h-4 w-4 text-amber-500" />Select Campus</label>
                  <CampusSelect value={campus} onChange={setCampus} className="h-12 rounded-xl border-slate-200 bg-slate-50" />
                </div>
                <div className="space-y-2">
                  <label htmlFor="accommodation-type" className="flex items-center gap-2 text-xs font-semibold text-slate-600"><Home className="h-4 w-4 text-amber-500" />Accommodation Type</label>
                  <select id="accommodation-type" value={accommodationType} onChange={(event) => setAccommodationType(event.target.value as AccommodationType)} className="h-12 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm outline-none transition focus:border-amber-500 focus:ring-2 focus:ring-amber-100">
                    {accommodationTypes.map((type) => <option key={type}>{type}</option>)}
                  </select>
                </div>
                <div className="space-y-2">
                  <label htmlFor="hero-budget" className="flex items-center gap-2 text-xs font-semibold text-slate-600"><SlidersHorizontal className="h-4 w-4 text-amber-500" />Budget (KES)</label>
                  <select id="hero-budget" value={`${minPrice}:${maxPrice}`} onChange={(event) => { const [min, max] = event.target.value.split(":"); setMinPrice(min); setMaxPrice(max); }} className="h-12 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm outline-none transition focus:border-amber-500 focus:ring-2 focus:ring-amber-100">
                    <option value=":">Any Budget</option><option value="4000:5000">KSh 4,000–5,000</option><option value="0:6000">Under KSh 6,000</option><option value="6001:10000">KSh 6,000–10,000</option><option value="10001:">KSh 10,000+</option>
                  </select>
                </div>
                <div className="space-y-2">
                  <label htmlFor="hero-search" className="flex items-center gap-2 text-xs font-semibold text-slate-600"><Search className="h-4 w-4 text-amber-500" />Search by name or location</label>
                  <Input id="hero-search" value={q} onChange={(event) => setQ(event.target.value)} placeholder="e.g. Arude, Maseno..." className="h-12 rounded-xl border-slate-200 bg-slate-50" />
                </div>
                <Button onClick={() => document.getElementById("accommodation")?.scrollIntoView({ behavior: "smooth" })} className="h-12 rounded-xl bg-amber-500 px-7 font-semibold text-white hover:bg-amber-600"><Search className="mr-2 h-4 w-4" />Explore Houses</Button>
              </div>
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
                <p className="text-xs text-slate-500">Browse freely. No account needed to explore available homes.</p>
                <Link to="/auth?mode=signup&role=landlord" className="inline-flex [@media(pointer:coarse)]:min-h-11 items-center gap-2 text-sm font-semibold text-slate-800 transition hover:text-amber-600"> <Home className="h-4 w-4 text-amber-500" /> List Your Property <ArrowRight className="h-4 w-4" /></Link>
              </div>
            </Card>
          </div>
        </section>

        {/* Live accommodation listings */}
        <section id="accommodation" className="scroll-mt-24 border-y border-slate-100 bg-slate-50/70 py-12 sm:py-16">
          <div className="mx-auto max-w-7xl px-4 sm:px-6">
            <Reveal className="mb-7 flex flex-col justify-between gap-4 md:flex-row md:items-end">
              <div><p className="mb-2 text-xs font-bold uppercase tracking-[.2em] text-amber-600">Explore available homes</p><h2 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">Available Accommodation</h2><p className="mt-2 text-sm text-slate-500">Browse approved listings around Maseno University campuses.</p></div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="flex rounded-full border border-slate-200 bg-white p-1">
                  {(["all", "monthly", "semester"] as const).map((period) => <button key={period} type="button" onClick={() => setBillingPeriod(period)} className={`[@media(pointer:coarse)]:min-h-11 rounded-full px-3 py-1.5 text-xs font-medium capitalize transition ${billingPeriod === period ? "bg-slate-900 text-white" : "text-slate-600 hover:bg-slate-100"}`} aria-pressed={billingPeriod === period}>{period === "all" ? "Any period" : period === "semester" ? "Per semester" : "Monthly"}</button>)}
                </div>
                <div className="flex rounded-full border border-slate-200 bg-white p-1">
                  <Button type="button" size="sm" variant={view === "grid" ? "secondary" : "ghost"} onClick={() => setView("grid")} className="h-8 rounded-full px-3"><LayoutGrid className="h-4 w-4" /><span className="sr-only">Grid view</span></Button>
                  <Button type="button" size="sm" variant={view === "map" ? "secondary" : "ghost"} onClick={() => setView("map")} className="h-8 rounded-full px-3"><MapIcon className="h-4 w-4" /><span className="sr-only">Map view</span></Button>
                </div>
              </div>
            </Reveal>

            <div className="mb-5 flex flex-wrap items-center gap-2">
              <p className="mr-1 text-sm font-medium text-slate-600" aria-live="polite">{totalCount} {totalCount === 1 ? "listing" : "listings"} found</p>
              {chips.map((c) => (
                <button key={c.key} type="button" onClick={c.clear} className="inline-flex min-h-8 items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-3 text-xs font-semibold text-amber-800 transition hover:bg-amber-100">
                  {c.label}<X className="h-3.5 w-3.5" /><span className="sr-only">Remove filter</span>
                </button>
              ))}
              {chips.length > 0 && <button type="button" onClick={resetFilters} className="text-xs font-semibold text-slate-500 underline-offset-2 hover:text-slate-800 hover:underline">Clear all</button>}
              <Link to="/roommates" className="ml-auto inline-flex [@media(pointer:coarse)]:min-h-11 items-center gap-1 text-sm font-semibold text-slate-700 transition hover:text-amber-600">Explore roommates <ArrowRight className="h-4 w-4" /></Link>
            </div>
            {isLoading ? <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{Array.from({ length: 6 }).map((_, index) => <Skeleton key={index} className="aspect-[4/3] rounded-2xl" />)}</div> : filtered.length === 0 ? (
              <Card className="border-dashed bg-white px-6 py-14 text-center"><span className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-500"><Search className="h-5 w-5" /></span><h3 className="font-semibold text-slate-900">No accommodation found</h3><p className="mt-2 text-sm text-slate-500">Try another campus or adjust your search filters.</p><Button variant="outline" className="mt-5" onClick={resetFilters}>Reset search</Button><p className="mt-5 text-xs text-slate-500">Are you a landlord? <Link className="font-semibold text-amber-600 hover:underline" to="/auth?mode=signup&role=landlord">List your property</Link></p></Card>
            ) : view === "map" ? <Suspense fallback={<Skeleton className="h-[520px] w-full rounded-2xl" />}><HostelsMap hostels={filtered as any} campus={campus} /></Suspense> : (
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{filtered.map((hostel, i) => <Reveal key={hostel.id} delay={(i % 3) * 80}><HostelCard h={hostel as any} rating={ratings[hostel.id]} /></Reveal>)}</div>
            )}
            {totalPages > 1 && <nav className="mt-9 flex flex-wrap items-center justify-center gap-2" aria-label="Accommodation pages"><Button variant="outline" size="sm" disabled={page === 1} onClick={() => setPage((current) => Math.max(1, current - 1))}><ChevronLeft className="h-4 w-4" />Previous</Button><span className="px-3 text-xs text-slate-500">Page {page} of {totalPages}</span><Button variant="outline" size="sm" disabled={page === totalPages} onClick={() => setPage((current) => Math.min(totalPages, current + 1))}>Next<ChevronRight className="h-4 w-4" /></Button></nav>}
          </div>
        </section>

        {/* One combined "how it works / why UniStay" section */}
        <section id="how-it-works" className="mx-auto max-w-7xl scroll-mt-24 px-4 py-14 sm:px-6 lg:py-20">
          <Reveal className="mx-auto mb-10 max-w-2xl text-center">
            <p className="mb-2 text-xs font-bold uppercase tracking-[.2em] text-amber-600">How UniStay works</p>
            <h2 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">Find a place that feels like home.</h2>
            <p className="mt-3 text-sm leading-6 text-slate-500 sm:text-base">Explore student accommodation around your campus, compare your options and settle in with confidence.</p>
          </Reveal>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { n: "01", icon: Search, title: "Search by campus", text: "Pick your campus and budget. Results update as you type.", to: "/#accommodation" },
              { n: "02", icon: Eye, title: "Compare before you travel", text: "Real photos, prices and amenities, so you can decide from home.", to: "/#accommodation" },
              { n: "03", icon: ShieldCheck, title: "Choose verified homes", text: "Every listing is approved before it appears on UniStay.", to: "/#accommodation" },
              { n: "04", icon: Users, title: "Find a roommate", text: "Match with students who share your campus and habits.", to: "/roommates" },
            ].map(({ n, icon: Icon, title, text, to }, i) => (
              <Reveal key={n} delay={i * 90}>
                <Link to={to} className="group flex h-full flex-col rounded-2xl border border-slate-100 bg-slate-50/80 p-6 transition duration-300 hover:-translate-y-1.5 hover:scale-[1.02] hover:border-amber-200 hover:bg-white hover:shadow-xl">
                  <div className="mb-5 flex items-center justify-between">
                    <span className="inline-flex h-12 w-12 items-center justify-center rounded-xl bg-amber-50 text-amber-600 transition duration-300 group-hover:rotate-6 group-hover:bg-amber-500 group-hover:text-white"><Icon className="h-5 w-5" /></span>
                    <span className="text-[11px] font-bold tracking-widest text-slate-300">{n}</span>
                  </div>
                  <h3 className="font-semibold text-slate-900">{title}</h3>
                  <p className="mt-2 text-sm leading-6 text-slate-500">{text}</p>
                </Link>
              </Reveal>
            ))}
          </div>
        </section>

        {/* Landlord callout */}
        <section className="mx-auto max-w-7xl px-4 pb-14 sm:px-6 lg:pb-16">
          <Reveal><div className="relative overflow-hidden rounded-3xl bg-slate-900 px-6 py-9 text-white sm:px-10 lg:flex lg:items-center lg:justify-between lg:px-14">
            <div className="pointer-events-none absolute -right-16 -top-24 h-72 w-72 rounded-full border-[35px] border-white/5" />
            <div className="relative max-w-2xl"><p className="mb-2 text-xs font-bold uppercase tracking-[.2em] text-amber-400">For property owners</p><h2 className="text-2xl font-bold tracking-tight sm:text-3xl">Own rental property near campus?</h2><p className="mt-3 text-sm leading-6 text-slate-300 sm:text-base">Reach students actively searching for accommodation around Maseno University.</p></div>
            <Button asChild className="relative mt-6 h-12 rounded-full bg-amber-500 px-7 font-semibold text-slate-950 hover:bg-amber-400 lg:mt-0"><Link to="/auth?mode=signup&role=landlord">List Your Property <ArrowRight className="ml-2 h-4 w-4" /></Link></Button>
          </div></Reveal>
        </section>
      </main>
    </div>
  );
};

const hasStoredSession = () => {
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i) ?? "";
      if (k.startsWith("sb-") && k.endsWith("-auth-token")) return true;
    }
  } catch { /* storage unavailable */ }
  return false;
};

export default Index;
