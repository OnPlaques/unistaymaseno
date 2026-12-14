import { useEffect, useMemo, useId, useState } from "react";
import { Link, Navigate } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Skeleton } from "@/components/ui/skeleton";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Campus, campusLabel, telLink, waLink, maskPhone, displayKenyanPhone } from "@/lib/unistay";
import { Lock, Phone, MessageCircle, Sparkles, Users, MapPin, User as UserIcon, AlertCircle } from "lucide-react";
import { toast } from "sonner";
import { PageSkeleton } from "@/components/PageSkeleton";
import type { Database } from "@/integrations/supabase/types";
import { PremiumBanner } from "@/components/PremiumBanner";
import { PremiumUpgradeModal } from "@/components/PremiumUpgradeModal";
import { usePremium } from "@/hooks/usePremium";
import { STUDENT_PREMIUM_PRICE } from "@/lib/payments";

const MATCH_THRESHOLD = 75;

type RP = Database["public"]["Tables"]["roommate_profiles"]["Row"];
type Card = Database["public"]["Tables"]["roommate_profile_cards"]["Row"];

const Roommates = () => {
  const { user, role, loading: authLoading } = useAuth();
  const [profileLoading, setProfileLoading] = useState(true);
  const [myCampus, setMyCampus] = useState<Campus | null>(null);
  const [myGender, setMyGender] = useState<string | null>(null);
  const [profiles, setProfiles] = useState<Card[]>([]);
  const [mine, setMine] = useState<RP | null>(null);
  const [scores, setScores] = useState<Record<string, number>>({});
  const [open, setOpen] = useState(false);

  // Load student profile (campus + gender) — gate access
  useEffect(() => {
    if (!user) { setProfileLoading(false); return; }
    setProfileLoading(true);
    supabase.from("profiles").select("campus,gender").eq("id", user.id).maybeSingle()
      .then(({ data }) => {
        setMyCampus((data?.campus as Campus) ?? null);
        setMyGender(data?.gender ?? null);
        setProfileLoading(false);
      });
  }, [user]);

  const [listLoaded, setListLoaded] = useState(false);
  const load = async () => {
    if (!myCampus || !myGender) { setProfiles([]); return; }
    // Strict filter at query level (RLS also enforces this server-side).
    const { data } = await (supabase as any)
      .from("roommate_profile_cards")
      .select("*")
      .eq("active", true)
      .eq("campus", myCampus)
      .eq("gender", myGender);
    setProfiles((data ?? []) as Card[]);
    setListLoaded(true);
  };

  const loadScores = async () => {
    if (!user) { setScores({}); return; }
    const { data } = await supabase.from("roommate_matches").select("student_a,student_b,match_score");
    const map: Record<string, number> = {};
    for (const r of data ?? []) {
      const other = r.student_a === user.id ? r.student_b : r.student_a;
      map[other] = r.match_score;
    }
    setScores(map);
  };

  useEffect(() => { load(); }, [myCampus, myGender]);
  useEffect(() => {
    if (!user) { setMine(null); return; }
    supabase.from("roommate_profiles").select("*").eq("user_id", user.id).maybeSingle().then(({ data }) => setMine(data));
    loadScores();
  }, [user]);

  const ranked = useMemo(() => {
    const others = profiles.filter(p => p.user_id !== user?.id);
    if (!mine) return others.map(p => ({ p, s: 0 }));
    return others
      .map(p => ({ p, s: scores[p.user_id] ?? 0 }))
      .sort((a, b) => b.s - a.s);
  }, [profiles, mine, user, scores]);

  if (authLoading || profileLoading) return <PageSkeleton variant="cards" />;
  if (role === "landlord") return <Navigate to="/landlord/dashboard" replace />;
  if (role === "admin") return <Navigate to="/admin/dashboard" replace />;

  // Gate: must be signed in AND have campus + gender set
  if (!user) {
    return (
      <div className="min-h-screen bg-background">
        <div className="container py-16">
          <Card className="mx-auto max-w-lg p-8 text-center">
            <AlertCircle className="mx-auto mb-3 h-10 w-10 text-warning" />
            <p className="mb-4 text-muted-foreground">Sign in to use the roommate finder.</p>
            <Button asChild className="bg-gradient-primary"><Link to="/auth?mode=signup">Sign in</Link></Button>
          </Card>
        </div>
      </div>
    );
  }

  if (!myCampus || !myGender) {
    return (
      <div className="min-h-screen bg-background">
        <div className="container py-16">
          <Card className="mx-auto max-w-lg p-8 text-center">
            <AlertCircle className="mx-auto mb-3 h-10 w-10 text-warning" />
            <h1 className="mb-2 text-xl font-bold">Profile incomplete</h1>
            <p className="mb-5 text-muted-foreground">You must set your campus and gender in your profile before finding roommates.</p>
            <Button asChild className="bg-gradient-primary"><Link to="/student/dashboard#profile">Go to my profile</Link></Button>
          </Card>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <Helmet>
        <title>Roommate Finder for Maseno University Students | UniStay</title>
        <meta name="description" content="Match with compatible roommates at Maseno University. UniStay compares budget, sleep, study habits and lifestyle so you can share a room with someone who fits." />
        <meta property="og:title" content="Roommate Finder for Maseno University Students | UniStay" />
        <meta property="og:description" content="Match with compatible roommates by budget, sleep and study habits." />
        <meta property="og:url" content="https://unistaymaseno.com/roommates" />
        <meta property="og:image" content="https://unistaymaseno.com/og-image.png" />
        <link rel="canonical" href="https://unistaymaseno.com/roommates" />
      </Helmet>
      <main>
        <section className="bg-gradient-soft">
          <div className="container py-10">
            <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
              <div>
                <h1 className="text-3xl font-extrabold md:text-4xl">Find your roommate</h1>
                <p className="text-muted-foreground">Matched to your campus and gender · Contact unlocks at {MATCH_THRESHOLD}%+</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Badge variant="secondary"><MapPin className="mr-1 h-3 w-3" />{campusLabel(myCampus)}</Badge>
                  <Badge variant="secondary" className="capitalize"><UserIcon className="mr-1 h-3 w-3" />{myGender}</Badge>
                </div>
              </div>
              <Dialog open={open} onOpenChange={setOpen}>
                <DialogTrigger asChild>
                  <Button className="bg-gradient-primary"><Sparkles className="mr-2 h-4 w-4" />{mine ? "Update profile" : "Create profile"}</Button>
                </DialogTrigger>
                <RoommateForm existing={mine} lockedCampus={myCampus} lockedGender={myGender} onSaved={async (p) => { setMine(p); setOpen(false); await load(); await loadScores(); }} />
              </Dialog>
            </div>
          </div>
        </section>

        <section className="container py-8">
          <PremiumBanner />
          {!listLoaded ? (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true" aria-label="Loading">{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-40 rounded-xl" />)}</div>
          ) : ranked.length === 0 ? (
            <Card className="p-12 text-center"><Users className="mx-auto mb-2 h-10 w-10 text-muted-foreground" /><p className="text-muted-foreground">No roommates available at your campus yet. Check back soon.</p></Card>
          ) : (
            <RankedGrid ranked={ranked} hasMine={!!mine} />
          )}
        </section>
      </main>
    </div>
  );
};


