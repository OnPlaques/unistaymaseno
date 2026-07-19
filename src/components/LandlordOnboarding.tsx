import { useEffect, useRef, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Progress } from "@/components/ui/progress";
import { CAMPUSES, Campus, haversineKm, isNearAnyCampus, nearestCampus } from "@/lib/unistay";
import { Camera, MapPin, Check, X, AlertTriangle, ShieldAlert, Video, Loader2, ImageIcon, ShieldCheck } from "lucide-react";
import { toast } from "sonner";


type Step = "loc" | "geo-fail" | "photos" | "video" | "id" | "id-skip" | "details" | "submit" | "done" | "flagged";

interface Coords { lat: number; lng: number }
interface PhotoMeta { path: string; url: string }

const MAX_VIDEO_MB = 50;
const MAX_PHOTO_MB = 10;
const ALLOWED_PHOTO_TYPES = ["image/jpeg", "image/jpg", "image/png", "image/webp"];

export const LandlordOnboarding = ({ onDone }: { onDone: () => void }) => {
  const { user } = useAuth();
  const [step, setStep] = useState<Step>("loc");
  const [coords, setCoords] = useState<Coords | null>(null);
  const [photos, setPhotos] = useState<PhotoMeta[]>([]);
  const [video, setVideo] = useState<{ path: string; url: string } | null>(null);
  const [idDoc, setIdDoc] = useState<{ path: string; method: "camera" | "gallery" } | null>(null);
  const [idUploading, setIdUploading] = useState(false);
  const [skipReason, setSkipReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [f, setF] = useState({
    title: "", description: "", campus: "main" as Campus, location_text: "",
    rent: 5000, deposit: 0, billing_period: "monthly" as "monthly" | "semester",
    amenities: "", whatsapp: "", maps_link: "", rooms: 1,
  });

  const [campusLocked, setCampusLocked] = useState(false);
  const [profileMeta, setProfileMeta] = useState<{ full_name: string; email: string }>({ full_name: "", email: "" });

  // Inherit campus + identity from landlord profile
  useEffect(() => {
    if (!user) return;
    supabase.from("profiles").select("campus, full_name").eq("id", user.id).maybeSingle().then(({ data }) => {
      const c = (data as any)?.campus as Campus | null | undefined;
      if (c) { setF(prev => ({ ...prev, campus: c })); setCampusLocked(true); }
      setProfileMeta({ full_name: (data as any)?.full_name || "", email: user.email || "" });
    });
  }, [user]);

  const stepIndex = ["loc", "photos", "video", "id", "details", "submit"].indexOf(step);
  const progress = stepIndex >= 0 ? ((stepIndex + 1) / 6) * 100 : 100;


  // Step 1 — request geolocation immediately
  useEffect(() => {
    if (step !== "loc") return;
    if (!navigator.geolocation) {
      toast.error("Geolocation not supported on this browser");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const c = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        setCoords(c);
        if (isNearAnyCampus(c.lat, c.lng)) {
          setStep("photos");
        } else {
          // Flag landlord for manual review
          if (user) await supabase.from("profiles").update({ flagged: true, onboarding_lat: c.lat, onboarding_lng: c.lng }).eq("id", user.id);
          setStep("flagged");
        }
      },
      () => setStep("geo-fail"),
      { enableHighAccuracy: true, timeout: 15000 }
    );
  }, [step, user]);

  // ------ Step 3 — live photos ------
  const onPhotoPick = async (file: File) => {
    if (!user || !coords) return;
    // Desktop fallback: reject obvious gallery picks
    if (Date.now() - file.lastModified > 60_000) {
      toast.error("Please take a live photo — do not upload from your gallery.");
      return;
    }
    let exif: any = null;
    try { exif = await exifr.gps(file); } catch { /* no EXIF */ }
    if (!exif || typeof exif.latitude !== "number" || typeof exif.longitude !== "number") {
      toast.error("Photo missing GPS metadata — retake with location enabled.");
      return;
    }
    const distKm = haversineKm(coords.lat, coords.lng, exif.latitude, exif.longitude);
    if (distKm * 1000 > MAX_PHOTO_DISTANCE_M) {
      toast.error(`Photo GPS is ${Math.round(distKm * 1000)} m away from your location (max ${MAX_PHOTO_DISTANCE_M} m).`);
      return;
    }
    const ext = file.name.split(".").pop() || "jpg";
    const path = `${user.id}/photos/${Date.now()}.${ext}`;
    const { error } = await supabase.storage.from("hostel-media").upload(path, file, { contentType: file.type });
    if (error) { toast.error(error.message); return; }
    const { data: { publicUrl } } = supabase.storage.from("hostel-media").getPublicUrl(path);
    setPhotos(p => [...p, { path, url: publicUrl, lat: exif.latitude, lng: exif.longitude }]);
    toast.success("Photo verified & uploaded");
  };

  // ------ Step 4 — optional video ------
  const onVideoPick = async (file: File) => {
    if (!user) return;
    if (Date.now() - file.lastModified > 60_000) {
      toast.error("Please record a live video — do not upload from your gallery.");
      return;
    }
    if (file.size > MAX_VIDEO_MB * 1024 * 1024) {
      toast.error(`Video must be under ${MAX_VIDEO_MB} MB`);
      return;
    }
    const ext = file.name.split(".").pop() || "mp4";
    const path = `${user.id}/videos/${Date.now()}.${ext}`;
    const { error } = await supabase.storage.from("hostel-media").upload(path, file, { contentType: file.type });
    if (error) { toast.error(error.message); return; }
    const { data: { publicUrl } } = supabase.storage.from("hostel-media").getPublicUrl(path);
    setVideo({ path, url: publicUrl });
    toast.success("Video uploaded");
  };

  // ------ Step 5 — ID upload ------
  const onIdPick = async (file: File, method: "camera" | "gallery") => {
    if (!user) return;
    if (!file.type.startsWith("image/")) { toast.error("Please upload an image file"); return; }
    if (file.size > 10 * 1024 * 1024) { toast.error("ID image must be under 10 MB"); return; }
    setIdUploading(true);
    const ext = file.name.split(".").pop() || "jpg";
    const path = `${user.id}/id-${Date.now()}.${ext}`;
    const { error } = await supabase.storage.from("landlord-ids").upload(path, file, { contentType: file.type, upsert: true });
    if (error) { setIdUploading(false); toast.error(error.message); return; }
    setIdDoc({ path, method });
    setIdUploading(false);
    toast.success("ID uploaded securely");
  };

  const submitId = async () => {
    if (!user || !idDoc) return;
    await supabase.from("profiles").update({
      id_document_url: idDoc.path,
      id_upload_method: idDoc.method,
      id_verified: false,
      id_skip_reason: null,
    } as any).eq("id", user.id);
    if (idDoc.method === "gallery") {
      await (supabase as any).rpc("create_landlord_id_admin_alert", { _kind: "gallery_upload", _reason: "" });
    }
    setStep("details");
  };

  const submitSkip = async () => {
    if (!user) return;
    const reason = skipReason.trim();
    if (reason.length < 20) { toast.error("Please provide at least 20 characters"); return; }
    await supabase.from("profiles").update({
      id_skip_reason: reason,
      id_document_url: null,
      id_upload_method: null,
      id_verified: false,
    } as any).eq("id", user.id);
    await (supabase as any).rpc("create_landlord_id_admin_alert", { _kind: "skipped", _reason: reason });
    setStep("details");
  };


  // ------ Step 6 — submit ------
  const submit = async () => {
    if (!user || !coords) return;
    if (!f.title || photos.length < 3) { toast.error("Title + at least 3 live photos required"); return; }
    if (!f.whatsapp) { toast.error("WhatsApp number required"); return; }
    setBusy(true);

    const description = [f.description, f.maps_link ? `Map: ${f.maps_link}` : "", `Rooms: ${f.rooms}`].filter(Boolean).join("\n");

    const { data: hostel, error } = await supabase.from("hostels").insert({
      landlord_id: user.id,
      title: f.title, description,
      campus: f.campus, location_text: f.location_text,
      latitude: coords.lat, longitude: coords.lng,
      rent: f.rent, deposit: f.deposit > 0 ? f.deposit : null,
      billing_period: f.billing_period,
      amenities: f.amenities.split(",").map(s => s.trim()).filter(Boolean),
      photos: photos.map(p => p.path),
      whatsapp: f.whatsapp,
      approval_status: "pending", status: "available",
    }).select().single();

    if (error || !hostel) {
      setBusy(false);
      const msg = error?.message ?? "Failed to create listing";
      if (msg.includes("FREE_LISTING_LIMIT_REACHED")) {
        toast.error("You've used your 2 free listings. Upgrade to UniStay Landlord Premium to publish more.");
      } else {
        toast.error(msg);
      }
      return;
    }

    // Insert media rows
    const mediaRows = [
      ...photos.map(p => ({ hostel_id: hostel.id, landlord_id: user.id, url: p.url, media_type: "photo" as const, exif_lat: p.lat, exif_lng: p.lng, is_live_capture: true })),
      ...(video ? [{ hostel_id: hostel.id, landlord_id: user.id, url: video.url, media_type: "video" as const, is_live_capture: true }] : []),
    ];
    if (mediaRows.length) await supabase.from("hostel_media").insert(mediaRows);

    // Flip onboarding flag
    await supabase.from("profiles").update({ onboarding_complete: true }).eq("id", user.id);

    setBusy(false);
    setStep("done");
  };

  // ====== UI ======
  const Frame = ({ children }: { children: React.ReactNode }) => (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/95 backdrop-blur">
      <Card className="m-4 w-full max-w-2xl space-y-5 p-6 shadow-glow">
        {stepIndex >= 0 && step !== "geo-fail" && step !== "flagged" && step !== "done" && (
          <>
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>Landlord verification</span><span>Step {stepIndex + 1} of 6</span>
            </div>
            <Progress value={progress} />
          </>
        )}
        {children}
      </Card>
    </div>
  );

  if (step === "loc") return (
    <Frame>
      <div className="space-y-3 text-center">
        <MapPin className="mx-auto h-10 w-10 text-primary" />
        <h2 className="text-xl font-bold">Verifying your location</h2>
        <p className="text-sm text-muted-foreground">We use your GPS to confirm your property is near a Maseno campus. Please approve the browser prompt.</p>
        <Loader2 className="mx-auto h-5 w-5 animate-spin text-muted-foreground" />
      </div>
    </Frame>
  );

  if (step === "geo-fail") return (
    <Frame>
      <div className="space-y-3 text-center">
        <ShieldAlert className="mx-auto h-10 w-10 text-destructive" />
        <h2 className="text-xl font-bold">Location access required</h2>
        <p className="text-sm text-muted-foreground">Location access is required to verify your property's proximity to campus. Please enable it in your browser settings and try again.</p>
        <Button onClick={() => setStep("loc")} className="w-full">Retry</Button>
      </div>
    </Frame>
  );

  if (step === "flagged") return (
    <Frame>
      <div className="space-y-3 text-center">
        <AlertTriangle className="mx-auto h-10 w-10 text-warning" />
        <h2 className="text-xl font-bold">Pending manual review</h2>
        <p className="text-sm text-muted-foreground">Your current location is not within range of a recognised Maseno campus. Your account has been flagged for manual admin review. You will be notified once approved.</p>
        {coords && <p className="text-xs text-muted-foreground">Recorded: {coords.lat.toFixed(5)}, {coords.lng.toFixed(5)} · nearest campus {nearestCampus(coords.lat, coords.lng).campus.short} ({nearestCampus(coords.lat, coords.lng).distanceKm.toFixed(1)} km)</p>}
      </div>
    </Frame>
  );

  if (step === "photos") return (
    <Frame>
      <div className="space-y-3">
        <h2 className="text-xl font-bold">Live property photos</h2>
        <p className="text-sm text-muted-foreground">Take at least 3 live photos (exterior, interior, common area). Gallery uploads are not allowed — your camera must be used. Each photo's GPS must match your current location.</p>
        <div className="flex flex-wrap gap-2">
          {photos.map((p, i) => (
            <div key={i} className="relative h-24 w-24 overflow-hidden rounded-lg">
              <img src={p.url} alt="" className="h-full w-full object-cover" />
              <button onClick={() => setPhotos(ph => ph.filter((_, j) => j !== i))} className="absolute right-1 top-1 rounded-full bg-destructive/90 p-0.5 text-white"><X className="h-3 w-3" /></button>
              <div className="absolute bottom-0 left-0 right-0 bg-black/60 px-1 text-[10px] text-white">✓ GPS match</div>
            </div>
          ))}
          <label className="flex h-24 w-24 cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed border-primary/40 bg-secondary/30 text-xs text-muted-foreground hover:bg-secondary">
            <Camera className="mb-1 h-5 w-5" />
            Take photo
            <input type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => { const fl = e.target.files?.[0]; if (fl) onPhotoPick(fl); e.target.value = ""; }} />
          </label>
        </div>
        <div className="flex justify-between pt-2">
          <span className="text-xs text-muted-foreground">{photos.length}/3 minimum</span>
          <Button disabled={photos.length < 3} onClick={() => setStep("video")} className="bg-gradient-primary">Continue</Button>
        </div>
      </div>
    </Frame>
  );

  if (step === "video") return (
    <Frame>
      <div className="space-y-3">
        <h2 className="text-xl font-bold">Walkthrough video (optional)</h2>
        <p className="text-sm text-muted-foreground">Adding a short walkthrough video increases booking trust by 3×. Max 60 s, max {MAX_VIDEO_MB} MB.</p>
        {video ? (
          <video src={video.url} controls className="w-full rounded-lg" />
        ) : (
          <label className="flex h-32 cursor-pointer items-center justify-center rounded-lg border-2 border-dashed border-primary/40 bg-secondary/30 text-sm text-muted-foreground hover:bg-secondary">
            <Video className="mr-2 h-5 w-5" />Record video
            <input type="file" accept="video/*" capture="environment" className="hidden" onChange={(e) => { const fl = e.target.files?.[0]; if (fl) onVideoPick(fl); e.target.value = ""; }} />
          </label>
        )}
        <div className="flex justify-between pt-2">
          <Button variant="ghost" onClick={() => setStep("id")}>Skip</Button>
          <Button onClick={() => setStep("id")} className="bg-gradient-primary">Continue</Button>
        </div>
      </div>
    </Frame>
  );

  if (step === "id") return (
    <Frame>
      <div className="space-y-4">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-6 w-6 text-primary" />
          <h2 className="text-xl font-bold">Identity Verification</h2>
        </div>
        <p className="text-sm text-muted-foreground">
          Uploading your ID helps us protect students on UNISTAY and builds trust in your listing. This is optional but strongly recommended.
        </p>

        {idDoc ? (
          <div className="rounded-lg border border-success/40 bg-success/10 p-4 text-sm">
            <div className="flex items-center gap-2 font-medium text-success-foreground">
              <Check className="h-4 w-4" /> ID uploaded ({idDoc.method === "camera" ? "live photo" : "from gallery"})
            </div>
            <button className="mt-2 text-xs text-muted-foreground underline" onClick={() => setIdDoc(null)}>Replace</button>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="flex cursor-pointer flex-col items-center gap-2 rounded-lg border-2 border-dashed border-primary/40 bg-secondary/30 p-4 text-center hover:bg-secondary">
              <Camera className="h-8 w-8 text-primary" />
              <span className="font-medium">Take a Photo Now</span>
              <span className="text-xs text-muted-foreground">Recommended — takes a live photo instantly.</span>
              <input type="file" accept="image/*" capture="environment" className="hidden"
                onChange={e => { const fl = e.target.files?.[0]; if (fl) onIdPick(fl, "camera"); e.target.value = ""; }} />
            </label>
            <label className="flex cursor-pointer flex-col items-center gap-2 rounded-lg border-2 border-dashed border-muted-foreground/40 bg-muted/30 p-4 text-center hover:bg-muted">
              <ImageIcon className="h-8 w-8 text-muted-foreground" />
              <span className="font-medium">Upload from Gallery</span>
              <span className="text-xs text-orange-600">Note: Uploading from gallery may delay your verification as admin cannot confirm it is a live capture.</span>
              <input type="file" accept="image/*" className="hidden"
                onChange={e => { const fl = e.target.files?.[0]; if (fl) onIdPick(fl, "gallery"); e.target.value = ""; }} />
            </label>
          </div>
        )}

        {idUploading && <p className="text-xs text-muted-foreground"><Loader2 className="mr-1 inline h-3 w-3 animate-spin" />Uploading securely…</p>}

        <p className="text-xs text-muted-foreground">Only front of ID required. Your document is stored privately and visible to admins only.</p>

        <div className="flex items-center justify-between border-t pt-3">
          <button onClick={() => setStep("id-skip")} className="text-xs text-muted-foreground underline hover:text-foreground">
            Skip this step
          </button>
          <div className="flex gap-2">
            <Button variant="ghost" onClick={() => setStep("video")}>Back</Button>
            <Button disabled={!idDoc || idUploading} onClick={submitId} className="bg-gradient-primary">Continue</Button>
          </div>
        </div>
      </div>
    </Frame>
  );

  if (step === "id-skip") return (
    <Frame>
      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <AlertTriangle className="h-6 w-6 text-warning" />
          <h2 className="text-xl font-bold">Why are you skipping?</h2>
        </div>
        <p className="text-sm text-muted-foreground">
          Please tell us why you are skipping ID verification. This reason will be reviewed by our admin team.
        </p>
        <Textarea
          value={skipReason}
          onChange={e => setSkipReason(e.target.value)}
          rows={4}
          placeholder="Minimum 20 characters…"
          maxLength={500}
        />
        <p className="text-xs text-muted-foreground">{skipReason.trim().length}/20 minimum</p>
        <div className="flex justify-between pt-2">
          <Button variant="ghost" onClick={() => setStep("id")}>Back</Button>
          <Button disabled={skipReason.trim().length < 20} onClick={submitSkip} className="bg-warning text-warning-foreground hover:bg-warning/90">Submit and continue</Button>
        </div>
      </div>
    </Frame>
  );

  if (step === "details") return (
    <Frame>
      <div className="space-y-3">
        <h2 className="text-xl font-bold">Property details</h2>
        <div><Label>Title *</Label><Input value={f.title} onChange={e => setF({ ...f, title: e.target.value })} maxLength={120} /></div>
        <div><Label>Description</Label><Textarea value={f.description} onChange={e => setF({ ...f, description: e.target.value })} maxLength={1000} rows={3} /></div>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <Label>Campus *</Label>
            <Select value={f.campus} onValueChange={v => setF({ ...f, campus: v as Campus })} disabled={campusLocked}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>{CAMPUSES.map(c => <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>)}</SelectContent>
            </Select>
            {campusLocked && <p className="mt-1 text-xs text-muted-foreground">Set from your landlord profile</p>}
          </div>
          <div><Label>Area / street</Label><Input value={f.location_text} onChange={e => setF({ ...f, location_text: e.target.value })} /></div>
          <div><Label>Rent (KES/{f.billing_period === "semester" ? "semester" : "month"}) *</Label><Input type="number" value={f.rent} onChange={e => setF({ ...f, rent: +e.target.value })} /></div>
          <div><Label>Deposit (KES)</Label><Input type="number" value={f.deposit} onChange={e => setF({ ...f, deposit: +e.target.value })} /></div>
          <div className="col-span-2">
            <Label>Billing period <span className="text-destructive">*</span></Label>
            <div className="mt-1.5 grid grid-cols-2 gap-2">
              <label className={`flex cursor-pointer items-center gap-2 rounded-lg border-2 p-3 transition-colors ${f.billing_period === "monthly" ? "border-primary bg-secondary" : "border-border"}`}>
                <input
                  type="radio"
                  name="landlord-billing"
                  value="monthly"
                  checked={f.billing_period === "monthly"}
                  onChange={() => setF({ ...f, billing_period: "monthly" })}
                  className="h-4 w-4 accent-primary"
                />
                <span className="font-medium">Monthly</span>
              </label>
              <label className={`flex cursor-pointer items-center gap-2 rounded-lg border-2 p-3 transition-colors ${f.billing_period === "semester" ? "border-primary bg-secondary" : "border-border"}`}>
                <input
                  type="radio"
                  name="landlord-billing"
                  value="semester"
                  checked={f.billing_period === "semester"}
                  onChange={() => setF({ ...f, billing_period: "semester" })}
                  className="h-4 w-4 accent-primary"
                />
                <span className="font-medium">Per Semester</span>
              </label>
            </div>
          </div>
          <div><Label>Number of rooms</Label><Input type="number" min={1} value={f.rooms} onChange={e => setF({ ...f, rooms: +e.target.value })} /></div>
          <div><Label>WhatsApp *</Label><Input value={f.whatsapp} onChange={e => setF({ ...f, whatsapp: e.target.value })} placeholder="+254…" /></div>
          <div><Label>Google Maps link</Label><Input value={f.maps_link} onChange={e => setF({ ...f, maps_link: e.target.value })} placeholder="https://maps.google.com/…" /></div>
        </div>
        <div><Label>Amenities (comma separated)</Label><Input value={f.amenities} onChange={e => setF({ ...f, amenities: e.target.value })} placeholder="WiFi, Water, Security" /></div>
        <div className="flex justify-between pt-2">
          <Button variant="ghost" onClick={() => setStep("id")}>Back</Button>
          <Button onClick={submit} disabled={busy} className="bg-gradient-primary">{busy ? "Submitting…" : "Submit for approval"}</Button>
        </div>
      </div>
    </Frame>
  );

  if (step === "done") return (
    <Frame>
      <div className="space-y-3 text-center">
        <Check className="mx-auto h-10 w-10 text-success" />
        <h2 className="text-xl font-bold">Listing under review</h2>
        <p className="text-sm text-muted-foreground">Your listing is under review. The admin will verify it within 24 hours.</p>
        <Button onClick={onDone} className="w-full bg-gradient-primary">Go to dashboard</Button>
      </div>
    </Frame>
  );

  return null;
};
