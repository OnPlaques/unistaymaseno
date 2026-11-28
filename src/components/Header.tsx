import { useState, type ReactNode } from "react";
import { Link, useLocation } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Home, Users, LayoutDashboard, LogOut, Building2, Heart, Menu, X, Search, Building } from "lucide-react";
import { NotificationsBell } from "@/components/NotificationsBell";

export const Header = () => {
  const { user, role, signOut } = useAuth();
  const loc = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const dashPath = role === "admin" ? "/admin" : role === "landlord" ? "/landlord" : "/student";
  const navLink = (path: string, label: string, icon?: ReactNode) => (
    <Link
      to={path}
      onClick={() => setMobileOpen(false)}
      className={`inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${loc.pathname === path ? "bg-primary/10 text-primary" : "text-slate-600 hover:bg-slate-100 hover:text-slate-950"}`}
    >
      {icon}{label}
    </Link>
  );

  return (
    <header className="sticky top-0 z-50 border-b border-slate-200/80 bg-white/95 backdrop-blur-md">
      <div className="container flex h-[72px] items-center justify-between gap-4">
        <Link to="/" className="flex shrink-0 items-center gap-2.5" aria-label="UniStay home">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500 text-white shadow-sm"><Building2 className="h-6 w-6" /></span>
          <span className="leading-none"><span className="block text-[23px] font-extrabold tracking-tight text-slate-900">Uni<span className="text-amber-500">Stay</span></span><span className="mt-1 block text-[9px] font-semibold tracking-[.16em] text-slate-500">LIVE · STUDY · THRIVE</span></span>
        </Link>

        <nav className="hidden items-center gap-1 lg:flex" aria-label="Main navigation">
          {navLink("/", "Home", <Home className="h-4 w-4" />)}
          {navLink("/#accommodation", "Find Houses", <Search className="h-4 w-4" />)}
          {(!user || role === "student") && navLink("/roommates", "Roommates", <Users className="h-4 w-4" />)}
          {navLink("/#how-it-works", "How It Works")}
          {navLink("/auth?mode=signup&role=landlord", "For Landlords", <Building className="h-4 w-4" />)}
          {user && role === "student" && navLink("/student/favorites", "Favorites", <Heart className="h-4 w-4" />)}
          {user && navLink(dashPath, "Dashboard", <LayoutDashboard className="h-4 w-4" />)}
        </nav>

        <div className="hidden items-center gap-2 md:flex">
          {user && <NotificationsBell />}
          {user ? (
            <Button variant="outline" size="sm" onClick={signOut} className="rounded-full px-5"><LogOut className="mr-2 h-4 w-4" />Sign out</Button>
          ) : (
            <><Button asChild variant="outline" size="sm" className="rounded-full border-slate-300 px-5"><Link to="/auth">Sign In</Link></Button><Button asChild size="sm" className="rounded-full bg-amber-500 px-5 text-white hover:bg-amber-600"><Link to="/auth?mode=signup">Create Account</Link></Button></>
          )}
        </div>

        <div className="flex items-center gap-2 md:hidden">
          {user && <NotificationsBell />}
          <Button variant="ghost" size="icon" aria-label={mobileOpen ? "Close menu" : "Open menu"} onClick={() => setMobileOpen((v) => !v)}>{mobileOpen ? <X /> : <Menu />}</Button>
        </div>
      </div>
      {mobileOpen && (
        <div className="border-t bg-white px-4 py-3 shadow-lg md:hidden">
          <nav className="container flex flex-col gap-1" aria-label="Mobile navigation">
            {navLink("/", "Home", <Home className="h-4 w-4" />)}
            {navLink("/#accommodation", "Find Houses", <Search className="h-4 w-4" />)}
            {(!user || role === "student") && navLink("/roommates", "Roommates", <Users className="h-4 w-4" />)}
            {navLink("/#how-it-works", "How It Works")}
            {navLink("/auth?mode=signup&role=landlord", "For Landlords", <Building className="h-4 w-4" />)}
            {user ? <Button variant="outline" onClick={() => { setMobileOpen(false); signOut(); }} className="mt-2 w-full"><LogOut className="mr-2 h-4 w-4" />Sign out</Button> : <div className="mt-2 grid grid-cols-2 gap-2"><Button asChild variant="outline"><Link to="/auth" onClick={() => setMobileOpen(false)}>Sign In</Link></Button><Button asChild className="bg-amber-500 hover:bg-amber-600"><Link to="/auth?mode=signup" onClick={() => setMobileOpen(false)}>Create Account</Link></Button></div>}
          </nav>
        </div>
      )}
    </header>
  );
};