const FREE_ROOMMATE_LIMIT = 3;

const RankedGrid = ({ ranked, hasMine }: { ranked: { p: Card; s: number }[]; hasMine: boolean }) => {
  const { isPremium, refresh } = usePremium();
  const [upgradeOpen, setUpgradeOpen] = useState(false);
  const visible = isPremium ? ranked : ranked.slice(0, FREE_ROOMMATE_LIMIT);
  const locked = isPremium ? [] : ranked.slice(FREE_ROOMMATE_LIMIT);
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {visible.map(({ p, s }) => <MatchCard key={p.id} p={p} score={s} hasMine={hasMine} />)}
      </div>
      {locked.length > 0 && (
        <div className="mt-6">
          <div className="mb-3 rounded-xl border border-dashed border-primary/40 bg-primary/5 p-3 text-sm text-center">
            <Lock className="mr-1.5 inline h-4 w-4 text-primary" />
            <strong>{locked.length} more {locked.length === 1 ? "profile" : "profiles"} available.</strong>{" "}
            Upgrade to UniStay+ for KES {STUDENT_PREMIUM_PRICE}/month to see them all.{" "}
            <Button size="sm" className="ml-2" onClick={() => setUpgradeOpen(true)}>Upgrade</Button>
          </div>
          <div className="relative">
            <div className="pointer-events-none grid gap-4 blur-md sm:grid-cols-2 lg:grid-cols-3">
              {locked.slice(0, 6).map(({ p, s }) => <MatchCard key={p.id} p={p} score={s} hasMine={hasMine} />)}
            </div>
          </div>
        </div>
      )}
      <PremiumUpgradeModal open={upgradeOpen} onOpenChange={setUpgradeOpen} onSubmitted={refresh} />
    </>
  );
};

