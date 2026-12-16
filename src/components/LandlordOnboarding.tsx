import { useEffect, useState, useMemo } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Progress } from "@/components/ui/progress";
import { CAMPUSES, Campus, isNearAnyCampus, nearestCampus } from "@/lib/unistay";
import { Camera, MapPin, Check, X, AlertTriangle, ShieldAlert, Video, Loader2, ImageIcon, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { AMENITY_OPTIONS } from "@/lib/amenities";


type Step = "loc" | "geo-fail" | "photos" | "video" | "id" | "details" | "submit" | "done" | "flagged";

interface Coords { lat: number; lng: number }
interface PhotoMeta { path: string; url: string }

const MAX_VIDEO_MB = 50;
const MAX_PHOTO_MB = 10;
import { uploadWebVariant, ORIGINAL_CACHE_CONTROL } from "@/lib/photoVariants";
const ALLOWED_PHOTO_TYPES = ["image/jpeg", "image/jpg", "image/png", "image/webp"];

type RoomTypeDraft = { rooms: number; people: number; price: number; gender: "any" | "male" | "female" };

export const LandlordOnboarding = ({ onDone, onClose, kind = "house" }: { onDone: () => void; onClose?: () => void; kind?: "house" | "hostel" }) => {
  const isHostel = kind === "hostel";
  const { user } = useAuth();
  const [step, setStep] = useState<Step>("loc");
  const [coords, setCoords] = useState<Coords | null>(null);
  const [photos, setPhotos] = useState<PhotoMeta[]>([]);
  const [video, setVideo] = useState<{ path: string; url: string } | null>(null);
  const [idDoc, setIdDoc] = useState<{ path: string; method: "camera" | "gallery" } | null>(null);
  const [idUploading, setIdUploading] = useState(false);
  
  const [busy, setBusy] = useState(false);
  const [f, setF] = useState({
    title: "", description: "", campus: "main" as Campus, location_text: "",
    rent: 5000, deposit: 0, billing_period: "monthly" as "monthly" | "semester",
    amenities: [] as string[], whatsapp: "", maps_link: "", rooms: 1,
    phone: "", distance_m: 0, rules: "",
  });
  const [roomTypes, setRoomTypes] = useState<RoomTypeDraft[]>([{ rooms: 10, people: 2, price: 5000, gender: "any" }]);
  const updateRT = (i: number, patch: Partial<RoomTypeDraft>) => setRoomTypes(prev => prev.map((r, idx) => idx === i ? { ...r, ...patch } : r));

  const [campusLocked, setCampusLocked] = useState(false);
  const [hasSavedContact, setHasSavedContact] = useState(false);
  const [profileMeta, setProfileMeta] = useState<{ full_name: string; email: string }>({ full_name: "", email: "" });

  // Inherit campus + identity from landlord profile
  useEffect(() => {
    if (!user) return;
    supabase.from("profiles").select("campus, full_name, whatsapp, phone").eq("id", user.id).maybeSingle().then(({ data }) => {
      const wa = ((data as any)?.whatsapp || (data as any)?.phone || "").trim();
      const ph = ((data as any)?.phone || (data as any)?.whatsapp || "").trim();
      if (wa) setF(prev => ({ ...prev, whatsapp: wa, phone: ph }));
      setHasSavedContact(!!wa);
      const c = (data as any)?.campus as Campus | null | undefined;
      if (c) { setF(prev => ({ ...prev, campus: c })); setCampusLocked(true); }
      setProfileMeta({ full_name: (data as any)?.full_name || "", email: user.email || "" });
    });
  }, [user]);

  const stepIndex = ["loc", "photos", "details"].indexOf(step);
  const progress = stepIndex >= 0 ? ((stepIndex + 1) / 3) * 100 : 100;


  // Step 1 — request geolocation immediately
  useEffect(() => {
    if (step !== "loc") return;
    if (!navigator.geolocation) {
      toast.error("Geolocation not supported on this browser");
      setStep("geo-fail");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const c = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        setCoords(c);
        // An admin-approved landlord is never location-checked or flagged again.
        const { data: me } = user ? await supabase.from("profiles").select("id_verified").eq("id", user.id).maybeSingle() : { data: null };
        if (me?.id_verified || isNearAnyCampus(c.lat, c.lng)) {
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

  // ------ Step 3 — property photos (no EXIF/GPS validation) ------
  const onPhotoPick = async (file: File) => {
    if (!user) return;
    if (!ALLOWED_PHOTO_TYPES.includes(file.type)) {
      toast.error("Photo must be JPG, PNG, or WEBP.");
      return;
    }
    if (file.size > MAX_PHOTO_MB * 1024 * 1024) {
      toast.error(`Photo must be under ${MAX_PHOTO_MB} MB.`);
      return;
    }
    const ext = file.name.split(".").pop() || "jpg";
    const path = `${user.id}/photos/${Date.now()}.${ext}`;
    const { error } = await supabase.storage.from("hostel-media").upload(path, file, { contentType: file.type, cacheControl: ORIGINAL_CACHE_CONTROL });
    if (error) { toast.error(error.message); return; }
    await uploadWebVariant("hostel-media", path, file);
    const { data: { publicUrl } } = supabase.storage.from("hostel-media").getPublicUrl(path);
    setPhotos(p => [...p, { path, url: publicUrl }]);
    toast.success("Photo uploaded");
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
    await supabase.from("profiles").update({
      id_skip_reason: "Skipped by landlord",
      id_document_url: null,
      id_upload_method: null,
      id_verified: false,
    } as any).eq("id", user.id);
    await (supabase as any).rpc("create_landlord_id_admin_alert", { _kind: "skipped", _reason: "" });
    setStep("details");
  };


  // ------ Step 6 — submit ------
  const submit = async () => {
    if (!user || !coords) return;
    if (!f.title.trim()) { toast.error("Add a title for your property"); return; }
    if (photos.length < 1) { toast.error("Add at least 1 photo"); return; }
    if (isHostel) {
      if (roomTypes.length === 0) { toast.error("Add at least one room type"); return; }
      if (roomTypes.some(r => r.rooms < 1 || r.people < 1 || r.people > 12 || r.price < 1)) { toast.error("Each room type needs rooms, people per room and a price"); return; }
    } else if (!f.rent) { toast.error("Enter the rent"); return; }
    if (!f.whatsapp.trim()) { toast.error("Add your WhatsApp number so students can reach you"); return; }
    const callPhone = f.phone.trim() || f.whatsapp.trim();
    setBusy(true);
    // Save once to the profile so the next listing needs no contact details.
    if (!hasSavedContact) {
      await supabase.from("profiles").update({ whatsapp: f.whatsapp.trim(), phone: callPhone }).eq("id", user.id);
    }

    const description = [f.description, f.maps_link ? `Map: ${f.maps_link}` : "", isHostel ? "" : `Rooms: ${f.rooms}`].filter(Boolean).join("\n");
    const minPrice = isHostel ? Math.min(...roomTypes.map(r => r.price)) : f.rent;
    const totalPlaces = roomTypes.reduce((a, r) => a + r.rooms * r.people, 0);

    const { data: hostel, error } = await supabase.from("hostels").insert({
      landlord_id: user.id,
      title: f.title, description,
      campus: f.campus, location_text: f.location_text,
      latitude: coords.lat, longitude: coords.lng,
      rent: minPrice, deposit: !isHostel && f.deposit > 0 ? f.deposit : null,
      billing_period: f.billing_period,
      amenities: f.amenities,
      photos: photos.map(p => p.path),
      whatsapp: f.whatsapp.trim(), phone: callPhone,
      approval_status: "pending", status: "available",
      ...(isHostel ? {
        listing_kind: "hostel", available_rooms: totalPlaces,
        distance_from_campus_m: f.distance_m > 0 ? f.distance_m : null,
        rules: f.rules.trim() || null,
      } : {}),
    } as any).select().single();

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

    if (isHostel) {
      const { error: rtErr } = await (supabase as any).from("hostel_room_types").insert(
        roomTypes.map((r, i) => ({
          hostel_id: hostel.id, rooms_total: r.rooms, people_per_room: r.people,
          places_available: r.rooms * r.people, price_per_person: r.price, gender: r.gender, sort_order: i,
        })));
      if (rtErr) {
        await supabase.from("hostels").delete().eq("id", hostel.id);
        setBusy(false); toast.error(rtErr.message); return;
      }
    }

    // Insert media rows
    const mediaRows = [
      ...photos.map(p => ({ hostel_id: hostel.id, landlord_id: user.id, url: p.url, media_type: "photo" as const, exif_lat: null, exif_lng: null, is_live_capture: true })),
      ...(video ? [{ hostel_id: hostel.id, landlord_id: user.id, url: video.url, media_type: "video" as const, is_live_capture: true }] : []),
    ];
    if (mediaRows.length) await supabase.from("hostel_media").insert(mediaRows);

    // Flip onboarding flag
    await supabase.from("profiles").update({ onboarding_complete: true }).eq("id", user.id);

    setBusy(false);
    setStep("done");
  };

  // ====== UI ======
  // Memoized so typing in a field never remounts the form (that was dropping focus and jumping the scroll).
  const Frame = useMemo(() => ({ children }: { children: React.ReactNode }) => (
    <div className="fixed inset-0 z-50 overflow-y-auto overscroll-contain bg-background/95 backdrop-blur">
      <div className="flex min-h-full items-start justify-center sm:items-center">
        <Card className="m-3 w-full max-w-2xl space-y-5 p-4 shadow-glow sm:m-4 sm:p-6">
          {stepIndex >= 0 && step !== "geo-fail" && step !== "flagged" && step !== "done" && (
            <>
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>Landlord verification</span><span>Step {stepIndex + 1} of 3</span>
              </div>
              <Progress value={progress} />
            </>
          )}
          {children}
        </Card>
      </div>
    </div>
  // eslint-disable-next-line react-hooks/exhaustive-deps
  ), [step, stepIndex, progress]);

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
        {onClose && <Button variant="outline" onClick={onClose} className="w-full">Close</Button>}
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
        <p className="text-xs text-muted-foreground">If you are standing at the property and this looks wrong, switch on precise location, move outside, and try again. Or WhatsApp us for help.</p>
        {onClose && <Button variant="outline" onClick={onClose} className="w-full">Close</Button>}
      </div>
    </Frame>
  );

  if (step === "photos") return (
    <Frame>
      <div className="space-y-3">
        <h2 className="text-xl font-bold">Property photos</h2>
        <p className="text-sm text-muted-foreground">Add at least 1 property photo. You can take a new photo or upload from your gallery. JPG, PNG or WEBP, up to {MAX_PHOTO_MB} MB each.</p>
        <div className="flex flex-wrap gap-2">
          {photos.map((p, i) => (
            <div key={i} className="relative h-24 w-24 overflow-hidden rounded-lg">
              <img src={p.url} alt="" className="h-full w-full object-cover" />
              <button onClick={() => setPhotos(ph => ph.filter((_, j) => j !== i))} className="absolute right-1 top-1 rounded-full bg-destructive/90 p-0.5 text-white"><X className="h-3 w-3" /></button>
              <div className="absolute bottom-0 left-0 right-0 bg-black/60 px-1 text-[10px] text-white">Uploaded</div>
            </div>
          ))}
          <label className="flex h-24 w-24 cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed border-primary/40 bg-secondary/30 text-xs text-muted-foreground hover:bg-secondary">
            <ImageIcon className="mb-1 h-5 w-5" />
            Add photo
            <input type="file" accept="image/*" multiple className="hidden" onChange={(e) => { const files = Array.from(e.target.files ?? []); files.forEach(onPhotoPick); e.target.value = ""; }} />
          </label>
        </div>
        <div className="flex justify-between pt-2">
          <span className="text-xs text-muted-foreground">{photos.length}/1 minimum</span>
          <Button disabled={photos.length < 1} onClick={() => setStep("details")} className="bg-gradient-primary">Continue</Button>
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
          <button onClick={submitSkip} className="text-xs text-muted-foreground underline hover:text-foreground">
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


  if (step === "details") return (
    <Frame>
      <div className="space-y-4">
        <div>
          <h2 className="text-xl font-bold">{isHostel ? "Hostel details" : "Property details"}</h2>
          <p className="text-sm text-muted-foreground">Fields marked * are required.</p>
        </div>
        <div className="space-y-1.5"><Label htmlFor="ll-title">Title *</Label><Input id="ll-title" value={f.title} onChange={e => setF({ ...f, title: e.target.value })} maxLength={120} placeholder={isHostel ? "e.g. Sunrise Hostel" : "e.g. Sunrise Hostel, single room"} /></div>
        <div className="space-y-1.5"><Label htmlFor="ll-desc">Description</Label><Textarea id="ll-desc" value={f.description} onChange={e => setF({ ...f, description: e.target.value })} maxLength={1000} rows={3} placeholder="What makes it a good place to stay?" /></div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label>Campus *</Label>
            <Select value={f.campus} onValueChange={v => setF({ ...f, campus: v as Campus })} disabled={campusLocked}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>{CAMPUSES.map(c => <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>)}</SelectContent>
            </Select>
            {campusLocked && <p className="text-xs text-muted-foreground">Set from your landlord profile</p>}
          </div>
          <div className="space-y-1.5"><Label htmlFor="ll-area">Area / street</Label><Input id="ll-area" value={f.location_text} onChange={e => setF({ ...f, location_text: e.target.value })} placeholder="e.g. Kisumu-Busia road" /></div>
        </div>

        {isHostel && (
          <div className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5"><Label htmlFor="ll-dist">Distance from campus (metres)</Label><Input id="ll-dist" type="text" inputMode="numeric" value={f.distance_m ? String(f.distance_m) : ""} onChange={e => setF({ ...f, distance_m: Number(e.target.value.replace(/\D/g, "")) })} placeholder="e.g. 400" /></div>
            </div>
            <div className="space-y-2">
              <Label>Room types *</Label>
              <p className="text-xs text-muted-foreground">One row for each kind of room, for example 20 rooms of 2 people, 10 rooms of 4 people. For a mixed hostel, add separate rows for girls and boys.</p>
              {roomTypes.map((r, i) => (
                <div key={i} className="space-y-3 rounded-xl border p-3">
                  <div className="grid grid-cols-3 gap-2">
                    <div className="space-y-1"><Label className="text-xs">Rooms</Label><Input type="text" inputMode="numeric" value={r.rooms ? String(r.rooms) : ""} onChange={e => updateRT(i, { rooms: Number(e.target.value.replace(/\D/g, "")) })} /></div>
                    <div className="space-y-1"><Label className="text-xs">People per room</Label><Input type="text" inputMode="numeric" value={r.people ? String(r.people) : ""} onChange={e => updateRT(i, { people: Number(e.target.value.replace(/\D/g, "")) })} /></div>
                    <div className="space-y-1"><Label className="text-xs">Price each (KES)</Label><Input type="text" inputMode="numeric" value={r.price ? String(r.price) : ""} onChange={e => updateRT(i, { price: Number(e.target.value.replace(/\D/g, "")) })} /></div>
                  </div>
                  <div className="flex items-center gap-2">
                    <div role="radiogroup" aria-label="Who is it for" className="grid flex-1 grid-cols-3 gap-1 rounded-xl bg-muted p-1">
                      {([["any", "Anyone"], ["female", "Girls"], ["male", "Boys"]] as const).map(([v, label]) => (
                        <button key={v} type="button" role="radio" aria-checked={r.gender === v} onClick={() => updateRT(i, { gender: v })}
                          className={`min-h-10 rounded-lg px-2 text-sm font-semibold transition-colors ${r.gender === v ? "bg-white text-primary shadow-sm" : "text-muted-foreground"}`}>{label}</button>
                      ))}
                    </div>
                    {roomTypes.length > 1 && <Button type="button" variant="ghost" size="sm" className="text-destructive" onClick={() => setRoomTypes(prev => prev.filter((_, idx) => idx !== i))}>Remove</Button>}
                  </div>
                </div>
              ))}
              {roomTypes.length < 6 && <Button type="button" variant="outline" onClick={() => setRoomTypes(prev => [...prev, { rooms: 5, people: 2, price: prev[prev.length - 1]?.price ?? 5000, gender: "any" }])}>Add another room type</Button>}
            </div>
            <div className="space-y-1.5"><Label htmlFor="ll-rules">House rules <span className="font-normal text-muted-foreground">(optional)</span></Label><Textarea id="ll-rules" rows={3} maxLength={800} value={f.rules} onChange={e => setF({ ...f, rules: e.target.value })} placeholder="e.g. Gate closes at 10pm. No visitors after 8pm." /></div>
            <div className="space-y-1.5">
              <Label>Rent is charged *</Label>
              <div role="radiogroup" aria-label="Billing period" className="grid grid-cols-2 gap-1 rounded-xl bg-muted p-1">
                {([["monthly", "Per month"], ["semester", "Per semester"]] as const).map(([v, label]) => (
                  <button key={v} type="button" role="radio" aria-checked={f.billing_period === v} onClick={() => setF({ ...f, billing_period: v })}
                    className={`min-h-11 whitespace-nowrap rounded-lg px-3 text-sm font-semibold transition-colors ${f.billing_period === v ? "bg-white text-primary shadow-sm" : "text-muted-foreground"}`}>{label}</button>
                ))}
              </div>
            </div>
          </div>
        )}

        {!isHostel && (
        <>
        <div className="space-y-1.5">
          <Label>Rent is charged *</Label>
          <div role="radiogroup" aria-label="Billing period" className="grid grid-cols-2 gap-1 rounded-xl bg-muted p-1">
            {([["monthly", "Per month"], ["semester", "Per semester"]] as const).map(([v, label]) => (
              <button key={v} type="button" role="radio" aria-checked={f.billing_period === v}
                onClick={() => setF({ ...f, billing_period: v })}
                className={`min-h-11 whitespace-nowrap rounded-lg px-3 text-sm font-semibold transition-colors ${f.billing_period === v ? "bg-white text-primary shadow-sm" : "text-muted-foreground"}`}>
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5"><Label htmlFor="ll-rent">Rent (KES) *</Label><Input id="ll-rent" type="text" inputMode="numeric" value={f.rent ? String(f.rent) : ""} onChange={e => setF({ ...f, rent: Number(e.target.value.replace(/\D/g, "")) })} placeholder="5000" /></div>
          <div className="space-y-1.5"><Label htmlFor="ll-dep">Deposit (KES)</Label><Input id="ll-dep" type="text" inputMode="numeric" value={f.deposit ? String(f.deposit) : ""} onChange={e => setF({ ...f, deposit: Number(e.target.value.replace(/\D/g, "")) })} placeholder="None" /></div>
          <div className="space-y-1.5"><Label htmlFor="ll-rooms">Rooms available</Label><Input id="ll-rooms" type="text" inputMode="numeric" value={f.rooms ? String(f.rooms) : ""} onChange={e => setF({ ...f, rooms: Number(e.target.value.replace(/\D/g, "")) })} placeholder="1" /></div>
        </div>

        </>
        )}

        <div className="space-y-1.5">
          <Label htmlFor="ll-map">Google Maps link <span className="font-normal text-muted-foreground">(optional)</span></Label>
          <Input id="ll-map" type="url" inputMode="url" value={f.maps_link} onChange={e => setF({ ...f, maps_link: e.target.value })} placeholder="Paste the link from Google Maps" />
        </div>

        <div className="space-y-2">
          <Label>What does it have? <span className="font-normal text-muted-foreground">(tap all that apply)</span></Label>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {AMENITY_OPTIONS.map((a) => {
              const checked = f.amenities.includes(a);
              return (
                <button key={a} type="button" role="checkbox" aria-checked={checked}
                  onClick={() => setF((prev) => ({ ...prev, amenities: checked ? prev.amenities.filter((x) => x !== a) : [...prev.amenities, a] }))}
                  className={`flex min-h-11 items-center gap-2 rounded-lg border-2 px-3 py-2 text-left text-sm transition-colors ${checked ? "border-primary bg-secondary font-semibold text-primary" : "border-border"}`}>
                  <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded border-2 ${checked ? "border-primary bg-primary text-primary-foreground" : "border-muted-foreground/40"}`}>
                    {checked && <Check className="h-3.5 w-3.5" />}
                  </span>
                  <span className="leading-tight">{a}</span>
                </button>
              );
            })}
          </div>
        </div>

        {hasSavedContact ? (
          <p className="rounded-lg bg-secondary px-3 py-2.5 text-sm text-muted-foreground">
            Students will reach you on <span className="font-semibold text-foreground">{f.whatsapp}</span>. You can change this any time in Help, under Contact details.
          </p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5"><Label htmlFor="ll-wa">WhatsApp number *</Label><Input id="ll-wa" type="tel" inputMode="tel" value={f.whatsapp} onChange={e => setF({ ...f, whatsapp: e.target.value })} placeholder="+254…" /></div>
            <div className="space-y-1.5"><Label htmlFor="ll-phone">Number for calls</Label><Input id="ll-phone" type="tel" inputMode="tel" value={f.phone} onChange={e => setF({ ...f, phone: e.target.value })} placeholder="Same as WhatsApp" /></div>
            <p className="text-xs text-muted-foreground sm:col-span-2">Saved once to your account, so you will not be asked again.</p>
          </div>
        )}

        <div className="sticky bottom-0 -mx-4 flex items-center justify-between gap-3 border-t bg-card px-4 py-3 sm:-mx-6 sm:px-6">
          <Button variant="ghost" onClick={() => setStep("photos")}>Back</Button>
          <Button onClick={submit} disabled={busy} className="flex-1 bg-gradient-primary sm:flex-none">{busy ? "Submitting…" : "Submit for approval"}</Button>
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
