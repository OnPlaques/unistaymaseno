import { useState } from "react";
import { Check, X, ShieldQuestion } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { toast } from "sonner";

export type AdminRequest = {
  id: string;
  user_id: string;
  email: string | null;
  full_name: string | null;
  status: "pending" | "approved" | "rejected";
  created_at: string;
};

interface Props {
  requests: AdminRequest[];
  onChanged: () => void;
}

// New admin accounts only get access after an existing admin approves them here.
export const AdminAccessRequests = ({ requests, onChanged }: Props) => {
  const [busyId, setBusyId] = useState<string | null>(null);
  const pending = requests.filter((r) => r.status === "pending");
  if (pending.length === 0) return null;

  const decide = async (r: AdminRequest, approve: boolean) => {
    if (approve && !confirm(`Give ${r.full_name || r.email || "this person"} full admin access?`)) return;
    setBusyId(r.id);
    const { error } = await (supabase as any).rpc("decide_admin_request", { _request_id: r.id, _approve: approve });
    setBusyId(null);
    if (error) { toast.error(error.message); return; }
    toast.success(approve ? "Admin access granted" : "Request declined");
    onChanged();
  };

  return (
    <Card className="mb-5 overflow-hidden border-amber-300 bg-amber-50/60">
      <div className="flex items-center gap-2 border-b border-amber-200 px-4 py-3">
        <ShieldQuestion className="h-5 w-5 text-amber-600" />
        <h2 className="text-sm font-bold text-slate-900">Admin access requests</h2>
        <span className="ml-1 rounded-full bg-amber-500 px-2 py-0.5 text-[11px] font-bold text-white">{pending.length}</span>
      </div>
      <ul className="divide-y divide-amber-100">
        {pending.map((r) => (
          <li key={r.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-slate-900">{r.full_name || "No name given"}</p>
              <p className="truncate text-xs text-slate-500">{r.email} · requested {new Date(r.created_at).toLocaleDateString()}</p>
            </div>
            <div className="flex gap-2">
              <Button size="sm" className="bg-success hover:bg-success/90" disabled={busyId === r.id} onClick={() => decide(r, true)}><Check className="mr-1 h-4 w-4" />Approve</Button>
              <Button size="sm" variant="destructive" disabled={busyId === r.id} onClick={() => decide(r, false)}><X className="mr-1 h-4 w-4" />Decline</Button>
            </div>
          </li>
        ))}
      </ul>
    </Card>
  );
};
