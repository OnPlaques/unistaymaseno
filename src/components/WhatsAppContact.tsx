import { useState } from "react";
import { MessageCircle, Copy, Check } from "lucide-react";
import { waLink, formatKenyanPhone, displayKenyanPhone } from "@/lib/unistay";
import { toast } from "sonner";

interface Props {
  phone: string;
  message: string;
  className?: string;
  label?: string;
}

/**
 * Robust WhatsApp contact button.
 * - Renders a real <a> anchor pointing at https://wa.me/... (works on web +
 *   mobile, redirects to the WhatsApp app if installed). Never uses
 *   window.open or onClick handlers so mobile Safari/Chrome always launch.
 * - Always shows the number with a copy button as a fallback for users on
 *   networks that block wa.me.
 */
export const WhatsAppContact = ({ phone, message, className, label = "Chat on WhatsApp" }: Props) => {
  const [copied, setCopied] = useState(false);
  const pretty = displayKenyanPhone(phone);
  const raw = formatKenyanPhone(phone);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(raw);
      setCopied(true);
      toast.success("Number copied");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Could not copy");
    }
  };

  return (
    <div className={`space-y-2 ${className ?? ""}`}>
      <a
        href={waLink(phone, message)}
        target="_blank"
        rel="noopener noreferrer"
        className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-md bg-success px-4 text-sm font-medium text-success-foreground hover:opacity-90"
      >
        <MessageCircle className="h-4 w-4" />{label}
      </a>
      <div className="flex items-center justify-between rounded-lg border bg-muted/40 px-3 py-2 text-sm">
        <span className="font-mono">{pretty}</span>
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
