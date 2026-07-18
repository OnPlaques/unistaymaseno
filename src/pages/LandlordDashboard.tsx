import { useEffect, useState } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Plus, Trash2, LayoutGrid, PlusSquare, ShieldCheck, ShieldAlert, Inbox, Check, X, Home, Clock, Crown, Lock } from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { campusLabel, formatKES } from "@/lib/unistay";
import type { Database } from "@/integrations/supabase/types";
import { HostelPhoto } from "@/components/HostelPhoto";
import { LandlordOnboarding } from "@/components/LandlordOnboarding";
import { ListingFeeModal } from "@/components/ListingFeeModal";
import { LandlordSubscriptionModal } from "@/components/LandlordSubscriptionModal";
import { LISTING_FEE_PRICE, LANDLORD_SUBSCRIPTION_PRICE, FREE_LANDLORD_LISTING_LIMIT } from "@/lib/payments";
import {
  landlordConfirmReservation, landlordDeclineReservation, landlordMarkMovedIn,
  formatCountdown,
} from "@/lib/reservations";
import { toast } from "sonner";

type Hostel = Database["public"]["Tables"]["hostels"]["Row"];
type Profile = Database["public"]["Tables"]["profiles"]["Row"];

const navItems = [
  { to: "/landlord/dashboard", label: "My Listings", icon: LayoutGrid },
  { to: "/landlord/dashboard?new=1", label: "Add New Listing", icon: PlusSquare },
];

type BookingRow = {
  id: string; hostel_id: string; student_id: string; landlord_id: string;
  student_confirmed: boolean; landlord_confirmed: boolean; status: string;
  created_at: string; confirmed_at: string | null;
  reservation_expires_at: string | null;
  cancelled_at: string | null; cancellation_reason: string | null;
};

