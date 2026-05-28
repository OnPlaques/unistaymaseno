import { useEffect, useState } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { Header } from "@/components/Header";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Plus, Trash2, LayoutGrid, PlusSquare, UserCircle2, Bell, ShieldCheck, ShieldAlert } from "lucide-react";
import { campusLabel, formatKES } from "@/lib/unistay";
import type { Database } from "@/integrations/supabase/types";
import { HostelPhoto } from "@/components/HostelPhoto";
import { LandlordOnboarding } from "@/components/LandlordOnboarding";

type Hostel = Database["public"]["Tables"]["hostels"]["Row"];
type Profile = Database["public"]["Tables"]["profiles"]["Row"];

const navItems = [
  { to: "/landlord/dashboard", label: "My Listings", icon: LayoutGrid },
  { to: "/landlord/dashboard?new=1", label: "Add New Listing", icon: PlusSquare },
  { to: "/landlord/profile", label: "Profile", icon: UserCircle2 },
  { to: "/landlord/notifications", label: "Notifications", icon: Bell },
];

const LandlordDashboard = () => {
  const { user } = useAuth();
  const { search } = useLocation();
  const [hostels, setHostels] = useState<Hostel[]>([]);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [verifStatus, setVerifStatus] = useState<string | null>(null);
  const [reviewsAvg, setReviewsAvg] = useState<number | null>(null);
  const [onboardOpen, setOnboardOpen] = useState(false);
  const [newOpen, setNewOpen] = useState(new URLSearchParams(search).get("new") === "1");

  const load = async () => {
    if (!user) return;
    const [{ data: hs }, { data: pr }, { data: ver }, { data: rev }] = await Promise.all([
      supabase.from("hostels").select("*").eq("landlord_id", user.id).order("created_at", { ascending: false }),
      supabase.from("profiles").select("*").eq("id", user.id).maybeSingle(),
      supabase.from("landlord_verifications").select("status").eq("user_id", user.id).maybeSingle(),
      supabase.from("hostel_reviews").select("rating, hostel_id, hostels!inner(landlord_id)").eq("hostels.landlord_id", user.id),
    ]);
    setHostels(hs ?? []);
    setProfile(pr);
    setVerifStatus(ver?.status ?? null);
    if (rev && rev.length) {
      setReviewsAvg(rev.reduce((s, r: any) => s + (r.rating ?? 0), 0) / rev.length);
    } else setReviewsAvg(null);
  };
  useEffect(() => { load(); }, [user]);

  // Show onboarding wizard if profile is not flagged AND not complete AND no hostels yet
  useEffect(() => {
    if (!profile) return;
    if (!profile.onboarding_complete && hostels.length === 0 && !profile.flagged) {
      setOnboardOpen(true);
    }
  }, [profile, hostels.length]);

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

  if (profile?.flagged) {
    return (
      <div className="min-h-screen bg-background">
        <Header />
        <div className="container max-w-xl py-20 text-center">
          <ShieldAlert className="mx-auto mb-3 h-10 w-10 text-warning" />
          <h1 className="text-2xl font-bold">Pending manual review</h1>
          <p className="mt-2 text-muted-foreground">Your account has been flagged for admin review (location verification failed). You'll be notified once approved.</p>
        </div>
      </div>
    );
  }

  const approved = hostels.filter(h => h.approval_status === "approved").length;
  const pending = hostels.filter(h => h.approval_status === "pending").length;

  return (
    <div className="min-h-screen bg-background">
      <Header />
      {onboardOpen && <LandlordOnboarding onDone={() => { setOnboardOpen(false); load(); }} />}
      <div className="container grid gap-6 py-8 md:grid-cols-[220px_1fr]">
        {/* Sidebar */}
        <aside className="hidden md:block">
          <Card className="sticky top-20 space-y-1 p-2">
            {navItems.map(item => (
              <NavLink key={item.to} to={item.to} end className={({ isActive }) => `flex items-center gap-2 rounded-lg px-3 py-2 text-sm ${isActive ? "bg-secondary font-semibold text-primary" : "hover:bg-muted"}`}>
                <item.icon className="h-4 w-4" />{item.label}
              </NavLink>
            ))}
          </Card>
        </aside>

        <div className="space-y-6">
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
                <DialogTrigger asChild><Button className="bg-gradient-primary"><Plus className="mr-1 h-4 w-4" />New listing</Button></DialogTrigger>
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

          {/* Listings */}
          {hostels.length === 0 ? (
            <Card className="p-12 text-center text-muted-foreground">No listings yet. Create your first one!</Card>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {hostels.map(h => (
                <Card key={h.id} className="flex gap-4 p-4 shadow-card">
                  <div className="h-24 w-24 flex-shrink-0 overflow-hidden rounded-xl bg-muted">
                    {h.photos?.[0] && <HostelPhoto src={h.photos[0]} alt="" className="h-full w-full object-cover" />}
                  </div>
                  <div className="flex-1 space-y-1">
                    <div className="flex items-center gap-2">
                      <h3 className="font-bold">{h.title}</h3>
                      <StatusChip status={h.approval_status} />
                    </div>
                    <p className="text-xs text-muted-foreground">{campusLabel(h.campus)}</p>
                    <p className="text-sm font-bold text-primary">{formatKES(Number(h.rent))}/{h.billing_period}</p>
                    <Button size="sm" variant="ghost" className="text-destructive" onClick={async () => {
                      if (!confirm("Delete this listing?")) return;
                      await supabase.from("hostels").delete().eq("id", h.id); load();
                    }}><Trash2 className="mr-1 h-3 w-3" />Delete</Button>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>
      </div>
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
  };
  return <Badge className={`${map[status] ?? "bg-muted"} capitalize`}>{status}</Badge>;
};

export default LandlordDashboard;
