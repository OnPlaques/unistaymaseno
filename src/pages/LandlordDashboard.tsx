import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Plus, Trash2, Home, ShieldCheck, ShieldAlert, Check, X, Clock, MapPin, AlertTriangle, MessageCircle, Pencil, ExternalLink, Building2, Minus } from "lucide-react";
import { campusLabel, formatKES } from "@/lib/unistay";
import type { Database } from "@/integrations/supabase/types";
import { HostelPhoto } from "@/components/HostelPhoto";
import { backfillWebVariants } from "@/lib/photoVariants";
import { LandlordSidebar, LandlordTab, LANDLORD_TITLES } from "@/components/LandlordSidebar";
import { lazyNamed } from "@/lib/lazy";
import { PushNotifyCard } from "@/components/PushNotifyCard";
import { LandlordContactCard } from "@/components/LandlordContactCard";
import { LandlordVerificationCard } from "@/components/LandlordVerificationCard";

const LandlordOnboarding = lazyNamed(() => import("@/components/LandlordOnboarding"), "LandlordOnboarding");
import {
  landlordConfirmReservation, landlordDeclineReservation, landlordMarkMovedIn,
  formatCountdown,
} from "@/lib/reservations";
import { toast } from "sonner";

type Hostel = Database["public"]["Tables"]["hostels"]["Row"];
type Profile = Database["public"]["Tables"]["profiles"]["Row"];

type BookingRow = {
  id: string; hostel_id: string; student_id: string; landlord_id: string;
  student_confirmed: boolean; landlord_confirmed: boolean; status: string;
  created_at: string; confirmed_at: string | null;
  reservation_expires_at: string | null;
  cancelled_at: string | null; cancellation_reason: string | null;
  room_type_id?: string | null;
};

type RoomType = { id: string; hostel_id: string; rooms_total: number; people_per_room: number; places_available: number; price_per_person: number; gender: string };
const genderLabel = (g: string) => g === "male" ? "Boys" : g === "female" ? "Girls" : "Anyone";

// The admin stores the rejection reason as "Rejected: <reason>" in fraud_flags.
const rejectionReason = (h: Hostel) => {
  const flag = (h.fraud_flags ?? []).find(f => f.startsWith("Rejected:"));
  return flag ? flag.replace(/^Rejected:\s*/, "") : null;
};

const initials = (name: string) =>
  name.split(/\s+/).filter(Boolean).slice(0, 2).map(p => p[0]?.toUpperCase()).join("") || "S";

