import { useEffect, useRef, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { Header } from "@/components/Header";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Camera, MapPin, Plus, Trash2, X } from "lucide-react";
import { CAMPUSES, Campus, campusLabel, formatKES } from "@/lib/unistay";
import { toast } from "sonner";
import type { Database } from "@/integrations/supabase/types";
import { HostelPhoto } from "@/components/HostelPhoto";

type Hostel = Database["public"]["Tables"]["hostels"]["Row"];

const LandlordDashboard = () => {
  const { user } = useAuth();
  const [hostels, setHostels] = useState<Hostel[]>([]);
  const [open, setOpen] = useState(false);

  const load = async () => {
    if (!user) return;
    const { data } = await supabase.from("hostels").select("*").eq("landlord_id", user.id).order("created_at", { ascending: false });
    setHostels(data ?? []);
  };
  useEffect(() => { load(); }, [user]);

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <div className="container py-8">
        <div className="mb-6 flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-extrabold">My listings</h1>
            <p className="text-muted-foreground">Manage your verified hostels</p>
          </div>
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild><Button className="bg-gradient-primary"><Plus className="mr-1 h-4 w-4" />New listing</Button></DialogTrigger>
            <NewListing onCreated={() => { setOpen(false); load(); }} />
          </Dialog>
        </div>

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
                  <div className="flex items-center gap-2"><h3 className="font-bold">{h.title}</h3>
                    <Badge variant={h.approval_status === "approved" ? "default" : "secondary"} className="capitalize">{h.approval_status}</Badge>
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
  );
};

