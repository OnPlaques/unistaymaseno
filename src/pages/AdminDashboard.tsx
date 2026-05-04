import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Header } from "@/components/Header";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { campusLabel, formatKES } from "@/lib/unistay";
import { toast } from "sonner";
import { Check, X, ShieldAlert } from "lucide-react";
import type { Database } from "@/integrations/supabase/types";
import { HostelPhoto } from "@/components/HostelPhoto";

type Hostel = Database["public"]["Tables"]["hostels"]["Row"];

const AdminDashboard = () => {
  const [pending, setPending] = useState<Hostel[]>([]);
  const [all, setAll] = useState<Hostel[]>([]);

  const load = async () => {
    const { data: p } = await supabase.from("hostels").select("*").eq("approval_status", "pending").order("created_at");
    setPending(p ?? []);
    const { data: a } = await supabase.from("hostels").select("*").order("created_at", { ascending: false });
    setAll(a ?? []);
  };
  useEffect(() => { load(); }, []);

  const decide = async (id: string, status: "approved" | "rejected") => {
    const { error } = await supabase.from("hostels").update({ approval_status: status, verified: status === "approved" }).eq("id", id);
    if (error) toast.error(error.message); else { toast.success(status); load(); }
  };

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <div className="container py-8">
        <h1 className="mb-6 text-3xl font-extrabold flex items-center gap-2"><ShieldAlert className="h-7 w-7 text-primary" />Admin</h1>
        <Tabs defaultValue="pending">
          <TabsList>
            <TabsTrigger value="pending">Pending ({pending.length})</TabsTrigger>
            <TabsTrigger value="all">All listings ({all.length})</TabsTrigger>
          </TabsList>
          <TabsContent value="pending" className="mt-4 space-y-3">
            {pending.length === 0 ? <Card className="p-8 text-center text-muted-foreground">No pending listings</Card> :
              pending.map(h => <Row key={h.id} h={h} onApprove={() => decide(h.id, "approved")} onReject={() => decide(h.id, "rejected")} />)}
          </TabsContent>
          <TabsContent value="all" className="mt-4 space-y-3">
            {all.map(h => <Row key={h.id} h={h} onApprove={() => decide(h.id, "approved")} onReject={() => decide(h.id, "rejected")} />)}
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
};

const Row = ({ h, onApprove, onReject }: { h: Hostel; onApprove: () => void; onReject: () => void }) => (
  <Card className="flex flex-col gap-4 p-4 shadow-card md:flex-row">
    <div className="h-24 w-32 flex-shrink-0 overflow-hidden rounded-xl bg-muted">
      {h.photos?.[0] && <HostelPhoto src={h.photos[0]} alt="" className="h-full w-full object-cover" />}
    </div>
    <div className="flex-1 space-y-1">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="font-bold">{h.title}</h3>
        <Badge variant={h.approval_status === "approved" ? "default" : "secondary"} className="capitalize">{h.approval_status}</Badge>
        {h.fraud_flags?.length > 0 && <Badge className="bg-destructive">⚠ {h.fraud_flags.length} flags</Badge>}
      </div>
      <p className="text-xs text-muted-foreground">{campusLabel(h.campus)} · {h.location_text}</p>
      <p className="text-sm">{formatKES(Number(h.rent))}/{h.billing_period} · Deposit: {h.deposit ? formatKES(Number(h.deposit)) : "—"}</p>
      <p className="line-clamp-2 text-xs text-muted-foreground">{h.description}</p>
    </div>
    <div className="flex gap-2 md:flex-col">
      <Button size="sm" onClick={onApprove} className="bg-success hover:bg-success/90"><Check className="mr-1 h-4 w-4" />Approve</Button>
      <Button size="sm" variant="outline" onClick={onReject}><X className="mr-1 h-4 w-4" />Reject</Button>
    </div>
  </Card>
);

export default AdminDashboard;
