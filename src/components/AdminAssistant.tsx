import { useCallback, useEffect, useMemo, useState } from "react";
import { Plus, Trash2, ThumbsDown, ThumbsUp, MapPin, SearchX } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";

type Area = { id: string; campus_code: string; canonical_location: string; aliases: string[]; source_note: string | null; approved: boolean };
type Ev = { campus_code: string | null; room_type: string | null; max_budget: number | null; location_query: string | null; result_count: number; created_at: string };
type Fb = { id: number; rating: string; reason: string | null; question: string | null; answer: string | null; created_at: string };

const CAMPUS: Record<string, string> = { main: "Maseno Main Campus", kisumu: "Kisumu City Campus", yala: "Odera Akang’o Campus" };
const db = supabase as any;

// Only verified, admin-approved areas are used by the assistant. Student messages never become knowledge by themselves.
export const AdminAssistant = () => {
  const [areas, setAreas] = useState<Area[]>([]);
  const [events, setEvents] = useState<Ev[]>([]);
  const [feedback, setFeedback] = useState<Fb[]>([]);
  const [name, setName] = useState("");
  const [campus, setCampus] = useState("main");
  const [aliases, setAliases] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const since = new Date(Date.now() - 30 * 86400_000).toISOString();
    const [a, e, f] = await Promise.all([
      db.from("assistant_location_aliases").select("*").order("canonical_location"),
      db.from("assistant_search_events").select("campus_code,room_type,max_budget,location_query,result_count,created_at").gte("created_at", since).order("created_at", { ascending: false }).limit(1000),
      db.from("assistant_feedback").select("*").order("created_at", { ascending: false }).limit(100),
    ]);
    setAreas((a.data as Area[]) ?? []); setEvents((e.data as Ev[]) ?? []); setFeedback((f.data as Fb[]) ?? []);
  }, []);
  useEffect(() => { load(); }, [load]);

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setBusy(true);
    const { error } = await db.from("assistant_location_aliases").insert({
      campus_code: campus, canonical_location: name.trim(),
      aliases: aliases.split(",").map((x) => x.trim()).filter(Boolean),
      source_note: note.trim() || "Added by admin", approved: true,
    });
    setBusy(false);
    if (error) { toast.error(error.code === "23505" ? "That area already exists for this campus." : error.message); return; }
    toast.success("Area saved. The assistant uses it within 5 minutes.");
    setName(""); setAliases(""); setNote(""); load();
  };
  const toggle = async (a: Area) => {
    const { error } = await db.from("assistant_location_aliases").update({ approved: !a.approved }).eq("id", a.id);
    if (error) toast.error(error.message); else load();
  };
  const remove = async (a: Area) => {
    if (!confirm(`Remove "${a.canonical_location}"?`)) return;
    const { error } = await db.from("assistant_location_aliases").delete().eq("id", a.id);
    if (error) toast.error(error.message); else load();
  };

  // Searches that found nothing, grouped, so you can see what students look for that you do not have yet.
  const misses = useMemo(() => {
    const known = new Set(areas.flatMap((a) => a.aliases));
    const m = new Map<string, { label: string; count: number; unknownPlace: boolean; place?: string }>();
    for (const ev of events.filter((x) => x.result_count === 0)) {
      const place = ev.location_query?.trim() || "";
      const key = [ev.campus_code ?? "any", place.toLowerCase(), ev.room_type ?? "", ev.max_budget ?? ""].join("|");
      const label = [place || null, ev.campus_code ? CAMPUS[ev.campus_code] : null, ev.room_type?.replace("_", " "), ev.max_budget ? `under KSh ${ev.max_budget.toLocaleString("en-KE")}` : null].filter(Boolean).join(" · ") || "Any house";
      const cur = m.get(key) ?? { label, count: 0, unknownPlace: !!place && !known.has(place.toLowerCase()), place: place || undefined };
      cur.count++; m.set(key, cur);
    }
    return [...m.values()].sort((a, b) => b.count - a.count).slice(0, 12);
  }, [events, areas]);

  const helpful = feedback.filter((f) => f.rating === "helpful").length;
  const notHelpful = feedback.filter((f) => f.rating === "not_helpful");
  const searches = events.length;

  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-3">
        {[["Searches (30 days)", searches], ["Found nothing", events.filter((e) => e.result_count === 0).length], ["Helpful / not helpful", `${helpful} / ${notHelpful.length}`]].map(([l, v]) => (
          <Card key={String(l)} className="p-4"><p className="text-xs font-semibold text-slate-500">{l}</p><p className="mt-1 text-2xl font-extrabold text-slate-900">{v}</p></Card>
        ))}
      </div>

      <Card className="p-4 sm:p-5">
        <div className="mb-3 flex items-center gap-2"><MapPin className="h-4 w-4 text-amber-600" /><h2 className="font-bold">Verified areas</h2></div>
        <p className="mb-4 text-sm text-slate-500">Only areas you add here are treated as real by the assistant. Add each local spelling or nickname as an alias, separated by commas. An alias can belong to only one area.</p>
        <form onSubmit={add} className="mb-5 grid gap-2 sm:grid-cols-[1fr_1fr_1.4fr_auto] sm:items-end">
          <div><label className="text-xs font-semibold text-slate-600">Area name</label><Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Lela" required /></div>
          <div><label className="text-xs font-semibold text-slate-600">Campus</label>
            <select value={campus} onChange={(e) => setCampus(e.target.value)} className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm">
              {Object.entries(CAMPUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select></div>
          <div><label className="text-xs font-semibold text-slate-600">Other spellings (optional)</label><Input value={aliases} onChange={(e) => setAliases(e.target.value)} placeholder="e.g. leela, lela estate" /></div>
          <Button type="submit" disabled={busy} className="h-10"><Plus className="mr-1 h-4 w-4" />Add</Button>
          <div className="sm:col-span-4"><Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="How you know this is right (optional), e.g. confirmed with landlord" /></div>
        </form>
        <div className="divide-y rounded-lg border">
          {areas.length === 0 && <p className="p-4 text-sm text-slate-500">No areas yet.</p>}
          {areas.map((a) => (
            <div key={a.id} className="flex flex-wrap items-center gap-3 p-3">
              <div className="min-w-0 flex-1">
                <p className="font-semibold">{a.canonical_location} <span className="font-normal text-slate-500">· {CAMPUS[a.campus_code]}</span></p>
                <p className="truncate text-xs text-slate-500">Also matches: {a.aliases.join(", ")}{a.source_note ? ` · ${a.source_note}` : ""}</p>
              </div>
              <Badge variant={a.approved ? "default" : "secondary"} className="cursor-pointer" onClick={() => toggle(a)}>{a.approved ? "In use" : "Paused"}</Badge>
              <Button size="sm" variant="ghost" onClick={() => remove(a)} aria-label={`Remove ${a.canonical_location}`}><Trash2 className="h-4 w-4 text-red-600" /></Button>
            </div>
          ))}
        </div>
      </Card>

      <Card className="p-4 sm:p-5">
        <div className="mb-3 flex items-center gap-2"><SearchX className="h-4 w-4 text-amber-600" /><h2 className="font-bold">Searches that found nothing</h2></div>
        {misses.length === 0 ? <p className="text-sm text-slate-500">None in the last 30 days.</p> : (
          <div className="divide-y rounded-lg border">
            {misses.map((m) => (
              <div key={m.label} className="flex flex-wrap items-center gap-3 p-3 text-sm">
                <span className="min-w-0 flex-1">{m.label}</span>
                {m.unknownPlace && <Badge variant="secondary">Not a verified area</Badge>}
                {m.unknownPlace && m.place && <Button size="sm" variant="outline" onClick={() => { setName(m.place!.replace(/\b\w/g, (c) => c.toUpperCase())); window.scrollTo({ top: 0, behavior: "smooth" }); }}>Add as area</Button>}
                <span className="font-bold">{m.count}×</span>
              </div>
            ))}
          </div>
        )}
        <p className="mt-3 text-xs text-slate-500">Only add a place as an area after you have checked it is real and which campus it belongs to.</p>
      </Card>

      <Card className="p-4 sm:p-5">
        <div className="mb-3 flex items-center gap-2"><ThumbsDown className="h-4 w-4 text-amber-600" /><h2 className="font-bold">Answers marked not helpful</h2></div>
        {notHelpful.length === 0 ? <p className="text-sm text-slate-500">Nothing yet. <ThumbsUp className="inline h-3.5 w-3.5" /> {helpful} marked helpful.</p> : (
          <div className="space-y-3">
            {notHelpful.slice(0, 20).map((f) => (
              <div key={f.id} className="rounded-lg border p-3 text-sm">
                <p className="text-xs text-slate-500">{new Date(f.created_at).toLocaleString()}{f.reason ? ` · ${f.reason}` : ""}</p>
                <p className="mt-1"><span className="font-semibold">Asked:</span> {f.question || "—"}</p>
                <p className="mt-1 text-slate-600"><span className="font-semibold text-slate-800">Answer:</span> {f.answer || "—"}</p>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
};