const LandlordDashboard = () => {
  const { user } = useAuth();
  const { search } = useLocation();
  const [hostels, setHostels] = useState<Hostel[]>([]);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [verifStatus, setVerifStatus] = useState<string | null>(null);
  const [reviewsAvg, setReviewsAvg] = useState<number | null>(null);
  const [onboardOpen, setOnboardOpen] = useState(false);
  const [newOpen, setNewOpen] = useState(new URLSearchParams(search).get("new") === "1");
  const [bookings, setBookings] = useState<BookingRow[]>([]);
  const [studentNames, setStudentNames] = useState<Record<string, string>>({});
  const [payFor, setPayFor] = useState<Hostel | null>(null);
  const [upgradeOpen, setUpgradeOpen] = useState(false);
  const [limitOpen, setLimitOpen] = useState(false);

  const load = async () => {
    if (!user) return;
    const [{ data: hs }, { data: pr }, { data: ver }, { data: rev }, { data: bk }] = await Promise.all([
      supabase.from("hostels").select("*").eq("landlord_id", user.id).order("created_at", { ascending: false }),
      supabase.from("profiles").select("*").eq("id", user.id).maybeSingle(),
      supabase.from("landlord_verifications").select("status").eq("user_id", user.id).maybeSingle(),
      supabase.from("hostel_reviews").select("rating, hostel_id, hostels!inner(landlord_id)").eq("hostels.landlord_id", user.id),
      (supabase as any).from("booking_requests").select("*").eq("landlord_id", user.id).order("created_at", { ascending: false }),
    ]);
    setHostels(hs ?? []);
    setProfile(pr);
    setVerifStatus(ver?.status ?? null);
    if (rev && rev.length) {
      setReviewsAvg(rev.reduce((s, r: any) => s + (r.rating ?? 0), 0) / rev.length);
    } else setReviewsAvg(null);
    const bkRows = (bk as BookingRow[]) ?? [];
    setBookings(bkRows);
    const ids = Array.from(new Set(bkRows.map(b => b.student_id)));
    if (ids.length) {
      const { data: profs } = await supabase.from("profiles").select("id, full_name").in("id", ids);
      const map: Record<string, string> = {};
      for (const p of profs ?? []) map[p.id] = p.full_name || "Student";
      setStudentNames(map);
    }
  };
  useEffect(() => { load(); }, [user]);
  useEffect(() => { setNewOpen(new URLSearchParams(search).get("new") === "1"); }, [search]);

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




  if (profile?.banned) {
    return (
      <div className="min-h-screen bg-background">
        <Header />
        <div className="container py-20 text-center">
          <ShieldAlert className="mx-auto mb-3 h-10 w-10 text-destructive" />
          <h1 className="text-2xl font-bold">Account suspended</h1>
          <p className="mt-2 text-muted-foreground">Your account has been suspended by an admin. Please contact support.</p>
        </div>
      </div>
    );
  }

  const activeListings = hostels.filter(h => h.approval_status === "approved" || h.approval_status === "pending");
  const approved = hostels.filter(h => h.approval_status === "approved").length;
  const pending = hostels.filter(h => h.approval_status === "pending").length;
  const subExpiresAt = (profile as any)?.landlord_subscription_expires_at ? new Date((profile as any).landlord_subscription_expires_at) : null;
  const isSubscribed = !!(profile as any)?.landlord_subscription_active && !!subExpiresAt && subExpiresAt.getTime() > Date.now();
  const freeUsed = Math.min(activeListings.length, FREE_LANDLORD_LISTING_LIMIT);
  const atFreeLimit = !isSubscribed && activeListings.length >= FREE_LANDLORD_LISTING_LIMIT;
  const subDaysLeft = subExpiresAt ? Math.max(0, Math.ceil((subExpiresAt.getTime() - Date.now()) / 86_400_000)) : 0;

  const handleNewListing = () => {
    if (atFreeLimit) { setLimitOpen(true); return; }
    setNewOpen(true);
  };

  return (
    <div className="min-h-screen bg-background">
      <Header />
      {onboardOpen && <LandlordOnboarding onDone={() => { setOnboardOpen(false); load(); }} />}
      <div className="container grid gap-6 py-8 md:grid-cols-[220px_1fr]">
        {/* Sidebar */}
        <aside>
          <Card className="sticky top-20 space-y-1 p-2">
            {navItems.map(item => (
              <NavLink key={item.to} to={item.to} end className={({ isActive }) => `flex items-center gap-2 rounded-lg px-3 py-2 text-sm ${isActive ? "bg-secondary font-semibold text-primary" : "hover:bg-muted"}`}>
                <item.icon className="h-4 w-4" />{item.label}
              </NavLink>
            ))}
          </Card>
        </aside>

        <div className="space-y-6">
          {profile?.flagged && (
            <Card className="border-warning bg-warning/10 p-4 text-sm text-muted-foreground">
              <div className="flex items-center gap-2 font-semibold text-foreground"><ShieldAlert className="h-4 w-4 text-warning" />Pending manual review</div>
              <p className="mt-1">Your verification needs admin review, but you can still manage your listings from this landlord dashboard.</p>
            </Card>
          )}

          {/* Header */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="text-3xl font-extrabold">Welcome{profile?.full_name ? `, ${profile.full_name}` : ""}</h1>
              <p className="text-sm text-muted-foreground">Manage your verified hostel listings</p>
            </div>
            <div className="flex items-center gap-2">
              {verifStatus === "approved" ? (
                <Badge className="bg-success text-success-foreground"><ShieldCheck className="mr-1 h-3 w-3" />Verified</Badge>
              ) : (
                <Badge className="bg-warning text-warning-foreground"><ShieldAlert className="mr-1 h-3 w-3" />Pending verification</Badge>
              )}
              <Dialog open={newOpen} onOpenChange={setNewOpen}>
                <Button className="bg-gradient-primary" onClick={handleNewListing}>
                  <Plus className="mr-1 h-4 w-4" />New listing
                </Button>
                <DialogContent className="max-w-md">
                  <DialogHeader><DialogTitle>Start a new listing</DialogTitle></DialogHeader>
                  <p className="text-sm text-muted-foreground">New listings go through the same verification wizard (GPS, live photos, details).</p>
                  <Button onClick={() => { setNewOpen(false); setOnboardOpen(true); }} className="w-full bg-gradient-primary">Open verification wizard</Button>
                </DialogContent>
              </Dialog>
            </div>
          </div>

          {/* Stat cards */}
          <div className="grid gap-3 sm:grid-cols-4">
            <Stat label="Total listings" value={hostels.length} />
            <Stat label="Approved" value={approved} color="text-success" />
            <Stat label="Pending" value={pending} color="text-warning" />
            <Stat label="Avg rating" value={reviewsAvg ? reviewsAvg.toFixed(1) : "—"} />
          </div>

          {/* Subscription card */}
          <Card className={`p-5 shadow-card ${isSubscribed ? "border-primary/40 bg-gradient-to-br from-primary/5 to-transparent" : ""}`}>
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  {isSubscribed ? <Crown className="h-5 w-5 text-primary" /> : <Home className="h-5 w-5 text-muted-foreground" />}
                  <h2 className="text-lg font-bold">{isSubscribed ? "UniStay Landlord Premium" : "Free Landlord Plan"}</h2>
                  <Badge className={isSubscribed ? "bg-primary text-primary-foreground" : "bg-muted text-foreground"}>
                    {isSubscribed ? "Premium" : "Free"}
                  </Badge>
                </div>
                <div className="grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
                  <div><span className="text-muted-foreground">Free listings used: </span><span className="font-semibold">{freeUsed}/{FREE_LANDLORD_LISTING_LIMIT}</span></div>
                  <div><span className="text-muted-foreground">Active listings: </span><span className="font-semibold">{activeListings.length}</span></div>
                  <div><span className="text-muted-foreground">Status: </span><span className={`font-semibold ${isSubscribed ? "text-success" : atFreeLimit ? "text-destructive" : "text-foreground"}`}>
                    {isSubscribed ? "Active" : atFreeLimit ? "Limit reached" : "Available"}
                  </span></div>
                  {isSubscribed && subExpiresAt && (
                    <div><span className="text-muted-foreground">Expires: </span><span className="font-semibold">{subExpiresAt.toLocaleDateString()} ({subDaysLeft}d left)</span></div>
                  )}
                </div>
                {!isSubscribed && (
                  <p className="text-xs text-muted-foreground">
                    {atFreeLimit
                      ? `You've used your ${FREE_LANDLORD_LISTING_LIMIT} free listings. Upgrade to publish more.`
                      : `You can publish ${FREE_LANDLORD_LISTING_LIMIT - freeUsed} more listing${FREE_LANDLORD_LISTING_LIMIT - freeUsed === 1 ? "" : "s"} for free.`}
                  </p>
                )}
              </div>
              <Button className="bg-gradient-primary" onClick={() => setUpgradeOpen(true)}>
                <Crown className="mr-1 h-4 w-4" />{isSubscribed ? "Renew" : "Upgrade"} — KES {LANDLORD_SUBSCRIPTION_PRICE}/mo
              </Button>
            </div>
          </Card>

          <Tabs defaultValue="listings">
            <TabsList>
              <TabsTrigger value="listings"><LayoutGrid className="mr-1.5 h-4 w-4" />My Listings</TabsTrigger>
              <TabsTrigger value="bookings"><Inbox className="mr-1.5 h-4 w-4" />Reservation Requests ({bookings.length})</TabsTrigger>
            </TabsList>

            <TabsContent value="listings" className="mt-4">
              {hostels.length === 0 ? (
                <Card className="p-12 text-center text-muted-foreground">No listings yet. Create your first one!</Card>
              ) : (
                <div className="grid gap-4 md:grid-cols-2">
                  {hostels.map(h => {
                    const isFull = !!(h as any).is_full;
                    const expiresAt = (h as any).listing_expires_at ? new Date((h as any).listing_expires_at) : null;
                    const expired = !!expiresAt && expiresAt.getTime() < Date.now();
                    const daysToExpiry = expiresAt ? Math.ceil((expiresAt.getTime() - Date.now()) / 86_400_000) : null;
                    const feePaid = !!(h as any).listing_fee_paid;
                    // Legacy approved listings (pre-fee-flow) have feePaid=false
                    // but are already live — don't prompt them to re-pay.
                    const isLegacyApproved = h.approval_status === "approved" && !expiresAt;
                    const needsPayment = (!feePaid && !isLegacyApproved) || expired;
                    return (
                    <Card key={h.id} className="flex gap-4 p-4 shadow-card">
                      <div className="h-24 w-24 flex-shrink-0 overflow-hidden rounded-xl bg-muted">
                        {h.photos?.[0] && <HostelPhoto src={h.photos[0]} alt="" className="h-full w-full object-cover" />}
                      </div>
                      <div className="flex-1 space-y-1">
                        <div className="flex items-center gap-2">
                          <h3 className="font-bold">{h.title}</h3>
                          <StatusChip status={expired ? "expired" : h.approval_status} />
                        </div>
                        <p className="text-xs text-muted-foreground">{campusLabel(h.campus)}</p>
                        <p className="text-sm font-bold text-primary">{formatKES(Number(h.rent))}/{h.billing_period}</p>

                        {expiresAt && !expired && daysToExpiry !== null && daysToExpiry <= 5 && (
                          <div className="rounded-md bg-warning/15 px-2 py-1 text-[11px] font-medium text-warning-foreground">
                            Expires in {daysToExpiry} {daysToExpiry === 1 ? "day" : "days"}. Renew for KES {LISTING_FEE_PRICE}.
                          </div>
                        )}
                        {expired && (
                          <div className="rounded-md bg-destructive/15 px-2 py-1 text-[11px] font-medium text-destructive">
                            Listing expired — hidden from students until renewed.
                          </div>
                        )}
                        {!feePaid && h.approval_status === "pending" && (
                          <div className="rounded-md bg-primary/10 px-2 py-1 text-[11px] font-medium text-primary">
                            Pay KES {LISTING_FEE_PRICE} to publish. Draft is not visible to students.
                          </div>
                        )}

                        <div className="flex items-center gap-2 pt-1">
                          <span className={`inline-block h-2.5 w-2.5 rounded-full ${isFull ? "bg-destructive" : "bg-success"}`} aria-hidden />
                          <span className="text-xs font-medium">{isFull ? "Full" : "Available"}</span>
                        </div>
                        <div className="flex items-center gap-2 pt-1">
                          <Switch
                            id={`full-${h.id}`}
                            checked={isFull}
                            onCheckedChange={async (checked) => {
                              const { error } = await supabase.from("hostels").update({ is_full: checked } as any).eq("id", h.id);
                              if (!error) {
                                setHostels(prev => prev.map(x => x.id === h.id ? ({ ...x, is_full: checked } as any) : x));
                              }
                            }}
                          />
                          <Label htmlFor={`full-${h.id}`} className="text-xs">Mark as Full</Label>
                        </div>
                        <div className="flex flex-wrap gap-2 pt-2">
                          {needsPayment && (
                            <Button size="sm" className="bg-gradient-primary" onClick={() => setPayFor(h)}>
                              {expired ? "Renew listing" : "Pay & publish"} (KES {LISTING_FEE_PRICE})
                            </Button>
                          )}
                          <Button size="sm" variant="ghost" className="text-destructive" onClick={async () => {
                            if (!confirm("Delete this listing?")) return;
                            await supabase.from("hostels").delete().eq("id", h.id); load();
                          }}><Trash2 className="mr-1 h-3 w-3" />Delete</Button>
                        </div>
                      </div>
                    </Card>
                    );
                  })}
                </div>
              )}
            </TabsContent>

            <TabsContent value="bookings" className="mt-4">
              <Card className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Student</TableHead>
                      <TableHead>Hostel</TableHead>
                      <TableHead>Requested</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Expires in</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {bookings.length === 0 && (
                      <TableRow><TableCell colSpan={6} className="py-8 text-center text-muted-foreground">No reservation requests yet</TableCell></TableRow>
                    )}
                    {bookings.map(b => {
                      const countdown = b.status === "pending" ? formatCountdown(b.reservation_expires_at) : null;
                      return (
                      <TableRow key={b.id}>
                        <TableCell className="font-medium">{studentNames[b.student_id] ?? "Student"}</TableCell>
                        <TableCell>{hostelTitle(b.hostel_id)}</TableCell>
                        <TableCell className="text-xs">{new Date(b.created_at).toLocaleDateString()}</TableCell>
                        <TableCell><BookingStatusChip status={b.status} /></TableCell>
                        <TableCell className="text-xs">
                          {countdown ? (
                            <span className="inline-flex items-center gap-1 text-warning-foreground">
                              <Clock className="h-3 w-3" />{countdown}
                            </span>
                          ) : "—"}
                        </TableCell>
                        <TableCell>
                          <div className="flex flex-wrap justify-end gap-2">
                            {b.status === "pending" && (
                              <>
                                <Button size="sm" className="bg-success hover:bg-success/90" onClick={() => confirmReservation(b)}>
                                  <Check className="mr-1 h-3.5 w-3.5" />Confirm Reservation
                                </Button>
                                <Button size="sm" variant="destructive" onClick={() => declineReservation(b)}>
                                  <X className="mr-1 h-3.5 w-3.5" />Decline
                                </Button>
                              </>
                            )}
                            {b.status === "active" && (
                              <>
                                <Button size="sm" className="bg-gradient-primary" onClick={() => markMovedIn(b)}>
                                  <Home className="mr-1 h-3.5 w-3.5" />Confirm Agreement & Mark Booked
                                </Button>
                                <Button size="sm" variant="destructive" onClick={() => declineReservation(b)}>
                                  <X className="mr-1 h-3.5 w-3.5" />Cancel
                                </Button>
                              </>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </Card>
            </TabsContent>
          </Tabs>
        </div>
      </div>

      {payFor && (
        <ListingFeeModal
          open={!!payFor}
          onOpenChange={(o) => !o && setPayFor(null)}
          hostelId={payFor.id}
          hostelTitle={payFor.title}
          onSubmitted={() => { setPayFor(null); load(); }}
        />
      )}

      <LandlordSubscriptionModal
        open={upgradeOpen}
        onOpenChange={setUpgradeOpen}
        onSubmitted={() => { setUpgradeOpen(false); load(); }}
      />

      <Dialog open={limitOpen} onOpenChange={setLimitOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2"><Lock className="h-5 w-5 text-primary" />Free Listing Limit Reached</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 text-sm">
            <p>You've used your <strong>{FREE_LANDLORD_LISTING_LIMIT} free listings</strong>.</p>
            <p className="text-muted-foreground">
              Upgrade to <strong>UniStay Landlord Premium</strong> for KES {LANDLORD_SUBSCRIPTION_PRICE}/month to publish additional listings and continue reaching more students.
            </p>
          </div>
          <div className="flex flex-wrap justify-end gap-2 pt-2">
            <Button variant="ghost" onClick={() => setLimitOpen(false)}>Maybe Later</Button>
            <Button className="bg-gradient-primary" onClick={() => { setLimitOpen(false); setUpgradeOpen(true); }}>
              <Crown className="mr-1 h-4 w-4" />Upgrade with M-Pesa
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <Footer />
    </div>
  );
};

const Stat = ({ label, value, color }: { label: string; value: number | string; color?: string }) => (
  <Card className="p-4">
    <div className="text-xs uppercase tracking-wider text-muted-foreground">{label}</div>
    <div className={`text-2xl font-extrabold ${color ?? "text-foreground"}`}>{value}</div>
  </Card>
);

const StatusChip = ({ status }: { status: string }) => {
  const map: Record<string, string> = {
    approved: "bg-success text-success-foreground",
    pending: "bg-warning text-warning-foreground",
    rejected: "bg-destructive text-destructive-foreground",
    expired: "bg-destructive text-destructive-foreground",
  };
  return <Badge className={`${map[status] ?? "bg-muted"} capitalize`}>{status}</Badge>;
};

const BookingStatusChip = ({ status }: { status: string }) => {
  const map: Record<string, string> = {
    pending: "bg-warning text-warning-foreground",
    active: "bg-success text-success-foreground",
    declined: "bg-destructive text-destructive-foreground",
    cancelled: "bg-muted text-muted-foreground",
    expired: "bg-muted text-muted-foreground",
    ended: "bg-muted text-muted-foreground",
  };
  return <Badge className={`${map[status] ?? "bg-muted"} capitalize`}>{status}</Badge>;
};

export default LandlordDashboard;
