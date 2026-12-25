import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Loader2, ArrowLeft, FolderOpen } from "lucide-react";
import { toast } from "sonner";
import { OLDER_LISTINGS } from "@/data/olderListings";
import { uploadWebVariant, ORIGINAL_CACHE_CONTROL } from "@/lib/photoVariants";

// One-off admin tool: bring the older listings (and their photos) into UniStay.
const folderNumber = (path: string) => {
  for (const part of path.split("/")) { const m = part.match(/^(\d{1,2})-/); if (m) return Number(m[1]); }
  return null;
};

const AdminImportOlder = () => {
  const { user } = useAuth();
  const [photosByRow, setPhotosByRow] = useState<Record<number, File[]>>({});
  const [picked, setPicked] = useState<Set<number>>(() => new Set(OLDER_LISTINGS.filter((l) => l.n !== 16).map((l) => l.n)));
  const [whatsapp, setWhatsapp] = useState("");
  const [publish, setPublish] = useState(false);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<Record<number, string>>({});

  const onFolder = (files: FileList | null) => {
    const map: Record<number, File[]> = {};
    for (const f of Array.from(files ?? [])) {
      if (!/\.(jpe?g|png|webp)$/i.test(f.name)) continue;
      const n = folderNumber((f as any).webkitRelativePath || f.name);
      if (n) (map[n] ||= []).push(f);
    }
    for (const n in map) map[n].sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
    setPhotosByRow(map);
    toast.success(`${Object.values(map).reduce((s, a) => s + a.length, 0)} photos found for ${Object.keys(map).length} houses`);
  };

  const total = useMemo(() => OLDER_LISTINGS.filter((l) => picked.has(l.n) && !done[l.n]).length, [picked, done]);

  const run = async () => {
    if (!user) return;
    setBusy(true);
    try {
      for (const l of OLDER_LISTINGS) {
        if (!picked.has(l.n) || done[l.n]) continue;
        setDone((d) => ({ ...d, [l.n]: "Uploading photos…" }));
        const urls: string[] = [];
        let i = 0;
        for (const file of photosByRow[l.n] ?? []) {
          i += 1;
          const path = `${user.id}/${Date.now()}-${l.n}-${i}-${file.name.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
          const { error } = await supabase.storage.from("hostel-photos").upload(path, file, { cacheControl: ORIGINAL_CACHE_CONTROL, upsert: false });
          if (error) { toast.error(`${l.title}: ${error.message}`); continue; }
          await uploadWebVariant("hostel-photos", path, file);
          urls.push(supabase.storage.from("hostel-photos").getPublicUrl(path).data.publicUrl);
        }
        const payload: any = {
          title: l.title, description: l.description, campus: l.campus, location_text: l.location,
          rent: l.rent, deposit: l.deposit, billing_period: l.billing, room_type: l.roomType,
          available_rooms: l.rooms, people_per_room: l.people, services: l.services, photos: urls,
          landlord_name: l.landlord, whatsapp: whatsapp.trim() || null, booking_mode: "direct",
          landlord_id: user.id, approval_status: publish ? "approved" : "pending", verified: publish,
        };
        const { error } = await supabase.from("hostels").insert(payload);
        setDone((d) => ({ ...d, [l.n]: error ? `Failed: ${error.message}` : `Added (${urls.length} photos)` }));
      }
      toast.success("Import finished");
    } finally { setBusy(false); }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-4 p-4">
      <Link to="/admin/dashboard" className="inline-flex items-center gap-1 text-sm text-primary"><ArrowLeft className="h-4 w-4" />Back to admin</Link>
      <h1 className="text-2xl font-bold">Import older listings</h1>
      <p className="text-sm text-muted-foreground">Unzip the photos file, choose the unzipped folder below, tick the houses and press Import. Photos are matched by folder number (01, 02…). Houses are added under your admin account, then you can link each one to a landlord from the admin hostel form.</p>

      <Card className="space-y-3 p-4">
        <label className="flex cursor-pointer items-center gap-2 text-sm font-semibold">
          <FolderOpen className="h-4 w-4" />1. Choose the unzipped photos folder
          <input type="file" multiple className="hidden" onChange={(e) => onFolder(e.target.files)} {...({ webkitdirectory: "", directory: "" } as any)} />
          <span className="rounded-md border px-3 py-1.5 text-xs">Choose folder</span>
        </label>
        <div>
          <div className="mb-1 text-sm font-semibold">2. WhatsApp number for houses without one (optional)</div>
          <Input value={whatsapp} onChange={(e) => setWhatsapp(e.target.value)} placeholder="e.g. 0712345678" inputMode="tel" />
          <p className="mt-1 text-xs text-muted-foreground">The old list has no landlord phone numbers. You can add each landlord's number later by editing the house.</p>
        </div>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={publish} onChange={(e) => setPublish(e.target.checked)} className="h-4 w-4" />
          Publish immediately (otherwise they are saved as pending and hidden from students)
        </label>
      </Card>

      <Card className="divide-y">
        {OLDER_LISTINGS.map((l) => (
          <label key={l.n} className="flex cursor-pointer items-start gap-3 p-3 text-sm">
            <input type="checkbox" className="mt-1 h-4 w-4" checked={picked.has(l.n)} disabled={busy || !!done[l.n]}
              onChange={(e) => setPicked((s) => { const n = new Set(s); e.target.checked ? n.add(l.n) : n.delete(l.n); return n; })} />
            <div className="min-w-0 flex-1">
              <div className="font-semibold">{l.n}. {l.title} <span className="font-normal text-muted-foreground">· {l.campus}{l.location ? ` · ${l.location}` : ""}</span></div>
              <div className="text-xs text-muted-foreground">KSh {l.rent.toLocaleString()} / {l.billing} · {photosByRow[l.n]?.length ?? 0} photos{done[l.n] ? ` · ${done[l.n]}` : ""}</div>
            </div>
          </label>
        ))}
      </Card>

      <Button onClick={run} disabled={busy || !total || Object.keys(photosByRow).length === 0} className="w-full bg-gradient-primary">
        {busy ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Importing…</> : `Import ${total} houses`}
      </Button>
    </div>
  );
};

export default AdminImportOlder;
