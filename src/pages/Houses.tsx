import { Suspense, useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import { useQuery, keepPreviousData } from "@tanstack/react-query";
import { CampusSelect } from "@/components/CampusSelect";
import { HostelCard } from "@/components/HostelCard";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Reveal } from "@/components/Reveal";
import { lazyNamed } from "@/lib/lazy";
import { CAMPUSES, Campus, campusLabel } from "@/lib/unistay";
import { ACCOMMODATION_TYPES, AccommodationType, BUDGETS, BudgetKey, fetchBrowse } from "@/lib/hostelBrowse";
import { Search, ArrowRight, ChevronLeft, ChevronRight, Home, SlidersHorizontal, LayoutGrid, Map as MapIcon, X, MapPin } from "lucide-react";

const HostelsMap = lazyNamed(() => import("@/components/HostelsMap"), "HostelsMap");

const PAGE_SIZE = 12;
const selectClass = "h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm outline-none transition focus:border-amber-500 focus:ring-2 focus:ring-amber-100";

const Houses = () => {
  const [params, setParams] = useSearchParams();
  const campus = (CAMPUSES.some((c) => c.value === params.get("campus")) ? params.get("campus") : "all") as Campus | "all";
  const type = (ACCOMMODATION_TYPES.includes(params.get("type") as AccommodationType) ? params.get("type") : "All types") as AccommodationType;
  const budget = (BUDGETS.some((b) => b.key === params.get("budget")) ? params.get("budget") : "") as BudgetKey | "";
  const period = (["monthly", "semester"].includes(params.get("period") ?? "") ? params.get("period") : "all") as "monthly" | "semester" | "all";
  const q = params.get("q") ?? "";
  const page = Math.max(1, Number(params.get("page")) || 1);
  const view = params.get("view") === "map" ? "map" : "grid";

  const [search, setSearch] = useState(q);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const topRef = useRef<HTMLDivElement>(null);

  // Update one or more filters in the address. Changing a filter always goes back to page 1.
  const set = (patch: Record<string, string | null>, keepPage = false) => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(patch)) { if (v) next.set(k, v); else next.delete(k); }
    if (!keepPage) next.delete("page");
    setParams(next, { replace: true });
  };

  // Typing in the search box updates the list shortly after the student stops typing.
  useEffect(() => {
    if (search === q) return;
    const t = setTimeout(() => set({ q: search.trim() || null }), 350);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);
  useEffect(() => { setSearch(q); }, [q]);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["houses_browse", campus, type, budget, period, q, page],
    placeholderData: keepPreviousData,
    staleTime: 60_000,
    queryFn: () => fetchBrowse({ campus, type, budget, period, q, page, pageSize: PAGE_SIZE }),
  });
  const list = data?.list ?? [];
  const ratings = data?.ratings ?? {};
  const total = data?.count ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const goToPage = (n: number) => {
    set({ page: n > 1 ? String(n) : null }, true);
    topRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const budgetLabel = BUDGETS.find((b) => b.key === budget)?.label;
  const chips = [
    campus !== "all" && { key: "campus", label: campusLabel(campus), clear: () => set({ campus: null }) },
    type !== "All types" && { key: "type", label: type, clear: () => set({ type: null }) },
    budgetLabel && { key: "budget", label: budgetLabel, clear: () => set({ budget: null }) },
    period !== "all" && { key: "period", label: period === "semester" ? "Per semester" : "Monthly", clear: () => set({ period: null }) },
    q && { key: "q", label: `"${q}"`, clear: () => { setSearch(""); set({ q: null }); } },
  ].filter(Boolean) as { key: string; label: string; clear: () => void }[];
  const reset = () => { setSearch(""); setParams(new URLSearchParams(view === "map" ? { view: "map" } : {}), { replace: true }); };

  return (
    <div className="min-h-screen bg-slate-50/70 text-slate-900">
      <Helmet>
        <title>All Student Houses &amp; Hostels Near Maseno University | UniStay</title>
        <meta name="description" content="Browse every approved student house, bedsitter, single room and hostel near Maseno University, Kisumu City and Odera Akang’o campuses. Filter by budget, campus and type on UniStay." />
        <link rel="canonical" href="https://unistaymaseno.com/houses" />
        <meta property="og:title" content="All student houses and hostels near Maseno University | UniStay" />
        <meta property="og:description" content="Filter by budget, campus and type. Photos, prices and landlord contacts in one place." />
        <meta property="og:url" content="https://unistaymaseno.com/houses" />
      </Helmet>

      <main>
        <section className="border-b border-slate-200 bg-white">
          <div className="mx-auto max-w-7xl px-4 pb-5 pt-7 sm:px-6 sm:pt-9">
            <p className="mb-2 text-xs font-bold uppercase tracking-[.2em] text-amber-600">Browse listings</p>
            <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">All houses and hostels</h1>
            <p className="mt-2 max-w-2xl text-sm text-slate-500">Every approved place around Maseno University. Change the budget, campus or type below. No account needed to look.</p>
          </div>

          {/* Filters: always visible on large screens, behind a button on phones */}
          <div className="border-t border-slate-100 bg-white lg:sticky lg:top-[72px] lg:z-30 lg:shadow-sm">
            <div className="mx-auto max-w-7xl px-4 py-3 sm:px-6">
              <div className="flex items-center gap-2 lg:hidden">
                <div className="relative flex-1">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search name or area" aria-label="Search by name or area" className="h-11 rounded-xl border-slate-200 bg-slate-50 pl-9" />
                </div>
                <Button type="button" variant="outline" onClick={() => setFiltersOpen((o) => !o)} aria-expanded={filtersOpen} className="h-11 rounded-xl px-4">
                  <SlidersHorizontal className="mr-2 h-4 w-4" />Filters{chips.filter((c) => c.key !== "q").length > 0 && <span className="ml-2 rounded-full bg-amber-500 px-1.5 text-[11px] font-bold text-white">{chips.filter((c) => c.key !== "q").length}</span>}
                </Button>
              </div>

              <div className={`${filtersOpen ? "mt-3 grid" : "hidden"} grid-cols-2 gap-3 lg:mt-0 lg:grid lg:grid-cols-[1.1fr_1fr_1fr_1fr_1.2fr]`}>
                <div className="col-span-2 lg:col-span-1">
                  <label className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-slate-600"><MapPin className="h-3.5 w-3.5 text-amber-500" />Campus</label>
                  <CampusSelect value={campus} onChange={(v) => set({ campus: v === "all" ? null : v })} className="h-11 rounded-xl border-slate-200 bg-slate-50" />
                </div>
                <div>
                  <label htmlFor="f-type" className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-slate-600"><Home className="h-3.5 w-3.5 text-amber-500" />Type</label>
                  <select id="f-type" value={type} onChange={(e) => set({ type: e.target.value === "All types" ? null : e.target.value })} className={selectClass}>
                    {ACCOMMODATION_TYPES.map((t) => <option key={t}>{t}</option>)}
                  </select>
                </div>
                <div>
                  <label htmlFor="f-budget" className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-slate-600"><SlidersHorizontal className="h-3.5 w-3.5 text-amber-500" />Budget (KES)</label>
                  <select id="f-budget" value={budget} onChange={(e) => set({ budget: e.target.value || null })} className={selectClass}>
                    <option value="">Any budget</option>
                    {BUDGETS.map((b) => <option key={b.key} value={b.key}>{b.label}</option>)}
                  </select>
                </div>
                <div>
                  <label htmlFor="f-period" className="mb-1 block text-xs font-semibold text-slate-600">Paid</label>
                  <select id="f-period" value={period} onChange={(e) => set({ period: e.target.value === "all" ? null : e.target.value })} className={selectClass}>
                    <option value="all">Any period</option><option value="monthly">Per month</option><option value="semester">Per semester</option>
                  </select>
                </div>
                <div className="hidden lg:block">
                  <label htmlFor="f-search" className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-slate-600"><Search className="h-3.5 w-3.5 text-amber-500" />Search</label>
                  <Input id="f-search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Name or area" className="h-11 rounded-xl border-slate-200 bg-slate-50" />
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-7xl px-4 py-7 sm:px-6 sm:py-10" ref={topRef}>
          <div className="mb-5 flex flex-wrap items-center gap-2">
            <p className="mr-1 text-sm font-medium text-slate-600" aria-live="polite">{isLoading ? "Loading…" : `${total} ${total === 1 ? "listing" : "listings"} found`}</p>
            {chips.map((c) => (
              <button key={c.key} type="button" onClick={c.clear} className="inline-flex min-h-8 items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-3 text-xs font-semibold text-amber-800 transition hover:bg-amber-100">
                {c.label}<X className="h-3.5 w-3.5" /><span className="sr-only">Remove filter</span>
              </button>
            ))}
            {chips.length > 0 && <button type="button" onClick={reset} className="text-xs font-semibold text-slate-500 underline-offset-2 hover:text-slate-800 hover:underline">Clear all</button>}
            <div className="ml-auto flex rounded-full border border-slate-200 bg-white p-1">
              <Button type="button" size="sm" variant={view === "grid" ? "secondary" : "ghost"} onClick={() => set({ view: null }, true)} className="h-8 rounded-full px-3"><LayoutGrid className="h-4 w-4" /><span className="sr-only">Grid view</span></Button>
              <Button type="button" size="sm" variant={view === "map" ? "secondary" : "ghost"} onClick={() => set({ view: "map" }, true)} className="h-8 rounded-full px-3"><MapIcon className="h-4 w-4" /><span className="sr-only">Map view</span></Button>
            </div>
          </div>

          {isError ? (
            <Card className="border-dashed bg-white px-6 py-14 text-center"><h3 className="font-semibold text-slate-900">Could not load listings</h3><p className="mt-2 text-sm text-slate-500">Check your connection and try again.</p><Button variant="outline" className="mt-5" onClick={() => refetch()}>Try again</Button></Card>
          ) : isLoading ? (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="aspect-[4/3] rounded-2xl" />)}</div>
          ) : list.length === 0 ? (
            <Card className="border-dashed bg-white px-6 py-14 text-center">
              <span className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-500"><Search className="h-5 w-5" /></span>
              <h3 className="font-semibold text-slate-900">No accommodation found</h3>
              <p className="mt-2 text-sm text-slate-500">{chips.length ? "Try a wider budget or another campus." : "No approved listings yet. Check back soon."}</p>
              {chips.length > 0 && <Button variant="outline" className="mt-5" onClick={reset}>Clear filters</Button>}
              <p className="mt-5 text-xs text-slate-500">Are you a landlord? <Link className="font-semibold text-amber-600 hover:underline" to="/auth?mode=signup&role=landlord">List your property</Link></p>
            </Card>
          ) : view === "map" ? (
            <Suspense fallback={<Skeleton className="h-[520px] w-full rounded-2xl" />}><HostelsMap hostels={list as any} campus={campus} /></Suspense>
          ) : (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{list.map((h, i) => <Reveal key={h.id} delay={(i % 3) * 80}><HostelCard h={h as any} rating={ratings[h.id]} /></Reveal>)}</div>
          )}

          {totalPages > 1 && (
            <nav className="mt-9 flex flex-wrap items-center justify-center gap-2" aria-label="Listing pages">
              <Button variant="outline" size="sm" disabled={page === 1} onClick={() => goToPage(page - 1)}><ChevronLeft className="h-4 w-4" />Previous</Button>
              <span className="px-3 text-xs text-slate-500">Page {page} of {totalPages}</span>
              <Button variant="outline" size="sm" disabled={page >= totalPages} onClick={() => goToPage(page + 1)}>Next<ChevronRight className="h-4 w-4" /></Button>
            </nav>
          )}

          <p className="mt-10 text-center text-sm text-slate-500">Looking for someone to share with? <Link to="/roommates" className="inline-flex items-center gap-1 font-semibold text-slate-800 hover:text-amber-600">Explore roommates <ArrowRight className="h-4 w-4" /></Link></p>
        </section>
      </main>
    </div>
  );
};

export default Houses;
