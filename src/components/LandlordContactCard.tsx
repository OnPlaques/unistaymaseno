import { useEffect, useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

type P = { full_name?: string | null; whatsapp?: string | null; phone?: string | null } | null;

export const LandlordContactCard = ({ profile, onSaved }: { profile: P; onSaved: () => void }) => {
  const [name, setName] = useState("");
  const [wa, setWa] = useState("");
  const [ph, setPh] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setName(profile?.full_name ?? "");
    setWa(profile?.whatsapp ?? profile?.phone ?? "");
    setPh(profile?.phone ?? "");
  }, [profile?.full_name, profile?.whatsapp, profile?.phone]);

  const save = async () => {
    if (wa.trim().length < 7) { toast.error("Enter a valid WhatsApp number"); return; }
    setBusy(true);
    const { error } = await (supabase as any).rpc("update_landlord_contact", { _full_name: name, _whatsapp: wa, _phone: ph });
    setBusy(false);
    if (error) { toast.error(error.message); return; }
    toast.success("Contact details saved for all your listings");
    onSaved();
  };

  return (
    <Card className="space-y-4 p-6">
      <div>
        <h2 className="font-bold">Contact details</h2>
        <p className="text-sm text-muted-foreground">Set once. Every listing you add uses these, and students call or WhatsApp you on them.</p>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="space-y-1.5"><Label htmlFor="cc-name">Your name</Label><Input id="cc-name" value={name} onChange={e => setName(e.target.value)} maxLength={100} /></div>
        <div className="space-y-1.5"><Label htmlFor="cc-wa">WhatsApp number</Label><Input id="cc-wa" type="tel" inputMode="tel" value={wa} onChange={e => setWa(e.target.value)} placeholder="+254…" maxLength={20} /></div>
        <div className="space-y-1.5"><Label htmlFor="cc-ph">Number for calls</Label><Input id="cc-ph" type="tel" inputMode="tel" value={ph} onChange={e => setPh(e.target.value)} placeholder="Same as WhatsApp" maxLength={20} /></div>
      </div>
      <Button onClick={save} disabled={busy}>{busy ? "Saving…" : "Save contact details"}</Button>
    </Card>
  );
};