const LandlordDashboard = () => {
  const { user, signOut } = useAuth();
  const { search, hash } = useLocation();
  const navigate = useNavigate();
  const tab: LandlordTab = useMemo(() => {
    const h = hash.replace("#", "") as LandlordTab;
    return h in LANDLORD_TITLES ? h : "overview";
  }, [hash]);
  const goTab = useCallback((t: LandlordTab) => {
    navigate({ hash: t === "overview" ? "" : `#${t}` }, { replace: false });
    window.scrollTo({ top: 0 });
  }, [navigate]);
  const [hostels, setHostels] = useState<Hostel[]>([]);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [verifStatus, setVerifStatus] = useState<string | null>(null);
  const [verifNote, setVerifNote] = useState<string | null>(null);
  const [onboardOpen, setOnboardOpen] = useState(new URLSearchParams(search).get("new") === "1");
  const [bookings, setBookings] = useState<BookingRow[]>([]);
  const [studentNames, setStudentNames] = useState<Record<string, string>>({});
  const [loaded, setLoaded] = useState(false);
  const [editing, setEditing] = useState<Hostel | null>(null);
  const [onboardKind, setOnboardKind] = useState<"house" | "hostel">("house");
  const [roomTypes, setRoomTypes] = useState<RoomType[]>([]);

  const load = async () => {
    if (!user) return;
    const [{ data: hs }, { data: pr }, { data: ver }, { data: bk }] = await Promise.all([
      supabase.from("hostels").select("*").eq("landlord_id", user.id).order("created_at", { ascending: false }),
      supabase.from("profiles").select("*").eq("id", user.id).maybeSingle(),
      supabase.from("landlord_verifications").select("status, admin_notes").eq("user_id", user.id).maybeSingle(),
      (supabase as any).from("booking_requests").select("*").eq("landlord_id", user.id).order("created_at", { ascending: false }),
    ]);
    setHostels(hs ?? []);
    backfillWebVariants(user.id, (hs ?? []).flatMap(h => h.photos ?? []));
    const hostelIds = (hs ?? []).filter((h: any) => h.listing_kind === "hostel").map(h => h.id);
    if (hostelIds.length) {
      const { data: rts } = await (supabase as any).from("hostel_room_types").select("*").in("hostel_id", hostelIds).order("sort_order");
      setRoomTypes((rts as RoomType[]) ?? []);
    } else setRoomTypes([]);
    setProfile(pr);
    setVerifStatus(ver?.status ?? null);
    setVerifNote((ver as any)?.admin_notes ?? null);
    const bkRows = (bk as BookingRow[]) ?? [];
    setBookings(bkRows);
    const ids = Array.from(new Set(bkRows.map(b => b.student_id)));
    if (ids.length) {
      const { data: profs } = await supabase.from("profiles").select("id, full_name").in("id", ids);
      const map: Record<string, string> = {};
      for (const p of profs ?? []) map[p.id] = p.full_name || "Student";
      setStudentNames(map);
    }
    setLoaded(true);
  };
  useEffect(() => { load(); }, [user?.id]);
  // Warm the listing form so "Add listing" opens instantly instead of flashing.
  useEffect(() => { const t = setTimeout(() => { import("@/components/LandlordOnboarding"); }, 600); return () => clearTimeout(t); }, []);
  useEffect(() => { if (new URLSearchParams(search).get("new") === "1") setOnboardOpen(true); }, [search]);

  const hostelTitle = (id: string) => hostels.find(h => h.id === id)?.title ?? "—";

  const confirmReservation = async (b: BookingRow) => {
    const { error } = await landlordConfirmReservation(b.id);
    if (error) { toast.error(error.message); return; }
    toast.success("Reservation confirmed");
    load();
  };
  const declineReservation = async (b: BookingRow) => {
    const { error } = await landlordDeclineReservation(b.id);
    if (error) { toast.error(error.message); return; }
    toast.success("Reservation declined");
    load();
  };
  const markMovedIn = async (b: BookingRow) => {
    if (!confirm("Confirm that you and the student have agreed and they are taking the house? The listing will be marked as booked and hidden from other students.")) return;
    const { error } = await landlordMarkMovedIn(b.id);
    if (error) { toast.error(error.message); return; }
    toast.success("Agreement confirmed — listing marked as booked");
    load();
  };

  const approved = hostels.filter(h => h.approval_status === "approved");
  const pending = hostels.filter(h => h.approval_status === "pending");
  const rejected = hostels.filter(h => h.approval_status === "rejected");
  const waiting = useMemo(() => bookings.filter(b => b.status === "pending"), [bookings]);
  const soonest = useMemo(() => {
    const times = waiting.map(b => b.reservation_expires_at).filter(Boolean) as string[];
    times.sort();
    return times[0] ?? null;
  }, [waiting]);

  if (profile?.banned) {
    return (
      <div className="min-h-screen bg-background">
        <div className="container py-20 text-center">
          <ShieldAlert className="mx-auto mb-3 h-10 w-10 text-destructive" />
          <h1 className="text-2xl font-bold">Account suspended</h1>
          <p className="mt-2 text-muted-foreground">Your account has been suspended by an admin. Please contact support.</p>
        </div>
      </div>
    );
  }

  const firstName = profile?.full_name?.split(" ")[0];
  const isVerified = verifStatus === "approved" || profile?.id_verified;
  const hasAttention = waiting.length > 0 || rejected.length > 0;
  const firstLogin = loaded && hostels.length === 0;

  const AddButton = ({ className = "" }: { className?: string }) => (
    <Button className={`h-12 bg-gradient-primary px-6 text-base font-bold ${className}`} onClick={() => { setOnboardKind("house"); setOnboardOpen(true); }}>
      <Plus className="mr-2 h-5 w-5" />Add property
    </Button>
  );
  const AddHostelButton = ({ className = "" }: { className?: string }) => (
    <Button variant="outline" className={`h-12 px-6 text-base font-bold ${className}`} onClick={() => { setOnboardKind("hostel"); setOnboardOpen(true); }}>
      <Building2 className="mr-2 h-5 w-5" />List a hostel
    </Button>
  );
  const adjustPlaces = async (rt: RoomType, delta: number) => {
    const next = Math.max(0, Math.min(rt.rooms_total * rt.people_per_room, rt.places_available + delta));
    if (next === rt.places_available) return;
    const { error } = await (supabase as any).from("hostel_room_types").update({ places_available: next }).eq("id", rt.id);
    if (error) { toast.error(error.message); return; }
    load();
  };

  return (
    <div className="min-h-screen bg-[#f4f5f9] text-[#101828] lg:flex">
      {onboardOpen && <Suspense fallback={null}><LandlordOnboarding kind={onboardKind} onDone={() => { setOnboardOpen(false); load(); }} onClose={() => { setOnboardOpen(false); load(); }} /></Suspense>}
      <EditListingDialog hostel={editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); load(); }} />

      <LandlordSidebar
        active={tab}
        onSelect={goTab}
        counts={{ requests: waiting.length }}
        displayName={profile?.full_name ?? ""}
        email={loaded ? user?.email ?? undefined : undefined}
        verified={loaded ? !!isVerified : null}
        onAddHouse={() => { setOnboardKind("house"); setOnboardOpen(true); }}
        onAddHostel={() => { setOnboardKind("hostel"); setOnboardOpen(true); }}
        onSignOut={() => signOut()}
      />

      <main className="min-w-0 flex-1 px-4 py-6 sm:px-6 lg:px-9 lg:py-8">
        <div key={tab} className="mx-auto max-w-5xl animate-in fade-in-0 space-y-6 duration-200">
          <h1 className="hidden text-[30px] font-extrabold tracking-tight lg:block">{LANDLORD_TITLES[tab]}</h1>

          {!loaded && (
            <div className="space-y-4" aria-busy="true" aria-label="Loading">
              <Skeleton className="h-24 rounded-xl" />
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-24 rounded-xl" />)}</div>
            </div>
          )}

          {loaded && profile?.flagged && (
            <Card className="border-warning bg-warning/10 p-4 text-sm text-muted-foreground">
              <div className="flex items-center gap-2 font-semibold text-foreground"><ShieldAlert className="h-4 w-4 text-warning" />Pending manual review</div>
              <p className="mt-1">Your verification needs admin review, but you can still manage your listings from this dashboard.</p>
            </Card>
          )}

          {loaded && tab === "overview" && (<>
          {/* Header */}
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
                {firstLogin ? `Welcome to UniStay${firstName ? `, ${firstName}` : ""}` : `Welcome back${firstName ? `, ${firstName}` : ""}`}
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                {firstLogin ? "A few small steps and your hostel is in front of Maseno students." : "Here is what needs you today."}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {isVerified ? (
                <span className="inline-flex items-center rounded-full bg-success px-3 py-1 text-xs font-bold text-success-foreground"><ShieldCheck className="mr-1 h-3.5 w-3.5" />Verified</span>
              ) : (
                <span className="inline-flex items-center rounded-full bg-warning px-3 py-1 text-xs font-bold text-warning-foreground"><ShieldAlert className="mr-1 h-3.5 w-3.5" />Not verified yet</span>
              )}
            </div>
          </div>

          <PushNotifyCard topic="new reservation requests and other important updates" />

          {!isVerified && <div><LandlordVerificationCard verified={!!isVerified} status={verifStatus} adminNote={verifNote} flagged={!!profile?.flagged} hasId={!!(profile as any)?.id_document_url} onChanged={load} /></div>}

          {/* First login checklist */}
          {firstLogin && (
            <div className="grid gap-5 lg:grid-cols-[1fr_300px]">
              <Card className="space-y-2 p-6 shadow-card">
                <h2 className="text-xl font-bold">Get your first property live</h2>

                <div className="flex gap-4 rounded-2xl border-2 border-primary bg-secondary/40 p-5">
                  <StepDot n={1} active />
                  <div className="min-w-0 flex-1 space-y-3">
                    <div>
                      <div className="text-lg font-bold">Add your first property</div>
                      <p className="mt-1 text-sm text-muted-foreground">Takes about 5 minutes. We check that the property is near a Maseno campus, so keep your phone's location on.</p>
                    </div>
                    <div className="flex flex-wrap gap-2"><AddButton /><AddHostelButton /></div>
                  </div>
                </div>

                <Step n={2} title="We review it" text="An admin checks your photos and location, usually within a day." />
                <Step n={3} title="You go live" text="Students can find your property, save it and send reservation requests." />
              </Card>

              <div className="space-y-4">
                <Card className="p-5">
                  <h2 className="mb-3 font-bold">Have these ready</h2>
                  <ul className="space-y-3 text-sm">
                    {[
                      "Your phone with location switched on",
                      "Clear photos of the rooms, taken in daylight",
                      "Rent, deposit and what is included",
                      "Your WhatsApp number",
                    ].map(t => (
                      <li key={t} className="flex items-start gap-2"><Check className="mt-0.5 h-4 w-4 shrink-0 text-success" />{t}</li>
                    ))}
                  </ul>
                </Card>
                <Card className="bg-success/10 p-5 text-sm">
                  <div className="font-bold">Free to list. No fees.</div>
                  <p className="mt-1 text-muted-foreground">Everything on UniStay is free for landlords right now.</p>
                </Card>
              </div>
            </div>
          )}

          {/* Needs your attention */}
          {!firstLogin && loaded && (
            hasAttention ? (
              <Card className="space-y-1 border-warning/60 bg-warning/10 p-5">
                <h2 className="mb-2 flex items-center gap-2 font-bold"><AlertTriangle className="h-4 w-4 text-warning-foreground" />Needs your attention</h2>
                {waiting.length > 0 && (
                  <div className="flex flex-wrap items-center gap-3 border-t border-warning/40 py-3">
                    <div className="min-w-[220px] flex-1">
                      <div className="text-sm font-semibold">{waiting.length} reservation request{waiting.length > 1 ? "s are" : " is"} waiting</div>
                      {soonest && <div className="mt-0.5 flex items-center gap-1.5 text-sm text-muted-foreground"><Clock className="h-3.5 w-3.5" />The first one has {formatCountdown(soonest)}</div>}
                    </div>
                    <Button asChild className="bg-primary"><a href="#requests">Review requests</a></Button>
                  </div>
                )}
                {rejected.map(h => (
                  <div key={h.id} className="flex flex-wrap items-center gap-3 border-t border-warning/40 py-3">
                    <div className="min-w-[220px] flex-1">
                      <div className="text-sm font-semibold">{h.title} was not approved</div>
                      <div className="mt-0.5 text-sm text-muted-foreground">{rejectionReason(h) ? `Reason from admin: ${rejectionReason(h)}` : "Please check the details and photos, then resubmit."}</div>
                    </div>
                    <Button variant="outline" onClick={() => setEditing(h)}>Fix and resubmit</Button>
                  </div>
                ))}
              </Card>
            ) : (
              <Card className="flex items-center gap-3 border-success/40 bg-success/10 p-4 text-sm font-medium">
                <Check className="h-4 w-4 text-success" />You are all caught up. Nothing needs your attention.
              </Card>
            )
          )}

          {/* Stats */}
          {!firstLogin && (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <Stat label="Properties" value={hostels.length} />
              <Stat label="Live" value={approved.length} color="text-success" />
              <Stat label="Awaiting approval" value={pending.length} color="text-warning-foreground" />
              <Stat label="Requests waiting" value={waiting.length} />
            </div>
          )}

          {!firstLogin && <Card className="flex flex-wrap items-center gap-3 p-4"><div className="min-w-[200px] flex-1"><div className="text-sm font-semibold">Add a listing</div><p className="text-xs text-muted-foreground">A house or room for rent, or a student hostel with shared rooms.</p></div><AddButton className="h-11 text-sm" /><AddHostelButton className="h-11 text-sm" /></Card>}
          </>)}

          {/* Properties */}
          {loaded && tab === "properties" && (
            <section className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm text-muted-foreground">{hostels.length} listing{hostels.length === 1 ? "" : "s"}. Edit, mark as full, or view the public page.</p>
                <div className="flex flex-wrap gap-2"><AddButton className="h-11 text-sm" /><AddHostelButton className="h-11 text-sm" /></div>
              </div>
              {loaded && hostels.length === 0 && (
                <Card className="p-10 text-center"><Building2 className="mx-auto mb-3 h-8 w-8 text-muted-foreground" /><h3 className="font-bold">No listings yet</h3><p className="mt-1 text-sm text-muted-foreground">Add your first house or hostel. It goes live after a quick admin check.</p></Card>
              )}
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {hostels.map(h => {
                  const isFull = !!h.is_full;
                  const reason = h.approval_status === "rejected" ? rejectionReason(h) : null;
                  return (
                    <Card key={h.id} className={`flex flex-col overflow-hidden shadow-card ${h.approval_status === "rejected" ? "border-destructive/40" : ""}`}>
                      <div className="h-36 bg-muted">
                        {h.photos?.[0]
                          ? <HostelPhoto src={h.photos[0]} alt="" className="h-full w-full object-cover" />
                          : <div className="flex h-full items-center justify-center text-sm text-muted-foreground">No photo</div>}
                      </div>
                      <div className="flex flex-1 flex-col gap-2 p-4">
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="font-bold leading-tight">{h.title}</h3>
                          <StatusChip status={h.approval_status} />
                        </div>
                        <p className="flex items-center gap-1.5 text-xs text-muted-foreground"><MapPin className="h-3.5 w-3.5" />{campusLabel(h.campus)}</p>
                        <p className="text-base font-extrabold text-primary">{formatKES(Number(h.rent))}<span className="text-xs font-medium text-muted-foreground"> / {h.billing_period}</span></p>
                        {(h as any).listing_kind === "hostel" && (
                          <div className="space-y-2 rounded-lg bg-muted/50 p-2.5">
                            <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Hostel · places left</p>
                            {roomTypes.filter(r => r.hostel_id === h.id).map(r => (
                              <div key={r.id} className="flex items-center gap-2 text-xs">
                                <span className="flex-1">{r.people_per_room} per room · {genderLabel(r.gender)} · {formatKES(Number(r.price_per_person))}</span>
                                <Button type="button" size="icon" variant="outline" className="h-7 w-7" aria-label="One less place" onClick={() => adjustPlaces(r, -1)}><Minus className="h-3 w-3" /></Button>
                                <span className="w-12 text-center font-bold">{r.places_available}/{r.rooms_total * r.people_per_room}</span>
                                <Button type="button" size="icon" variant="outline" className="h-7 w-7" aria-label="One more place" onClick={() => adjustPlaces(r, 1)}><Plus className="h-3 w-3" /></Button>
                              </div>
                            ))}
                          </div>
                        )}
                        {h.approval_status === "approved" && (h as any).listing_kind !== "hostel" && (
                          <p className="text-xs text-muted-foreground">{isFull ? "Full — hidden from new requests" : `${h.available_rooms} room${h.available_rooms === 1 ? "" : "s"} available`}</p>
                        )}
                        {h.approval_status === "pending" && <p className="text-xs text-muted-foreground">Submitted. Admin usually replies within a day.</p>}
                        {reason && <div className="rounded-lg bg-destructive/10 p-2.5 text-xs text-destructive">{reason}</div>}

                        <div className="mt-auto space-y-3 border-t pt-3">
                          {h.approval_status === "approved" && (h as any).listing_kind !== "hostel" && (
                            <div className="flex items-center gap-2">
                              <Switch
                                id={`full-${h.id}`}
                                checked={isFull}
                                onCheckedChange={async (checked) => {
                                  const { error } = await supabase.from("hostels").update({ is_full: checked } as any).eq("id", h.id);
                                  if (error) { toast.error(error.message); return; }
                                  setHostels(prev => prev.map(x => x.id === h.id ? ({ ...x, is_full: checked } as any) : x));
                                }}
                              />
                              <Label htmlFor={`full-${h.id}`} className="text-sm">Mark as full</Label>
                            </div>
                          )}
                          <div className="flex flex-wrap gap-2">
                            {h.approval_status === "rejected"
                              ? <Button size="sm" className="bg-primary" onClick={() => setEditing(h)}>Fix and resubmit</Button>
                              : <Button size="sm" variant="outline" onClick={() => setEditing(h)}><Pencil className="mr-1 h-3.5 w-3.5" />Edit</Button>}
                            {h.approval_status === "approved" && (
                              <Button size="sm" variant="outline" asChild><Link to={`/hostels/${h.id}`}><ExternalLink className="mr-1 h-3.5 w-3.5" />View page</Link></Button>
                            )}
                            <Button size="sm" variant="ghost" className="ml-auto text-destructive" onClick={async () => {
                              if (!confirm(`Delete "${h.title}"? This cannot be undone.`)) return;
                              const { error } = await supabase.from("hostels").delete().eq("id", h.id);
                              if (error) toast.error(error.message); else load();
                            }}><Trash2 className="mr-1 h-3.5 w-3.5" />Delete</Button>
                          </div>
                        </div>
                      </div>
                    </Card>
                  );
                })}
              </div>
            </section>
          )}

          {/* Reservation requests */}
          {loaded && tab === "requests" && (
            <section className="space-y-3">
              <p className="text-sm text-muted-foreground">Students who have spoken to you and want to reserve a place. Answer within 48 hours or the request expires.</p>
              <Card className="divide-y">
                {bookings.length === 0 && (
                  <div className="p-8 text-center text-sm text-muted-foreground">No reservation requests yet. They show up here when students reserve a room.</div>
                )}
                {bookings.map(b => {
                  const name = studentNames[b.student_id] ?? "Student";
                  const countdown = (b.status === "pending" || b.status === "active") ? formatCountdown(b.reservation_expires_at) : null;
                  return (
                    <div key={b.id} className="flex flex-wrap items-center gap-3 p-4">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-secondary text-sm font-bold text-primary">{initials(name)}</div>
                      <div className="min-w-[180px] flex-1">
                        <div className="text-sm font-semibold">{name}</div>
                        <div className="text-xs text-muted-foreground">{hostelTitle(b.hostel_id)}{(() => { const rt = roomTypes.find(r => r.id === b.room_type_id); return rt ? ` · ${rt.people_per_room} per room, ${genderLabel(rt.gender)}` : ""; })()} · {new Date(b.created_at).toLocaleDateString()}</div>
                      </div>
                      {countdown && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-warning/20 px-2.5 py-1 text-xs font-semibold text-warning-foreground"><Clock className="h-3 w-3" />{countdown}</span>
                      )}
                      <BookingStatusChip status={b.status} />
                      <div className="flex flex-wrap gap-2">
                        {b.status === "pending" && (
                          <>
                            <Button size="sm" className="bg-success hover:bg-success/90" onClick={() => confirmReservation(b)}><Check className="mr-1 h-3.5 w-3.5" />Confirm</Button>
                            <Button size="sm" variant="outline" className="border-destructive/50 text-destructive" onClick={() => declineReservation(b)}><X className="mr-1 h-3.5 w-3.5" />Decline</Button>
                          </>
                        )}
                        {b.status === "active" && (
                          <>
                            <Button size="sm" className="bg-gradient-primary" onClick={() => markMovedIn(b)}><Home className="mr-1 h-3.5 w-3.5" />Mark as moved in</Button>
                            <Button size="sm" variant="outline" className="border-destructive/50 text-destructive" onClick={() => declineReservation(b)}><X className="mr-1 h-3.5 w-3.5" />Cancel</Button>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}
              </Card>
            </section>
          )}

          {loaded && tab === "help" && (
            <section className="grid gap-4 md:grid-cols-2">
              <div className="md:col-span-2"><LandlordContactCard profile={profile} onSaved={load} /></div>
              <Card className="space-y-3 p-6">
                <h2 className="font-bold">Talk to UniStay</h2>
                <p className="text-sm text-muted-foreground">Questions about listing, verification or a student? Message us on WhatsApp.</p>
                <Button asChild className="bg-success hover:bg-success/90"><a href="https://wa.me/254107774680" target="_blank" rel="noreferrer"><MessageCircle className="mr-2 h-4 w-4" />Open WhatsApp</a></Button>
              </Card>
              <div className="space-y-2"><h2 className="font-bold">Account status</h2><LandlordVerificationCard verified={!!isVerified} status={verifStatus} adminNote={verifNote} flagged={!!profile?.flagged} hasId={!!(profile as any)?.id_document_url} onChanged={load} /></div>
              <div className="md:col-span-2"><PushNotifyCard mode="setting" topic="reservation requests and other important updates" /></div>
              <Card className="space-y-2 p-6 md:col-span-2">
                <h2 className="font-bold">How reservations work</h2>
                <ol className="list-decimal space-y-1.5 pl-5 text-sm text-muted-foreground">
                  <li>A student contacts you by call or WhatsApp, then confirms they have spoken to you.</li>
                  <li>They send a reservation request. You have 48 hours to confirm or decline it.</li>
                  <li>When you confirm, the place is held for 7 days.</li>
                  <li>When they move in, tap Mark as moved in. For hostels, the places left go down by one.</li>
                </ol>
              </Card>
            </section>
          )}
        </div>
      </main>
    </div>
  );
};

const Stat = ({ label, value, color }: { label: string; value: number | string; color?: string }) => (
  <Card className="p-4">
    <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{label}</div>
    <div className={`mt-1 text-3xl font-extrabold ${color ?? "text-foreground"}`}>{value}</div>
  </Card>
);

const StepDot = ({ n, active }: { n: number; active?: boolean }) => (
  <div className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-bold ${active ? "bg-primary text-primary-foreground" : "border-2 border-border text-muted-foreground"}`}>{n}</div>
);

const Step = ({ done, n, title, text }: { done?: boolean; n?: number; title: string; text: string }) => (
  <div className="flex items-start gap-4 border-t py-4 first:border-t-0">
    {done
      ? <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-success text-success-foreground"><Check className="h-4 w-4" /></div>
      : <StepDot n={n ?? 0} />}
    <div>
      <div className={`font-semibold ${done ? "text-muted-foreground line-through" : ""}`}>{title}</div>
      <div className="mt-0.5 text-sm text-muted-foreground">{text}</div>
    </div>
  </div>
);

const StatusChip = ({ status }: { status: string }) => {
  const map: Record<string, { cls: string; label: string }> = {
    approved: { cls: "bg-success/15 text-success", label: "Live" },
    pending: { cls: "bg-warning/20 text-warning-foreground", label: "Awaiting approval" },
    rejected: { cls: "bg-destructive/15 text-destructive", label: "Not approved" },
    expired: { cls: "bg-muted text-muted-foreground", label: "Expired" },
  };
  const m = map[status] ?? { cls: "bg-muted text-muted-foreground", label: status };
  return <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-bold ${m.cls}`}>{m.label}</span>;
};

const BookingStatusChip = ({ status }: { status: string }) => {
  const map: Record<string, { cls: string; label: string }> = {
    pending: { cls: "bg-warning/20 text-warning-foreground", label: "Waiting" },
    active: { cls: "bg-success/15 text-success", label: "Confirmed" },
    declined: { cls: "bg-destructive/15 text-destructive", label: "Declined" },
    cancelled: { cls: "bg-muted text-muted-foreground", label: "Cancelled" },
    expired: { cls: "bg-muted text-muted-foreground", label: "Expired" },
    ended: { cls: "bg-muted text-muted-foreground", label: "Ended" },
  };
  const m = map[status] ?? { cls: "bg-muted text-muted-foreground", label: status };
  return <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${m.cls}`}>{m.label}</span>;
};

/** Edit a listing. For a rejected listing this also sends it back for review. */
const EditListingDialog = ({ hostel, onClose, onSaved }: { hostel: Hostel | null; onClose: () => void; onSaved: () => void }) => {
  const [f, setF] = useState({ title: "", rent: "", deposit: "", rooms: "", whatsapp: "", description: "" });
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!hostel) return;
    setF({
      title: hostel.title ?? "",
      rent: String(hostel.rent ?? ""),
      deposit: hostel.deposit != null ? String(hostel.deposit) : "",
      rooms: String(hostel.available_rooms ?? ""),
      whatsapp: hostel.whatsapp ?? "",
      description: hostel.description ?? "",
    });
  }, [hostel]);

  if (!hostel) return null;
  const resubmitting = hostel.approval_status === "rejected";

  const save = async () => {
    if (!f.title.trim()) { toast.error("Title is required"); return; }
    const rent = Number(f.rent);
    if (!rent || rent <= 0) { toast.error("Enter a valid rent"); return; }
    setBusy(true);
    const patch: any = {
      title: f.title.trim(),
      rent,
      deposit: f.deposit ? Number(f.deposit) : null,
      available_rooms: f.rooms ? Number(f.rooms) : hostel.available_rooms,
      description: f.description,
    };
    if (resubmitting) { patch.approval_status = "pending"; patch.fraud_flags = []; }
    const { error } = await supabase.from("hostels").update(patch).eq("id", hostel.id);
    setBusy(false);
    if (error) { toast.error(error.message); return; }
    toast.success(resubmitting ? "Sent back for review" : "Listing updated");
    onSaved();
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90vh] max-w-lg overflow-y-auto">
        <DialogHeader><DialogTitle>{resubmitting ? "Fix and resubmit" : "Edit listing"}</DialogTitle></DialogHeader>
        {resubmitting && rejectionReason(hostel) && (
          <div className="rounded-lg bg-destructive/10 p-3 text-sm text-destructive">Admin said: {rejectionReason(hostel)}</div>
        )}
        <div className="space-y-3">
          <div><Label htmlFor="e-title">Title</Label><Input id="e-title" value={f.title} onChange={e => setF({ ...f, title: e.target.value })} /></div>
          <div className="grid grid-cols-2 gap-3">
            <div><Label htmlFor="e-rent">Rent (KES)</Label><Input id="e-rent" type="number" inputMode="numeric" value={f.rent} onChange={e => setF({ ...f, rent: e.target.value })} /></div>
            <div><Label htmlFor="e-dep">Deposit (KES)</Label><Input id="e-dep" type="number" inputMode="numeric" value={f.deposit} onChange={e => setF({ ...f, deposit: e.target.value })} /></div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div><Label htmlFor="e-rooms">Rooms available</Label><Input id="e-rooms" type="number" inputMode="numeric" value={f.rooms} onChange={e => setF({ ...f, rooms: e.target.value })} /></div>
          </div>
          <div><Label htmlFor="e-desc">Description</Label><Textarea id="e-desc" rows={4} value={f.description} onChange={e => setF({ ...f, description: e.target.value })} /></div>
          {resubmitting && <p className="text-xs text-muted-foreground">To change photos, add the property again with new photos for now.</p>}
          <Button onClick={save} disabled={busy} className="w-full bg-gradient-primary">{busy ? "Saving…" : resubmitting ? "Save and resubmit" : "Save changes"}</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default LandlordDashboard;
