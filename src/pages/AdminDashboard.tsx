import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Header } from "@/components/Header";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { ShieldAlert, Check, X, Eye, Download, Ban, Trash2, MapPin } from "lucide-react";
import { campusLabel, formatKES, nearestCampus } from "@/lib/unistay";
import { downloadCSV } from "@/lib/csv";
import { toast } from "sonner";
import type { Database } from "@/integrations/supabase/types";
import { HostelPhoto } from "@/components/HostelPhoto";
import { EvidenceMap } from "@/components/EvidenceMap";

type Hostel = Database["public"]["Tables"]["hostels"]["Row"];
type Profile = Database["public"]["Tables"]["profiles"]["Row"];
type Media = Database["public"]["Tables"]["hostel_media"]["Row"];
type Role = "student" | "landlord" | "admin";

interface UserRow extends Profile {
  roles: Role[];
  email?: string | null;
}

const AdminDashboard = () => {
  const [hostels, setHostels] = useState<Hostel[]>([]);
  const [users, setUsers] = useState<UserRow[]>([]);
  const [reviewsAvgScore, setReviewsAvgScore] = useState<number | null>(null);
  const [evidence, setEvidence] = useState<{ profile: UserRow; media: Media[] } | null>(null);
  const [listingPreview, setListingPreview] = useState<Hostel | null>(null);
  const [rejectFor, setRejectFor] = useState<Hostel | null>(null);
  const [rejectReason, setRejectReason] = useState("");

  const loadAll = async () => {
    const [{ data: hs }, { data: profs }, { data: roles }, { data: matches }] = await Promise.all([
      supabase.from("hostels").select("*").order("created_at", { ascending: false }),
      supabase.from("profiles").select("*").order("created_at", { ascending: false }),
      supabase.from("user_roles").select("user_id, role"),
      supabase.from("roommate_matches").select("match_score"),
    ]);
    setHostels(hs ?? []);
    const roleMap: Record<string, Role[]> = {};
    for (const r of roles ?? []) {
      (roleMap[r.user_id] ||= []).push(r.role as Role);
    }
    setUsers((profs ?? []).map(p => ({ ...p, roles: roleMap[p.id] ?? ["student"] })));
    if (matches && matches.length) {
      setReviewsAvgScore(matches.reduce((s, m: any) => s + m.match_score, 0) / matches.length);
    }
  };
  useEffect(() => { loadAll(); }, []);

  const flaggedLandlords = useMemo(() => users.filter(u => u.flagged && u.roles.includes("landlord")), [users]);
  const pendingHostels = useMemo(() => hostels.filter(h => h.approval_status === "pending"), [hostels]);

  const decideHostel = async (id: string, status: "approved" | "rejected", reason?: string) => {
    const patch: any = { approval_status: status, verified: status === "approved" };
    if (status === "rejected" && reason) patch.fraud_flags = [`Rejected: ${reason}`];
    const { error } = await supabase.from("hostels").update(patch).eq("id", id);
    if (error) toast.error(error.message); else { toast.success(`Hostel ${status}`); loadAll(); }
  };

  const setUserFlag = async (id: string, patch: Partial<Profile>) => {
    const { error } = await supabase.from("profiles").update(patch).eq("id", id);
    if (error) toast.error(error.message); else { toast.success("Updated"); loadAll(); }
  };

  const openEvidence = async (u: UserRow) => {
    const { data: media } = await supabase.from("hostel_media").select("*").eq("landlord_id", u.id);
    setEvidence({ profile: u, media: media ?? [] });
  };

  // ===== Reports =====
  const totals = {
    hostels: hostels.length,
    approvedH: hostels.filter(h => h.approval_status === "approved").length,
    pendingH: hostels.filter(h => h.approval_status === "pending").length,
    rejectedH: hostels.filter(h => h.approval_status === "rejected").length,
    students: users.filter(u => u.roles.includes("student") && !u.roles.includes("landlord") && !u.roles.includes("admin")).length,
    landlords: users.filter(u => u.roles.includes("landlord")).length,
    flaggedThisMonth: users.filter(u => u.flagged && u.created_at && new Date(u.created_at).getMonth() === new Date().getMonth()).length,
  };

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <nav className="border-b bg-card">
        <div className="container flex items-center gap-2 py-3">
          <ShieldAlert className="h-6 w-6 text-primary" />
          <h1 className="text-xl font-extrabold">Admin Console</h1>
        </div>
      </nav>

      <div className="container py-6">
        <Tabs defaultValue="flagged">
          <TabsList className="flex flex-wrap">
            <TabsTrigger value="flagged">Flagged Landlords ({flaggedLandlords.length})</TabsTrigger>
            <TabsTrigger value="pending">Pending Hostels ({pendingHostels.length})</TabsTrigger>
            <TabsTrigger value="hostels">All Hostels</TabsTrigger>
            <TabsTrigger value="users">All Users</TabsTrigger>
            <TabsTrigger value="reports">Reports</TabsTrigger>
          </TabsList>

          {/* --- Flagged Landlords --- */}
          <TabsContent value="flagged" className="mt-4 space-y-2">
            {flaggedLandlords.length === 0 ? <Card className="p-8 text-center text-muted-foreground">No flagged landlords</Card> : flaggedLandlords.map(u => {
              const near = u.onboarding_lat && u.onboarding_lng ? nearestCampus(u.onboarding_lat, u.onboarding_lng) : null;
              return (
                <Card key={u.id} className="flex flex-wrap items-center gap-3 p-4">
                  <div className="min-w-[180px] flex-1">
                    <div className="font-bold">{u.full_name || "—"}</div>
                    <div className="text-xs text-muted-foreground">Joined {u.created_at ? new Date(u.created_at).toLocaleDateString() : "—"}</div>
                  </div>
                  <div className="text-xs text-muted-foreground">
                    {u.onboarding_lat && u.onboarding_lng ? `${u.onboarding_lat.toFixed(4)}, ${u.onboarding_lng.toFixed(4)}` : "no coords"}
                    {near && <> · {near.distanceKm.toFixed(1)} km from {near.campus.short}</>}
                  </div>
                  <div className="flex gap-2">
                    <Button size="sm" variant="outline" onClick={() => openEvidence(u)}><Eye className="mr-1 h-4 w-4" />Evidence</Button>
                    <Button size="sm" className="bg-success hover:bg-success/90" onClick={() => setUserFlag(u.id, { flagged: false })}><Check className="mr-1 h-4 w-4" />Approve</Button>
                    <Button size="sm" variant="destructive" onClick={() => setUserFlag(u.id, { banned: true })}><Ban className="mr-1 h-4 w-4" />Reject & Ban</Button>
                  </div>
                </Card>
              );
            })}
          </TabsContent>

          {/* --- Pending Hostels --- */}
          <TabsContent value="pending" className="mt-4 space-y-2">
            {pendingHostels.length === 0 ? <Card className="p-8 text-center text-muted-foreground">No pending hostels</Card> : pendingHostels.map(h => (
              <HostelRow key={h.id} h={h} onApprove={() => decideHostel(h.id, "approved")} onReject={() => { setRejectFor(h); setRejectReason(""); }} onPreview={() => setListingPreview(h)} />
            ))}
          </TabsContent>

          {/* --- All Hostels --- */}
          <TabsContent value="hostels" className="mt-4">
            <AllHostelsTab hostels={hostels} onChange={loadAll} onPreview={setListingPreview} />
          </TabsContent>

          {/* --- All Users --- */}
          <TabsContent value="users" className="mt-4">
            <AllUsersTab users={users} onChange={loadAll} />
          </TabsContent>

          {/* --- Reports --- */}
          <TabsContent value="reports" className="mt-4 space-y-4">
            <div className="grid gap-3 md:grid-cols-4">
              <StatCard label="Total hostels" value={totals.hostels} />
              <StatCard label="Approved" value={totals.approvedH} color="text-success" />
              <StatCard label="Pending" value={totals.pendingH} color="text-warning" />
              <StatCard label="Rejected" value={totals.rejectedH} color="text-destructive" />
              <StatCard label="Students" value={totals.students} />
              <StatCard label="Landlords" value={totals.landlords} />
              <StatCard label="Flagged this month" value={totals.flaggedThisMonth} color="text-warning" />
              <StatCard label="Avg match score" value={reviewsAvgScore ? reviewsAvgScore.toFixed(0) + "%" : "—"} />
            </div>
            <Card className="space-y-2 p-4">
              <h3 className="font-bold">Exports</h3>
              <div className="flex flex-wrap gap-2">
                <Button variant="outline" size="sm" onClick={() => downloadCSV("hostels.csv", hostels)}><Download className="mr-1 h-4 w-4" />Hostels CSV</Button>
                <Button variant="outline" size="sm" onClick={() => downloadCSV("users.csv", users.map(u => ({ id: u.id, full_name: u.full_name, roles: u.roles.join("|"), flagged: u.flagged, banned: u.banned, created_at: u.created_at })))}><Download className="mr-1 h-4 w-4" />Users CSV</Button>
              </div>
            </Card>
          </TabsContent>
        </Tabs>
      </div>

      {/* Evidence modal */}
      <Dialog open={!!evidence} onOpenChange={(o) => !o && setEvidence(null)}>
        <DialogContent className="max-h-[90vh] max-w-3xl overflow-y-auto">
          <DialogHeader><DialogTitle>Verification evidence — {evidence?.profile.full_name}</DialogTitle></DialogHeader>
          {evidence && (
            <div className="space-y-3">
              {evidence.profile.onboarding_lat && evidence.profile.onboarding_lng && (
                <EvidenceMap pins={[
                  { lat: evidence.profile.onboarding_lat, lng: evidence.profile.onboarding_lng, label: "Reported location" },
                  ...evidence.media.filter(m => m.exif_lat && m.exif_lng).map(m => ({ lat: m.exif_lat!, lng: m.exif_lng!, label: `${m.media_type} EXIF` })),
                ]} />
              )}
              <div className="grid grid-cols-2 gap-2 md:grid-cols-3">
                {evidence.media.map(m => (
                  <a key={m.id} href={m.url} target="_blank" rel="noopener noreferrer" className="block overflow-hidden rounded-lg border">
                    {m.media_type === "video" ? (
                      <video src={m.url} className="h-32 w-full object-cover" muted />
                    ) : (
                      <img src={m.url} alt="" className="h-32 w-full object-cover" />
                    )}
                    <div className="bg-muted px-2 py-1 text-[10px]">
                      {m.media_type} · {m.exif_lat ? `${m.exif_lat.toFixed(4)}, ${m.exif_lng!.toFixed(4)}` : "no GPS"}
                    </div>
                  </a>
                ))}
                {evidence.media.length === 0 && <p className="col-span-3 text-sm text-muted-foreground">No media uploaded.</p>}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Listing preview */}
      <Dialog open={!!listingPreview} onOpenChange={(o) => !o && setListingPreview(null)}>
        <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
          <DialogHeader><DialogTitle>{listingPreview?.title}</DialogTitle></DialogHeader>
          {listingPreview && (
            <div className="space-y-3">
              <div className="grid grid-cols-3 gap-2">
                {listingPreview.photos?.map((p, i) => <HostelPhoto key={i} src={p} alt="" className="h-28 w-full rounded-lg object-cover" />)}
              </div>
              <p className="text-sm">{campusLabel(listingPreview.campus)} · {listingPreview.location_text}</p>
              <p className="text-sm font-bold text-primary">{formatKES(Number(listingPreview.rent))}/{listingPreview.billing_period}</p>
              <p className="whitespace-pre-line text-sm text-muted-foreground">{listingPreview.description}</p>
              {listingPreview.latitude && listingPreview.longitude && (
                <EvidenceMap pins={[{ lat: listingPreview.latitude, lng: listingPreview.longitude, label: listingPreview.title }]} />
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Reject reason */}
      <Dialog open={!!rejectFor} onOpenChange={(o) => !o && setRejectFor(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Reject "{rejectFor?.title}"</DialogTitle></DialogHeader>
          <Textarea value={rejectReason} onChange={(e) => setRejectReason(e.target.value)} placeholder="Reason (visible to landlord)…" rows={4} />
          <Button onClick={() => { if (rejectFor) { decideHostel(rejectFor.id, "rejected", rejectReason); setRejectFor(null); } }} className="w-full bg-destructive hover:bg-destructive/90">Reject listing</Button>
        </DialogContent>
      </Dialog>
    </div>
  );
};

const HostelRow = ({ h, onApprove, onReject, onPreview }: { h: Hostel; onApprove: () => void; onReject: () => void; onPreview: () => void }) => (
  <Card className="flex flex-col gap-4 p-4 md:flex-row">
    <div className="h-20 w-28 flex-shrink-0 overflow-hidden rounded-xl bg-muted">
      {h.photos?.[0] && <HostelPhoto src={h.photos[0]} alt="" className="h-full w-full object-cover" />}
    </div>
    <div className="flex-1 space-y-1">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="font-bold">{h.title}</h3>
        <Badge variant="secondary" className="capitalize">{h.approval_status}</Badge>
      </div>
      <p className="text-xs text-muted-foreground"><MapPin className="mr-1 inline h-3 w-3" />{campusLabel(h.campus)} · {h.location_text}</p>
      <p className="text-sm">{formatKES(Number(h.rent))}/{h.billing_period}</p>
    </div>
    <div className="flex gap-2 md:flex-col">
      <Button size="sm" variant="outline" onClick={onPreview}><Eye className="mr-1 h-4 w-4" />View</Button>
      <Button size="sm" className="bg-success hover:bg-success/90" onClick={onApprove}><Check className="mr-1 h-4 w-4" />Approve</Button>
      <Button size="sm" variant="outline" onClick={onReject}><X className="mr-1 h-4 w-4" />Reject</Button>
    </div>
  </Card>
);

const AllHostelsTab = ({ hostels, onChange, onPreview }: { hostels: Hostel[]; onChange: () => void; onPreview: (h: Hostel) => void }) => {
  const [filter, setFilter] = useState<"all" | "approved" | "pending" | "rejected" | "flagged">("all");
  const list = hostels.filter(h => filter === "all" ? true : filter === "flagged" ? (h.fraud_flags?.length ?? 0) > 0 : h.approval_status === filter);
  const setStatus = async (id: string, status: "pending" | "approved" | "rejected") => {
    await supabase.from("hostels").update({ approval_status: status, verified: status === "approved" }).eq("id", id);
    onChange();
  };
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        {(["all","approved","pending","rejected","flagged"] as const).map(s => (
          <Badge key={s} onClick={() => setFilter(s)} className={`cursor-pointer capitalize ${filter === s ? "bg-primary" : "bg-muted text-muted-foreground"}`}>{s}</Badge>
        ))}
      </div>
      {list.map(h => (
        <Card key={h.id} className="flex items-center gap-3 p-3">
          <div className="h-12 w-16 overflow-hidden rounded bg-muted">{h.photos?.[0] && <HostelPhoto src={h.photos[0]} alt="" className="h-full w-full object-cover" />}</div>
          <div className="flex-1">
            <div className="font-medium">{h.title}</div>
            <div className="text-xs text-muted-foreground">{campusLabel(h.campus)} · {formatKES(Number(h.rent))}</div>
          </div>
          <Select value={h.approval_status} onValueChange={(v) => setStatus(h.id, v as any)}>
            <SelectTrigger className="w-32"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="pending">Pending</SelectItem>
              <SelectItem value="approved">Approved</SelectItem>
              <SelectItem value="rejected">Rejected</SelectItem>
            </SelectContent>
          </Select>
          <Button size="sm" variant="outline" onClick={() => onPreview(h)}><Eye className="h-4 w-4" /></Button>
        </Card>
      ))}
    </div>
  );
};

const AllUsersTab = ({ users, onChange }: { users: UserRow[]; onChange: () => void }) => {
  const [filter, setFilter] = useState<"all" | "student" | "landlord" | "admin">("all");
  const list = users.filter(u => filter === "all" ? true : u.roles.includes(filter as any));
  const suspend = async (id: string, banned: boolean) => { await supabase.from("profiles").update({ banned }).eq("id", id); onChange(); };
  const del = async (id: string) => {
    if (!confirm("Delete this profile? (Auth user is kept.)")) return;
    await supabase.from("profiles").delete().eq("id", id); onChange();
  };
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        {(["all","student","landlord","admin"] as const).map(s => (
          <Badge key={s} onClick={() => setFilter(s)} className={`cursor-pointer capitalize ${filter === s ? "bg-primary" : "bg-muted text-muted-foreground"}`}>{s}</Badge>
        ))}
      </div>
      {list.map(u => (
        <Card key={u.id} className="flex flex-wrap items-center gap-3 p-3">
          <div className="min-w-[180px] flex-1">
            <div className="font-medium">{u.full_name || "—"}</div>
            <div className="text-xs text-muted-foreground">{u.roles.join(", ")}{u.flagged && " · flagged"}{u.banned && " · banned"}</div>
          </div>
          <Button size="sm" variant="outline" onClick={() => suspend(u.id, !u.banned)}><Ban className="mr-1 h-4 w-4" />{u.banned ? "Unsuspend" : "Suspend"}</Button>
          <Button size="sm" variant="ghost" className="text-destructive" onClick={() => del(u.id)}><Trash2 className="h-4 w-4" /></Button>
        </Card>
      ))}
    </div>
  );
};

const StatCard = ({ label, value, color }: { label: string; value: number | string; color?: string }) => (
  <Card className="p-4">
    <div className="text-xs uppercase tracking-wider text-muted-foreground">{label}</div>
    <div className={`text-2xl font-extrabold ${color ?? "text-foreground"}`}>{value}</div>
  </Card>
);

export default AdminDashboard;