const MatchCard = ({ p, score, hasMine }: { p: Card; score: number; hasMine: boolean }) => {
  const tier = score >= 90 ? { label: "Perfect Match", color: "bg-success text-success-foreground" }
    : score >= MATCH_THRESHOLD ? { label: "Great Match", color: "bg-primary text-primary-foreground" }
    : score >= 50 ? { label: "Possible", color: "bg-warning text-warning-foreground" }
    : { label: "Low fit", color: "bg-muted text-muted-foreground" };
  const canContact = hasMine && score >= MATCH_THRESHOLD;
  const [phone, setPhone] = useState<string | null>(null);
  const [whatsapp, setWhatsapp] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const reveal = async () => {
    setLoading(true);
    const [phoneRes, waRes] = await Promise.all([
      (supabase as any).rpc("get_roommate_phone", { _target_user_id: p.user_id }),
      (supabase as any).rpc("get_roommate_whatsapp", { _target_user_id: p.user_id }),
    ]);
    setLoading(false);
    if (phoneRes.error) { toast.error(phoneRes.error.message); return; }
    const ph = phoneRes.data as string | null;
    const wa = (waRes.data as string | null) ?? ph;
    if (!ph && !wa) { toast.error("Match no longer qualifies for contact sharing."); return; }
    setPhone(ph);
    setWhatsapp(wa);
  };

  return (
    <Card className="space-y-3 p-5 shadow-card transition-base hover:-translate-y-1 hover:shadow-glow">
      <div className="flex items-start justify-between gap-2">
        <div className="flex flex-wrap gap-1.5">
          <Badge variant="secondary" className="text-xs"><MapPin className="mr-1 h-3 w-3" />{campusLabel(p.campus)}</Badge>
          {p.gender && <Badge variant="outline" className="text-xs capitalize"><UserIcon className="mr-1 h-3 w-3" />{p.gender}</Badge>}
        </div>
        {hasMine && <Badge className={tier.color}>{score}% · {tier.label}</Badge>}
      </div>
      <div className="grid grid-cols-2 gap-2 text-xs">
        <Pill label="Budget" value={`KES ${Number(p.budget_min).toLocaleString()}–${Number(p.budget_max).toLocaleString()}`} />
        <Pill label="Lifestyle" value={`${p.social} · ${p.sleep}`} />
        <Pill label="Clean" value={p.cleanliness} />
        <Pill label="Study" value={p.study_style} />
      </div>
      {p.bio && <p className="line-clamp-3 text-sm text-foreground/80">{p.bio}</p>}

      {!canContact ? (
        <div className="space-y-2">
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <div className="flex items-center justify-center gap-2 rounded-xl border bg-muted/40 px-3 py-2 text-sm text-muted-foreground select-none">
                  <Lock className="h-4 w-4" />
                  <span className="blur-[3px] tracking-wider">{maskPhone()}</span>
                </div>
              </TooltipTrigger>
              <TooltipContent>Match this person at {MATCH_THRESHOLD}%+ to reveal their contact</TooltipContent>
            </Tooltip>
          </TooltipProvider>
          <Button disabled className="w-full">
            <Lock className="mr-2 h-4 w-4" />
            {hasMine ? `Unlocks at ${MATCH_THRESHOLD}% match` : "Create profile to contact"}
          </Button>
        </div>
      ) : phone || whatsapp ? (
        <div className="space-y-2">
          <div className="grid grid-cols-2 gap-2">
            {phone && (
              <a
                href={telLink(phone)}
                target="_self"
                className="flex min-h-[48px] items-center justify-center gap-2 rounded-md border border-input bg-background px-3 text-sm font-medium hover:bg-accent"
              >
                <Phone className="h-4 w-4" />Call
              </a>
            )}
            {whatsapp && (
              <a
                href={waLink(whatsapp, "Hi! We matched on UniStay roommate finder.")}
                target="_blank"
                rel="noopener noreferrer"
                className="flex min-h-[48px] items-center justify-center gap-2 rounded-md bg-success px-3 text-sm font-medium text-success-foreground hover:bg-success/90"
              >
                <MessageCircle className="h-4 w-4" />WhatsApp
              </a>
            )}
          </div>
          <p className="text-center text-xs text-muted-foreground select-all">
            {displayKenyanPhone(phone || whatsapp)}
          </p>
        </div>
      ) : (
        <Button onClick={reveal} disabled={loading} className="w-full bg-gradient-primary">
          <MessageCircle className="mr-2 h-4 w-4" />{loading ? "…" : "Reveal contact"}
        </Button>
      )}
    </Card>
  );
};

