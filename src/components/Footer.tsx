import { Mail, Phone, Instagram, MessageCircle } from "lucide-react";

const EMAIL = "unistaymaseno@gmail.com";
const PHONE_DISPLAY = "+254 107 774 680";
const PHONE_TEL = "+254107774680";
const WHATSAPP_URL = "https://wa.me/254107774680";
const INSTAGRAM_URL = "https://www.instagram.com/unistaymaseno_";

export const Footer = () => {
  return (
    <footer className="border-t bg-muted/30">
      <div className="container flex flex-col items-center gap-4 py-8 text-sm text-muted-foreground md:flex-row md:justify-between">
        <p className="text-center md:text-left">
          © {new Date().getFullYear()} UNISTAY · Built for Maseno University students
        </p>
        <nav aria-label="Contact & socials" className="flex flex-wrap items-center justify-center gap-4">
          <a href={`mailto:${EMAIL}`} className="inline-flex items-center gap-1.5 hover:text-foreground transition-colors">
            <Mail className="h-4 w-4" /> <span className="hidden sm:inline">{EMAIL}</span><span className="sm:hidden">Email</span>
          </a>
          <a href={`tel:${PHONE_TEL}`} className="inline-flex items-center gap-1.5 hover:text-foreground transition-colors">
            <Phone className="h-4 w-4" /> <span className="hidden sm:inline">{PHONE_DISPLAY}</span><span className="sm:hidden">Call</span>
          </a>
          <a href={WHATSAPP_URL} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 hover:text-foreground transition-colors">
            <MessageCircle className="h-4 w-4" /> WhatsApp
          </a>
          <a href={INSTAGRAM_URL} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 hover:text-foreground transition-colors">
            <Instagram className="h-4 w-4" /> Instagram
          </a>
        </nav>
      </div>
    </footer>
  );
};

export default Footer;
