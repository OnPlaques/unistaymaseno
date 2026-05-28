import { useEffect, useMemo, useId, useState } from "react";
import { Link } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Header } from "@/components/Header";
import { CampusSelect } from "@/components/CampusSelect";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Campus, campusLabel } from "@/lib/unistay";
import { CAMPUSES } from "@/lib/unistay";
import { Lock, MessageCircle, Sparkles, Users } from "lucide-react";
import { WhatsAppContact } from "@/components/WhatsAppContact";
import { toast } from "sonner";
import type { Database } from "@/integrations/supabase/types";

type RP = Database["public"]["Tables"]["roommate_profiles"]["Row"];
type MatchProfile = Omit<RP, "whatsapp">;

const score = (a: Partial<RP>, b: MatchProfile): number => {
  let s = 0; let max = 0;
  // campus 30
  max += 30; if (a.campus === b.campus) s += 30;
  // budget overlap 25
  max += 25;
  if (a.budget_min != null && a.budget_max != null) {
    const overlap = Math.max(0, Math.min(Number(a.budget_max), Number(b.budget_max)) - Math.max(Number(a.budget_min), Number(b.budget_min)));
    const range = Math.max(1, Number(a.budget_max) - Number(a.budget_min));
    s += Math.min(25, (overlap / range) * 25);
  }
  // lifestyle 15 (social) + 10 (sleep)
  max += 15; if (a.social === b.social) s += 15;
  max += 10; if (a.sleep === b.sleep) s += 10;
  // cleanliness 10
  max += 10; if (a.cleanliness === b.cleanliness) s += 10;
  // habits 5+5
  max += 5; if (a.smoking === b.smoking) s += 5;
  max += 5; if (a.drinking === b.drinking) s += 5;
  return Math.round((s / max) * 100);
};

const Roommates = () => {
  const { user } = useAuth();
  const [campus, setCampus] = useState<Campus | "all">("all");
  const [profiles, setProfiles] = useState<MatchProfile[]>([]);
  const [mine, setMine] = useState<RP | null>(null);
  const [open, setOpen] = useState(false);

  const load = async () => {
    let qb = (supabase as any).from("roommate_profile_cards").select("*").eq("active", true);
    if (campus !== "all") qb = qb.eq("campus", campus);
    const { data } = await qb;
    setProfiles((data ?? []) as MatchProfile[]);
  };

  useEffect(() => { load(); }, [campus]);
  useEffect(() => {
    if (!user) return;
    supabase.from("roommate_profiles").select("*").eq("user_id", user.id).maybeSingle().then(({ data }) => setMine(data));
  }, [user]);

  const ranked = useMemo(() => {
    if (!mine) return profiles.filter(p => p.user_id !== user?.id).map(p => ({ p, s: 0 }));
    return profiles
      .filter(p => p.user_id !== user?.id)
      .map(p => ({ p, s: score(mine, p) }))
      .sort((a, b) => b.s - a.s);
  }, [profiles, mine, user]);

  return (
    <div className="min-h-screen bg-background">
      <Helmet>
        <title>Find a Roommate — UNISTAY</title>
        <meta name="description" content="Smart roommate matching for Maseno University students. Match by campus, budget, lifestyle, sleep schedule, and study habits." />
        <link rel="canonical" href="https://staymaseno.lovable.app/roommates" />
        <meta property="og:title" content="Find a Roommate — UNISTAY" />
        <meta property="og:description" content="Smart roommate matching for Maseno University students." />
        <meta property="og:url" content="https://staymaseno.lovable.app/roommates" />
        <script type="application/ld+json">{JSON.stringify({
          "@context": "https://schema.org",
          "@type": "CollectionPage",
          name: "UNISTAY Roommate Matching",
          url: "https://staymaseno.lovable.app/roommates",
        })}</script>
      </Helmet>
      <Header />
      <main>
      <section className="bg-gradient-soft">
        <div className="container py-10">
          <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
            <div>
              <h1 className="text-3xl font-extrabold md:text-4xl">Find your roommate</h1>
              <p className="text-muted-foreground">Smart matching across all Maseno campuses</p>
            </div>
            <div className="flex gap-2">
              <CampusSelect value={campus} onChange={setCampus} className="w-56" />
              {user ? (
                <Dialog open={open} onOpenChange={setOpen}>
                  <DialogTrigger asChild>
                    <Button className="bg-gradient-primary"><Sparkles className="mr-2 h-4 w-4" />{mine ? "Update profile" : "Create profile"}</Button>
                  </DialogTrigger>
                  <RoommateForm existing={mine} onSaved={(p) => { setMine(p); setOpen(false); load(); }} />
                </Dialog>
              ) : (
                <Button asChild className="bg-gradient-primary"><Link to="/auth?mode=signup">Sign in to match</Link></Button>
              )}
            </div>
          </div>
        </div>
      </section>

      <section className="container py-8">
        {ranked.length === 0 ? (
          <Card className="p-12 text-center"><Users className="mx-auto mb-2 h-10 w-10 text-muted-foreground" /><p className="text-muted-foreground">No roommates found yet for this campus.</p></Card>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {ranked.map(({ p, s }) => <MatchCard key={p.id} p={p} score={s} hasMine={!!mine} />)}
          </div>
        )}
      </section>
      </main>
    </div>
  );
};

