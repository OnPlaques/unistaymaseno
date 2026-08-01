import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Building2, LogOut, Plus, Pencil } from "lucide-react";
import { campusLabel, formatKES } from "@/lib/unistay";
import { AdminHostelForm } from "@/components/AdminHostelForm";
import type { Database } from "@/integrations/supabase/types";
import { toast } from "sonner";

type Hostel = Database["public"]["Tables"]["hostels"]["Row"];

const statusBadge = (s: string) => {
  const cls = s === "approved"
    ? "bg-success text-success-foreground"
    : s === "pending"
    ? "bg-warning text-warning-foreground"
    : "bg-destructive text-destructive-foreground";
  return <Badge className={`capitalize ${cls}`}>{s}</Badge>;
};

const AgentDashboard = () => {
  const { user, signOut } = useAuth();
  const [hostels, setHostels] = useState<Hostel[]>([]);
  const [loading, setLoading] = useState(true);
  const [formOpen, setFormOpen] = useState(false);
  const [formTarget, setFormTarget] = useState<Hostel | null>(null);

  const load = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    const { data, error } = await supabase
      .from("hostels")
      .select("*")
      .eq("landlord_id", user.id)
      .order("created_at", { ascending: false });
    if (error) toast.error(error.message);
    setHostels(data ?? []);
    setLoading(false);
  }, [user]);

  useEffect(() => { load(); }, [load]);

  const openForm = (h: Hostel | null) => { setFormTarget(h); setFormOpen(true); };

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-30 border-b bg-card">
        <div className="container flex items-center gap-3 py-3">
          <Building2 className="h-6 w-6 text-primary" />
          <h1 className="text-lg font-extrabold">UNISTAY Manager</h1>
          <div className="ml-auto flex items-center gap-3">
            <span className="hidden text-sm text-muted-foreground sm:block">{user?.email}</span>
            <Button variant="outline" size="sm" onClick={() => signOut()}>
              <LogOut className="mr-1 h-4 w-4" />Logout
            </Button>
          </div>
        </div>
      </header>

      <main className="container space-y-4 py-6">
        <div className="flex flex-wrap items-center gap-2">
          <div>
            <h2 className="text-xl font-bold">My hostels</h2>
            <p className="text-sm text-muted-foreground">Listings you have onboarded ({hostels.length})</p>
          </div>
          <Button className="ml-auto" onClick={() => openForm(null)}>
            <Plus className="mr-1 h-4 w-4" />Add hostel
          </Button>
        </div>

        <Card className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Title</TableHead>
                <TableHead>Landlord</TableHead>
                <TableHead>Campus</TableHead>
                <TableHead>Rent</TableHead>
                <TableHead>Booking</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {hostels.map((h) => (
                <TableRow key={h.id}>
                  <TableCell className="font-medium">{h.title}</TableCell>
                  <TableCell>{(h as any).landlord_name || "—"}</TableCell>
                  <TableCell>{campusLabel(h.campus)}</TableCell>
                  <TableCell>{formatKES(Number(h.rent))}</TableCell>
                  <TableCell className="text-xs">
                    {(h as any).booking_mode === "contact_only" ? "Contact only" : "Direct booking"}
                  </TableCell>
                  <TableCell>{statusBadge(h.approval_status)}</TableCell>
                  <TableCell>
                    <div className="flex justify-end">
                      <Button size="sm" variant="outline" onClick={() => openForm(h)}>
                        <Pencil className="mr-1 h-4 w-4" />Edit
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
              {!loading && hostels.length === 0 && (
                <TableRow>
                  <TableCell colSpan={7} className="py-8 text-center text-muted-foreground">
                    You have not added any hostels yet.
                  </TableCell>
                </TableRow>
              )}
              {loading && (
                <TableRow>
                  <TableCell colSpan={7} className="py-8 text-center text-muted-foreground">Loading…</TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </Card>
      </main>

      <AdminHostelForm
        open={formOpen}
        onOpenChange={setFormOpen}
        hostel={formTarget}
        onSaved={load}
      />
    </div>
  );
};

export default AgentDashboard;
