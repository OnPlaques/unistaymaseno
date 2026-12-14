import { Suspense, lazy, useCallback, useEffect, useMemo, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  CalendarCheck, Users, Bell, BellRing, Search, ArrowRight, AlertCircle, Trash2, CheckCheck, Inbox,
} from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { StudentSidebar, StudentTab, STUDENT_TITLES } from "@/components/StudentSidebar";
import { HostelPhoto } from "@/components/HostelPhoto";
import { CAMPUSES, Campus, formatKES, campusLabel } from "@/lib/unistay";
import { getRecentlyViewed, getContactedLandlords, pruneMissingHostels, ViewedItem, ContactedItem } from "@/lib/localTracking";
import { PushNotifyCard } from "@/components/PushNotifyCard";
import { listFollows, removeFollow, Follow } from "@/lib/assistant";

const AssistantWidget = lazy(() => import("@/components/assistant/AssistantWidget"));

const TABS = Object.keys(STUDENT_TITLES) as StudentTab[];

type HostelLite = { id: string; title: string | null; photos: string[] | null; campus: string | null };
type Booking = { id: string; hostel_id: string; status: string; created_at: string; reservation_expires_at: string | null };
type Waiting = { id: string; hostel_id: string; created_at: string };
type Notif = { id: string; title: string; body: string | null; link: string | null; read: boolean; created_at: string };

const STATUS: Record<string, { label: string; cls: string }> = {
  pending: { label: "Awaiting confirmation", cls: "bg-amber-100 text-amber-800" },
  active: { label: "Confirmed", cls: "bg-emerald-100 text-emerald-800" },
  declined: { label: "Declined", cls: "bg-rose-100 text-rose-800" },
  ended: { label: "Ended", cls: "bg-slate-100 text-slate-700" },
  expired: { label: "Expired", cls: "bg-slate-100 text-slate-700" },
  cancelled: { label: "Cancelled", cls: "bg-slate-100 text-slate-700" },
};

const greeting = () => {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
};

