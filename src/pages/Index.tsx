import { PageSkeleton } from "@/components/PageSkeleton";
import { useEffect, useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import { useQuery } from "@tanstack/react-query";
import { CampusSelect } from "@/components/CampusSelect";
import { HostelCard } from "@/components/HostelCard";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Campus } from "@/lib/unistay";
import { ACCOMMODATION_TYPES, AccommodationType, BUDGETS, BudgetKey, fetchBrowse } from "@/lib/hostelBrowse";
import { Search, Users, ShieldCheck, MapPin, ArrowRight, Home, Eye, SlidersHorizontal } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { Skeleton } from "@/components/ui/skeleton";
import { Reveal } from "@/components/Reveal";

const heroImg = "/unistay-hero.webp";
// Home shows only the newest few. The full list, with filters, lives on /houses.
const PREVIEW_COUNT = 2;

const Index = () => {
  const { role, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  // The search card below sends the student to /houses with these choices already applied.
  const [campus, setCampus] = useState<Campus | "all">("all");
  const [accommodationType, setAccommodationType] = useState<AccommodationType>("All types");
  const [budget, setBudget] = useState<BudgetKey | "">("");
  const [q, setQ] = useState("");

  useEffect(() => { document.title = "UniStay | Find Student Accommodation Around Maseno University"; }, []);

  const goSearch = () => {
    const p = new URLSearchParams();
    if (campus !== "all") p.set("campus", campus);
    if (accommodationType !== "All types") p.set("type", accommodationType);
    if (budget) p.set("budget", budget);
    if (q.trim()) p.set("q", q.trim());
    const qs = p.toString();
    navigate(qs ? `/houses?${qs}` : "/houses");
  };

  // Guest browsing is intentionally open; the public view needs no account.
  const { data, isLoading } = useQuery({
    queryKey: ["home_latest", PREVIEW_COUNT],
    staleTime: 60_000,
    queryFn: () => fetchBrowse({ page: 1, pageSize: PREVIEW_COUNT }),
  });
  const latest = data?.list ?? [];
  const ratings = data?.ratings ?? {};
  const totalCount = data?.count ?? 0;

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
            <Card className="border border-slate-200/80 bg-white p-3 shadow-[0_18px_55px_rgba(15,23,42,0.16)] transition-shadow duration-300 focus-within:shadow-[0_22px_65px_rgba(15,23,42,0.24)] sm:p-5">
              <div className="grid grid-cols-2 gap-x-3 gap-y-2.5 lg:grid-cols-[1.2fr_.9fr_1fr_1fr_auto] lg:items-end lg:gap-3">
                <div className="col-span-2 space-y-1 lg:col-span-1 lg:space-y-2">
                  <label className="flex items-center gap-2 text-xs font-semibold text-slate-600"><MapPin className="h-4 w-4 text-amber-500" />Select Campus</label>
                  <CampusSelect value={campus} onChange={setCampus} className="h-10 rounded-xl border-slate-200 bg-slate-50 lg:h-12" />
                </div>
                <div className="space-y-1 lg:space-y-2">
                  <label htmlFor="accommodation-type" className="flex items-center gap-2 text-xs font-semibold text-slate-600"><Home className="h-4 w-4 text-amber-500" />Accommodation Type</label>
                  <select id="accommodation-type" value={accommodationType} onChange={(event) => setAccommodationType(event.target.value as AccommodationType)} className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm lg:h-12 outline-none transition focus:border-amber-500 focus:ring-2 focus:ring-amber-100">
                    {ACCOMMODATION_TYPES.map((type) => <option key={type}>{type}</option>)}
                  </select>
                </div>
                <div className="space-y-1 lg:space-y-2">
                  <label htmlFor="hero-budget" className="flex items-center gap-2 text-xs font-semibold text-slate-600"><SlidersHorizontal className="h-4 w-4 text-amber-500" />Budget (KES)</label>
                  <select id="hero-budget" value={budget} onChange={(event) => setBudget(event.target.value as BudgetKey | "")} className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm lg:h-12 outline-none transition focus:border-amber-500 focus:ring-2 focus:ring-amber-100">
                    <option value="">Any Budget</option>{BUDGETS.map((b) => <option key={b.key} value={b.key}>{b.label}</option>)}
                  </select>
                </div>
                <div className="col-span-2 space-y-1 lg:col-span-1 lg:space-y-2">
                  <label htmlFor="hero-search" className="flex items-center gap-2 text-xs font-semibold text-slate-600"><Search className="h-4 w-4 text-amber-500" />Search by name or location</label>
                  <Input id="hero-search" value={q} onChange={(event) => setQ(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") goSearch(); }} placeholder="e.g. Arude, Maseno..." className="h-10 rounded-xl border-slate-200 bg-slate-50 lg:h-12" />
                </div>
                <Button onClick={goSearch} className="col-span-2 h-11 rounded-xl bg-amber-500 px-7 lg:col-span-1 lg:h-12 font-semibold text-white hover:bg-amber-600"><Search className="mr-2 h-4 w-4" />Explore Houses</Button>
              </div>
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 lg:mt-4 lg:gap-3 lg:pt-4">
                <p className="text-xs text-slate-500">Browse freely. No account needed to explore available homes.</p>
                <Link to="/auth?mode=signup&role=landlord" className="inline-flex [@media(pointer:coarse)]:min-h-11 items-center gap-2 text-sm font-semibold text-slate-800 transition hover:text-amber-600"> <Home className="h-4 w-4 text-amber-500" /> List Your Property <ArrowRight className="h-4 w-4" /></Link>
              </div>
            </Card>
          </div>
        </section>

        {/* Newest listings. The full, filterable list is on /houses. */}
        <section id="accommodation" className="scroll-mt-24 border-y border-slate-100 bg-slate-50/70 py-8 sm:py-12">
          <div className="mx-auto max-w-4xl px-4 sm:px-6">
            <Reveal className="mb-5 flex flex-col justify-between gap-4 md:flex-row md:items-end">
              <div><p className="mb-2 text-xs font-bold uppercase tracking-[.2em] text-amber-600">Explore available homes</p><h2 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">Latest Accommodation</h2><p className="mt-2 text-sm text-slate-500">The newest approved listings around Maseno University campuses.</p></div>
              <Button asChild variant="outline" className="hidden h-11 w-fit rounded-full md:inline-flex border-slate-300 px-5 font-semibold"><Link to="/houses">View all houses<ArrowRight className="ml-2 h-4 w-4" /></Link></Button>
            </Reveal>

            {isLoading ? <div className="grid grid-cols-2 gap-3 sm:gap-5">{Array.from({ length: PREVIEW_COUNT }).map((_, index) => <Skeleton key={index} className="aspect-[4/5] rounded-2xl sm:aspect-[4/3]" />)}</div> : latest.length === 0 ? (
              <Card className="border-dashed bg-white px-6 py-14 text-center"><span className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-500"><Search className="h-5 w-5" /></span><h3 className="font-semibold text-slate-900">No accommodation listed yet</h3><p className="mt-2 text-sm text-slate-500">New houses are added regularly. Check back soon.</p><p className="mt-5 text-xs text-slate-500">Are you a landlord? <Link className="font-semibold text-amber-600 hover:underline" to="/auth?mode=signup&role=landlord">List your property</Link></p></Card>
            ) : (
              <>
                <div className="grid grid-cols-2 gap-3 sm:gap-5">{latest.map((hostel, i) => <Reveal key={hostel.id} delay={i * 80}><HostelCard compact h={hostel as any} rating={ratings[hostel.id]} /></Reveal>)}</div>
                <div className="mt-6 flex flex-col items-center gap-2">
                  <Button asChild className="h-12 rounded-full bg-amber-500 px-8 font-semibold text-white hover:bg-amber-600"><Link to="/houses">View all houses{totalCount > PREVIEW_COUNT ? ` (${totalCount})` : ""}<ArrowRight className="ml-2 h-4 w-4" /></Link></Button>
                  <p className="text-xs text-slate-500">Filter by budget, campus and type. No account needed.</p>
                </div>
              </>
            )}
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
              { n: "01", icon: Search, title: "Search by campus", text: "Pick your campus and budget. Results update as you type.", to: "/houses" },
              { n: "02", icon: Eye, title: "Compare before you travel", text: "Real photos, prices and amenities, so you can decide from home.", to: "/houses" },
              { n: "03", icon: ShieldCheck, title: "Choose verified homes", text: "Every listing is approved before it appears on UniStay.", to: "/houses" },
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
