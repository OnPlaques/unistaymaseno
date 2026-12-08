import { useCallback, useEffect, useState } from "react";
import { Download, DatabaseBackup, RefreshCw } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

interface Item { name: string; size: number; when: Date }

const parseWhen = (name: string): Date => {
  const m = name.match(/backup-(\d{4})(\d{2})(\d{2})-(\d{2})(\d{2})/);
  return m ? new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5])) : new Date(0);
};
const kb = (n: number) => (n > 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);

/** Admin-only list of saved backups, with a download button and a "Back up now" button. */
export const AdminBackups = () => {
  const [items, setItems] = useState<Item[] | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const { data, error } = await supabase.storage.from("backups").list("", { limit: 100, sortBy: { column: "name", order: "desc" } });
    if (error) { toast.error("Could not load backups"); setItems([]); return; }
    setItems((data ?? []).filter(f => f.name.startsWith("backup-")).map(f => ({
      name: f.name, size: Number((f.metadata as any)?.size ?? 0), when: parseWhen(f.name),
    })));
  }, []);
  useEffect(() => { load(); }, [load]);

  const backupNow = async () => {
    setBusy(true);
    try {
      const { data: s } = await supabase.auth.getSession();
      const res = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/backup`, {
        method: "POST",
        headers: { Authorization: `Bearer ${s.session?.access_token ?? ""}`, apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY },
      });
      const j = await res.json().catch(() => ({}));
      if (!res.ok || !j.ok) throw new Error(j.error || "Backup failed");
      toast.success("Backup saved");
      await load();
    } catch (e: any) { toast.error(e?.message || "Backup failed"); }
    setBusy(false);
  };

  const download = async (name: string) => {
    const { data, error } = await supabase.storage.from("backups").createSignedUrl(name, 120, { download: name });
    if (error || !data?.signedUrl) { toast.error("Could not create the download link"); return; }
    window.location.href = data.signedUrl;
  };

  const newest = items?.[0]?.when;
  const stale = !!items && (!newest || Date.now() - newest.getTime() > 8 * 86400000);

  return (
    <div className="space-y-4">
      <Card className="flex flex-wrap items-center justify-between gap-3 p-4">
        <div className="flex items-start gap-3">
          <DatabaseBackup className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
          <div className="text-sm">
            <div className="font-semibold">Weekly backup</div>
            <p className="text-muted-foreground">A copy of users, listings, reservations and reviews is saved every Sunday morning. The latest 12 are kept. Photos and ID images are not in these files.</p>
            <p className="mt-1 text-muted-foreground">Download one to your own computer every month, so a copy exists outside UniStay's database.</p>
          </div>
        </div>
        <div className="flex gap-2">
          <Button size="sm" variant="outline" onClick={load}><RefreshCw className="mr-1 h-4 w-4" />Refresh</Button>
          <Button size="sm" onClick={backupNow} disabled={busy}>{busy ? "Backing up…" : "Back up now"}</Button>
        </div>
      </Card>

      {stale && <Card className="border-warning bg-warning/10 p-4 text-sm">The newest backup is more than a week old (or there is none). Tap Back up now.</Card>}

      <Card className="divide-y">
        {items === null && <div className="space-y-2 p-4"><Skeleton className="h-8" /><Skeleton className="h-8" /></div>}
        {items?.length === 0 && <p className="p-6 text-center text-sm text-muted-foreground">No backups yet.</p>}
        {items?.map(i => (
          <div key={i.name} className="flex items-center justify-between gap-3 p-3 text-sm">
            <div>
              <div className="font-medium">{i.when.toLocaleString([], { dateStyle: "medium", timeStyle: "short" })}</div>
              <div className="text-xs text-muted-foreground">{i.name} · {kb(i.size)}</div>
            </div>
            <Button size="sm" variant="outline" onClick={() => download(i.name)}><Download className="mr-1 h-4 w-4" />Download</Button>
          </div>
        ))}
      </Card>
    </div>
  );
};
