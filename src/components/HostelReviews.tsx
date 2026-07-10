import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Card } from "@/components/ui/card";
import { Star, Sparkles, Droplet, Lock, Wifi, Pencil } from "lucide-react";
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

  const load = async () => {
    setLoading(true);
    // Anonymous visitors can't SELECT from hostel_reviews (RLS). Fall back to
    // the aggregate view for them — it exposes ratings only, no PII columns.
    const source = user ? "hostel_reviews" : "hostel_reviews_ratings";
    const { data } = await (supabase as any)
      .from(source)
      .select("*")
      .eq("hostel_id", hostelId)
      .order("created_at", { ascending: false });
    setReviews((data ?? []) as Review[]);
    setLoading(false);
  };

  useEffect(() => { load(); }, [hostelId, user?.id]);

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

  const overall = reviews.length ? reviews.reduce((s, r) => s + avgOf(r), 0) / reviews.length : 0;

  const submit = async () => {
    if (!user) return;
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
      rating: Math.round((form.cleanliness + form.water + form.security + form.wifi) / 4),
    };
    const { error } = await (supabase as any)
      .from("hostel_reviews")
      .upsert(payload, { onConflict: "hostel_id,user_id" });
    setSaving(false);
    if (error) { toast.error(error.message); return; }
    toast.success(myReview ? "Review updated" : "Thanks for your review!");
    setEditing(false);
    setForm({ cleanliness: 0, water: 0, security: 0, wifi: 0, comment: "" });
    load();
  };

  const canReview = role === "student";

  return (
    <section className="mt-8 space-y-4">
      <div className="flex items-end justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold">Reviews</h2>
          {reviews.length > 0 ? (
            <div className="mt-1 flex items-center gap-2 text-sm">
              <Stars value={overall} size={16} />
              <span className="font-semibold">{overall.toFixed(1)}</span>
              <span className="text-muted-foreground">· {reviews.length} review{reviews.length === 1 ? "" : "s"}</span>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">No reviews yet</p>
          )}
        </div>
      </div>

      {/* Per-category averages */}
      {reviews.length > 0 && (
        <Card className="grid grid-cols-2 gap-3 p-4 sm:grid-cols-4">
          {CATEGORIES.map(({ key, label, emoji }) => {
            const vals = reviews.map((r) => r[key]).filter((v): v is number => typeof v === "number");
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
              <div className="text-sm font-semibold">{myReview ? "Edit your review" : "Leave a review"}</div>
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
      ) : reviews.length === 0 ? null : (
        <div className="space-y-3">
          {reviews.map((r) => (
            <Card key={r.id} className="space-y-1.5 p-4">
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold">{r.reviewer_name || "Student"}</span>
                <span className="text-xs text-muted-foreground">{new Date(r.created_at).toLocaleDateString()}</span>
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
            </Card>
          ))}
        </div>
      )}
    </section>
  );
};
