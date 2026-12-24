import { Suspense, useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import {
  BarChart, Bar, XAxis, YAxis, Tooltip as RTooltip, ResponsiveContainer, CartesianGrid,
} from "recharts";
import { ShieldAlert, Check, X, Eye, Download, Ban, Trash2, MapPin, Star, Plus, Pencil, Flag } from "lucide-react";
import { campusLabel, formatKES, nearestCampus } from "@/lib/unistay";
import { downloadCSV } from "@/lib/csv";
import { toast } from "sonner";
import type { Database } from "@/integrations/supabase/types";
import { HostelPhoto } from "@/components/HostelPhoto";
import { lazyNamed } from "@/lib/lazy";
import { Skeleton } from "@/components/ui/skeleton";

const EvidenceMap = lazyNamed(() => import("@/components/EvidenceMap"), "EvidenceMap");
const AdminAnalytics = lazyNamed(() => import("@/components/AdminAnalytics"), "AdminAnalytics");
import { AdminNotificationsBell } from "@/components/AdminNotificationsBell";
import { AdminAccessRequests, type AdminRequest } from "@/components/AdminAccessRequests";
import { AdminAssistant } from "@/components/AdminAssistant";
import { AdminSidebar, ADMIN_TITLES, type AdminTab } from "@/components/AdminSidebar";
import { AdminOverview } from "@/components/AdminOverview";
import { AdminHostelForm, roomTypeLabel } from "@/components/AdminHostelForm";
import { Search } from "lucide-react";
import { PushNotifyCard } from "@/components/PushNotifyCard";
import { AdminBackups } from "@/components/AdminBackups";
import { Input } from "@/components/ui/input";

type Hostel = Database["public"]["Tables"]["hostels"]["Row"];
type Profile = Database["public"]["Tables"]["profiles"]["Row"];
type Media = Database["public"]["Tables"]["hostel_media"]["Row"];
type Role = "student" | "landlord" | "admin" | "agent";

interface UserRow extends Profile {
  roles: Role[];
}

const statusBadge = (s: string) => {
  const cls = s === "approved"
    ? "bg-success text-success-foreground"
    : s === "pending"
    ? "bg-warning text-warning-foreground"
    : "bg-destructive text-destructive-foreground";
  return <Badge className={`capitalize ${cls}`}>{s}</Badge>;
};

const AdminDashboard = () => {
  const { user, signOut } = useAuth();
  const [tab, setTab] = useState<AdminTab>(() => {
    try { const h = window.location.hash.slice(1) as AdminTab; return h in ADMIN_TITLES ? h : "overview"; } catch { return "overview"; }
  });
  const goTab = (t: AdminTab) => {
    setTab(t);
    try { window.history.replaceState(null, "", `#${t}`); window.scrollTo({ top: 0 }); } catch { /* ignore */ }
  };
  const [loaded, setLoaded] = useState(false);
  const [hostels, setHostels] = useState<Hostel[]>([]);
  const [users, setUsers] = useState<UserRow[]>([]);
  const [reviews, setReviews] = useState<any[]>([]);
  const [bookings, setBookings] = useState<any[]>([]);
  const [adminRequests, setAdminRequests] = useState<AdminRequest[]>([]);
  const [verifRequests, setVerifRequests] = useState<any[]>([]);
  const [unverifyFor, setUnverifyFor] = useState<UserRow | null>(null);
  const [unverifyNote, setUnverifyNote] = useState("");
  const [evidence, setEvidence] = useState<{ profile: UserRow; media: Media[] } | null>(null);
  const [listingPreview, setListingPreview] = useState<Hostel | null>(null);
  const [userPreview, setUserPreview] = useState<UserRow | null>(null);
  const [rejectFor, setRejectFor] = useState<Hostel | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [banConfirm, setBanConfirm] = useState<UserRow | null>(null);
  const [hostelFormOpen, setHostelFormOpen] = useState(false);
  const [hostelFormTarget, setHostelFormTarget] = useState<Hostel | null>(null);
  const openHostelForm = (h: Hostel | null) => { setHostelFormTarget(h); setHostelFormOpen(true); };

  const loadAll = async () => {
    const [{ data: hs }, { data: profs }, { data: roles }, { data: revs }, { data: bks }, { data: reqs }, { data: vreqs }] = await Promise.all([
      supabase.from("hostels").select("*").order("created_at", { ascending: false }),
      supabase.from("profiles").select("*").order("created_at", { ascending: false }),
      supabase.from("user_roles").select("user_id, role"),
      (supabase as any).from("hostel_reviews").select("*").order("created_at", { ascending: false }),
      (supabase as any).from("booking_requests").select("*").order("created_at", { ascending: false }),
      (supabase as any).from("admin_access_requests").select("*").order("created_at", { ascending: false }),
      (supabase as any).from("landlord_verifications").select("*").order("updated_at", { ascending: false }),
    ]);
    setVerifRequests(vreqs ?? []);
    setHostels(hs ?? []);
    const roleMap: Record<string, Role[]> = {};
    for (const r of roles ?? []) (roleMap[r.user_id] ||= []).push(r.role as Role);
    setUsers((profs ?? []).map(p => ({ ...p, roles: roleMap[p.id] ?? ["student"] })));
    setReviews(revs ?? []);
    setBookings(bks ?? []);
    setAdminRequests((reqs as AdminRequest[]) ?? []);
    setLoaded(true);
  };
  useEffect(() => { loadAll(); }, []);

  // New landlord submissions and admin requests appear without a page reload.
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const refresh = () => { clearTimeout(timer); timer = setTimeout(() => loadAll(), 400); };
    const ch = supabase
      .channel("admin-live")
      .on("postgres_changes", { event: "*", schema: "public", table: "hostels" }, (payload: any) => {
        if (payload.eventType === "INSERT") toast.info("New listing awaiting approval");
        refresh();
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "admin_access_requests" }, refresh)
      .on("postgres_changes", { event: "*", schema: "public", table: "landlord_verifications" }, (payload: any) => {
        if (payload.eventType === "INSERT" || payload.new?.status === "pending") toast.info("New verification request");
        refresh();
      })
      .subscribe();
    const poll = setInterval(() => { if (!document.hidden) loadAll(); }, 60000); // safety net if the live connection drops
    return () => { clearTimeout(timer); clearInterval(poll); supabase.removeChannel(ch); };
  }, []);

  const deleteReview = async (id: string) => {
    if (!confirm("Delete this review?")) return;
    const { error } = await supabase.from("hostel_reviews").delete().eq("id", id);
    if (error) toast.error(error.message); else { toast.success("Review deleted"); loadAll(); }
  };

  const setReviewStatus = async (id: string, status: "approved" | "rejected") => {
    const { error } = await (supabase as any).from("hostel_reviews").update({ status }).eq("id", id);
    if (error) toast.error(error.message); else { toast.success(status === "approved" ? "Review approved" : "Review rejected"); loadAll(); }
  };

  const me = users.find(u => u.id === user?.id);
  const meta: any = user?.user_metadata ?? {};
  const adminName = ((me?.full_name || meta.full_name || meta.name || "") as string).trim();
  const firstName = adminName.split(/\s+/)[0] || "";

  const flaggedLandlords = useMemo(() => users.filter(u => u.flagged && u.roles.includes("landlord")), [users]);
  const pendingHostels = useMemo(() => hostels.filter(h => h.approval_status === "pending"), [hostels]);
  const pendingAdminRequests = adminRequests.filter(r => r.status === "pending").length;
  const landlordName = (id: string) => users.find(u => u.id === id)?.full_name || "—";

  const decideVerification = async (userId: string, decision: "verify" | "unverified" | "flag", note?: string) => {
    const { error } = await (supabase as any).rpc("admin_decide_verification", { _user_id: userId, _decision: decision, _note: note ?? null });
    if (error) { toast.error(error.message); return; }
    toast.success(decision === "verify" ? "Landlord verified" : decision === "flag" ? "Landlord flagged" : "Left unverified");
    loadAll();
  };

  const decideHostel = async (id: string, status: "approved" | "rejected", reason?: string) => {
    if (status === "approved") {
      const h = hostels.find(x => x.id === id);
      const landlord = h ? users.find(u => u.id === h.landlord_id) : undefined;
      if (landlord && (landlord as any).id_upload_method === "camera" && !(landlord as any).id_verified) {
        toast.error("Landlord uploaded an ID via camera but it has not been verified. Mark ID as verified on their profile first.");
        return;
      }
    }
    const patch: any = { approval_status: status, verified: status === "approved" };
    if (status === "rejected" && reason) patch.fraud_flags = [`Rejected: ${reason}`];
    const { error } = await supabase.from("hostels").update(patch).eq("id", id);
    if (error) toast.error(error.message); else { toast.success(`Hostel ${status}`); loadAll(); }
  };

  const setUserFlag = async (id: string, patch: Partial<Profile>) => {
    const { error } = await supabase.from("profiles").update(patch).eq("id", id);
    if (error) toast.error(error.message); else { toast.success("Updated"); loadAll(); }
  };

  const deleteUser = async (id: string) => {
    if (!confirm("Permanently delete this user? Their account, profile and all their listings/data will be removed. This cannot be undone.")) return;
    const { data, error } = await supabase.functions.invoke("admin-delete-user", { body: { user_id: id } });
    const errMsg = error?.message || (data as any)?.error;
    if (errMsg) { toast.error(errMsg); return; }
    setUsers(prev => prev.filter(u => u.id !== id));
    toast.success("User deleted");
    loadAll();
  };


  const openEvidence = async (u: UserRow) => {
    const { data: media } = await supabase.from("hostel_media").select("*").eq("landlord_id", u.id);
    const items = media ?? [];
    // Sign URLs for private hostel-media bucket
    const signed = await Promise.all(items.map(async (m: any) => {
      const match = (m.url || "").match(/\/object\/(?:public|sign)\/hostel-media\/([^?]+)/);
      const path = match ? decodeURIComponent(match[1]) : m.url;
      const { data } = await supabase.storage.from("hostel-media").createSignedUrl(path, 3600);
      return { ...m, url: data?.signedUrl ?? m.url };
    }));
    setEvidence({ profile: u, media: signed });
  };

  // Reports stats
  const now = new Date();
  const stats = {
    approved: hostels.filter(h => h.approval_status === "approved").length,
    pending: hostels.filter(h => h.approval_status === "pending").length,
    students: users.filter(u => u.roles.includes("student") && !u.roles.includes("landlord") && !u.roles.includes("admin")).length,
    landlords: users.filter(u => u.roles.includes("landlord")).length,
    flaggedMonth: users.filter(u => u.flagged && u.roles.includes("landlord") && u.created_at &&
      new Date(u.created_at).getMonth() === now.getMonth() &&
      new Date(u.created_at).getFullYear() === now.getFullYear()).length,
  };

  // Last 6 months hostel submissions
  const chartData = useMemo(() => {
    const buckets: { month: string; submitted: number }[] = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      buckets.push({
        month: d.toLocaleString("en", { month: "short" }),
        submitted: hostels.filter(h => {
          const c = new Date(h.created_at);
          return c.getFullYear() === d.getFullYear() && c.getMonth() === d.getMonth();
        }).length,
      });
    }
    return buckets;
  }, [hostels]);

  return (
    <div className="min-h-screen bg-[#f4f5f9] text-[#101828] lg:flex">
      <AdminSidebar
        tab={tab}
        onSelect={goTab}
        counts={{ verifications: verifRequests.filter(v => v.status === "pending").length, pending: pendingHostels.length + pendingAdminRequests, flagged: flaggedLandlords.length, bookings: bookings.filter((b: any) => b.status === "active" || b.status === "pending").length }}
        email={user?.email}
        name={firstName}
        onSignOut={() => signOut()}
      />

      <main className="min-w-0 flex-1 px-4 py-6 sm:px-6 lg:px-9 lg:py-8">
        <div className="mb-5 hidden items-center gap-3 lg:flex">
          <h1 className="text-[30px] font-extrabold tracking-tight">{ADMIN_TITLES[tab]}</h1>
          <div className="ml-auto flex items-center gap-3">
            <AdminNotificationsBell onOpenLink={(link) => {
              const tabLink = link.match(/^#(\w+)$/);
              if (tabLink) { goTab(tabLink[1] as AdminTab); return; }
              const m = link.match(/user=([^&]+)/);
              if (m) {
                const u = users.find(x => x.id === m[1]);
                if (u) setUserPreview(u);
              }
            }} />
          </div>
        </div>

        <Tabs value={tab} onValueChange={(v) => goTab(v as AdminTab)}>
          {/* Overview */}
          <TabsContent value="overview" className="mt-0">
            <div className="mb-4"><PushNotifyCard mode="setting" topic="new listings, verification requests and flagged accounts" /></div>
            <AdminOverview
              firstName={firstName}
              hostels={hostels}
              users={users}
              reviews={reviews}
              bookings={bookings}
              chartData={chartData}
              landlordName={landlordName}
              onGo={goTab}
              onApprove={(id) => decideHostel(id, "approved")}
              onReject={(h) => { setRejectFor(h); setRejectReason(""); }}
            />
          </TabsContent>

          <TabsContent value="backups" className="mt-0"><AdminBackups /></TabsContent>

          {/* Verification requests */}
          <TabsContent value="verifications" className="mt-0">
            <div className="overflow-x-auto rounded-xl border bg-card">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Landlord</TableHead>
                    <TableHead>Phone</TableHead>
                    <TableHead>ID</TableHead>
                    <TableHead>Note</TableHead>
                    <TableHead>Requested</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {loaded && verifRequests.length === 0 && (
                    <TableRow><TableCell colSpan={7} className="py-10 text-center text-muted-foreground">No verification requests yet. They appear here when a landlord taps Request verification.</TableCell></TableRow>
                  )}
                  {[...verifRequests].sort((a, b) => (a.status === "pending" ? -1 : 0) - (b.status === "pending" ? -1 : 0)).map(v => {
                    const u = users.find(x => x.id === v.user_id) as any;
                    const method = u?.id_document_url ? (u.id_upload_method === "camera" ? "Live camera" : "Gallery") : u?.id_skip_reason ? "Skipped" : "None";
                    return (
                      <TableRow key={v.id}>
                        <TableCell className="font-medium">{u?.full_name || "—"}{u?.flagged && <span className="ml-2 text-[10px] font-semibold text-destructive">FLAGGED</span>}</TableCell>
                        <TableCell className="text-muted-foreground">{u?.phone || "—"}</TableCell>
                        <TableCell>{method}</TableCell>
                        <TableCell className="max-w-[220px] truncate text-xs text-muted-foreground" title={v.landlord_note ?? ""}>{v.landlord_note || "—"}</TableCell>
                        <TableCell>{new Date(v.updated_at ?? v.created_at).toLocaleDateString()}</TableCell>
                        <TableCell>{v.status === "approved" ? "Verified" : v.status === "rejected" ? "Not verified" : "Pending"}</TableCell>
                        <TableCell>
                          <div className="flex flex-wrap justify-end gap-2">
                            <Button size="sm" variant="outline" onClick={() => u && setUserPreview(u)}><Eye className="mr-1 h-4 w-4" />Review</Button>
                            <Button size="sm" className="bg-success hover:bg-success/90" disabled={v.status === "approved"} onClick={() => decideVerification(v.user_id, "verify")}><Check className="mr-1 h-4 w-4" />Verify</Button>
                            <Button size="sm" variant="outline" disabled={v.status === "rejected"} onClick={() => { if (u) { setUnverifyFor(u); setUnverifyNote(""); } }}><X className="mr-1 h-4 w-4" />Leave unverified</Button>
                            <Button size="sm" variant="destructive" disabled={!!u?.flagged} onClick={() => { if (confirm("Flag this landlord for manual review?")) decideVerification(v.user_id, "flag"); }}><Flag className="mr-1 h-4 w-4" />Flag</Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          </TabsContent>

          {/* Flagged Landlords */}
          <TabsContent value="flagged" className="mt-0">
            <Card className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Email</TableHead>
                    <TableHead>Registered</TableHead>
                    <TableHead>Coordinates</TableHead>
                    <TableHead>Nearest campus</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {loaded && flaggedLandlords.length === 0 && (
                    <TableRow><TableCell colSpan={6} className="py-8 text-center text-muted-foreground">No flagged landlords</TableCell></TableRow>
                  )}
                  {flaggedLandlords.map(u => {
                    const near = u.onboarding_lat && u.onboarding_lng ? nearestCampus(u.onboarding_lat, u.onboarding_lng) : null;
                    return (
                      <TableRow key={u.id}>
                        <TableCell className="font-medium">{u.full_name || "—"}</TableCell>
                        <TableCell className="text-muted-foreground">{u.phone || "—"}</TableCell>
                        <TableCell>{u.created_at ? new Date(u.created_at).toLocaleDateString() : "—"}</TableCell>
                        <TableCell className="text-xs">{u.onboarding_lat && u.onboarding_lng ? `${u.onboarding_lat.toFixed(4)}, ${u.onboarding_lng.toFixed(4)}` : "—"}</TableCell>
                        <TableCell className="text-xs">{near ? `${near.campus.short} · ${near.distanceKm.toFixed(1)} km` : "—"}</TableCell>
                        <TableCell>
                          <div className="flex justify-end gap-2">
                            <Button size="sm" variant="outline" onClick={() => openEvidence(u)}><Eye className="h-4 w-4" /></Button>
                            <Button size="sm" className="bg-success hover:bg-success/90" onClick={() => decideVerification(u.id, "verify")}><Check className="mr-1 h-4 w-4" />Approve</Button>
                            <Button size="sm" variant="destructive" onClick={() => setBanConfirm(u)}><Ban className="mr-1 h-4 w-4" />Reject & Ban</Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </Card>
          </TabsContent>

          {/* Pending Hostels */}
          <TabsContent value="pending" className="mt-0">
            <AdminAccessRequests requests={adminRequests} onChanged={loadAll} />
            <Card className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Title</TableHead>
                    <TableHead>Landlord</TableHead>
                    <TableHead>Campus</TableHead>
                    <TableHead>Submitted</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {loaded && pendingHostels.length === 0 && (
                    <TableRow><TableCell colSpan={5} className="py-10 text-center text-muted-foreground">Nothing waiting. New landlord listings show up here the moment they are submitted.</TableCell></TableRow>
                  )}
                  {pendingHostels.map(h => {
                    const landlord = users.find(u => u.id === h.landlord_id) as any;
                    const idMethod = landlord?.id_upload_method;
                    const idSkipped = !!landlord?.id_skip_reason;
                    const idVerified = !!landlord?.id_verified;
                    const showWarning = idSkipped || idMethod === "gallery" || (idMethod === "camera" && !idVerified);
                    const warningLabel = idSkipped ? "ID skipped" : idMethod === "gallery" ? "ID via gallery" : "ID not verified";
                    return (
                      <TableRow key={h.id}>
                        <TableCell className="font-medium">{h.title}</TableCell>
                        <TableCell>
                          <div className="flex flex-col gap-1">
                            <span>{landlordName(h.landlord_id)}</span>
                            {showWarning && (
                              <button
                                onClick={() => landlord && setUserPreview(landlord)}
                                className="inline-flex w-fit items-center gap-1 rounded-full bg-warning/15 px-2 py-0.5 text-[10px] font-medium text-warning-foreground ring-1 ring-warning/40 hover:bg-warning/25"
                              >
                                <ShieldAlert className="h-3 w-3 text-warning" /> {warningLabel}
                              </button>
                            )}
                          </div>
                        </TableCell>
                        <TableCell>{campusLabel(h.campus)}</TableCell>
                        <TableCell>{new Date(h.created_at).toLocaleDateString()}</TableCell>
                        <TableCell>
                          <div className="flex justify-end gap-2">
                            <Button size="sm" variant="outline" onClick={() => setListingPreview(h)}><Eye className="mr-1 h-4 w-4" />View</Button>
                            <Button size="sm" className="bg-success hover:bg-success/90" onClick={() => decideHostel(h.id, "approved")}><Check className="mr-1 h-4 w-4" />Approve</Button>
                            <Button size="sm" variant="destructive" onClick={() => { setRejectFor(h); setRejectReason(""); }}><X className="mr-1 h-4 w-4" />Reject</Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </Card>
          </TabsContent>

          {/* All Hostels */}
          <TabsContent value="hostels" className="mt-0">
            <AllHostelsTab hostels={hostels} onChange={loadAll} onPreview={setListingPreview} onEdit={openHostelForm} onAdd={() => openHostelForm(null)} landlordName={landlordName} />
          </TabsContent>

          {/* All Users */}
          <TabsContent value="users" className="mt-0">
            <AllUsersTab
              users={users}
              onSuspend={(id, banned) => setUserFlag(id, { banned })}
              onDelete={deleteUser}
              onView={setUserPreview}
            />
          </TabsContent>

          {/* Manage User Roles */}
          <TabsContent value="roles" className="mt-0">
            <ManageRolesTab onChanged={loadAll} />
          </TabsContent>



          {/* Reports */}
          {/* Reviews */}
          <TabsContent value="reviews" className="mt-0">
            <Card className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Hostel</TableHead>
                    <TableHead>Reviewer</TableHead>
                    <TableHead>Avg</TableHead>
                    <TableHead>Categories</TableHead>
                    <TableHead>Comment</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Date</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {loaded && reviews.length === 0 && (
                    <TableRow><TableCell colSpan={8} className="py-8 text-center text-muted-foreground">No reviews yet</TableCell></TableRow>
                  )}
                  {[...reviews].sort((a: any, b: any) => Number(b.status === "pending") - Number(a.status === "pending")).map((r: any) => {
                    const hostel = hostels.find(h => h.id === r.hostel_id);
                    const vals = [r.cleanliness, r.water, r.security, r.wifi].filter((v: any) => typeof v === "number");
                    const avg = vals.length ? (vals.reduce((s: number, v: number) => s + v, 0) / vals.length) : (typeof r.rating === "number" ? r.rating : 0);
                    return (
                      <TableRow key={r.id}>
                        <TableCell className="font-medium">{hostel?.title ?? "—"}</TableCell>
                        <TableCell>{r.reviewer_name ?? "Student"}</TableCell>
                        <TableCell className="font-semibold"><span className="inline-flex items-center gap-1"><Star className="h-3.5 w-3.5 fill-warning text-warning" />{avg.toFixed(1)}</span></TableCell>
                        <TableCell className="text-xs text-muted-foreground">
                          🧹{r.cleanliness ?? "—"} 💧{r.water ?? "—"} 🔒{r.security ?? "—"} 📶{r.wifi ?? "—"}
                        </TableCell>
                        <TableCell className="max-w-xs truncate text-xs">{r.comment ?? "—"}</TableCell>
                        <TableCell className="text-xs font-semibold capitalize">{r.status ?? "approved"}</TableCell>
                        <TableCell className="text-xs">{new Date(r.created_at).toLocaleDateString()}</TableCell>
                        <TableCell className="space-x-1 whitespace-nowrap text-right">
                          {r.status !== "approved" && <Button size="sm" onClick={() => setReviewStatus(r.id, "approved")}>Approve</Button>}
                          {r.status === "pending" && <Button size="sm" variant="outline" onClick={() => setReviewStatus(r.id, "rejected")}>Reject</Button>}
                          <Button size="sm" variant="destructive" onClick={() => deleteReview(r.id)}>
                            <Trash2 className="mr-1 h-3.5 w-3.5" />Delete
                          </Button>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </Card>
          </TabsContent>

          {/* Reservations */}
          <TabsContent value="bookings" className="mt-0 space-y-4">
            <div className="grid gap-3 md:grid-cols-4">
              <StatCard label="Active reservations" value={bookings.filter((b: any) => b.status === "active").length} color="text-success" />
              <StatCard label="Expired reservations" value={bookings.filter((b: any) => b.status === "expired").length} color="text-warning" />
              <StatCard label="Cancelled reservations" value={bookings.filter((b: any) => b.status === "cancelled").length} color="text-muted-foreground" />
              <StatCard label="Confirmed move-ins" value={hostels.filter((h: any) => h.status === "booked").length} color="text-primary" />
            </div>
            <Card className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Student</TableHead>
                    <TableHead>Landlord</TableHead>
                    <TableHead>Hostel</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Created</TableHead>
                    <TableHead>Expires</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {loaded && bookings.length === 0 && (
                    <TableRow><TableCell colSpan={7} className="py-8 text-center text-muted-foreground">No reservations yet</TableCell></TableRow>
                  )}
                  {bookings.map((b: any) => {
                    const hostel = hostels.find(h => h.id === b.hostel_id);
                    const studentName = users.find(u => u.id === b.student_id)?.full_name || "—";
                    const landlordNm = users.find(u => u.id === b.landlord_id)?.full_name || "—";
                    const created = new Date(b.created_at).toLocaleDateString();
                    const expires = b.reservation_expires_at ? new Date(b.reservation_expires_at).toLocaleString() : "—";
                    const chipCls =
                      b.status === "active" ? "bg-success text-success-foreground" :
                      b.status === "pending" ? "bg-warning text-warning-foreground" :
                      b.status === "declined" ? "bg-destructive text-destructive-foreground" :
                      "bg-muted text-muted-foreground";
                    const canCancel = b.status === "pending" || b.status === "active";
                    return (
                      <TableRow key={b.id}>
                        <TableCell className="font-medium">{studentName}</TableCell>
                        <TableCell>{landlordNm}</TableCell>
                        <TableCell>{hostel?.title ?? "—"}</TableCell>
                        <TableCell><Badge className={`capitalize ${chipCls}`}>{b.status}</Badge></TableCell>
                        <TableCell className="text-xs">{created}</TableCell>
                        <TableCell className="text-xs">{expires}</TableCell>
                        <TableCell className="text-right">
                          {canCancel && (
                            <Button size="sm" variant="destructive" onClick={async () => {
                              const reason = window.prompt("Reason for cancelling this reservation?") ?? "";
                              if (!reason.trim()) return;
                              const { error } = await (supabase as any).rpc("admin_cancel_reservation", { _booking_id: b.id, _reason: reason });
                              if (error) { toast.error(error.message); return; }
                              toast.success("Reservation cancelled");
                              loadAll();
                            }}>Cancel</Button>
                          )}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </Card>
          </TabsContent>


          {/* Analytics */}
          {/* Analytics */}
          <TabsContent value="assistant" className="mt-0">
            <AdminAssistant />
          </TabsContent>

          <TabsContent value="analytics" className="mt-0">
            <Suspense fallback={<Skeleton className="h-96 w-full rounded-xl" />}>
              <AdminAnalytics
                hostels={hostels as any}
                profiles={users as any}
                userRoles={users.reduce((acc, u) => { acc[u.id] = u.roles; return acc; }, {} as Record<string, any>)}
              />
            </Suspense>
          </TabsContent>

          {/* Reports */}
          <TabsContent value="reports" className="mt-0 space-y-4">
            <div className="grid gap-3 md:grid-cols-5">
              <StatCard label="Approved hostels" value={stats.approved} color="text-success" />
              <StatCard label="Pending hostels" value={stats.pending} color="text-warning" />
              <StatCard label="Students" value={stats.students} />
              <StatCard label="Landlords" value={stats.landlords} />
              <StatCard label="Flagged this month" value={stats.flaggedMonth} color="text-destructive" />
            </div>
            <Card className="p-4">
              <h3 className="mb-3 font-bold">Hostels submitted (last 6 months)</h3>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                    <XAxis dataKey="month" className="text-xs" />
                    <YAxis allowDecimals={false} className="text-xs" />
                    <RTooltip />
                    <Bar dataKey="submitted" fill="hsl(var(--primary))" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>
            <Card className="space-y-2 p-4">
              <h3 className="font-bold">Exports</h3>
              <div className="flex flex-wrap gap-2">
                <Button variant="outline" size="sm" onClick={() => downloadCSV("hostels.csv", hostels)}><Download className="mr-1 h-4 w-4" />Hostels CSV</Button>
                <Button variant="outline" size="sm" onClick={() => downloadCSV("users.csv", users.map(u => ({ id: u.id, full_name: u.full_name, roles: u.roles.join("|"), flagged: u.flagged, banned: u.banned, created_at: u.created_at })))}><Download className="mr-1 h-4 w-4" />Users CSV</Button>
              </div>
            </Card>
          </TabsContent>
        </Tabs>
      </main>

      {/* Ban confirmation */}
      <AlertDialog open={!!banConfirm} onOpenChange={(o) => !o && setBanConfirm(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Ban {banConfirm?.full_name || "this landlord"}?</AlertDialogTitle>
            <AlertDialogDescription>
              They will be permanently banned from UNISTAY. Their listings will remain until removed.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive hover:bg-destructive/90"
              onClick={() => { if (banConfirm) { setUserFlag(banConfirm.id, { banned: true, flagged: false }); setBanConfirm(null); } }}
            >Ban user</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Evidence modal */}
      <Dialog open={!!evidence} onOpenChange={(o) => !o && setEvidence(null)}>
        <DialogContent className="max-h-[90vh] max-w-3xl overflow-y-auto">
          <DialogHeader><DialogTitle>Evidence — {evidence?.profile.full_name}</DialogTitle></DialogHeader>
          {evidence && (
            <div className="space-y-3">
              {evidence.profile.onboarding_lat && evidence.profile.onboarding_lng && (
                <Suspense fallback={<Skeleton className="h-60 w-full rounded-lg" />}>
                  <EvidenceMap pins={[
                    { lat: evidence.profile.onboarding_lat, lng: evidence.profile.onboarding_lng, label: "Reported location" },
                    ...evidence.media.filter(m => m.exif_lat && m.exif_lng).map(m => ({ lat: m.exif_lat!, lng: m.exif_lng!, label: `${m.media_type} EXIF` })),
                  ]} />
                </Suspense>
              )}
              <div className="grid grid-cols-2 gap-2 md:grid-cols-3">
                {evidence.media.map(m => (
                  <a key={m.id} href={m.url} target="_blank" rel="noopener noreferrer" className="block overflow-hidden rounded-lg border">
                    {m.media_type === "video"
                      ? <video src={m.url} className="h-32 w-full object-cover" muted />
                      : <img src={m.url} alt="" className="h-32 w-full object-cover" />}
                    <div className="bg-muted px-2 py-1 text-[10px]">{m.media_type} · {m.exif_lat ? `${m.exif_lat.toFixed(4)}, ${m.exif_lng!.toFixed(4)}` : "no GPS"}</div>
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
                {listingPreview.photos?.map((p, i) => <HostelPhoto key={i} src={p} alt="" variant="full" className="h-28 w-full rounded-lg object-cover" />)}
              </div>
              <p className="text-sm"><MapPin className="mr-1 inline h-3 w-3" />{campusLabel(listingPreview.campus)} · {listingPreview.location_text}</p>
              <p className="text-sm font-bold text-primary">{formatKES(Number(listingPreview.rent))}/{listingPreview.billing_period}</p>
              <div className="flex flex-wrap gap-2 text-xs">
                <Badge variant="secondary">{roomTypeLabel((listingPreview as any).room_type)}</Badge>
                <Badge variant="secondary">{(listingPreview as any).available_rooms ?? 0} rooms available</Badge>
                <Badge variant="secondary">{(listingPreview as any).people_per_room ?? 1} per room</Badge>
              </div>
              {((listingPreview as any).services ?? []).length > 0 && (
                <div className="flex flex-wrap gap-1">
                  {((listingPreview as any).services as string[]).map((s, i) => (
                    <Badge key={i} className="bg-muted text-muted-foreground">{s}</Badge>
                  ))}
                </div>
              )}
              <p className="whitespace-pre-line text-sm text-muted-foreground">{listingPreview.description}</p>
              {listingPreview.latitude && listingPreview.longitude && (
                <Suspense fallback={<Skeleton className="h-60 w-full rounded-lg" />}>
                  <EvidenceMap pins={[{ lat: listingPreview.latitude, lng: listingPreview.longitude, label: listingPreview.title }]} />
                </Suspense>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* User profile preview */}
      <Dialog open={!!userPreview} onOpenChange={(o) => !o && setUserPreview(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>{userPreview?.full_name || "User profile"}</DialogTitle></DialogHeader>
          {userPreview && (
            <div className="space-y-2 text-sm">
              <Row label="Roles" value={userPreview.roles.join(", ")} />
              <Row label="Phone" value={userPreview.phone || "—"} />
              <Row label="WhatsApp" value={userPreview.whatsapp || "—"} />
              <Row label="Joined" value={userPreview.created_at ? new Date(userPreview.created_at).toLocaleString() : "—"} />
              <Row label="Onboarding" value={userPreview.onboarding_complete ? "Complete" : "Pending"} />
              <Row label="Flagged" value={userPreview.flagged ? "Yes" : "No"} />
              <Row label="Banned" value={userPreview.banned ? "Yes" : "No"} />
              {userPreview.onboarding_lat && userPreview.onboarding_lng && (
                <Row label="Location" value={`${userPreview.onboarding_lat.toFixed(4)}, ${userPreview.onboarding_lng.toFixed(4)}`} />
              )}
              {userPreview.roles.includes("landlord") && (
                <div className="space-y-2 rounded-md border bg-muted/30 p-3">
                  <div className="text-xs font-semibold uppercase text-muted-foreground">ID verification</div>
                  {(userPreview as any).id_document_url ? (
                    <>
                      <Row label="Method" value={(userPreview as any).id_upload_method || "—"} />
                      <Row label="Verified" value={(userPreview as any).id_verified ? "Yes" : "No"} />
                      <IdDocPreview path={(userPreview as any).id_document_url} />
                      {!(userPreview as any).id_verified && (
                        <Button
                          size="sm"
                          className="w-full bg-success hover:bg-success/90"
                          onClick={async () => {
                            const { error } = await supabase.from("profiles").update({ id_verified: true } as any).eq("id", userPreview.id);
                            if (error) toast.error(error.message);
                            else { toast.success("ID marked as verified"); setUserPreview(null); loadAll(); }
                          }}
                        ><Check className="mr-1 h-4 w-4" />Mark ID as verified</Button>
                      )}
                    </>
                  ) : (userPreview as any).id_skip_reason ? (
                    <>
                      <Row label="Status" value="Skipped" />
                      <div className="rounded bg-warning/10 p-2 text-xs text-warning-foreground"><strong>Reason: </strong>{(userPreview as any).id_skip_reason}</div>
                      {!(userPreview as any).id_verified && (
                        <Button size="sm" variant="outline" className="w-full"
                          onClick={async () => {
                            if (!confirm("Mark this landlord verified without an ID photo? Only do this after you have confirmed who they are, for example by phone.")) return;
                            const { error } = await supabase.from("profiles").update({ id_verified: true } as any).eq("id", userPreview.id);
                            if (error) toast.error(error.message);
                            else { toast.success("Landlord marked as verified"); setUserPreview(null); loadAll(); }
                          }}
                        ><Check className="mr-1 h-4 w-4" />Verify manually</Button>
                      )}
                    </>
                  ) : (
                    <>
                    <p className="text-xs text-muted-foreground">No ID document submitted yet.</p>
                      {!(userPreview as any).id_verified && (
                        <Button size="sm" variant="outline" className="w-full"
                          onClick={async () => {
                            if (!confirm("Mark this landlord verified without an ID photo? Only do this after you have confirmed who they are, for example by phone.")) return;
                            const { error } = await supabase.from("profiles").update({ id_verified: true } as any).eq("id", userPreview.id);
                            if (error) toast.error(error.message);
                            else { toast.success("Landlord marked as verified"); setUserPreview(null); loadAll(); }
                          }}
                        ><Check className="mr-1 h-4 w-4" />Verify manually</Button>
                      )}
                    </>
                  )}
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Leave unverified */}
      <Dialog open={!!unverifyFor} onOpenChange={(o) => !o && setUnverifyFor(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Leave {unverifyFor?.full_name || "landlord"} unverified</DialogTitle></DialogHeader>
          <Textarea value={unverifyNote} onChange={(e) => setUnverifyNote(e.target.value)} placeholder="Reason (visible to the landlord), e.g. ID photo is unclear" rows={4} />
          <Button onClick={() => { if (unverifyFor) { decideVerification(unverifyFor.id, "unverified", unverifyNote.trim()); setUnverifyFor(null); } }}>Confirm</Button>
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

      <AdminHostelForm
        open={hostelFormOpen}
        onOpenChange={setHostelFormOpen}
        hostel={hostelFormTarget}
        onSaved={loadAll}
        landlords={users.filter(u => u.roles.includes("landlord")).map(u => ({ id: u.id, name: u.full_name || "Unnamed landlord", phone: u.phone }))}
      />
    </div>
  );
};

const Row = ({ label, value }: { label: string; value: string }) => (
  <div className="flex justify-between gap-4 border-b pb-1">
    <span className="text-muted-foreground">{label}</span>
    <span className="font-medium">{value}</span>
  </div>
);

const AllHostelsTab = ({
  hostels, onChange, onPreview, onEdit, onAdd, landlordName,
}: {
  hostels: Hostel[]; onChange: () => void; onPreview: (h: Hostel) => void;
  onEdit: (h: Hostel) => void; onAdd: () => void; landlordName: (id: string) => string;
}) => {
  const [filter, setFilter] = useState<"all" | "approved" | "pending" | "rejected" | "flagged">("all");
  const [deleteTarget, setDeleteTarget] = useState<Hostel | null>(null);
  const list = hostels.filter(h => filter === "all" ? true : filter === "flagged" ? (h.fraud_flags?.length ?? 0) > 0 : h.approval_status === filter);
  const setStatus = async (id: string, status: "pending" | "approved" | "rejected") => {
    const { error } = await supabase.from("hostels").update({ approval_status: status, verified: status === "approved" }).eq("id", id);
    if (error) toast.error(error.message); else { toast.success("Status updated"); onChange(); }
  };
  const deleteHostel = async (id: string) => {
    const { error } = await supabase.from("hostels").delete().eq("id", id);
    if (error) toast.error(error.message); else { toast.success("Hostel deleted"); onChange(); }
    setDeleteTarget(null);
  };
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        {(["all","approved","pending","rejected","flagged"] as const).map(s => (
          <Badge key={s} onClick={() => setFilter(s)} className={`cursor-pointer capitalize ${filter === s ? "bg-primary" : "bg-muted text-muted-foreground hover:bg-muted/80"}`}>{s}</Badge>
        ))}
        <Button size="sm" className="ml-auto" onClick={onAdd}><Plus className="mr-1 h-4 w-4" />Add hostel</Button>
      </div>
      <Card className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Title</TableHead>
              <TableHead>Landlord</TableHead>
              <TableHead>Campus</TableHead>
              <TableHead>Rent</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {list.map(h => (
              <TableRow key={h.id}>
                <TableCell className="font-medium">{h.title}</TableCell>
                <TableCell>{landlordName(h.landlord_id)}</TableCell>
                <TableCell>{campusLabel(h.campus)}</TableCell>
                <TableCell>{formatKES(Number(h.rent))}</TableCell>
                <TableCell>
                  <Select value={h.approval_status} onValueChange={(v) => setStatus(h.id, v as any)}>
                    <SelectTrigger className="w-32"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="pending">Pending</SelectItem>
                      <SelectItem value="approved">Approved</SelectItem>
                      <SelectItem value="rejected">Rejected</SelectItem>
                    </SelectContent>
                  </Select>
                </TableCell>
                <TableCell>
                  <div className="flex justify-end gap-2">
                    <Button size="sm" variant="outline" onClick={() => onPreview(h)}><Eye className="h-4 w-4" /></Button>
                    <Button size="sm" variant="outline" onClick={() => onEdit(h)}><Pencil className="mr-1 h-4 w-4" />Edit</Button>
                    <Button size="sm" variant="destructive" onClick={() => setDeleteTarget(h)}><Trash2 className="mr-1 h-4 w-4" />Delete</Button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
            {list.length === 0 && <TableRow><TableCell colSpan={6} className="py-8 text-center text-muted-foreground">No hostels</TableCell></TableRow>}
          </TableBody>
        </Table>
      </Card>

      <AlertDialog open={!!deleteTarget} onOpenChange={(o) => !o && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete "{deleteTarget?.title}"?</AlertDialogTitle>
            <AlertDialogDescription>
              This permanently removes the hostel and its listing data. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive hover:bg-destructive/90"
              onClick={() => deleteTarget && deleteHostel(deleteTarget.id)}
            >Delete hostel</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

const IdDocPreview = ({ path }: { path: string }) => {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    (async () => {
      const { data, error } = await supabase.storage.from("landlord-ids").createSignedUrl(path, 600);
      if (!error && data) setUrl(data.signedUrl);
    })();
  }, [path]);
  if (!url) return <p className="text-xs text-muted-foreground">Loading ID preview…</p>;
  return (
    <a href={url} target="_blank" rel="noreferrer" className="block overflow-hidden rounded-md border">
      <img src={url} alt="Landlord ID" className="h-48 w-full object-contain bg-muted" />
    </a>
  );
};

const AllUsersTab = ({
  users, onSuspend, onDelete, onView,
}: {
  users: UserRow[];
  onSuspend: (id: string, banned: boolean) => void;
  onDelete: (id: string) => void;
  onView: (u: UserRow) => void;
}) => {
  const [tab, setTab] = useState<"student" | "landlord" | "admin">("student");
  const list = users.filter(u => u.roles.includes(tab));
  return (
    <Tabs value={tab} onValueChange={(v) => setTab(v as any)}>
      <TabsList>
        <TabsTrigger value="student">Students</TabsTrigger>
        <TabsTrigger value="landlord">Landlords</TabsTrigger>
        <TabsTrigger value="admin">Admins</TabsTrigger>
      </TabsList>
      <TabsContent value={tab} className="mt-3">
        <Card className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Phone</TableHead>
                <TableHead>Joined</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {list.map(u => (
                <TableRow key={u.id}>
                  <TableCell className="font-medium">{u.full_name || "—"}</TableCell>
                  <TableCell>{u.phone || "—"}</TableCell>
                  <TableCell>{u.created_at ? new Date(u.created_at).toLocaleDateString() : "—"}</TableCell>
                  <TableCell>
                    {u.banned ? statusBadge("banned") : u.flagged ? statusBadge("flagged") : statusBadge("approved")}
                  </TableCell>
                  <TableCell>
                    <div className="flex justify-end gap-2">
                      <Button size="sm" variant="outline" onClick={() => onView(u)}><Eye className="h-4 w-4" /></Button>
                      <Button size="sm" variant="outline" onClick={() => onSuspend(u.id, !u.banned)}><Ban className="mr-1 h-4 w-4" />{u.banned ? "Unsuspend" : "Suspend"}</Button>
                      <Button size="sm" variant="ghost" className="text-destructive" onClick={() => onDelete(u.id)}><Trash2 className="h-4 w-4" /></Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
              {list.length === 0 && <TableRow><TableCell colSpan={5} className="py-8 text-center text-muted-foreground">No users</TableCell></TableRow>}
            </TableBody>
          </Table>
        </Card>
      </TabsContent>
    </Tabs>
  );
};

const StatCard = ({ label, value, color }: { label: string; value: number | string; color?: string }) => (
  <Card className="p-4">
    <div className="text-xs uppercase tracking-wider text-muted-foreground">{label}</div>
    <div className={`text-2xl font-extrabold ${color ?? "text-foreground"}`}>{value}</div>
  </Card>
);

type FoundUser = { id: string; email: string; full_name: string | null; phone: string | null; roles: string[] };

const ManageRolesTab = ({ onChanged }: { onChanged: () => void }) => {
  const [email, setEmail] = useState("");
  const [searching, setSearching] = useState(false);
  const [found, setFound] = useState<FoundUser | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [role, setRole] = useState<Role>("agent");
  const [assigning, setAssigning] = useState(false);

  const search = async () => {
    if (!email.trim()) return;
    setSearching(true); setNotFound(false); setFound(null);
    const { data, error } = await (supabase as any).rpc("admin_find_user_by_email", { _email: email.trim() });
    setSearching(false);
    if (error) { toast.error(error.message); return; }
    const row = Array.isArray(data) ? data[0] : data;
    if (!row) { setNotFound(true); return; }
    setFound(row as FoundUser);
  };

  const assign = async () => {
    if (!found) return;
    setAssigning(true);
    const { error } = await (supabase as any)
      .from("user_roles")
      .upsert({ user_id: found.id, role }, { onConflict: "user_id,role", ignoreDuplicates: true });
    setAssigning(false);
    if (error) { toast.error(error.message); return; }
    toast.success(`${found.full_name || found.email} is now ${role === "agent" || role === "admin" ? "an" : "a"} ${role}`);
    setFound({ ...found, roles: Array.from(new Set([...found.roles, role])) });
    onChanged();
  };

  return (
    <Card className="max-w-2xl space-y-4 p-5">
      <div>
        <h3 className="font-bold">Manage user roles</h3>
        <p className="text-sm text-muted-foreground">
          Find a user by the email they signed up with, then grant them a role. The new role takes effect the next time they sign in.
        </p>
      </div>

      <div className="flex gap-2">
        <Input
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter") search(); }}
          placeholder="user@example.com"
          type="email"
        />
        <Button onClick={search} disabled={searching || !email.trim()}>
          <Search className="mr-1 h-4 w-4" />{searching ? "Searching…" : "Search"}
        </Button>
      </div>

      {notFound && <p className="text-sm text-destructive">No user found with that email.</p>}

      {found && (
        <div className="space-y-4 rounded-lg border p-4">
          <div className="grid gap-1 text-sm">
            <Row label="Name" value={found.full_name || "—"} />
            <Row label="Email" value={found.email} />
            <Row label="Phone" value={found.phone || "—"} />
            <div className="flex items-center justify-between gap-4 pt-1">
              <span className="text-muted-foreground">Current role(s)</span>
              <div className="flex flex-wrap justify-end gap-1">
                {found.roles.length === 0
                  ? <span className="font-medium">—</span>
                  : found.roles.map((r) => <Badge key={r} className="capitalize">{r}</Badge>)}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Select value={role} onValueChange={(v) => setRole(v as Role)}>
              <SelectTrigger className="w-44"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="student">Student</SelectItem>
                <SelectItem value="landlord">Landlord</SelectItem>
                <SelectItem value="agent">Agent</SelectItem>
                <SelectItem value="admin">Admin</SelectItem>
              </SelectContent>
            </Select>
            <Button onClick={assign} disabled={assigning}>
              {assigning ? "Assigning…" : "Assign Role"}
            </Button>
          </div>
        </div>
      )}
    </Card>
  );
};

export default AdminDashboard;

