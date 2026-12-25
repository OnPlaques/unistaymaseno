import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  BarChart, Bar, XAxis, YAxis, Tooltip as RTooltip, ResponsiveContainer,
  CartesianGrid, LineChart, Line, PieChart, Pie, Cell, Legend,
} from "recharts";
import { Users, Home, CheckCircle2, Clock, XCircle, Eye, Search, Trophy, Heart, UserPlus, Sparkles } from "lucide-react";

type Hostel = { id: string; title: string; approval_status: string; landlord_id: string; created_at: string };
type Profile = { id: string; full_name: string | null; created_at: string };
type UserRoles = Record<string, ("student" | "landlord" | "admin")[]>;

interface Props {
  hostels: Hostel[];
  profiles: Profile[];
  userRoles: UserRoles;
}

/**
 * Full analytics dashboard. Real numbers come from users, listings, and favorites.
 * Anything that needs a subscription/revenue/view-tracking table renders a
 * "Coming soon" placeholder card until those data sources exist.
 */
export const AdminAnalytics = ({ hostels, profiles, userRoles }: Props) => {
  const [favCounts, setFavCounts] = useState<{ hostel_id: string; count: number }[]>([]);
  const [loadingFavs, setLoadingFavs] = useState(true);

  useEffect(() => {
    (async () => {
      setLoadingFavs(true);
      const { data } = await (supabase as any).from("favorites").select("hostel_id");
      const agg = new Map<string, number>();
      for (const r of data ?? []) agg.set(r.hostel_id, (agg.get(r.hostel_id) ?? 0) + 1);
      const arr = Array.from(agg.entries()).map(([hostel_id, count]) => ({ hostel_id, count }));
      arr.sort((a, b) => b.count - a.count);
      setFavCounts(arr);
      setLoadingFavs(false);
    })();
  }, []);

  const roleOf = (id: string) => userRoles[id] ?? ["student"];

  const totals = useMemo(() => {
    const students = profiles.filter(p => {
      const r = roleOf(p.id);
      return r.includes("student") && !r.includes("landlord") && !r.includes("admin");
    }).length;
    const landlords = profiles.filter(p => roleOf(p.id).includes("landlord")).length;
    const approved = hostels.filter(h => h.approval_status === "approved").length;
    const pending = hostels.filter(h => h.approval_status === "pending").length;
    const rejected = hostels.filter(h => h.approval_status === "rejected").length;
    return { students, landlords, approved, pending, rejected, listings: hostels.length };
  }, [profiles, hostels, userRoles]);

  // Registrations trend — last 30 days.
  const registrationsTrend = useMemo(() => {
    const days: { date: string; label: string; count: number }[] = [];
    const today = new Date();
    for (let i = 29; i >= 0; i--) {
      const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() - i);
      const key = d.toISOString().slice(0, 10);
      days.push({
        date: key,
        label: d.toLocaleDateString("en", { month: "short", day: "numeric" }),
        count: 0,
      });
    }
    const map = new Map(days.map(d => [d.date, d]));
    for (const p of profiles) {
      if (!p.created_at) continue;
      const key = new Date(p.created_at).toISOString().slice(0, 10);
      const bucket = map.get(key);
      if (bucket) bucket.count += 1;
    }
    return days;
  }, [profiles]);

  // Listing status pie
  const listingStatusPie = useMemo(() => [
    { name: "Approved", value: totals.approved, color: "hsl(var(--success))" },
    { name: "Pending", value: totals.pending, color: "hsl(var(--warning))" },
    { name: "Rejected", value: totals.rejected, color: "hsl(var(--destructive))" },
  ].filter(x => x.value > 0), [totals]);

  // Most active landlords (by approved listing count)
  const mostActiveLandlords = useMemo(() => {
    const counts = new Map<string, number>();
    for (const h of hostels) {
      if (h.approval_status !== "approved") continue;
      counts.set(h.landlord_id, (counts.get(h.landlord_id) ?? 0) + 1);
    }
    return Array.from(counts.entries())
      .map(([landlord_id, count]) => ({
        landlord_id,
        count,
        name: profiles.find(p => p.id === landlord_id)?.full_name ?? "Unknown",
      }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);
  }, [hostels, profiles]);

  const mostSaved = useMemo(() =>
    favCounts.slice(0, 5).map(f => ({
      ...f,
      title: hostels.find(h => h.id === f.hostel_id)?.title ?? "Unknown",
    })),
  [favCounts, hostels]);

  return (
    <div className="space-y-6">
      {/* Users */}
      <section>
        <h2 className="mb-3 flex items-center gap-2 text-lg font-bold">
          <Users className="h-5 w-5 text-primary" /> Users
        </h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <MetricCard icon={<Users className="h-5 w-5" />} label="Total students" value={totals.students} tone="primary" />
          <MetricCard icon={<Home className="h-5 w-5" />} label="Total landlords" value={totals.landlords} tone="accent" />
          <MetricCard icon={<UserPlus className="h-5 w-5" />} label="New registrations (30d)"
            value={registrationsTrend.reduce((s, d) => s + d.count, 0)} tone="success" />
          <PlaceholderMetric icon={<Sparkles className="h-5 w-5" />} label="Active premium users" />
        </div>
      </section>

      {/* Listings */}
      <section>
        <h2 className="mb-3 flex items-center gap-2 text-lg font-bold">
          <Home className="h-5 w-5 text-primary" /> Listings
        </h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <MetricCard icon={<Home className="h-5 w-5" />} label="Total listings" value={totals.listings} />
          <MetricCard icon={<CheckCircle2 className="h-5 w-5" />} label="Approved" value={totals.approved} tone="success" />
          <MetricCard icon={<Clock className="h-5 w-5" />} label="Pending" value={totals.pending} tone="warning" />
          <MetricCard icon={<XCircle className="h-5 w-5" />} label="Rejected" value={totals.rejected} tone="destructive" />
        </div>
      </section>

      {/* Charts row */}
      <section className="grid gap-4 lg:grid-cols-2">
        <Card className="p-4">
          <h3 className="mb-1 font-bold">New registrations (last 30 days)</h3>
          <p className="mb-3 text-xs text-muted-foreground">Daily sign-ups across all roles.</p>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={registrationsTrend}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                <XAxis dataKey="label" tick={{ fontSize: 11 }} interval={4} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <RTooltip />
                <Line type="monotone" dataKey="count" stroke="hsl(var(--primary))" strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="p-4">
          <h3 className="mb-1 font-bold">Listing status</h3>
          <p className="mb-3 text-xs text-muted-foreground">Approval breakdown for all submitted hostels.</p>
          <div className="h-64">
            {listingStatusPie.length === 0 ? (
              <div className="flex h-full items-center justify-center text-sm text-muted-foreground">No listings yet</div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={listingStatusPie} dataKey="value" nameKey="name" innerRadius={50} outerRadius={90} paddingAngle={2}>
                    {listingStatusPie.map((entry, i) => <Cell key={i} fill={entry.color} />)}
                  </Pie>
                  <Legend />
                  <RTooltip />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
        </Card>
      </section>

      {/* Leaderboards */}
      <section className="grid gap-4 lg:grid-cols-2">
        <Card className="p-4">
          <h3 className="mb-1 flex items-center gap-2 font-bold">
            <Trophy className="h-4 w-4 text-warning" /> Most active landlords
          </h3>
          <p className="mb-3 text-xs text-muted-foreground">Ranked by approved listings.</p>
          {mostActiveLandlords.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">No landlords yet.</p>
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={mostActiveLandlords} layout="vertical" margin={{ left: 16 }}>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                  <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11 }} />
                  <YAxis type="category" dataKey="name" width={110} tick={{ fontSize: 11 }} />
                  <RTooltip />
                  <Bar dataKey="count" fill="hsl(var(--primary))" radius={[0, 6, 6, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>

        <Card className="p-4">
          <h3 className="mb-1 flex items-center gap-2 font-bold">
            <Heart className="h-4 w-4 text-destructive" /> Most saved properties
          </h3>
          <p className="mb-3 text-xs text-muted-foreground">Ranked by student favorites.</p>
          {loadingFavs ? (
            <p className="py-6 text-center text-sm text-muted-foreground">Loading…</p>
          ) : mostSaved.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">No favorites yet.</p>
          ) : (
            <ul className="divide-y">
              {mostSaved.map((m, i) => (
                <li key={m.hostel_id} className="flex items-center justify-between py-2.5">
                  <div className="flex items-center gap-3">
                    <span className="flex h-7 w-7 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary">{i + 1}</span>
                    <span className="line-clamp-1 text-sm font-medium">{m.title}</span>
                  </div>
                  <Badge variant="secondary">{m.count} {m.count === 1 ? "save" : "saves"}</Badge>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </section>

      {/* Placeholders for tracking-dependent widgets */}
      <section className="grid gap-4 lg:grid-cols-2">
        <MostViewed />
        <PlaceholderCard icon={<Search className="h-5 w-5" />} title="Most searched universities"
          note="Requires search-query logging. Enable analytics to populate this." />
      </section>
    </div>
  );
};

const MostViewed = () => {
  const [days, setDays] = useState(30);
  const [rows, setRows] = useState<{ hostel_id: string; title: string; views: number; visitors: number }[] | null>(null);
  useEffect(() => {
    let live = true;
    setRows(null);
    (supabase as any).rpc("admin_most_viewed", { _days: days }).then(({ data }: any) => { if (live) setRows(data ?? []); });
    return () => { live = false; };
  }, [days]);
  return (
    <Card className="p-5 shadow-card">
      <div className="flex items-center gap-2">
        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary"><Eye className="h-5 w-5" /></div>
        <h3 className="font-bold">Most viewed houses</h3>
        <div className="ml-auto flex gap-1">
          {[7, 30].map((d) => (
            <button key={d} type="button" onClick={() => setDays(d)}
              className={`rounded-full px-3 py-1 text-xs font-semibold ${days === d ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"}`}>{d} days</button>
          ))}
        </div>
      </div>
      <p className="mb-3 mt-1 text-xs text-muted-foreground">Views counted once per visitor per day. Your own and landlords' views of their own houses are not counted.</p>
      {rows === null ? (
        <p className="py-6 text-center text-sm text-muted-foreground">Loading…</p>
      ) : rows.length === 0 ? (
        <p className="py-6 text-center text-sm text-muted-foreground">No views yet. Counting starts as students open house pages.</p>
      ) : (
        <ul className="divide-y">
          {rows.map((r, i) => (
            <li key={r.hostel_id} className="flex items-center justify-between py-2.5">
              <div className="flex items-center gap-3">
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary">{i + 1}</span>
                <span className="line-clamp-1 text-sm font-medium">{r.title}</span>
              </div>
              <Badge variant="secondary">{r.views} {r.views === 1 ? "view" : "views"} · {r.visitors} {r.visitors === 1 ? "visitor" : "visitors"}</Badge>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
};

const toneMap: Record<string, string> = {
  primary: "bg-primary/10 text-primary",
  accent: "bg-accent/10 text-accent",
  success: "bg-success/10 text-success",
  warning: "bg-warning/10 text-warning",
  destructive: "bg-destructive/10 text-destructive",
  neutral: "bg-muted text-foreground",
};

const MetricCard = ({ icon, label, value, tone = "neutral" }: {
  icon: React.ReactNode; label: string; value: number | string; tone?: keyof typeof toneMap;
}) => (
  <Card className="flex items-center gap-3 p-4 shadow-card">
    <div className={`flex h-11 w-11 items-center justify-center rounded-xl ${toneMap[tone]}`}>{icon}</div>
    <div className="min-w-0">
      <div className="text-2xl font-extrabold">{value}</div>
      <div className="truncate text-xs text-muted-foreground">{label}</div>
    </div>
  </Card>
);

const PlaceholderMetric = ({ icon, label, hint }: { icon: React.ReactNode; label: string; hint?: string }) => (
  <Card className="flex items-center gap-3 p-4 shadow-card opacity-70">
    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-muted text-muted-foreground">{icon}</div>
    <div className="min-w-0">
      <div className="text-lg font-bold text-muted-foreground">{hint ?? "—"}</div>
      <div className="truncate text-xs text-muted-foreground">{label}</div>
      <Badge variant="outline" className="mt-1 text-[10px]">Coming soon</Badge>
    </div>
  </Card>
);

const PlaceholderCard = ({ icon, title, note }: { icon: React.ReactNode; title: string; note: string }) => (
  <Card className="flex flex-col gap-3 p-5 shadow-card opacity-80">
    <div className="flex items-center gap-2">
      <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-muted text-muted-foreground">{icon}</div>
      <h3 className="font-bold">{title}</h3>
      <Badge variant="outline" className="ml-auto text-[10px]">Coming soon</Badge>
    </div>
    <p className="text-sm text-muted-foreground">{note}</p>
  </Card>
);
