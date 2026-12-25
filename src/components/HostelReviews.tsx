import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Card } from "@/components/ui/card";
import { Star, Sparkles, Droplet, Lock, Wifi, Pencil, Home, MessageSquareReply } from "lucide-react";
import { toast } from "sonner";

type Review = {
  id: string;
  hostel_id: string;
  user_id: string;
  cleanliness: number | null;
  water: number | null;
  security: number | null;
  wifi: number | null;
  comment: string | null;
  reviewer_name: string | null;
  created_at: string;
  status?: string | null;
  landlord_reply?: string | null;
};

const CATEGORIES: { key: "cleanliness" | "water" | "security" | "wifi"; label: string; Icon: any; emoji: string }[] = [
  { key: "cleanliness", label: "Cleanliness", Icon: Sparkles, emoji: "🧹" },
  { key: "water", label: "Water", Icon: Droplet, emoji: "💧" },
  { key: "security", label: "Security", Icon: Lock, emoji: "🔒" },
  { key: "wifi", label: "WiFi", Icon: Wifi, emoji: "📶" },
];

const avgOf = (r: Pick<Review, "cleanliness" | "water" | "security" | "wifi">) => {
  const vals = [r.cleanliness, r.water, r.security, r.wifi].filter((v): v is number => typeof v === "number");
  if (!vals.length) return 0;
  return vals.reduce((s, v) => s + v, 0) / vals.length;
};

const timeAgo = (iso: string) => {
  const days = Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000);
  if (days < 1) return "Today";
  if (days < 7) return `${days} day${days === 1 ? "" : "s"} ago`;
  if (days < 30) { const w = Math.floor(days / 7); return `${w} week${w === 1 ? "" : "s"} ago`; }
  if (days < 365) { const m = Math.floor(days / 30); return `${m} month${m === 1 ? "" : "s"} ago`; }
  return new Date(iso).toLocaleDateString();
};

const Stars = ({ value, size = 14 }: { value: number; size?: number }) => (
  <span className="inline-flex items-center gap-0.5">
    {[1, 2, 3, 4, 5].map((i) => (
      <Star key={i} className={i <= Math.round(value) ? "fill-warning text-warning" : "text-muted-foreground/40"} style={{ width: size, height: size }} />
    ))}
  </span>
);

const StarPicker = ({ value, onChange }: { value: number; onChange: (v: number) => void }) => (
  <span className="inline-flex items-center gap-1">
    {[1, 2, 3, 4, 5].map((i) => (
      <button key={i} type="button" aria-label={`${i} star${i > 1 ? "s" : ""}`} onClick={() => onChange(i)} className="p-0.5">
        <Star className={`h-5 w-5 ${i <= value ? "fill-warning text-warning" : "text-muted-foreground/40"}`} />
      </button>
    ))}
  </span>
);

