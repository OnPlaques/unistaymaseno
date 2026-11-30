import { memo, useEffect, useState, type ReactNode } from "react";
import { Link, useLocation } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Home, Users, LayoutDashboard, LogOut, Building2, Heart, Menu, X, Search, Building } from "lucide-react";
import { NotificationsBell } from "@/components/NotificationsBell";
import { prefetchRoute } from "@/lib/routes";

type NavProps = { path: string; label: string; icon?: ReactNode; active: boolean; onNavigate?: () => void };

// Warm the page's code as soon as a finger or pointer shows intent, so the tap feels instant.
const NavLink = memo(({ path, label, icon, active, onNavigate }: NavProps) => (
  <Link
    to={path}
    onClick={onNavigate}
    onMouseEnter={() => prefetchRoute(path)}
    onFocus={() => prefetchRoute(path)}
    onTouchStart={() => prefetchRoute(path)}
    className={`inline-flex items-center gap-2 rounded-lg px-3 py-2 [@media(pointer:coarse)]:min-h-11 text-sm font-medium transition-colors ${active ? "bg-primary/10 text-primary" : "text-slate-600 hover:bg-slate-100 hover:text-slate-950"}`}
  >
    {icon}{label}
  </Link>
));
NavLink.displayName = "NavLink";

const Header = () => {
  const { user, role, loading, signOut } = useAuth();
  const { pathname } = useLocation();
  // Local state: opening the menu re-renders only the header, never the page below it.
  const [mobileOpen, setMobileOpen] = useState(false);
  // Landlords/admins already have an account, so never ask them to sign up again.
  const isStaff = !!user && (role === "landlord" || role === "admin");
  const dashPath = role === "admin" ? "/admin" : role === "landlord" ? "/landlord" : "/student";

  useEffect(() => { setMobileOpen(false); }, [pathname]);

  const link = (path: string, label: string, icon?: ReactNode, onNavigate?: () => void) => (
    <NavLink path={path} label={label} icon={icon} active={pathname === path} onNavigate={onNavigate} />
  );
  const close = () => setMobileOpen(false);

  return (
    <header className="sticky top-0 z-50 border-b border-slate-200/80 bg-white/95 backdrop-blur-md">
      <div className="container flex h-[72px] items-center justify-between gap-4">
        <Link to="/" onMouseEnter={() => prefetchRoute("/")} className="flex shrink-0 items-center gap-2.5 [@media(pointer:coarse)]:min-h-11" aria-label="UniStay home">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500 text-white shadow-sm"><Building2 className="h-6 w-6" /></span>
          <span className="leading-none"><span className="block text-[23px] font-extrabold tracking-tight text-slate-900">Uni<span className="text-amber-500">Stay</span></span><span className="mt-1 block text-[9px] font-semibold tracking-[.16em] text-slate-500">LIVE · STUDY · THRIVE</span></span>
        </Link>

        {/* Links that depend on who you are fade in once auth is known, so the bar never reshuffles. */}
        <nav className={`hidden items-center gap-1 transition-opacity duration-200 lg:flex lg:[&_a]:px-2 lg:[&_svg]:hidden xl:[&_a]:px-3 xl:[&_svg]:block ${loading ? "opacity-0" : "opacity-100"}`} aria-label="Main navigation">
          {link("/", "Home", <Home className="h-4 w-4" />)}
          {link("/#accommodation", "Find Houses", <Search className="h-4 w-4" />)}
          {(!user || role === "student") && link("/roommates", "Roommates", <Users className="h-4 w-4" />)}
          {link("/#how-it-works", "How It Works")}
          {!isStaff && link("/auth?mode=signup&role=landlord", "For Landlords", <Building className="h-4 w-4" />)}
          {user && role === "student" && link("/student/favorites", "Favorites", <Heart className="h-4 w-4" />)}
          {user && link(dashPath, "Dashboard", <LayoutDashboard className="h-4 w-4" />)}
        </nav>

        <div className="flex items-center gap-2">
          {user && <NotificationsBell />}
          <div className="hidden items-center gap-2 md:flex">
            {loading ? (
              <Skeleton className="h-9 w-[190px] rounded-full" aria-hidden />
            ) : user ? (
              <Button variant="outline" size="sm" onClick={signOut} className="rounded-full px-5"><LogOut className="mr-2 h-4 w-4" />Sign out</Button>
            ) : (
              <><Button asChild variant="outline" size="sm" className="rounded-full border-slate-300 px-5"><Link to="/auth" onMouseEnter={() => prefetchRoute("/auth")} onTouchStart={() => prefetchRoute("/auth")}>Sign In</Link></Button><Button asChild size="sm" className="rounded-full bg-amber-500 px-5 text-white hover:bg-amber-600"><Link to="/auth?mode=signup" onMouseEnter={() => prefetchRoute("/auth")} onTouchStart={() => prefetchRoute("/auth")}>Create Account</Link></Button></>
            )}
          </div>
          <Button className="md:hidden" variant="ghost" size="icon" aria-expanded={mobileOpen} aria-controls="mobile-menu" aria-label={mobileOpen ? "Close menu" : "Open menu"} onClick={() => setMobileOpen((v) => !v)}>{mobileOpen ? <X /> : <Menu />}</Button>
        </div>
      </div>

      {/* Always mounted; fades and slides with transform + opacity only, and overlays the page instead of pushing it down. */}
      <div
        id="mobile-menu"
        aria-hidden={!mobileOpen}
        className={`absolute inset-x-0 top-full origin-top border-b bg-white px-4 py-3 shadow-lg transition-[opacity,transform,visibility] duration-200 ease-out md:hidden ${mobileOpen ? "visible translate-y-0 opacity-100" : "pointer-events-none invisible -translate-y-2 opacity-0"}`}
      >
        <nav className="container flex flex-col gap-1" aria-label="Mobile navigation">
          {link("/", "Home", <Home className="h-4 w-4" />, close)}
          {link("/#accommodation", "Find Houses", <Search className="h-4 w-4" />, close)}
          {(!user || role === "student") && link("/roommates", "Roommates", <Users className="h-4 w-4" />, close)}
          {link("/#how-it-works", "How It Works", undefined, close)}
          {!isStaff && link("/auth?mode=signup&role=landlord", "For Landlords", <Building className="h-4 w-4" />, close)}
          {user && role === "student" && link("/student/favorites", "Favorites", <Heart className="h-4 w-4" />, close)}
          {user && link(dashPath, "Dashboard", <LayoutDashboard className="h-4 w-4" />, close)}
          {user ? <Button variant="outline" onClick={() => { close(); signOut(); }} className="mt-2 w-full"><LogOut className="mr-2 h-4 w-4" />Sign out</Button> : <div className="mt-2 grid grid-cols-2 gap-2"><Button asChild variant="outline"><Link to="/auth" onClick={close}>Sign In</Link></Button><Button asChild className="bg-amber-500 hover:bg-amber-600"><Link to="/auth?mode=signup" onClick={close}>Create Account</Link></Button></div>}
        </nav>
      </div>
    </header>
  );
};

export { Header };
