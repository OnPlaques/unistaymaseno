import { useEffect, useState } from "react";
import { uploadWebVariant, ORIGINAL_CACHE_CONTROL } from "@/lib/photoVariants";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { X, Upload, Loader2 } from "lucide-react";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { toast } from "sonner";
import { CAMPUSES, type Campus } from "@/lib/unistay";
import type { Database } from "@/integrations/supabase/types";
import { HostelPhoto } from "@/components/HostelPhoto";
import { Checkbox } from "@/components/ui/checkbox";
import { AMENITY_OPTIONS } from "@/lib/amenities";

type Hostel = Database["public"]["Tables"]["hostels"]["Row"];

export const ROOM_TYPES: { value: string; label: string }[] = [
  { value: "single_room", label: "Single Room" },
  { value: "bedsitter", label: "Bedsitter" },
  { value: "one_bedroom", label: "One Bedroom" },
  { value: "two_bedroom", label: "Two Bedroom" },
];

export const roomTypeLabel = (v?: string | null) =>
  ROOM_TYPES.find((r) => r.value === v)?.label ?? "—";

interface Props {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  hostel?: Hostel | null;
  onSaved: () => void;
  /** Landlord accounts the admin can link this house to (admin panel only). */
  landlords?: { id: string; name: string; phone: string | null }[];
}