export const HostelReviews = ({ hostelId }: { hostelId: string }) => {
  const { user, role } = useAuth();
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({ cleanliness: 0, water: 0, security: 0, wifi: 0, comment: "" });
  const [saving, setSaving] = useState(false);
  const [lived, setLived] = useState(false);
  const [isLandlord, setIsLandlord] = useState(false);
  const [replyFor, setReplyFor] = useState<string | null>(null);
  const [replyText, setReplyText] = useState("");

  const load = async () => {
    setLoading(true);
    // Signed-in people read the table (approved reviews plus their own). Visitors read the public view of
    // approved reviews; if it is not available yet, they still see the star ratings.
    const read = (source: string) => (supabase as any).from(source).select("*").eq("hostel_id", hostelId).order("created_at", { ascending: false });
    let { data, error } = await read(user ? "hostel_reviews" : "hostel_reviews_public");
    if (error && !user) ({ data } = await read("hostel_reviews_ratings"));
    setReviews((data ?? []) as Review[]);
    setLoading(false);
  };

  useEffect(() => { load(); }, [hostelId, user?.id]);

  // Is the person looking at this page the landlord of this house? (RLS lets a landlord read their own house.)
  useEffect(() => {
    if (!user || role !== "landlord") { setIsLandlord(false); return; }
    (supabase as any).from("hostels").select("landlord_id").eq("id", hostelId).maybeSingle()
      .then(({ data }: any) => setIsLandlord(data?.landlord_id === user.id));
  }, [hostelId, user?.id, role]);

  const sendReply = async (id: string) => {
    const { error } = await (supabase as any).rpc("landlord_reply_to_review", { _review_id: id, _reply: replyText });
    if (error) { toast.error(error.message); return; }
    toast.success(replyText.trim() ? "Reply posted" : "Reply removed");
    setReplyFor(null); setReplyText(""); load();
  };

  const myReview = user ? reviews.find((r) => r.user_id === user.id) : undefined;

  useEffect(() => {
    if (myReview && editing) {
      setForm({
        cleanliness: myReview.cleanliness ?? 0,
        water: myReview.water ?? 0,
        security: myReview.security ?? 0,
        wifi: myReview.wifi ?? 0,
        comment: myReview.comment ?? "",
      });
    }
  }, [editing, myReview]);

  const approved = reviews.filter((r) => !r.status || r.status === "approved");
  const overall = approved.length ? approved.reduce((s, r) => s + avgOf(r), 0) / approved.length : 0;

  const submit = async () => {
    if (!user) return;
    if (!myReview && !lived) { toast.error("Please confirm that you have lived at this house."); return; }
    if ([form.cleanliness, form.water, form.security, form.wifi].some((v) => v < 1 || v > 5)) {
      toast.error("Rate all four categories (1–5 stars).");
      return;
    }
    setSaving(true);
    const { data: prof } = await supabase.from("profiles").select("full_name").eq("id", user.id).maybeSingle();
    const firstName = (prof?.full_name || user.email?.split("@")[0] || "Student").split(" ")[0];
    const payload: any = {
      hostel_id: hostelId,
      user_id: user.id,
      cleanliness: form.cleanliness,
      water: form.water,
      security: form.security,
      wifi: form.wifi,
      comment: form.comment.trim() || null,
      reviewer_name: firstName,
      lived_here: true,
      rating: Math.round((form.cleanliness + form.water + form.security + form.wifi) / 4),
    };
    let { error } = await (supabase as any)
      .from("hostel_reviews")
      .upsert(payload, { onConflict: "hostel_id,user_id" });
    if (error && /lived_here/i.test(error.message ?? "")) {
      // The database has not been updated with the new column yet: save the review without it.
      delete payload.lived_here;
      ({ error } = await (supabase as any).from("hostel_reviews").upsert(payload, { onConflict: "hostel_id,user_id" }));
    }
    setSaving(false);
    if (error) { toast.error(error.message); return; }
    toast.success("Thanks! Your review will show once UniStay approves it.");
    setEditing(false);
    setLived(false);
    setForm({ cleanliness: 0, water: 0, security: 0, wifi: 0, comment: "" });
    load();
  };

  const canReview = role === "student";

  return (
    <section className="mt-8 space-y-4">
      <h2 className="text-xl font-bold">Reviews</h2>

      {approved.length === 0 ? (
        <p className="text-sm text-muted-foreground">No reviews yet. Be the first to share what it is like to live here.</p>
      ) : (
        <Card className="space-y-4 p-4">
          <div className="flex items-center gap-5">
            <div className="shrink-0 text-center">
              <div className="text-5xl font-extrabold leading-none">{overall.toFixed(1)}</div>
              <div className="mt-1.5"><Stars value={overall} size={16} /></div>
              <div className="mt-1 text-xs text-muted-foreground">{approved.length} review{approved.length === 1 ? "" : "s"}</div>
            </div>
            <div className="min-w-0 flex-1 space-y-1">
              {[5, 4, 3, 2, 1].map((n) => {
                const count = approved.filter((r) => Math.min(5, Math.max(1, Math.round(avgOf(r)))) === n).length;
                return (
                  <div key={n} className="flex items-center gap-2 text-xs text-muted-foreground">
                    <span className="w-2 text-right">{n}</span>
                    <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
                      <div className="h-full rounded-full bg-warning" style={{ width: `${(count / approved.length) * 100}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3 border-t pt-3 sm:grid-cols-4">
            {CATEGORIES.map(({ key, label, emoji }) => {
              const vals = approved.map((r) => r[key]).filter((v): v is number => typeof v === "number");
              const avg = vals.length ? vals.reduce((s, v) => s + v, 0) / vals.length : 0;
              return (
                <div key={key} className="space-y-1">
                  <div className="text-xs text-muted-foreground">{emoji} {label}</div>
                  <div className="flex items-center gap-1.5">
                    <Stars value={avg} />
                    <span className="text-sm font-semibold">{avg.toFixed(1)}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      )}

      {/* Review form / existing */}
      {canReview && (
        <Card className="space-y-3 p-4">
          {myReview && !editing ? (
            <>
              <div className="flex items-center justify-between gap-3">
                <div>
                  <div className="text-sm font-semibold">Your review</div>
                  <div className="mt-1 flex items-center gap-2">
                    <Stars value={avgOf(myReview)} />
                    <span className="text-xs text-muted-foreground">{new Date(myReview.created_at).toLocaleDateString()}</span>
                    {myReview.status === "pending" && <span className="rounded-full bg-warning/15 px-2 py-0.5 text-[11px] font-semibold text-warning">Waiting for approval</span>}
                    {myReview.status === "rejected" && <span className="rounded-full bg-destructive/10 px-2 py-0.5 text-[11px] font-semibold text-destructive">Not approved</span>}
                  </div>
                </div>
                <Button size="sm" variant="outline" onClick={() => setEditing(true)}>
                  <Pencil className="mr-1 h-3.5 w-3.5" />Edit
                </Button>
              </div>
              {myReview.comment && <p className="text-sm text-foreground/80">{myReview.comment}</p>}
            </>
          ) : (
            <>
              {myReview ? <div className="text-sm font-semibold">Edit your review</div> : (
                <div className="flex items-start gap-2.5 rounded-xl bg-primary/5 p-3">
                  <Home className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
                  <div>
                    <div className="text-sm font-bold">Ever lived here?</div>
                    <p className="text-xs text-muted-foreground">Take a moment to give other students a review.</p>
                  </div>
                </div>
              )}
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {CATEGORIES.map(({ key, label, emoji }) => (
                  <div key={key} className="flex items-center justify-between rounded-lg border p-2">
                    <span className="text-sm">{emoji} {label}</span>
                    <StarPicker value={form[key]} onChange={(v) => setForm((f) => ({ ...f, [key]: v }))} />
                  </div>
                ))}
              </div>
              <div>
                <Textarea
                  value={form.comment}
                  onChange={(e) => setForm((f) => ({ ...f, comment: e.target.value.slice(0, 300) }))}
                  placeholder="Share your experience (optional)"
                  rows={3}
                  maxLength={300}
                />
                <div className="mt-1 text-right text-xs text-muted-foreground">{form.comment.length}/300</div>
              </div>
              {!myReview && (
                <label className="flex cursor-pointer items-center gap-2 text-sm">
                  <input type="checkbox" checked={lived} onChange={(e) => setLived(e.target.checked)} className="h-4 w-4 accent-[hsl(var(--primary))]" />
                  I have lived at this house
                </label>
              )}
              <div className="flex justify-end gap-2">
                {editing && (
                  <Button variant="ghost" size="sm" onClick={() => setEditing(false)} disabled={saving}>Cancel</Button>
                )}
                <Button size="sm" onClick={submit} disabled={saving} className="bg-gradient-primary">
                  {saving ? "Saving…" : myReview ? "Update review" : "Submit review"}
                </Button>
              </div>
            </>
          )}
        </Card>
      )}

      {/* List of reviews */}
      {loading ? (
        <p className="text-sm text-muted-foreground">Loading reviews…</p>
      ) : approved.length === 0 ? null : (
        <div className="space-y-3">
          {approved.map((r) => (
            <Card key={r.id} className="space-y-1.5 p-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2">
                  <span className="truncate text-sm font-semibold">{r.reviewer_name || "Student"}</span>
                  <span className="shrink-0 rounded-full bg-success/15 px-2 py-0.5 text-[11px] font-semibold text-success">Stayed here</span>
                </div>
                <span className="shrink-0 text-xs text-muted-foreground">{timeAgo(r.created_at)}</span>
              </div>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                <span className="inline-flex items-center gap-1"><Stars value={avgOf(r)} /> {avgOf(r).toFixed(1)}</span>
                {CATEGORIES.map(({ key, emoji, label }) => (
                  typeof r[key] === "number" ? (
                    <span key={key} className="inline-flex items-center gap-1">{emoji} {label} {r[key]}/5</span>
                  ) : null
                ))}
              </div>
              {r.comment && <p className="text-sm text-foreground/80">{r.comment}</p>}
              {r.landlord_reply && replyFor !== r.id && (
                <div className="rounded-lg border-l-2 border-primary bg-primary/5 px-3 py-2 text-sm">
                  <span className="font-semibold text-primary">Landlord reply: </span>{r.landlord_reply}
                </div>
              )}
              {isLandlord && (replyFor === r.id ? (
                <div className="space-y-2 pt-1">
                  <Textarea value={replyText} onChange={(e) => setReplyText(e.target.value.slice(0, 300))} rows={2} maxLength={300} placeholder="Write a short, polite reply" />
                  <div className="flex justify-end gap-2">
                    <Button size="sm" variant="ghost" onClick={() => setReplyFor(null)}>Cancel</Button>
                    <Button size="sm" onClick={() => sendReply(r.id)} className="bg-gradient-primary">Post reply</Button>
                  </div>
                </div>
              ) : (
                <Button size="sm" variant="outline" onClick={() => { setReplyFor(r.id); setReplyText(r.landlord_reply ?? ""); }}>
                  <MessageSquareReply className="mr-1 h-3.5 w-3.5" />{r.landlord_reply ? "Edit reply" : "Reply"}
                </Button>
              ))}
            </Card>
          ))}
        </div>
      )}
    </section>
  );
};
