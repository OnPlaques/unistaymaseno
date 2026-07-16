import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Heart, Users, Building2, UserCircle, Clock, MessageSquare,
  Bell, Settings, Crown, ArrowRight, Eye, Sparkles, RefreshCw
} from "lucide-react";
import { CAMPUSES, Campus, formatKES, campusLabel } from "@/lib/unistay";
import { toast } from "sonner";
import { useFavorites } from "@/lib/favorites";
import {
  getRecentlyViewed, ViewedItem,
  getContactedLandlords, ContactedItem,
} from "@/lib/localTracking";
import { HostelPhoto } from "@/components/HostelPhoto";
import { usePremium } from "@/hooks/usePremium";
import { PremiumUpgradeModal } from "@/components/PremiumUpgradeModal";
import { STUDENT_PREMIUM_PRICE } from "@/lib/payments";

const StudentDashboard = () => {
  const { user } = useAuth();
  const { count: favCount } = useFavorites();

  const [count, setCount] = useState(0);
  const [campus, setCampus] = useState<Campus | "">("");
  const [gender, setGender] = useState<"male" | "female" | "">("");
  const [saving, setSaving] = useState(false);
  const [viewed, setViewed] = useState<ViewedItem[]>([]);
  const [contacted, setContacted] = useState<ContactedItem[]>([]);
  const [unreadNotifs, setUnreadNotifs] = useState(0);

  useEffect(() => {
    (supabase as any).from("hostels_teaser").select("id", { count: "exact", head: true }).eq("approval_status", "approved")
      .then(({ count }: any) => setCount(count ?? 0));
  }, []);

  useEffect(() => {
    if (!user) return;
    supabase.from("profiles").select("campus,gender").eq("id", user.id).maybeSingle()
      .then(({ data }) => {
        if (data?.campus) setCampus(data.campus as Campus);
        if (data?.gender === "male" || data?.gender === "female") setGender(data.gender);
      });
    (supabase as any).from("notifications")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id).eq("read", false)
      .then(({ count }: any) => setUnreadNotifs(count ?? 0));
  }, [user]);

  useEffect(() => {
    setViewed(getRecentlyViewed());
    setContacted(getContactedLandlords());
  }, []);

  const saveProfile = async () => {
    if (!user) return;
    if (!campus || !gender) { toast.error("Campus and gender are required"); return; }
    setSaving(true);
    const { error } = await supabase.from("profiles").update({ campus, gender }).eq("id", user.id);
    setSaving(false);
    if (error) { toast.error(error.message); return; }
    toast.success("Profile updated");
  };

  const { isPremium, daysLeft, refresh: refreshPremium } = usePremium();
  const [upgradeOpen, setUpgradeOpen] = useState(false);
  const subscription = {
    plan: isPremium ? ("Premium" as const) : ("Free" as const),
    daysLeft,
    active: isPremium,
  };

  const complete = !!campus && !!gender;

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <div className="container py-8">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-3xl font-extrabold">Welcome back 👋</h1>
            <p className="text-sm text-muted-foreground">{user?.email}</p>
          </div>
        </div>

        {/* Subscription banner */}
        <Card className="mb-6 overflow-hidden border-0 shadow-card">
          <div className="flex flex-col gap-3 bg-gradient-primary p-5 text-primary-foreground sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-full bg-white/20">
                <Crown className="h-5 w-5" />
              </div>
              <div>
                <div className="text-xs uppercase tracking-wider opacity-90">Subscription</div>
                <div className="text-lg font-bold">
                  {subscription.plan} plan
                  {subscription.active && subscription.daysLeft > 0 && (
                    <span className="ml-2 text-sm font-normal opacity-90">· {subscription.daysLeft}d left</span>
                  )}
                </div>
                <p className="text-xs opacity-90">
                  {subscription.plan === "Premium"
                    ? "Full listings, unlimited roommate matches unlocked."
                    : `Upgrade for KES ${STUDENT_PREMIUM_PRICE}/month to unlock rent, contacts, and all roommate matches.`}
                </p>
              </div>
            </div>
            <Button size="sm" variant="secondary" onClick={() => setUpgradeOpen(true)}>
              <RefreshCw className="mr-1.5 h-4 w-4" />
              {subscription.active ? "Renew subscription" : "Upgrade to Premium"}
            </Button>
          </div>
        </Card>
        <PremiumUpgradeModal open={upgradeOpen} onOpenChange={setUpgradeOpen} onSubmitted={refreshPremium} />

        {/* Quick stats */}
        <div className="mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Link to="/student/favorites">
            <Card className="group flex items-center gap-3 p-4 shadow-card transition hover:shadow-glow">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-destructive/10 text-destructive">
                <Heart className="h-5 w-5" />
              </div>
              <div className="flex-1">
                <div className="text-2xl font-extrabold">{favCount}</div>
                <div className="text-xs text-muted-foreground">Saved houses</div>
              </div>
              <ArrowRight className="h-4 w-4 text-muted-foreground transition group-hover:translate-x-1" />
            </Card>
          </Link>
          <Card className="flex items-center gap-3 p-4 shadow-card">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <Eye className="h-5 w-5" />
            </div>
            <div className="flex-1">
              <div className="text-2xl font-extrabold">{viewed.length}</div>
              <div className="text-xs text-muted-foreground">Viewed listings</div>
            </div>
          </Card>
          <Card className="flex items-center gap-3 p-4 shadow-card">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-success/10 text-success">
              <MessageSquare className="h-5 w-5" />
            </div>
            <div className="flex-1">
              <div className="text-2xl font-extrabold">{contacted.length}</div>
              <div className="text-xs text-muted-foreground">Contacted landlords</div>
            </div>
          </Card>
          <Card className="flex items-center gap-3 p-4 shadow-card">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-warning/10 text-warning">
              <Bell className="h-5 w-5" />
            </div>
            <div className="flex-1">
              <div className="text-2xl font-extrabold">{unreadNotifs}</div>
              <div className="text-xs text-muted-foreground">Unread notifications</div>
            </div>
          </Card>
        </div>

        <div className="grid gap-6 lg:grid-cols-3">
          <div className="space-y-6 lg:col-span-2">
            {/* Recently viewed */}
            <Card className="p-5 shadow-card">
              <div className="mb-4 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Clock className="h-5 w-5 text-primary" />
                  <h2 className="text-lg font-bold">Recently viewed</h2>
                </div>
                <Button asChild size="sm" variant="ghost"><Link to="/">Browse all</Link></Button>
              </div>
              {viewed.length === 0 ? (
                <p className="py-6 text-center text-sm text-muted-foreground">
                  Hostels you open will show up here.
                </p>
              ) : (
                <div className="grid gap-3 sm:grid-cols-2">
                  {viewed.slice(0, 6).map(v => (
                    <Link key={v.id} to={`/hostels/${v.id}`} className="flex gap-3 rounded-xl border p-2 hover:bg-muted/50">
                      <div className="h-16 w-20 flex-shrink-0 overflow-hidden rounded-lg bg-muted">
                        {v.photo && <HostelPhoto src={v.photo} alt={v.title} className="h-full w-full object-cover" />}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="line-clamp-1 text-sm font-semibold">{v.title}</p>
                        {v.campus && <p className="text-[11px] text-muted-foreground">{campusLabel(v.campus as any)}</p>}
                        {v.rent != null && (
                          <p className="mt-0.5 text-xs font-medium text-primary">
                            {formatKES(v.rent)}<span className="text-muted-foreground">/{v.billing_period === "semester" ? "sem" : "mo"}</span>
                          </p>
                        )}
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </Card>

            {/* Contacted landlords */}
            <Card className="p-5 shadow-card">
              <div className="mb-4 flex items-center gap-2">
                <MessageSquare className="h-5 w-5 text-success" />
                <h2 className="text-lg font-bold">Contacted landlords</h2>
              </div>
              {contacted.length === 0 ? (
                <p className="py-6 text-center text-sm text-muted-foreground">
                  Landlords you call or message from a listing will appear here.
                </p>
              ) : (
                <ul className="divide-y">
                  {contacted.slice(0, 6).map(c => (
                    <li key={c.hostelId} className="flex items-center justify-between py-2.5">
                      <div>
                        <Link to={`/hostels/${c.hostelId}`} className="text-sm font-semibold hover:underline">
                          {c.hostelTitle}
                        </Link>
                        <p className="text-[11px] text-muted-foreground">
                          {new Date(c.contactedAt).toLocaleString()}
                        </p>
                      </div>
                      <Badge variant="secondary">Contacted</Badge>
                    </li>
                  ))}
                </ul>
              )}
            </Card>

            {/* Profile */}
            <Card id="profile" className="space-y-4 p-5 shadow-card">
              <div className="flex items-center gap-2">
                <UserCircle className="h-6 w-6 text-primary" />
                <div>
                  <h2 className="text-lg font-bold">Account settings</h2>
                  <p className="text-xs text-muted-foreground">Campus and gender are required to use the roommate finder.</p>
                </div>
              </div>
              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <Label>My Campus *</Label>
                  <Select value={campus} onValueChange={(v) => setCampus(v as Campus)}>
                    <SelectTrigger><SelectValue placeholder="Select your campus" /></SelectTrigger>
                    <SelectContent>
                      {CAMPUSES.map(c => <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>My Gender *</Label>
                  <Select value={gender} onValueChange={(v) => setGender(v as "male" | "female")}>
                    <SelectTrigger><SelectValue placeholder="Select your gender" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="male">Male</SelectItem>
                      <SelectItem value="female">Female</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <Button onClick={saveProfile} disabled={saving || !complete} className="bg-gradient-primary">
                <Settings className="mr-1.5 h-4 w-4" />
                {saving ? "Saving…" : "Save profile"}
              </Button>
            </Card>
          </div>

          <div className="space-y-4">
            <Card className="space-y-2 p-5 shadow-card">
              <Building2 className="h-8 w-8 text-primary" />
              <div className="text-2xl font-extrabold">{count}</div>
              <p className="text-sm text-muted-foreground">Verified hostels available</p>
              <Button asChild size="sm" className="w-full"><Link to="/">Browse hostels</Link></Button>
            </Card>
            <Card className="space-y-2 p-5 shadow-card">
              <Users className="h-8 w-8 text-accent" />
              <div className="text-lg font-bold">Roommate match</div>
              <p className="text-sm text-muted-foreground">Find someone compatible to share with.</p>
              <Button asChild size="sm" variant="secondary" className="w-full"><Link to="/roommates">Open finder</Link></Button>
            </Card>
            <Card className="space-y-2 p-5 shadow-card">
              <Sparkles className="h-8 w-8 text-warning" />
              <div className="text-lg font-bold">Notifications</div>
              <p className="text-sm text-muted-foreground">
                {unreadNotifs > 0 ? `You have ${unreadNotifs} unread ${unreadNotifs === 1 ? "alert" : "alerts"}.` : "You're all caught up."}
              </p>
              <p className="text-[11px] text-muted-foreground">Open the bell icon in the header to view them all.</p>
            </Card>
            <Card className="space-y-2 p-5 shadow-card">
              <Heart className="h-8 w-8 text-destructive" />
              <div className="text-lg font-bold">Stay safe</div>
              <p className="text-sm text-muted-foreground">All listings are landlord-verified and admin-reviewed.</p>
            </Card>
          </div>
        </div>
      </div>
      <Footer />
    </div>
  );
};

export default StudentDashboard;
