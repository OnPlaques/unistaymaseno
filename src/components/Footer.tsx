import { Mail, Phone, Instagram, MessageCircle, MapPin, Building2, ArrowUpRight } from "lucide-react";
import { Link } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";

const EMAIL = "unistaymaseno@gmail.com";
const PHONE_DISPLAY = "+254 107 774 680";
const PHONE_TEL = "+254107774680";
const WHATSAPP_URL = "https://wa.me/254107774680";
// Instagram is switched off for now. Set to true (and keep the link below) to show it again.
const SHOW_INSTAGRAM = false;
const INSTAGRAM_URL = "https://www.instagram.com/unistaymaseno_";

export const Footer = () => {
  const { user, role } = useAuth();
  const dash = role === "admin" ? "/admin/dashboard" : role === "landlord" ? "/landlord/dashboard" : "/student/dashboard";
  return (
  <footer className="bg-slate-950 text-white">
    <div className="mx-auto grid max-w-7xl gap-10 px-4 py-12 max-md:grid-cols-2 max-md:gap-x-6 max-md:gap-y-7 max-md:py-8 sm:px-6 md:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1.2fr] lg:py-14">
      <div className="max-md:col-span-2">
        <Link to="/" className="inline-flex items-center gap-2.5" aria-label="UniStay home">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500 text-white"><Building2 className="h-6 w-6" /></span>
          <span><span className="block text-2xl font-extrabold tracking-tight">Uni<span className="text-amber-400">Stay</span></span><span className="block text-[9px] font-semibold tracking-[.17em] text-slate-400">LIVE · STUDY · THRIVE</span></span>
        </Link>
        <p className="mt-4 max-w-xs text-sm leading-6 text-slate-400 md:mt-5">A simpler way for Maseno University students to discover accommodation and plan their next move.</p>
        <div className="mt-5 flex items-center gap-2">
          {SHOW_INSTAGRAM && <a href={INSTAGRAM_URL} target="_blank" rel="noopener noreferrer" aria-label="UniStay on Instagram" className="flex h-9 w-9 items-center justify-center [@media(pointer:coarse)]:h-11 [@media(pointer:coarse)]:w-11 rounded-full border border-white/15 text-slate-300 transition hover:border-amber-400 hover:text-amber-400"><Instagram className="h-4 w-4" /></a>}
          <a href={WHATSAPP_URL} target="_blank" rel="noopener noreferrer" aria-label="Contact UniStay on WhatsApp" className="flex h-9 w-9 items-center justify-center [@media(pointer:coarse)]:h-11 [@media(pointer:coarse)]:w-11 rounded-full border border-white/15 text-slate-300 transition hover:border-amber-400 hover:text-amber-400"><MessageCircle className="h-4 w-4" /></a>
        </div>
      </div>
      <div>
        <h3 className="text-sm font-semibold">Explore</h3>
        <ul className="mt-4 space-y-3 max-md:mt-2 max-md:space-y-0 text-sm text-slate-400">
          <li><Link className="inline-flex [@media(pointer:coarse)]:min-h-11 [@media(pointer:coarse)]:items-center transition hover:text-white" to="/">Home</Link></li>
          <li><Link className="inline-flex [@media(pointer:coarse)]:min-h-11 [@media(pointer:coarse)]:items-center transition hover:text-white" to="/houses">Find Houses</Link></li>
          <li><Link className="inline-flex [@media(pointer:coarse)]:min-h-11 [@media(pointer:coarse)]:items-center transition hover:text-white" to="/roommates">Roommates</Link></li>
          <li><Link className="inline-flex [@media(pointer:coarse)]:min-h-11 [@media(pointer:coarse)]:items-center transition hover:text-white" to="/#how-it-works">How It Works</Link></li>
        </ul>
      </div>
      <div>
        <h3 className="text-sm font-semibold">For the community</h3>
        <ul className="mt-4 space-y-3 max-md:mt-2 max-md:space-y-0 text-sm text-slate-400">
          {user ? (
            <li><Link className="inline-flex [@media(pointer:coarse)]:min-h-11 [@media(pointer:coarse)]:items-center transition hover:text-white" to={dash}>My Dashboard</Link></li>
          ) : (
            <>
              <li><Link className="inline-flex [@media(pointer:coarse)]:min-h-11 [@media(pointer:coarse)]:items-center transition hover:text-white" to="/for-landlords">For Landlords</Link></li>
              <li><Link className="inline-flex [@media(pointer:coarse)]:min-h-11 [@media(pointer:coarse)]:items-center transition hover:text-white" to="/auth">Sign In</Link></li>
            </>
          )}
          <li><a className="inline-flex [@media(pointer:coarse)]:min-h-11 [@media(pointer:coarse)]:items-center transition hover:text-white" href={`mailto:${EMAIL}`}>Contact Us</a></li>
        </ul>
      </div>
      <div className="max-md:col-span-2 max-md:border-t max-md:border-white/10 max-md:pt-6">
        <h3 className="text-sm font-semibold">Get in touch</h3>
        <ul className="mt-4 space-y-4 max-md:mt-2 max-md:space-y-0 text-sm text-slate-400">
          <li className="flex items-center gap-3"><MapPin className="h-4 w-4 shrink-0 text-amber-400" />Maseno, Kenya</li>
          <li><a href={`tel:${PHONE_TEL}`} className="flex min-h-6 items-center gap-3 transition hover:text-white [@media(pointer:coarse)]:min-h-11"><Phone className="h-4 w-4 shrink-0 text-amber-400" />{PHONE_DISPLAY}</a></li>
          <li><a href={`mailto:${EMAIL}`} className="flex min-h-6 items-center gap-3 transition hover:text-white [@media(pointer:coarse)]:min-h-11"><Mail className="h-4 w-4 shrink-0 text-amber-400" />{EMAIL}</a></li>
          <li><a href={WHATSAPP_URL} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-semibold [@media(pointer:coarse)]:min-h-11 text-amber-400 transition hover:text-amber-300">Chat with us <ArrowUpRight className="h-4 w-4" /></a></li>
        </ul>
      </div>
    </div>
    <div className="border-t border-white/10">
      <div className="mx-auto flex max-w-7xl flex-col gap-2 px-4 py-5 text-xs text-slate-500 sm:px-6 md:flex-row md:items-center md:justify-between"><span>© {new Date().getFullYear()} UniStay. All rights reserved.</span><span className="flex flex-wrap gap-x-4 gap-y-1"><Link className="underline-offset-2 hover:text-white hover:underline" to="/privacy">Privacy</Link><Link className="underline-offset-2 hover:text-white hover:underline" to="/terms">Terms</Link><span>Student life, made easier.</span></span></div>
    </div>
  </footer>
  );
};

export default Footer;