const MatchCard = ({ p, score, hasMine }: { p: MatchProfile; score: number; hasMine: boolean }) => {
  const tier = score >= 90 ? { label: "Perfect Match", color: "bg-success text-success-foreground" }
    : score >= 70 ? { label: "Great Match", color: "bg-primary text-primary-foreground" }
    : score >= 50 ? { label: "Possible", color: "bg-warning text-warning-foreground" }
    : { label: "Low fit", color: "bg-muted text-muted-foreground" };
  const canContact = hasMine && score >= 70;
  const [whatsapp, setWhatsapp] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const reveal = async () => {
    setLoading(true);
    const { data, error } = await (supabase as any).rpc("get_roommate_whatsapp", { _target_user_id: p.user_id });
    setLoading(false);
    if (error) { toast.error(error.message); return; }
    if (!data) { toast.error("Match no longer qualifies for contact sharing."); return; }
    setWhatsapp(data as string);
  };

  return (
    <Card className="space-y-3 p-5 shadow-card transition-base hover:-translate-y-1 hover:shadow-glow">
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="text-sm font-medium text-muted-foreground">{campusLabel(p.campus)}</div>
          {p.gender && <div className="text-xs capitalize text-muted-foreground">{p.gender}</div>}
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
        <Button disabled className="w-full">
          <Lock className="mr-2 h-4 w-4" />
          {hasMine ? "Unlocks at 70% match" : "Create profile to contact"}
        </Button>
      ) : whatsapp ? (
        <WhatsAppContact phone={whatsapp} message="Hi! We matched on UniStay roommate finder." />
      ) : (
        <Button onClick={reveal} disabled={loading} className="w-full bg-gradient-primary">
          <MessageCircle className="mr-2 h-4 w-4" />{loading ? "…" : "Reveal WhatsApp"}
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

const RoommateForm = ({ existing, onSaved }: { existing: RP | null; onSaved: (p: RP) => void }) => {
  const { user } = useAuth();
  const [f, setF] = useState({
    campus: (existing?.campus ?? "main") as Campus,
    gender: existing?.gender ?? "",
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
  });
  const [busy, setBusy] = useState(false);
  const ids = {
    campus: useId(), gender: useId(), bmin: useId(), bmax: useId(),
    smoking: useId(), drinking: useId(), wa: useId(), bio: useId(),
  };

  const save = async () => {
    if (!user) return;
    if (!f.whatsapp || f.whatsapp.length < 7) { toast.error("WhatsApp number required"); return; }
    setBusy(true);
    const payload = { ...f, user_id: user.id, active: true };
    const { data, error } = await supabase
      .from("roommate_profiles")
      .upsert(payload, { onConflict: "user_id" })
      .select().single();
    setBusy(false);
    if (error) { toast.error(error.message); return; }
    toast.success("Profile saved!");
    onSaved(data);
  };

  return (
    <DialogContent className="max-h-[90vh] max-w-lg overflow-y-auto">
      <DialogHeader><DialogTitle>Your roommate profile</DialogTitle></DialogHeader>
      <div className="space-y-3">
        <div>
          <Label htmlFor={ids.campus}>Campus *</Label>
          <Select value={f.campus} onValueChange={(v) => setF({ ...f, campus: v as Campus })}>
            <SelectTrigger id={ids.campus}><SelectValue /></SelectTrigger>
            <SelectContent>{CAMPUSES.map(c => <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>)}</SelectContent>
          </Select>
        </div>
        <div>
          <Label htmlFor={ids.gender}>Gender (optional)</Label>
          <Select value={f.gender || "any"} onValueChange={(v) => setF({ ...f, gender: v === "any" ? "" : v })}>
            <SelectTrigger id={ids.gender}><SelectValue placeholder="Any" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="any">Prefer not to say</SelectItem>
              <SelectItem value="male">Male</SelectItem>
              <SelectItem value="female">Female</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div><Label htmlFor={ids.bmin}>Min budget (KES)</Label><Input id={ids.bmin} type="number" value={f.budget_min} onChange={e => setF({ ...f, budget_min: +e.target.value })} /></div>
          <div><Label htmlFor={ids.bmax}>Max budget (KES)</Label><Input id={ids.bmax} type="number" value={f.budget_max} onChange={e => setF({ ...f, budget_max: +e.target.value })} /></div>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <Picker label="Cleanliness" value={f.cleanliness} options={["low","medium","high"]} onChange={v => setF({ ...f, cleanliness: v })} />
          <Picker label="Lifestyle" value={f.social} options={["quiet","social"]} onChange={v => setF({ ...f, social: v })} />
          <Picker label="Sleep" value={f.sleep} options={["early","night"]} onChange={v => setF({ ...f, sleep: v })} />
          <Picker label="Study" value={f.study_style} options={["silent","music","group"]} onChange={v => setF({ ...f, study_style: v })} />
        </div>
        <div className="flex items-center justify-between rounded-xl border p-3">
          <Label htmlFor={ids.smoking}>Smoking</Label><Switch id={ids.smoking} checked={f.smoking} onCheckedChange={v => setF({ ...f, smoking: v })} />
        </div>
        <div className="flex items-center justify-between rounded-xl border p-3">
          <Label htmlFor={ids.drinking}>Drinking</Label><Switch id={ids.drinking} checked={f.drinking} onCheckedChange={v => setF({ ...f, drinking: v })} />
        </div>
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