const Pill = ({ label, value }: { label: string; value: string }) => (
  <div className="rounded-lg bg-secondary px-2.5 py-1.5">
    <div className="text-[10px] uppercase tracking-wider text-muted-foreground">{label}</div>
    <div className="font-medium capitalize">{value}</div>
  </div>
);

const RoommateForm = ({ existing, lockedCampus, lockedGender, onSaved }: { existing: RP | null; lockedCampus: Campus; lockedGender: string; onSaved: (p: RP) => void }) => {
  const { user } = useAuth();
  const [f, setF] = useState({
    campus: lockedCampus,
    gender: lockedGender,
    budget_min: existing?.budget_min ?? 3000,
    budget_max: existing?.budget_max ?? 8000,
    cleanliness: existing?.cleanliness ?? "medium",
    social: existing?.social ?? "social",
    sleep: existing?.sleep ?? "early",
    smoking: existing?.smoking ?? false,
    drinking: existing?.drinking ?? false,
    study_style: existing?.study_style ?? "silent",
    bio: existing?.bio ?? "",
    whatsapp: existing?.whatsapp ?? "",
    phone: existing?.phone ?? existing?.whatsapp ?? "",
  });
  const [busy, setBusy] = useState(false);
  const ids = {
    bmin: useId(), bmax: useId(),
    smoking: useId(), drinking: useId(), wa: useId(), phone: useId(), bio: useId(),
  };

  const save = async () => {
    if (!user) return;
    if (!f.whatsapp || f.whatsapp.length < 7) { toast.error("WhatsApp number required"); return; }
    if (!f.phone || f.phone.length < 7) { toast.error("Phone number required"); return; }
    setBusy(true);
    const payload = { ...f, campus: lockedCampus, gender: lockedGender, user_id: user.id, active: true };
    const { data, error } = await supabase
      .from("roommate_profiles")
      .upsert(payload, { onConflict: "user_id" })
      .select().single();
    if (error) { setBusy(false); toast.error(error.message); return; }
    const { error: matchErr } = await (supabase as any).rpc("upsert_roommate_matches", { _user_id: user.id });
    setBusy(false);
    if (matchErr) toast.warning("Profile saved, but match scores didn't refresh: " + matchErr.message);
    else toast.success("Profile saved & matches refreshed!");
    onSaved(data);
  };

  return (
    <DialogContent className="max-h-[90vh] max-w-lg overflow-y-auto">
      <DialogHeader><DialogTitle>Your roommate profile</DialogTitle></DialogHeader>
      <div className="space-y-3">
        <div className="rounded-xl border bg-muted/30 p-3 text-sm">
          <div className="flex items-center gap-2"><MapPin className="h-4 w-4 text-primary" /><span className="font-medium">{campusLabel(lockedCampus)}</span></div>
          <div className="mt-1 flex items-center gap-2"><UserIcon className="h-4 w-4 text-primary" /><span className="font-medium capitalize">{lockedGender}</span></div>
          <p className="mt-2 text-xs text-muted-foreground">Campus and gender are set from your profile.</p>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div><Label htmlFor={ids.bmin}>Min budget (KES)</Label><Input id={ids.bmin} type="number" value={f.budget_min} onChange={e => setF({ ...f, budget_min: +e.target.value })} /></div>
          <div><Label htmlFor={ids.bmax}>Max budget (KES)</Label><Input id={ids.bmax} type="number" value={f.budget_max} onChange={e => setF({ ...f, budget_max: +e.target.value })} /></div>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <Picker label="Cleanliness" value={f.cleanliness} options={["low","medium","high"]} onChange={v => setF({ ...f, cleanliness: v })} />
          <Picker label="Noise tolerance" value={f.social} options={["quiet","social"]} onChange={v => setF({ ...f, social: v })} />
          <Picker label="Study schedule" value={f.sleep} options={["early","night"]} onChange={v => setF({ ...f, sleep: v })} />
          <Picker label="Study style" value={f.study_style} options={["silent","music","group"]} onChange={v => setF({ ...f, study_style: v })} />
        </div>
        <div className="flex items-center justify-between rounded-xl border p-3">
          <Label htmlFor={ids.smoking}>Smoking</Label><Switch id={ids.smoking} checked={f.smoking} onCheckedChange={v => setF({ ...f, smoking: v })} />
        </div>
        <div className="flex items-center justify-between rounded-xl border p-3">
          <Label htmlFor={ids.drinking}>Drinking</Label><Switch id={ids.drinking} checked={f.drinking} onCheckedChange={v => setF({ ...f, drinking: v })} />
        </div>
        <div><Label htmlFor={ids.phone}>Phone number * <span className="text-xs text-muted-foreground">(hidden unless 75%+ match)</span></Label><Input id={ids.phone} value={f.phone} onChange={e => setF({ ...f, phone: e.target.value })} placeholder="+254…" /></div>
        <div><Label htmlFor={ids.wa}>WhatsApp number *</Label><Input id={ids.wa} value={f.whatsapp} onChange={e => setF({ ...f, whatsapp: e.target.value })} placeholder="+254…" /></div>
        <div><Label htmlFor={ids.bio}>Short bio</Label><Textarea id={ids.bio} value={f.bio} onChange={e => setF({ ...f, bio: e.target.value })} maxLength={300} rows={3} /></div>
        <Button onClick={save} disabled={busy} className="w-full bg-gradient-primary">{busy ? "…" : "Save profile"}</Button>
      </div>

    </DialogContent>
  );
};

const Picker = ({ label, value, options, onChange }: { label: string; value: string; options: string[]; onChange: (v: string) => void }) => {
  const id = useId();
  return (
    <div>
      <Label htmlFor={id}>{label}</Label>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger id={id}><SelectValue /></SelectTrigger>
        <SelectContent>{options.map(o => <SelectItem key={o} value={o} className="capitalize">{o}</SelectItem>)}</SelectContent>
      </Select>
    </div>
  );
};

export default Roommates;