export const AdminHostelForm = ({ open, onOpenChange, hostel, onSaved, landlords }: Props) => {
  const { user } = useAuth();
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  const [title, setTitle] = useState("");
  const [landlordName, setLandlordName] = useState("");
  const [campus, setCampus] = useState<Campus>("main");
  const [roomType, setRoomType] = useState<string>("single_room");
  const [availableRooms, setAvailableRooms] = useState<number>(1);
  const [peoplePerRoom, setPeoplePerRoom] = useState<number>(1);
  const [rent, setRent] = useState<number>(0);
  const [deposit, setDeposit] = useState<number>(0);
  const [billingPeriod, setBillingPeriod] = useState<"monthly" | "semester">("monthly");
  const [location, setLocation] = useState("");
  const [latitude, setLatitude] = useState<string>("");
  const [longitude, setLongitude] = useState<string>("");
  const [whatsapp, setWhatsapp] = useState("");
  const [description, setDescription] = useState("");
  const [services, setServices] = useState<string[]>([]);
  const [photos, setPhotos] = useState<string[]>([]);
  const [ownerId, setOwnerId] = useState<string>("none");
  const [bookingMode, setBookingMode] = useState<"direct" | "contact_only">("direct");

  useEffect(() => {
    if (!open) return;
    if (hostel) {
      setTitle(hostel.title ?? "");
      setLandlordName((hostel as any).landlord_name ?? "");
      setCampus((hostel.campus as Campus) ?? "main");
      setRoomType((hostel as any).room_type ?? "single_room");
      setAvailableRooms((hostel as any).available_rooms ?? 1);
      setPeoplePerRoom((hostel as any).people_per_room ?? 1);
      setRent(Number(hostel.rent) || 0);
      setDeposit(Number(hostel.deposit) || 0);
      setBillingPeriod(((hostel as any).billing_period as "monthly" | "semester") ?? "monthly");
      setLocation(hostel.location_text ?? "");
      setLatitude(hostel.latitude != null ? String(hostel.latitude) : "");
      setLongitude(hostel.longitude != null ? String(hostel.longitude) : "");
      setWhatsapp(hostel.whatsapp ?? "");
      setDescription(hostel.description ?? "");
      setServices(((hostel as any).services ?? []) as string[]);
      setPhotos(hostel.photos ?? []);
      setBookingMode(((hostel as any).booking_mode as "direct" | "contact_only") ?? "direct");
      setOwnerId(landlords?.some((l) => l.id === hostel.landlord_id) ? hostel.landlord_id : "none");
    } else {
      setOwnerId("none");
      setTitle(""); setLandlordName(""); setCampus("main"); setRoomType("single_room");
      setAvailableRooms(1); setPeoplePerRoom(1); setRent(0); setDeposit(0);
      setBillingPeriod("monthly");
      setLocation(""); setLatitude(""); setLongitude(""); setWhatsapp("");
      setDescription(""); setServices([]); setPhotos([]); setBookingMode("direct");
    }
  }, [open, hostel]);

  const handleUpload = async (files: FileList | null) => {
    if (!files || files.length === 0 || !user) return;
    setUploading(true);
    try {
      const uploaded: string[] = [];
      for (const file of Array.from(files)) {
        const path = `${user.id}/${Date.now()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
        const { error } = await supabase.storage.from("hostel-photos").upload(path, file, {
          cacheControl: ORIGINAL_CACHE_CONTROL, upsert: false,
        });
        if (error) { toast.error(error.message); continue; }
        await uploadWebVariant("hostel-photos", path, file);
        const { data } = supabase.storage.from("hostel-photos").getPublicUrl(path);
        uploaded.push(data.publicUrl);
      }
      setPhotos((p) => [...p, ...uploaded]);
      if (uploaded.length) toast.success(`${uploaded.length} photo(s) uploaded`);
    } finally {
      setUploading(false);
    }
  };

  const removePhoto = (i: number) => setPhotos((p) => p.filter((_, idx) => idx !== i));

  const save = async () => {
    if (!user) return;
    if (!title.trim()) { toast.error("Title required"); return; }
    if (rent <= 0) { toast.error("Rent must be greater than 0"); return; }
    if (availableRooms < 0 || peoplePerRoom < 1) { toast.error("Check rooms/occupancy"); return; }

    setSaving(true);
    const lat = latitude.trim() === "" ? null : parseFloat(latitude);
    const lng = longitude.trim() === "" ? null : parseFloat(longitude);
    if ((lat !== null && Number.isNaN(lat)) || (lng !== null && Number.isNaN(lng))) {
      toast.error("Latitude and longitude must be numbers"); setSaving(false); return;
    }
    const payload: any = {
      title: title.trim(),
      landlord_name: landlordName.trim() || null,
      campus,
      room_type: roomType,
      available_rooms: availableRooms,
      people_per_room: peoplePerRoom,
      rent, deposit,
      billing_period: billingPeriod,
      location_text: location.trim() || null,
      latitude: lat,
      longitude: lng,
      whatsapp: whatsapp.trim() || null,
      description: description.trim() || null,
      services,
      photos,
      booking_mode: bookingMode,
    };
    const owner = ownerId !== "none" ? ownerId : user.id;

    let error;
    if (hostel) {
      // Link / unlink only when the owner actually changed.
      const current = landlords?.some((l) => l.id === hostel.landlord_id) ? hostel.landlord_id : "none";
      if (landlords && ownerId !== current) payload.landlord_id = owner;
      ({ error } = await supabase.from("hostels").update(payload).eq("id", hostel.id));
    } else {
      // Admin-created listing: use admin as landlord, auto-approve.
      payload.landlord_id = owner;
      payload.approval_status = "approved";
      payload.verified = true;
      ({ error } = await supabase.from("hostels").insert(payload));
    }
    setSaving(false);
    if (error) { toast.error(error.message); return; }
    toast.success(hostel ? "Hostel updated" : "Hostel created");
    onOpenChange(false);
    onSaved();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] max-w-3xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{hostel ? "Edit hostel" : "Add hostel"}</DialogTitle>
        </DialogHeader>

        <div className="grid gap-4 md:grid-cols-2">
          <div className="md:col-span-2">
            <Label>Title</Label>
            <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Sunrise Hostel" />
          </div>

          {landlords && (
            <div className="md:col-span-2 rounded-xl border bg-muted/40 p-3">
              <Label>Link to a landlord account</Label>
              <Select value={ownerId} onValueChange={(v) => {
                setOwnerId(v);
                const l = landlords.find((x) => x.id === v);
                if (l) { if (!landlordName.trim()) setLandlordName(l.name); if (!whatsapp.trim() && l.phone) setWhatsapp(l.phone); }
              }}>
                <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Not linked (stays under admin)</SelectItem>
                  {landlords.map((l) => <SelectItem key={l.id} value={l.id}>{l.name}{l.phone ? ` · ${l.phone}` : ""}</SelectItem>)}
                </SelectContent>
              </Select>
              <p className="mt-1 text-xs text-muted-foreground">Linked houses show in that landlord's dashboard, and they can edit and manage them.</p>
            </div>
          )}

          <div className="md:col-span-2">
            <Label>Landlord name</Label>
            <Input value={landlordName} onChange={(e) => setLandlordName(e.target.value)} placeholder="Full name of the landlord who owns this house" />
          </div>

          <div>
            <Label>Campus</Label>
            <Select value={campus} onValueChange={(v) => setCampus(v as Campus)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {CAMPUSES.map((c) => <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>

          <div>
            <Label>Room type</Label>
            <Select value={roomType} onValueChange={setRoomType}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {ROOM_TYPES.map((r) => <SelectItem key={r.value} value={r.value}>{r.label}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>

          <div>
            <Label>Available rooms</Label>
            <Input type="number" min={0} value={availableRooms}
              onChange={(e) => setAvailableRooms(parseInt(e.target.value) || 0)}
              onFocus={(e) => e.target.select()} />
          </div>

          <div>
            <Label>People per room</Label>
            <Input type="number" min={1} value={peoplePerRoom}
              onChange={(e) => setPeoplePerRoom(parseInt(e.target.value) || 1)}
              onFocus={(e) => e.target.select()} />
          </div>

          <div>
            <Label>Rent (KES)</Label>
            <Input type="number" min={0} value={rent}
              onChange={(e) => setRent(parseFloat(e.target.value) || 0)}
              onFocus={(e) => e.target.select()} />
          </div>

          <div>
            <Label>Deposit (KES)</Label>
            <Input type="number" min={0} value={deposit}
              onChange={(e) => setDeposit(parseFloat(e.target.value) || 0)}
              onFocus={(e) => e.target.select()} />
          </div>

          <div className="md:col-span-2">
            <Label>Billing period <span className="text-destructive">*</span></Label>
            <RadioGroup
              value={billingPeriod}
              onValueChange={(v) => setBillingPeriod(v as "monthly" | "semester")}
              className="mt-1.5 grid grid-cols-2 gap-2"
            >
              <label className={`flex cursor-pointer items-center gap-2 rounded-lg border-2 p-3 transition-colors ${billingPeriod === "monthly" ? "border-primary bg-secondary" : "border-border"}`}>
                <RadioGroupItem value="monthly" id="admin-billing-monthly" />
                <span className="font-medium">Monthly</span>
              </label>
              <label className={`flex cursor-pointer items-center gap-2 rounded-lg border-2 p-3 transition-colors ${billingPeriod === "semester" ? "border-primary bg-secondary" : "border-border"}`}>
                <RadioGroupItem value="semester" id="admin-billing-semester" />
                <span className="font-medium">Per Semester</span>
              </label>
            </RadioGroup>
          </div>

          <div className="md:col-span-2">
            <Label>Location</Label>
            <Input value={location} onChange={(e) => setLocation(e.target.value)} placeholder="Any address, town or landmark — no distance restriction" />
          </div>

          <div>
            <Label>Latitude (optional)</Label>
            <Input value={latitude} onChange={(e) => setLatitude(e.target.value)} placeholder="-0.0067" />
          </div>

          <div>
            <Label>Longitude (optional)</Label>
            <Input value={longitude} onChange={(e) => setLongitude(e.target.value)} placeholder="34.5985" />
          </div>

          <div className="md:col-span-2">
            <Label>WhatsApp (with country code, digits only)</Label>
            <Input value={whatsapp} onChange={(e) => setWhatsapp(e.target.value)} placeholder="2547XXXXXXXX" />
          </div>

          <div className="md:col-span-2">
            <Label>Booking mode <span className="text-destructive">*</span></Label>
            <RadioGroup
              value={bookingMode}
              onValueChange={(v) => setBookingMode(v as "direct" | "contact_only")}
              className="mt-1.5 grid gap-2 sm:grid-cols-2"
            >
              <label className={`flex cursor-pointer items-start gap-2 rounded-lg border-2 p-3 transition-colors ${bookingMode === "direct" ? "border-primary bg-secondary" : "border-border"}`}>
                <RadioGroupItem value="direct" id="booking-direct" className="mt-0.5" />
                <span>
                  <span className="block font-medium">Students book directly on the platform</span>
                  <span className="block text-xs text-muted-foreground">Reservation flow plus contact button</span>
                </span>
              </label>
              <label className={`flex cursor-pointer items-start gap-2 rounded-lg border-2 p-3 transition-colors ${bookingMode === "contact_only" ? "border-primary bg-secondary" : "border-border"}`}>
                <RadioGroupItem value="contact_only" id="booking-contact-only" className="mt-0.5" />
                <span>
                  <span className="block font-medium">Students only see a Contact button</span>
                  <span className="block text-xs text-muted-foreground">No in-app booking for this listing</span>
                </span>
              </label>
            </RadioGroup>
          </div>



          <div className="md:col-span-2">
            <Label>Amenities</Label>
            <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
              {AMENITY_OPTIONS.map((a) => {
                const checked = services.includes(a);
                return (
                  <label key={a} className="flex cursor-pointer items-center gap-2 rounded-md border p-2 text-sm hover:bg-muted/50">
                    <Checkbox
                      checked={checked}
                      onCheckedChange={(v) =>
                        setServices((prev) => v ? [...prev, a] : prev.filter((x) => x !== a))
                      }
                    />
                    <span>{a}</span>
                  </label>
                );
              })}
            </div>
          </div>

          <div className="md:col-span-2">
            <Label>Description</Label>
            <Textarea rows={5} value={description} onChange={(e) => setDescription(e.target.value)}
              placeholder="House description — room details, rules, features…" />
          </div>

          <div className="md:col-span-2">
            <Label>Photos</Label>
            <div className="mt-2 grid grid-cols-3 gap-2 md:grid-cols-4">
              {photos.map((p, i) => (
                <div key={i} className="group relative overflow-hidden rounded-lg border">
                  <HostelPhoto src={p} alt="" className="h-24 w-full object-cover" />
                  <button
                    onClick={() => removePhoto(i)}
                    className="absolute right-1 top-1 rounded-full bg-destructive p-1 text-destructive-foreground opacity-0 transition-opacity group-hover:opacity-100"
                    aria-label="Remove photo"
                  ><X className="h-3 w-3" /></button>
                </div>
              ))}
              <label className="flex h-24 cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed text-xs text-muted-foreground hover:bg-muted/50">
                {uploading ? <Loader2 className="h-5 w-5 animate-spin" /> : <><Upload className="mb-1 h-5 w-5" />Upload</>}
                <input type="file" accept="image/*" multiple className="hidden"
                  onChange={(e) => handleUpload(e.target.files)} />
              </label>
            </div>
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={save} disabled={saving}>
            {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {hostel ? "Save changes" : "Create hostel"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};