const ago = (iso: string) => {
  const s = Math.max(1, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (s < 3600) return `${Math.max(1, Math.floor(s / 60))} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  return new Date(iso).toLocaleDateString();
};

const Panel = ({ title, action, children }: { title?: string; action?: React.ReactNode; children: React.ReactNode }) => (
  <section className="rounded-2xl border border-slate-200 bg-white shadow-sm">
    {(title || action) && (
      <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
        <h2 className="text-base font-semibold text-slate-900">{title}</h2>
        {action}
      </div>
    )}
    <div className="p-5">{children}</div>
  </section>
);

const Empty = ({ icon: Icon, title, text, cta }: { icon: typeof Inbox; title: string; text: string; cta?: React.ReactNode }) => (
  <div className="flex flex-col items-center px-4 py-10 text-center">
    <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-500"><Icon className="h-6 w-6" /></div>
    <p className="text-sm font-semibold text-slate-900">{title}</p>
    <p className="mt-1 max-w-sm text-sm text-slate-500">{text}</p>
    {cta && <div className="mt-4">{cta}</div>}
  </div>
);

const Thumb = ({ src, alt }: { src?: string | null; alt: string }) => (
  <div className="h-16 w-20 shrink-0 overflow-hidden rounded-lg bg-slate-100">
    {src && <HostelPhoto src={src} alt={alt} className="h-full w-full object-cover" />}
  </div>
);

const StudentDashboard = () => {
  const { user, signOut } = useAuth();
  const { hash } = useLocation();
  const navigate = useNavigate();

  const tab: StudentTab = useMemo(() => {
    const h = hash.replace("#", "") as StudentTab;
    return TABS.includes(h) ? h : "overview";
  }, [hash]);
  const select = useCallback((t: StudentTab) => {
    navigate({ hash: t === "overview" ? "" : `#${t}` }, { replace: false });
    window.scrollTo({ top: 0 });
  }, [navigate]);

  const [loading, setLoading] = useState(true);
  const [fullName, setFullName] = useState("");
  const [campus, setCampus] = useState<Campus | "">("");
  const [gender, setGender] = useState<"male" | "female" | "">("");
  const [savedCampus, setSavedCampus] = useState("");
  const [savedGender, setSavedGender] = useState("");
  const [saving, setSaving] = useState(false);

  const [bookings, setBookings] = useState<Booking[]>([]);
  const [waiting, setWaiting] = useState<Waiting[]>([]);
  const [hostels, setHostels] = useState<Record<string, HostelLite>>({});
  const [notifs, setNotifs] = useState<Notif[]>([]);
  const [follows, setFollows] = useState<Follow[]>([]);
  const [matches, setMatches] = useState(0);
  const [viewed, setViewed] = useState<ViewedItem[]>([]);
  const [contacted, setContacted] = useState<ContactedItem[]>([]);

  const meta: any = user?.user_metadata ?? {};
  const displayName = (fullName || meta.full_name || meta.name || "").trim();
  const firstName = displayName.split(/\s+/)[0] || "";
  const unread = notifs.filter((n) => !n.read).length;
  const activeBookings = bookings.filter((b) => b.status === "pending" || b.status === "active");
  const profileDone = !!savedCampus && !!savedGender;

  const load = useCallback(async () => {
    if (!user) return;
    const sb: any = supabase;
    const [p, b, w, n, f, m] = await Promise.all([
      sb.from("profiles").select("full_name,campus,gender").eq("id", user.id).maybeSingle(),
      sb.from("booking_requests").select("id,hostel_id,status,created_at,reservation_expires_at").eq("student_id", user.id).order("created_at", { ascending: false }),
      sb.from("waiting_list").select("id,hostel_id,created_at").eq("student_id", user.id).order("created_at", { ascending: false }),
      sb.from("notifications").select("id,title,body,link,read,created_at").eq("user_id", user.id).order("created_at", { ascending: false }).limit(50),
      listFollows(),
      sb.from("roommate_matches").select("id", { count: "exact", head: true }).or(`student_a.eq.${user.id},student_b.eq.${user.id}`),
    ]);
    if (p.data) {
      if (p.data.full_name) setFullName(p.data.full_name);
      setCampus((p.data.campus as Campus) ?? "");
      setSavedCampus(p.data.campus ?? "");
      if (p.data.gender === "male" || p.data.gender === "female") { setGender(p.data.gender); setSavedGender(p.data.gender); }
    }
    const bk: Booking[] = b.data ?? [];
    const wl: Waiting[] = w.data ?? [];
    setBookings(bk); setWaiting(wl);
    setNotifs(n.data ?? []);
    setFollows(f);
    setMatches(m.count ?? 0);
    const ids = Array.from(new Set([...bk, ...wl].map((x) => x.hostel_id)));
    if (ids.length) {
      const { data } = await sb.from("hostels").select("id,title,photos,campus").in("id", ids);
      setHostels(Object.fromEntries(((data ?? []) as HostelLite[]).map((h) => [h.id, h])));
    }
    setLoading(false);
  }, [user]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    setViewed(getRecentlyViewed()); setContacted(getContactedLandlords());
    // Houses saved on this phone can be deleted later. Remove the ones that are gone.
    const saved = Array.from(new Set([
      ...getRecentlyViewed().map((v) => v.id),
      ...getContactedLandlords().map((c) => c.hostelId),
    ]));
    if (saved.length === 0) return;
    let cancelled = false;
    (supabase as any).from("hostels_public").select("id").in("id", saved).then(({ data, error }: any) => {
      if (cancelled || error) return;
      pruneMissingHostels(saved, new Set((data ?? []).map((h: any) => h.id as string)));
      setViewed(getRecentlyViewed()); setContacted(getContactedLandlords());
    });
    return () => { cancelled = true; };
  }, []);

  const markAllRead = async () => {
    if (!user || unread === 0) return;
    setNotifs((l) => l.map((x) => ({ ...x, read: true })));
    const { error } = await (supabase as any).from("notifications").update({ read: true }).eq("user_id", user.id).eq("read", false);
    if (error) { toast.error("Could not update notifications"); load(); }
  };
  const openNotif = async (n: Notif) => {
    if (!n.read) {
      setNotifs((l) => l.map((x) => (x.id === n.id ? { ...x, read: true } : x)));
      await (supabase as any).from("notifications").update({ read: true }).eq("id", n.id);
    }
    if (n.link) navigate(n.link);
  };
  const leaveWaiting = async (id: string) => {
    const prev = waiting;
    setWaiting((l) => l.filter((x) => x.id !== id));
    const { error } = await (supabase as any).from("waiting_list").delete().eq("id", id);
    if (error) { setWaiting(prev); toast.error("Could not leave the waiting list"); } else toast.success("Removed from waiting list");
  };
  const stopFollow = async (id: string) => {
    const prev = follows;
    setFollows((l) => l.filter((x) => x.id !== id));
    if (!(await removeFollow(id))) { setFollows(prev); toast.error("Could not stop this alert"); } else toast.success("Alert stopped");
  };
  const saveProfile = async () => {
    if (!user) return;
    if (!campus || !gender) { toast.error("Campus and gender are required"); return; }
    setSaving(true);
    const { error } = await supabase.from("profiles").update({ campus, gender }).eq("id", user.id);
    setSaving(false);
    if (error) { toast.error(error.message); return; }
    setSavedCampus(campus); setSavedGender(gender);
    toast.success("Profile updated");
  };

  const stats: { label: string; value: number; tab: StudentTab; icon: typeof Bell }[] = [
    { label: "Active reservations", value: activeBookings.length, tab: "reservations", icon: CalendarCheck },
    { label: "Unread notifications", value: unread, tab: "notifications", icon: Bell },
    { label: "House alerts", value: follows.length, tab: "alerts", icon: BellRing },
    { label: "Roommate matches", value: matches, tab: "roommates", icon: Users },
  ];

  const hostelTitle = (id: string) => hostels[id]?.title || "House";

  const bookingRow = (b: Booking) => {
    const h = hostels[b.hostel_id];
    const st = STATUS[b.status] ?? { label: b.status, cls: "bg-slate-100 text-slate-700" };
    return (
      <li key={b.id}>
        <Link to={`/hostels/${b.hostel_id}`} className="flex items-center gap-4 rounded-xl border border-slate-200 p-3 transition hover:border-amber-300 hover:shadow-sm">
          <Thumb src={h?.photos?.[0]} alt={hostelTitle(b.hostel_id)} />
          <div className="flex min-w-0 flex-1 flex-col gap-1.5 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-slate-900">{hostelTitle(b.hostel_id)}</p>
            <p className="text-xs text-slate-500">
              Requested {new Date(b.created_at).toLocaleDateString()}
              {b.status === "active" && b.reservation_expires_at && ` · held until ${new Date(b.reservation_expires_at).toLocaleDateString()}`}
            </p>
          </div>
          <span className={`w-fit shrink-0 rounded-full px-2.5 py-1 text-xs font-medium ${st.cls}`}>{st.label}</span>
          </div>
        </Link>
      </li>
    );
  };

  const viewedCard = (v: ViewedItem) => (
    <Link key={v.id} to={`/hostels/${v.id}`} className="flex gap-3 rounded-xl border border-slate-200 p-2.5 transition hover:border-amber-300 hover:shadow-sm">
      <Thumb src={v.photo} alt={v.title} />
      <div className="min-w-0 flex-1">
        <p className="line-clamp-1 text-sm font-semibold text-slate-900">{v.title}</p>
        {v.campus && <p className="text-xs text-slate-500">{campusLabel(v.campus as Campus)}</p>}
        {v.rent != null && <p className="mt-0.5 text-xs font-medium text-amber-700">{formatKES(v.rent)}<span className="text-slate-500">/{v.billing_period === "semester" ? "sem" : "mo"}</span></p>}
      </div>
    </Link>
  );

  const skeleton = <div className="space-y-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-20 w-full rounded-xl" />)}</div>;

  const findBtn = <Button asChild size="sm" className="bg-amber-500 text-white hover:bg-amber-600"><Link to="/#accommodation"><Search className="mr-1.5 h-4 w-4" />Find a house</Link></Button>;

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 lg:flex-row">
      <StudentSidebar
        active={tab}
        onSelect={select}
        counts={{ reservations: activeBookings.length, notifications: unread, alerts: follows.length }}
        displayName={displayName}
        email={displayName ? undefined : user?.email ?? undefined}
        onSignOut={signOut}
      />

      <main className="min-w-0 flex-1">
        <div key={tab} className="mx-auto max-w-5xl animate-in fade-in duration-300 px-4 py-6 sm:px-6 lg:px-10 lg:py-10">
          {tab === "overview" && (
            <div className="space-y-6">
              <div>
                <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">{greeting()}{firstName ? `, ${firstName}` : ""}</h1>
                <p className="mt-1 text-sm text-slate-500">Here is where your housing search stands.</p>
              </div>
              <PushNotifyCard topic="new houses in your area and your reservation updates" />

              {!loading && !profileDone && (
                <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4">
                  <AlertCircle className="h-5 w-5 shrink-0 text-amber-600" />
                  <p className="min-w-0 flex-1 text-sm text-amber-900">Add your campus and gender to unlock the roommate finder.</p>
                  <Button size="sm" onClick={() => select("profile")} className="bg-amber-500 text-white hover:bg-amber-600">Complete profile</Button>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                {stats.map(({ label, value, tab: t, icon: Icon }) => (
                  <button key={label} type="button" onClick={() => select(t)} className="group rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-amber-300 hover:shadow-md">
                    <div className="flex items-center justify-between">
                      <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-100 text-slate-600 transition group-hover:bg-amber-100 group-hover:text-amber-700"><Icon className="h-[18px] w-[18px]" /></span>
                      <ArrowRight className="h-4 w-4 text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-amber-600" />
                    </div>
                    {loading ? <Skeleton className="mt-3 h-8 w-10" /> : <p className="mt-3 text-3xl font-bold text-slate-900">{value}</p>}
                    <p className="text-xs text-slate-500">{label}</p>
                  </button>
                ))}
              </div>

              <div className="grid gap-6 lg:grid-cols-5">
                <div className="lg:col-span-3">
                  <Panel title="Recently viewed" action={viewed.length > 0 ? <button type="button" onClick={() => select("activity")} className="text-sm font-medium text-amber-700 hover:underline">See all</button> : undefined}>
                    {viewed.length === 0 ? (
                      <Empty icon={Search} title="No houses viewed yet" text="Houses you open will appear here so you can find them again." cta={findBtn} />
                    ) : (
                      <div className="grid gap-3 sm:grid-cols-2">{viewed.slice(0, 4).map(viewedCard)}</div>
                    )}
                  </Panel>
                </div>
                <div className="lg:col-span-2">
                  <Panel title="Next steps">
                    <ul className="space-y-2">
                      {[
                        { t: "Browse available houses", d: "Filter by campus, price and room type.", to: "/#accommodation" },
                        { t: "Find a roommate", d: "Match with students who suit you.", to: "/roommates" },
                      ].map((a) => (
                        <li key={a.t}>
                          <Link to={a.to} className="group flex items-center gap-3 rounded-xl p-3 transition hover:bg-slate-50">
                            <div className="min-w-0 flex-1">
                              <p className="text-sm font-semibold text-slate-900">{a.t}</p>
                              <p className="text-xs text-slate-500">{a.d}</p>
                            </div>
                            <ArrowRight className="h-4 w-4 text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-amber-600" />
                          </Link>
                        </li>
                      ))}
                      <li>
                        <button type="button" onClick={() => select("alerts")} className="group flex w-full items-center gap-3 rounded-xl p-3 text-left transition hover:bg-slate-50">
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-semibold text-slate-900">Get notified about new houses</p>
                            <p className="text-xs text-slate-500">Ask the assistant to alert you for an area.</p>
                          </div>
                          <ArrowRight className="h-4 w-4 text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-amber-600" />
                        </button>
                      </li>
                    </ul>
                  </Panel>
                </div>
              </div>
            </div>
          )}

          {tab === "reservations" && (
            <div className="space-y-6">
              <h1 className="text-2xl font-bold text-slate-900">Reservations</h1>
              <Panel title="Your requests">
                {loading ? skeleton : bookings.length === 0 ? (
                  <Empty icon={CalendarCheck} title="No reservations yet" text="When you reserve a house, its status will be tracked here." cta={findBtn} />
                ) : <ul className="space-y-3">{bookings.map(bookingRow)}</ul>}
              </Panel>
              <Panel title="Waiting list">
                {loading ? skeleton : waiting.length === 0 ? (
                  <p className="py-4 text-center text-sm text-slate-500">You are not on any waiting list.</p>
                ) : (
                  <ul className="space-y-3">
                    {waiting.map((w) => (
                      <li key={w.id} className="flex items-center gap-4 rounded-xl border border-slate-200 p-3">
                        <Link to={`/hostels/${w.hostel_id}`} className="flex min-w-0 flex-1 items-center gap-4">
                          <Thumb src={hostels[w.hostel_id]?.photos?.[0]} alt={hostelTitle(w.hostel_id)} />
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-slate-900">{hostelTitle(w.hostel_id)}</p>
                            <p className="text-xs text-slate-500">Joined {new Date(w.created_at).toLocaleDateString()}</p>
                          </div>
                        </Link>
                        <Button size="sm" variant="outline" onClick={() => leaveWaiting(w.id)}>Leave</Button>
                      </li>
                    ))}
                  </ul>
                )}
              </Panel>
            </div>
          )}

          {tab === "roommates" && (
            <div className="space-y-6">
              <h1 className="text-2xl font-bold text-slate-900">Roommates</h1>
              <Panel>
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
                  <div className="flex-1">
                    <p className="text-3xl font-bold text-slate-900">{loading ? "-" : matches}</p>
                    <p className="text-sm text-slate-500">{matches === 1 ? "match found" : "matches found"}</p>
                    <p className="mt-3 max-w-md text-sm text-slate-600">The roommate finder pairs you with students on your campus whose habits and budget fit yours.</p>
                    {!profileDone && !loading && <p className="mt-2 text-sm text-amber-700">Complete your profile first: campus and gender are required.</p>}
                  </div>
                  {profileDone
                    ? <Button asChild className="bg-amber-500 text-white hover:bg-amber-600"><Link to="/roommates">Open roommate finder</Link></Button>
                    : <Button onClick={() => select("profile")} className="bg-amber-500 text-white hover:bg-amber-600">Complete profile</Button>}
                </div>
              </Panel>
            </div>
          )}

          {tab === "notifications" && (
            <div className="space-y-6">
              <div className="flex items-center justify-between gap-3">
                <h1 className="text-2xl font-bold text-slate-900">Notifications</h1>
                <Button size="sm" variant="outline" disabled={unread === 0} onClick={markAllRead}><CheckCheck className="mr-1.5 h-4 w-4" />Mark all read</Button>
              </div>
              <Panel>
                {loading ? skeleton : notifs.length === 0 ? (
                  <Empty icon={Bell} title="You are all caught up" text="Updates about your reservations and alerts will show here." />
                ) : (
                  <ul className="-my-2 divide-y divide-slate-100">
                    {notifs.map((n) => (
                      <li key={n.id}>
                        <button type="button" onClick={() => openNotif(n)} className="flex w-full items-start gap-3 py-3 text-left transition hover:bg-slate-50">
                          <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${n.read ? "bg-transparent" : "bg-amber-500"}`} aria-hidden />
                          <div className="min-w-0 flex-1">
                            <p className={`text-sm ${n.read ? "text-slate-700" : "font-semibold text-slate-900"}`}>{n.title}</p>
                            {n.body && <p className="mt-0.5 line-clamp-2 text-sm text-slate-500">{n.body}</p>}
                          </div>
                          <span className="shrink-0 text-xs text-slate-400">{ago(n.created_at)}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </Panel>
            </div>
          )}

          {tab === "alerts" && (
            <div className="space-y-6">
              <div>
                <h1 className="text-2xl font-bold text-slate-900">House alerts</h1>
                <p className="mt-1 text-sm text-slate-500">You will be notified when a matching house is approved.</p>
                <div className="mt-3"><PushNotifyCard mode="setting" topic="new houses in your area" /></div>
              </div>
              <Panel>
                {loading ? skeleton : follows.length === 0 ? (
                  <Empty icon={BellRing} title="No alerts yet" text="Ask the UniStay assistant to notify you when a house appears in your area and budget. It will show up here." />
                ) : (
                  <ul className="space-y-3">
                    {follows.map((f) => (
                      <li key={f.id} className="flex items-center gap-4 rounded-xl border border-slate-200 p-4">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-amber-100 text-amber-700"><BellRing className="h-5 w-5" /></div>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-semibold text-slate-900">{f.location_label || campusLabel(f.campus_code as Campus)}</p>
                          <p className="text-xs text-slate-500">
                            {[f.room_type?.replace(/_/g, " "), f.max_budget ? `up to ${formatKES(f.max_budget)}` : null].filter(Boolean).join(" · ") || "Any room type and budget"}
                          </p>
                        </div>
                        <Button size="sm" variant="outline" onClick={() => stopFollow(f.id)}><Trash2 className="mr-1.5 h-4 w-4" />Stop</Button>
                      </li>
                    ))}
                  </ul>
                )}
              </Panel>
            </div>
          )}

          {tab === "activity" && (
            <div className="space-y-6">
              <h1 className="text-2xl font-bold text-slate-900">Activity</h1>
              <Panel title="Recently viewed">
                {viewed.length === 0 ? <p className="py-4 text-center text-sm text-slate-500">Houses you open will appear here.</p>
                  : <div className="grid gap-3 sm:grid-cols-2">{viewed.map(viewedCard)}</div>}
              </Panel>
              <Panel title="Landlords you contacted">
                {contacted.length === 0 ? <p className="py-4 text-center text-sm text-slate-500">Landlords you call or message from a listing will appear here.</p> : (
                  <ul className="-my-2 divide-y divide-slate-100">
                    {contacted.map((c) => (
                      <li key={c.hostelId} className="flex items-center justify-between gap-3 py-3">
                        <Link to={`/hostels/${c.hostelId}`} className="min-w-0 truncate text-sm font-semibold text-slate-900 hover:underline">{c.hostelTitle}</Link>
                        <span className="shrink-0 text-xs text-slate-500">{new Date(c.contactedAt).toLocaleDateString()}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </Panel>
            </div>
          )}

          {tab === "profile" && (
            <div className="space-y-6">
              <h1 className="text-2xl font-bold text-slate-900">Profile</h1>
              <Panel title="Your details">
                <div className="grid gap-5 md:grid-cols-2">
                  {displayName ? (
                    <div><Label>Name</Label><Input value={displayName} readOnly className="mt-1.5 bg-slate-50" /></div>
                  ) : (
                    <div><Label>Email</Label><Input value={user?.email ?? ""} readOnly className="mt-1.5 bg-slate-50" /></div>
                  )}
                  <div />
                  <div>
                    <Label>Campus *</Label>
                    <Select value={campus} onValueChange={(v) => setCampus(v as Campus)}>
                      <SelectTrigger className="mt-1.5"><SelectValue placeholder="Select your campus" /></SelectTrigger>
                      <SelectContent>{CAMPUSES.map((c) => <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>)}</SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label>Gender *</Label>
                    <Select value={gender} onValueChange={(v) => setGender(v as "male" | "female")}>
                      <SelectTrigger className="mt-1.5"><SelectValue placeholder="Select your gender" /></SelectTrigger>
                      <SelectContent><SelectItem value="male">Male</SelectItem><SelectItem value="female">Female</SelectItem></SelectContent>
                    </Select>
                  </div>
                </div>
                <p className="mt-4 text-xs text-slate-500">Campus and gender are required to use the roommate finder.</p>
                <Button onClick={saveProfile} disabled={saving || !campus || !gender} className="mt-4 bg-amber-500 text-white hover:bg-amber-600">{saving ? "Saving..." : "Save changes"}</Button>
              </Panel>
            </div>
          )}
        </div>
      </main>

      <Suspense fallback={null}><AssistantWidget /></Suspense>
    </div>
  );
};

export default StudentDashboard;
