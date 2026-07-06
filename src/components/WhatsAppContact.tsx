import { useState } from "react";
import { Button } from "@/components/ui/button";
import { MessageCircle, Copy, Check } from "lucide-react";
import { waLink } from "@/lib/unistay";
import { toast } from "sonner";

interface Props {
  phone: string;
  message: string;
  className?: string;
  label?: string;
}

/**
 * Robust WhatsApp contact button.
 * - Primary action opens wa.me (works on web + mobile, redirects to app if installed)
 * - Always shows the phone number with a copy button as a fallback for users
 *   on networks that block api.whatsapp.com / wa.me
 */
export const WhatsAppContact = ({ phone, message, className, label = "Chat on WhatsApp" }: Props) => {
  const [copied, setCopied] = useState(false);
  const clean = phone.replace(/[^\d+]/g, "");

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(clean);
      setCopied(true);
      toast.success("Number copied");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Could not copy");
    }
  };

  return (
    <div className={`space-y-2 ${className ?? ""}`}>
      <Button
        className="w-full bg-success text-success-foreground hover:opacity-90"
        onClick={() => {
          const url = waLink(phone, message);
          const w = window.open(url, "_blank", "noopener,noreferrer");
          if (!w) { try { window.top!.location.href = url; } catch { window.location.href = url; } }
        }}
      >
        <MessageCircle className="mr-2 h-4 w-4" />{label}
      </Button>
      <div className="flex items-center justify-between rounded-lg border bg-muted/40 px-3 py-2 text-sm">
        <span className="font-mono">{clean}</span>
        <button type="button" onClick={copy} className="flex items-center gap-1 text-xs font-medium text-primary hover:underline">
          {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
      <p className="text-[11px] text-muted-foreground">
        If WhatsApp doesn't open, copy the number and message them directly from your WhatsApp app.
      </p>
    </div>
  );
};
