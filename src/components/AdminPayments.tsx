import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Check, X, DollarSign, Users, Home, Copy } from "lucide-react";
import { formatKES } from "@/lib/unistay";
import { toast } from "sonner";

type PaymentRow = {
  id: string;
  user_id: string;
  hostel_id: string | null;
  amount: number;
  transaction_code: string;
  type: "student_premium" | "listing_fee" | "landlord_subscription";
  status: "pending" | "approved" | "rejected";
  created_at: string;
  approved_at: string | null;
  admin_note: string | null;
};

interface Props {
  userName: (id: string) => string;
  hostelTitle: (id: string) => string;
}

/**
 * Payments tab for admins: shows revenue cards + a table of all payment
 * requests with Approve / Reject actions calling the SECURITY DEFINER RPCs.
 */
export const AdminPayments = ({ userName, hostelTitle }: Props) => {
  const [rows, setRows] = useState<PaymentRow[]>([]);
  const [premiumActive, setPremiumActive] = useState(0);
  const [listingsActive, setListingsActive] = useState(0);
  const [rejectFor, setRejectFor] = useState<PaymentRow | null>(null);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [filter, setFilter] = useState<"pending" | "approved" | "rejected" | "all">("pending");

  const load = useCallback(async () => {
    const [{ data: pays }, { count: prem }, { count: listings }] = await Promise.all([
      (supabase as any).from("payment_requests").select("*").order("created_at", { ascending: false }),
      (supabase as any).from("profiles").select("id", { count: "exact", head: true })
        .eq("subscription_tier", "premium").gt("premium_expires_at", new Date().toISOString()),
      (supabase as any).from("hostels").select("id", { count: "exact", head: true })
        .eq("listing_fee_paid", true).gt("listing_expires_at", new Date().toISOString()),
    ]);
    setRows((pays ?? []) as PaymentRow[]);
    setPremiumActive(prem ?? 0);
    setListingsActive(listings ?? 0);
  }, []);

  useEffect(() => { load(); }, [load]);

  const approve = async (row: PaymentRow) => {
    setBusy(row.id);
    const { error } = await (supabase as any).rpc("approve_payment_request", { _request_id: row.id });
    setBusy(null);
    if (error) { toast.error(error.message); return; }
    toast.success(row.type === "student_premium" ? "Premium activated" : row.type === "landlord_subscription" ? "Landlord subscription activated" : "Listing published");
    load();
  };

  const reject = async () => {
    if (!rejectFor) return;
    setBusy(rejectFor.id);
    const { error } = await (supabase as any).rpc("reject_payment_request", {
      _request_id: rejectFor.id, _reason: reason || "Transaction code could not be verified. Please resubmit the correct code.",
    });
    setBusy(null);
    if (error) { toast.error(error.message); return; }
    toast.success("Payment rejected");
    setRejectFor(null); setReason(""); load();
  };

  const revenue = useMemo(() => {
    const approved = rows.filter(r => r.status === "approved" && r.approved_at);
    const now = Date.now();
    const dayMs = 86_400_000;
    const total = approved.reduce((s, r) => s + Number(r.amount), 0);
    const today = approved.filter(r => new Date(r.approved_at!).toDateString() === new Date().toDateString())
      .reduce((s, r) => s + Number(r.amount), 0);
    const week = approved.filter(r => now - new Date(r.approved_at!).getTime() <= 7 * dayMs)
      .reduce((s, r) => s + Number(r.amount), 0);
    const month = approved.filter(r => now - new Date(r.approved_at!).getTime() <= 30 * dayMs)
      .reduce((s, r) => s + Number(r.amount), 0);
    return { total, today, week, month };
  }, [rows]);

  const filtered = filter === "all" ? rows : rows.filter(r => r.status === filter);
  const pendingCount = rows.filter(r => r.status === "pending").length;

  const copyCode = async (code: string) => {
    try { await navigator.clipboard.writeText(code); toast.success("Code copied"); } catch { /* ignore */ }
  };

  return (
    <div className="space-y-6">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        <Metric icon={<DollarSign className="h-5 w-5" />} label="Total revenue" value={formatKES(revenue.total)} tone="success" />
        <Metric icon={<DollarSign className="h-5 w-5" />} label="Today" value={formatKES(revenue.today)} />
        <Metric icon={<DollarSign className="h-5 w-5" />} label="This week" value={formatKES(revenue.week)} />
        <Metric icon={<DollarSign className="h-5 w-5" />} label="This month" value={formatKES(revenue.month)} tone="primary" />
        <Metric icon={<Users className="h-5 w-5" />} label="Active premium" value={String(premiumActive)} tone="primary" />
        <Metric icon={<Home className="h-5 w-5" />} label="Active paid listings" value={String(listingsActive)} tone="accent" />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {(["pending","approved","rejected","all"] as const).map(s => (
          <Badge key={s} onClick={() => setFilter(s)}
            className={`cursor-pointer capitalize ${filter === s ? "bg-primary" : "bg-muted text-muted-foreground hover:bg-muted/80"}`}>
            {s}{s === "pending" && pendingCount > 0 ? ` (${pendingCount})` : ""}
          </Badge>
        ))}
      </div>

      <Card className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Type</TableHead>
              <TableHead>Amount</TableHead>
              <TableHead>Transaction code</TableHead>
              <TableHead>Listing</TableHead>
              <TableHead>Submitted</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.length === 0 && (
              <TableRow><TableCell colSpan={8} className="py-8 text-center text-muted-foreground">No payment requests</TableCell></TableRow>
            )}
            {filtered.map(r => (
              <TableRow key={r.id}>
                <TableCell className="font-medium">{userName(r.user_id)}</TableCell>
                <TableCell>
                  <Badge variant="secondary" className="capitalize">
                    {r.type === "student_premium" ? "Student premium"
                      : r.type === "landlord_subscription" ? "Landlord premium"
                      : "Listing fee"}
                  </Badge>
                </TableCell>
                <TableCell className="font-bold text-primary">{formatKES(r.amount)}</TableCell>
                <TableCell>
                  <button onClick={() => copyCode(r.transaction_code)} className="inline-flex items-center gap-1 rounded bg-muted px-1.5 py-0.5 font-mono text-xs hover:bg-muted/80">
                    {r.transaction_code} <Copy className="h-3 w-3" />
                  </button>
                </TableCell>
                <TableCell className="max-w-[180px] truncate text-xs text-muted-foreground">{r.hostel_id ? hostelTitle(r.hostel_id) : "—"}</TableCell>
                <TableCell className="text-xs">{new Date(r.created_at).toLocaleString()}</TableCell>
                <TableCell><StatusPill status={r.status} /></TableCell>
                <TableCell className="text-right">
                  {r.status === "pending" && (
                    <div className="flex justify-end gap-2">
                      <Button size="sm" disabled={busy === r.id} className="bg-success hover:bg-success/90" onClick={() => approve(r)}>
                        <Check className="mr-1 h-3.5 w-3.5" />Approve
                      </Button>
                      <Button size="sm" disabled={busy === r.id} variant="destructive" onClick={() => { setRejectFor(r); setReason(""); }}>
                        <X className="mr-1 h-3.5 w-3.5" />Reject
                      </Button>
                    </div>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>

      <Dialog open={!!rejectFor} onOpenChange={(o) => !o && setRejectFor(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Reject payment</DialogTitle></DialogHeader>
          <p className="text-sm text-muted-foreground">
            Rejecting will notify the user to resubmit the correct code. Amount: {rejectFor && formatKES(rejectFor.amount)} — Code: <span className="font-mono">{rejectFor?.transaction_code}</span>
          </p>
          <Input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Reason (visible to user)…" />
          <Button variant="destructive" onClick={reject}>Reject payment</Button>
        </DialogContent>
      </Dialog>
    </div>
  );
};

const toneMap: Record<string, string> = {
  primary: "bg-primary/10 text-primary",
  accent: "bg-accent/10 text-accent",
  success: "bg-success/10 text-success",
  neutral: "bg-muted text-foreground",
};

const Metric = ({ icon, label, value, tone = "neutral" }: {
  icon: React.ReactNode; label: string; value: string; tone?: keyof typeof toneMap;
}) => (
  <Card className="flex items-center gap-3 p-4 shadow-card">
    <div className={`flex h-11 w-11 items-center justify-center rounded-xl ${toneMap[tone]}`}>{icon}</div>
    <div className="min-w-0">
      <div className="truncate text-xl font-extrabold">{value}</div>
      <div className="truncate text-xs text-muted-foreground">{label}</div>
    </div>
  </Card>
);

const StatusPill = ({ status }: { status: string }) => {
  const cls = status === "approved"
    ? "bg-success text-success-foreground"
    : status === "pending"
    ? "bg-warning text-warning-foreground"
    : "bg-destructive text-destructive-foreground";
  return <Badge className={`capitalize ${cls}`}>{status}</Badge>;
};
