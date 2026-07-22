import { useState } from "react";
import { Link } from "react-router-dom";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Copy, Smartphone, CheckCircle2, ArrowLeft, Home } from "lucide-react";
import { MPESA_TILL_NUMBER, STUDENT_PREMIUM_PRICE, isValidTransactionCode } from "@/lib/payments";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

/**
 * Friendly full-page paywall shown to free students who open a hostel detail
 * page. Submits an M-Pesa transaction code to `submit_student_premium_payment`.
 */
export const PremiumGate = ({ onSubmitted, guest = false }: { onSubmitted?: () => void; guest?: boolean }) => {
  if (guest) {
    const nextPath = typeof window !== "undefined" ? window.location.pathname + window.location.search : "/";
    const signUpHref = `/auth?mode=signup&next=${encodeURIComponent(nextPath)}`;
    const signInHref = `/auth?mode=signin&next=${encodeURIComponent(nextPath)}`;
    return (
      <div className="container max-w-2xl py-8">
        <Button asChild variant="ghost" size="sm" className="mb-4">
          <Link to="/"><ArrowLeft className="mr-1 h-4 w-4" />Back to listings</Link>
        </Button>
        <Card className="overflow-hidden border-0 shadow-glow">
          <div className="bg-gradient-primary p-6 text-primary-foreground">
            <h1 className="text-2xl font-extrabold sm:text-3xl">🏠 Create a free account to view full house details</h1>
            <p className="mt-2 text-sm opacity-95">
              UNISTAY connects Maseno University students with verified, safe and affordable housing near campus.
            </p>
          </div>
          <div className="space-y-5 p-6">
            <p className="text-sm text-foreground/80">
              Sign up as a student to unlock your <span className="font-bold text-primary">free preview</span> of one listing —
              including full description, exact location, rent and landlord contact.
            </p>
            <ul className="space-y-1.5 text-sm">
              {[
                "Free account — takes less than a minute",
                "One free full listing preview included",
                "Save favourites and get new-listing alerts",
                "Upgrade to UniStay+ anytime for unlimited access",
              ].map((f) => (
                <li key={f} className="flex gap-2"><span className="text-success">✅</span><span>{f}</span></li>
              ))}
            </ul>
            <div className="space-y-2">
              <Button asChild className="w-full bg-gradient-primary">
                <Link to={signUpHref}>Create free account</Link>
              </Button>
              <Button asChild variant="outline" className="w-full">
                <Link to={signInHref}>I already have an account — Sign in</Link>
              </Button>
              <Button asChild variant="ghost" className="w-full">
                <Link to="/">Maybe later — return to listings</Link>
              </Button>
            </div>
          </div>
        </Card>
      </div>
    );
  }

  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  const copyTill = async () => {
    try { await navigator.clipboard.writeText(MPESA_TILL_NUMBER); toast.success("Till number copied"); } catch {}
  };

  const submit = async () => {
    const normalized = code.trim().toUpperCase();
    if (!isValidTransactionCode(normalized)) {
      toast.error("Enter a valid M-Pesa transaction code (e.g. QBC7X9K2PL).");
      return;
    }
    setBusy(true);
    try {
      const { error } = await (supabase as any).rpc("submit_student_premium_payment", { _transaction_code: normalized });
      if (error) throw error;
      setDone(true);
      onSubmitted?.();
    } catch (e: any) {
      toast.error(e?.message ?? "Could not submit payment. Try again.");
    } finally {
      setBusy(false);
    }
  };

  if (done) {
    return (
      <div className="container max-w-xl py-10">
        <Card className="space-y-4 p-8 text-center shadow-glow">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-success/15 text-success">
            <CheckCircle2 className="h-9 w-9" />
          </div>
          <h1 className="text-2xl font-extrabold">Thank you!</h1>
          <p className="text-muted-foreground">
            Your payment is being verified. Your account will be activated within 1 hour.
            You will receive a notification once it is live.
          </p>
          <Button asChild className="w-full bg-gradient-primary">
            <Link to="/"><Home className="mr-1 h-4 w-4" />Continue browsing listings</Link>
          </Button>
        </Card>
      </div>
    );
  }

  return (
    <div className="container max-w-2xl py-8">
      <Button asChild variant="ghost" size="sm" className="mb-4">
        <Link to="/"><ArrowLeft className="mr-1 h-4 w-4" />Back to listings</Link>
      </Button>

      <Card className="overflow-hidden border-0 shadow-glow">
        <div className="bg-gradient-primary p-6 text-primary-foreground">
          <h1 className="text-2xl font-extrabold sm:text-3xl">
            🏠 You are one step away from finding your perfect home.
          </h1>
          <p className="mt-2 text-sm opacity-95">
            UNISTAY connects Maseno University students with verified, safe and affordable
            housing near campus.
          </p>
        </div>

        <div className="space-y-5 p-6">
          <p className="text-sm text-foreground/80">
            To protect our students and landlords, full house details are available to
            <span className="font-bold text-primary"> UniStay+ </span> members only.
          </p>

          <div>
            <div className="mb-2 text-sm font-bold">With UniStay+ you get:</div>
            <ul className="space-y-1.5 text-sm">
              {[
                "Full house description and exact location",
                "Rent price and deposit details",
                "Landlord phone number and WhatsApp contact",
                "Google Maps directions to the house",
                "Unlimited roommate matches",
                "Priority notifications for new listings near your campus",
              ].map((f) => (
                <li key={f} className="flex gap-2"><span className="text-success">✅</span><span>{f}</span></li>
              ))}
            </ul>
          </div>

          <div className="rounded-2xl bg-gradient-soft p-4 text-center">
            <div className="text-xs uppercase tracking-wider text-muted-foreground">All of this for only</div>
            <div className="text-3xl font-extrabold text-primary">KES {STUDENT_PREMIUM_PRICE}<span className="text-base font-semibold text-muted-foreground">/month</span></div>
          </div>

          <Card className="space-y-2 border-primary/20 bg-primary/5 p-4">
            <div className="flex items-center gap-2 text-sm font-semibold">
              <Smartphone className="h-4 w-4 text-primary" />
              Pay via M-Pesa Buy Goods (Lipa Na M-Pesa)
            </div>
            <div className="text-sm text-muted-foreground">
              Till Number:{" "}
              <button onClick={copyTill} className="inline-flex items-center gap-1 rounded bg-background px-2 py-0.5 font-mono text-base font-bold text-foreground hover:bg-muted">
                {MPESA_TILL_NUMBER} <Copy className="h-3 w-3" />
              </button>
            </div>
            <p className="text-xs text-muted-foreground">
              Enter amount <span className="font-bold text-foreground">KES {STUDENT_PREMIUM_PRICE}</span> and complete the payment.
            </p>
          </Card>

          <div className="space-y-2">
            <Label htmlFor="mpesa-code" className="text-sm font-semibold">
              Already paid? Enter your M-Pesa transaction code below to activate your account.
            </Label>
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
          </div>

          <div className="space-y-2">
            <Button onClick={submit} disabled={busy || !code.trim()} className="w-full bg-gradient-primary">
              {busy ? "Activating…" : "Activate My Account"}
            </Button>
            <Button asChild variant="ghost" className="w-full">
              <Link to="/">Maybe later — return to listings</Link>
            </Button>
          </div>
        </div>
      </Card>
    </div>
  );
};
