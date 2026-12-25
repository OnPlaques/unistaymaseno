import { useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ArrowLeft, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { resolveSource } from "@/components/HostelPhoto";
import { makeWebBlob, webPathFor, cardPathFor, isWebVariant, WEB_WIDTH, CARD_WIDTH, ORIGINAL_CACHE_CONTROL } from "@/lib/photoVariants";

// One-click admin tool: make the fast web and small card copies for photos that do not have them yet.
const AdminOptimizePhotos = () => {
  const [busy, setBusy] = useState(false);
  const [log, setLog] = useState<string[]>([]);
  const [progress, setProgress] = useState({ done: 0, total: 0 });
  const add = (m: string) => setLog((l) => [...l.slice(-40), m]);

  const run = async () => {
    setBusy(true); setLog([]); setProgress({ done: 0, total: 0 });
    try {
      const { data: hs, error } = await supabase.from("hostels").select("photos");
      if (error) { toast.error(error.message); return; }
      const items = new Map<string, { bucket: "hostel-photos" | "hostel-media"; path: string }>();
      for (const h of hs ?? []) for (const p of h.photos ?? []) {
        try { const r = resolveSource(p); if (!isWebVariant(r.path)) items.set(`${r.bucket}/${r.path}`, r); } catch { /* skip */ }
      }
      // Which copies already exist? List each folder once.
      const have = new Set<string>();
      const folders = new Set(Array.from(items.values()).map((r) => `${r.bucket}|${r.path.split("/").slice(0, -1).join("/")}`));
      for (const f of folders) {
        const [bucket, dir] = f.split("|");
        const { data } = await supabase.storage.from(bucket).list(dir, { limit: 1000 });
        for (const o of data ?? []) have.add(`${bucket}/${dir ? dir + "/" : ""}${o.name}`);
      }
      const todo = Array.from(items.values()).filter((r) => !have.has(`${r.bucket}/${webPathFor(r.path)}`) || !have.has(`${r.bucket}/${cardPathFor(r.path)}`));
      setProgress({ done: 0, total: todo.length });
      add(`${items.size} photos found, ${todo.length} need fast copies.`);
      let n = 0, made = 0;
      for (const r of todo) {
        n += 1;
        try {
          const { data: blob, error: dErr } = await supabase.storage.from(r.bucket).download(r.path);
          if (dErr || !blob) { add(`Skipped (cannot read): ${r.path.split("/").pop()}`); continue; }
          const needWeb = !have.has(`${r.bucket}/${webPathFor(r.path)}`);
          const needCard = !have.has(`${r.bucket}/${cardPathFor(r.path)}`);
          if (needWeb) {
            const w = await makeWebBlob(blob, WEB_WIDTH);
            if (w) { const { error: e } = await supabase.storage.from(r.bucket).upload(webPathFor(r.path), w, { contentType: "image/webp", cacheControl: ORIGINAL_CACHE_CONTROL, upsert: true }); if (e) add(`Web copy failed: ${e.message}`); else made += 1; }
          }
          if (needCard) {
            const c = await makeWebBlob(blob, CARD_WIDTH, 0.72);
            if (c) { const { error: e } = await supabase.storage.from(r.bucket).upload(cardPathFor(r.path), c, { contentType: "image/webp", cacheControl: ORIGINAL_CACHE_CONTROL, upsert: true }); if (e) add(`Card copy failed: ${e.message}`); else made += 1; }
          }
        } catch (e: any) { add(`Failed: ${e?.message ?? e}`); }
        setProgress({ done: n, total: todo.length });
      }
      add(`Finished. ${made} fast copies created.`);
      toast.success("Photos optimised");
    } finally { setBusy(false); }
  };

  return (
    <div className="mx-auto max-w-2xl space-y-4 p-4">
      <Link to="/admin/dashboard" className="inline-flex items-center gap-1 text-sm text-primary"><ArrowLeft className="h-4 w-4" />Back to admin</Link>
      <h1 className="text-2xl font-bold">Speed up house photos</h1>
      <p className="text-sm text-muted-foreground">Creates small, fast copies of every house photo that does not have one yet, so cards load quickly even on a weak connection. Your original photos are never changed. Safe to run again anytime.</p>
      <Button onClick={run} disabled={busy} className="w-full bg-gradient-primary">
        {busy ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Working… {progress.done}/{progress.total}</> : "Start"}
      </Button>
      {log.length > 0 && <Card className="space-y-1 p-3 text-xs text-muted-foreground">{log.map((l, i) => <div key={i}>{l}</div>)}</Card>}
    </div>
  );
};

export default AdminOptimizePhotos;
