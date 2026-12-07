import { useState } from "react";
import { ShieldCheck, ShieldAlert, Clock } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

interface Props {
  verified: boolean;
  status: string | null; // pending | approved | rejected | null
  adminNote: string | null;
  flagged: boolean;
  hasId: boolean;
  onChanged: () => void;
}

/** Landlord-facing verification status with a "Request verification" action. */
export const LandlordVerificationCard = ({ verified, status, adminNote, flagged, hasId, onChanged }: Props) => {
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  const request = async () => {
    setBusy(true);
    const { error } = await (supabase as any).rpc("request_landlord_verification", { _note: note.trim() || null });
    setBusy(false);
    if (error) { toast.error(error.message); return; }
    toast.success("Request sent. An admin will review it.");
    setNote("");
    onChanged();
  };

  if (verified) {
    return (
      <Card className="flex items-start gap-3 border-success/40 bg-success/5 p-4">
        <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-success" />
        <div className="text-sm">
          <div className="font-semibold">You are verified</div>
          <p className="text-muted-foreground">Students see a verified badge on your listings.</p>
        </div>
      </Card>
    );
  }

  if (status === "pending") {
    return (
      <Card className="flex items-start gap-3 border-primary/30 bg-secondary/40 p-4">
        <Clock className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
        <div className="text-sm">
          <div className="font-semibold">Verification request sent</div>
          <p className="text-muted-foreground">An admin is reviewing your details. You can keep managing your listings meanwhile.</p>
        </div>
      </Card>
    );
  }

  return (
    <Card className="space-y-3 border-warning/50 bg-warning/5 p-4">
      <div className="flex items-start gap-3">
        <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-warning" />
        <div className="text-sm">
          <div className="font-semibold">{status === "rejected" ? "Not verified yet" : "Get verified"}</div>
          {status === "rejected" && !flagged && (
            <p className="text-muted-foreground">
              An admin reviewed your request and could not verify you yet{adminNote ? <>: <span className="font-medium text-foreground">{adminNote}</span></> : "."} You can send a new request after fixing this.
            </p>
          )}
          {flagged && <p className="text-muted-foreground">Your account needs a manual review. Please contact UniStay on WhatsApp.</p>}
          {status !== "rejected" && !flagged && (
            <p className="text-muted-foreground">Verified landlords get a badge that students trust. An admin checks the ID you submitted.</p>
          )}
          {!hasId && !flagged && <p className="mt-1 text-xs text-muted-foreground">No ID on file. Add a short note below, such as how an admin can reach you to confirm who you are.</p>}
        </div>
      </div>
      {!flagged && (
        <>
          <Textarea value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} rows={2} placeholder="Optional note for the admin" />
          <Button onClick={request} disabled={busy} className="w-full sm:w-auto">{busy ? "Sending…" : status === "rejected" ? "Request verification again" : "Request verification"}</Button>
        </>
      )}
    </Card>
  );
};