const NewListing = ({ onCreated }: { onCreated: () => void }) => {
  const { user } = useAuth();
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [camOn, setCamOn] = useState(false);
  const [photos, setPhotos] = useState<string[]>([]);
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const [f, setF] = useState({
    title: "", description: "", campus: "main" as Campus, location_text: "",
    rent: 5000, deposit: 0, billing_period: "monthly" as "monthly" | "semester",
    amenities: "", whatsapp: "",
  });

  const startCam = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" }, audio: false });
      streamRef.current = stream;
      setCamOn(true);
      if (videoRef.current) { videoRef.current.srcObject = stream; await videoRef.current.play(); }
      // Auto-capture GPS when camera opens (anti-fraud)
      if (navigator.geolocation && !coords) {
        navigator.geolocation.getCurrentPosition(
          (pos) => setCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
          () => {},
          { enableHighAccuracy: true }
        );
      }
    } catch { toast.error("Camera access denied — live photo required"); }
  };
  const stopCam = () => { streamRef.current?.getTracks().forEach(t => t.stop()); streamRef.current = null; setCamOn(false); };

  const capture = async () => {
    const v = videoRef.current; if (!v || !user) return;
    const canvas = document.createElement("canvas");
    canvas.width = v.videoWidth; canvas.height = v.videoHeight;
    canvas.getContext("2d")!.drawImage(v, 0, 0);
    const blob: Blob = await new Promise(r => canvas.toBlob(b => r(b!), "image/jpeg", 0.85)!);
    const path = `${user.id}/${Date.now()}.jpg`;
    const { error } = await supabase.storage.from("hostel-photos").upload(path, blob, { contentType: "image/jpeg" });
    if (error) { toast.error(error.message); return; }
    setPhotos(p => [...p, path]);
    toast.success("Photo captured");
  };

  const getLoc = () => {
    if (!navigator.geolocation) return toast.error("GPS not supported");
    navigator.geolocation.getCurrentPosition(
      (pos) => { setCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude }); toast.success("Location captured"); },
      () => toast.error("Could not get GPS")
    );
  };

  const submit = async () => {
    if (!user) return;
    if (!f.title || photos.length === 0) { toast.error("Title and at least 1 live photo required"); return; }
    if (!coords) { toast.error("GPS location required — open camera & allow location"); return; }
    setBusy(true);
    const { error } = await supabase.from("hostels").insert({
      landlord_id: user.id,
      title: f.title, description: f.description,
      campus: f.campus, location_text: f.location_text,
      latitude: coords?.lat, longitude: coords?.lng,
      rent: f.rent, deposit: f.deposit > 0 ? f.deposit : null,
      billing_period: f.billing_period,
      amenities: f.amenities.split(",").map(s => s.trim()).filter(Boolean),
      photos, whatsapp: f.whatsapp,
      approval_status: "pending", status: "available",
    });
    setBusy(false); stopCam();
    if (error) { toast.error(error.message); return; }
    toast.success("Submitted for admin approval!");
    onCreated();
  };

  return (
    <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
      <DialogHeader><DialogTitle>New hostel listing</DialogTitle></DialogHeader>
      <div className="space-y-4">
        <Card className="space-y-3 bg-secondary/40 p-3">
          <div className="flex items-center justify-between">
            <Label className="font-bold">Live photos (required)</Label>
            <div className="flex gap-2">
              {!streamRef.current && <Button size="sm" variant="outline" onClick={startCam}><Camera className="mr-1 h-4 w-4" />Open camera</Button>}
              {streamRef.current && <>
                <Button size="sm" onClick={capture}>Capture</Button>
                <Button size="sm" variant="ghost" onClick={stopCam}><X className="h-4 w-4" /></Button>
              </>}
            </div>
          </div>
          <video ref={videoRef} className="w-full rounded-lg bg-black" muted playsInline />
          {photos.length > 0 && (
            <div className="flex gap-2 overflow-x-auto">
              {photos.map((p, i) => (
                <div key={i} className="relative h-20 w-20 flex-shrink-0">
                  <HostelPhoto src={p} alt="" className="h-full w-full rounded-lg object-cover" />
                  <button onClick={() => setPhotos(ph => ph.filter((_, j) => j !== i))} className="absolute -right-1 -top-1 rounded-full bg-destructive p-0.5 text-white"><X className="h-3 w-3" /></button>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Button variant="outline" size="sm" onClick={getLoc}><MapPin className="mr-1 h-4 w-4" />{coords ? `GPS: ${coords.lat.toFixed(4)}, ${coords.lng.toFixed(4)}` : "Capture GPS"}</Button>

        <div><Label>Title *</Label><Input value={f.title} onChange={e => setF({ ...f, title: e.target.value })} maxLength={120} /></div>
        <div><Label>Description</Label><Textarea value={f.description} onChange={e => setF({ ...f, description: e.target.value })} maxLength={1000} rows={3} /></div>
        <div className="grid grid-cols-2 gap-2">
          <div><Label>Campus *</Label>
            <Select value={f.campus} onValueChange={v => setF({ ...f, campus: v as Campus })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>{CAMPUSES.map(c => <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div><Label>Area / street</Label><Input value={f.location_text} onChange={e => setF({ ...f, location_text: e.target.value })} /></div>
          <div><Label>Rent (KES) *</Label><Input type="number" value={f.rent} onChange={e => setF({ ...f, rent: +e.target.value })} /></div>
          <div><Label>Deposit (KES, optional)</Label><Input type="number" value={f.deposit} onChange={e => setF({ ...f, deposit: +e.target.value })} /></div>
          <div><Label>Billing</Label>
            <Select value={f.billing_period} onValueChange={v => setF({ ...f, billing_period: v as "monthly" | "semester" })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent><SelectItem value="monthly">Monthly</SelectItem><SelectItem value="semester">Semester</SelectItem></SelectContent>
            </Select>
          </div>
          <div><Label>WhatsApp *</Label><Input value={f.whatsapp} onChange={e => setF({ ...f, whatsapp: e.target.value })} placeholder="+254…" /></div>
        </div>
        <div><Label>Amenities (comma separated)</Label><Input value={f.amenities} onChange={e => setF({ ...f, amenities: e.target.value })} placeholder="WiFi, Water, Security" /></div>

        <Button onClick={submit} disabled={busy} className="w-full bg-gradient-primary">{busy ? "…" : "Submit for approval"}</Button>
      </div>
    </DialogContent>
  );
};

export default LandlordDashboard;
