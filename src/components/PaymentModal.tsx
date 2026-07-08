import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import { Copy, Smartphone, CheckCircle2 } from "lucide-react";
import { MPESA_TILL_NUMBER, isValidTransactionCode } from "@/lib/payments";
import { toast } from "sonner";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  amount: number;
  description?: string;
  /** async handler; must throw on failure. Return activates success screen. */
  onSubmit: (transactionCode: string) => Promise<void>;
}

/**
 * Reusable manual M-Pesa payment collector. Shows till, amount, and takes an
 * M-Pesa transaction code. Delegates the actual submission (Supabase RPC) to
 * the caller so it stays reusable across student premium & listing fees.
 */
export const PaymentModal = ({ open, onOpenChange, title, amount, description, onSubmit }: Props) => {
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  const reset = () => { setCode(""); setBusy(false); setDone(false); };

  const submit = async () => {
    const normalized = code.trim().toUpperCase();
    if (!isValidTransactionCode(normalized)) {
      toast.error("Enter a valid M-Pesa transaction code (e.g. QBC7X9K2PL).");
      return;
    }
    setBusy(true);
    try {
      await onSubmit(normalized);
      setDone(true);
    } catch (e: any) {
      toast.error(e?.message ?? "Could not submit payment. Try again.");
    } finally {
      setBusy(false);
    }
  };

  const copyTill = async () => {
    try {
      await navigator.clipboard.writeText(MPESA_TILL_NUMBER);
      toast.success("Till number copied");
    } catch { /* ignore */ }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => { onOpenChange(o); if (!o) setTimeout(reset, 200); }}
    >
      <DialogContent className="max-w-md">
        {done ? (
          <div className="space-y-3 py-4 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-success/15 text-success">
              <CheckCircle2 className="h-8 w-8" />
            </div>
            <h2 className="text-lg font-bold">Payment submitted</h2>
            <p className="text-sm text-muted-foreground">
              Your account will be activated within 1 hour after verification.
              You will get a notification once approved.
            </p>
            <Button onClick={() => onOpenChange(false)} className="w-full">Done</Button>
          </div>
        ) : (
          <>
            <DialogHeader>
              <DialogTitle>{title}</DialogTitle>
              {description && <DialogDescription>{description}</DialogDescription>}
            </DialogHeader>

            <Card className="space-y-3 border-primary/20 bg-primary/5 p-4">
              <div className="flex items-center gap-2 text-sm font-semibold">
                <Smartphone className="h-4 w-4 text-primary" />
                Pay via M-Pesa Buy Goods (Lipa Na M-Pesa)
              </div>
              <ol className="ml-4 list-decimal space-y-1 text-sm text-muted-foreground">
                <li>Open M-Pesa → Lipa Na M-Pesa → Buy Goods</li>
                <li>
                  Enter Till Number{" "}
                  <button onClick={copyTill} className="inline-flex items-center gap-1 rounded bg-background px-1.5 py-0.5 font-mono text-sm font-bold text-foreground hover:bg-muted">
                    {MPESA_TILL_NUMBER} <Copy className="h-3 w-3" />
                  </button>
                </li>
                <li>Enter amount <span className="font-bold text-foreground">KES {amount.toLocaleString()}</span> and complete</li>
                <li>Copy the M-Pesa reference code from the SMS and paste below</li>
              </ol>
            </Card>

            <div className="space-y-2">
              <Label htmlFor="mpesa-code">M-Pesa transaction code</Label>
              <Input
                id="mpesa-code"
                autoComplete="off"
                autoCapitalize="characters"
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                placeholder="e.g. QBC7X9K2PL"
                maxLength={15}
                className="font-mono uppercase tracking-wider"
              />
              <p className="text-[11px] text-muted-foreground">
                Enter the exact reference from your M-Pesa confirmation SMS.
              </p>
            </div>

            <Button
              onClick={submit}
              disabled={busy || !code.trim()}
              className="w-full bg-gradient-primary"
            >
              {busy ? "Submitting…" : "Submit Payment"}
            </Button>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
};
