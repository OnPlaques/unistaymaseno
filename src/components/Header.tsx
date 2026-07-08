import { Link, useLocation } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Home, Users, LayoutDashboard, LogOut, Building2, Heart } from "lucide-react";
import { NotificationsBell } from "@/components/NotificationsBell";



export const Header = () => {
  const { user, role, signOut } = useAuth();
  const loc = useLocation();
  const dashPath = role === "admin" ? "/admin" : role === "landlord" ? "/landlord" : "/student";

  return (
    <header className="sticky top-0 z-40 w-full border-b bg-background/80 backdrop-blur-lg">
      <div className="container flex h-16 items-center justify-between gap-4">
        <Link to="/" className="flex items-center gap-2">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-primary shadow-glow">
            <Building2 className="h-5 w-5 text-primary-foreground" />
          </div>
          <span className="text-xl font-extrabold tracking-tight">UNI<span className="text-primary">STAY</span></span>
        </Link>

        <nav className="hidden items-center gap-1 md:flex">
          {/* Student-only browse links. Landlords & admins do not see student features. */}
          {(!user || role === "student") && (
            <>
              <Button asChild variant={loc.pathname === "/" ? "secondary" : "ghost"} size="sm">
                <Link to="/"><Home className="mr-1.5 h-4 w-4" />Hostels</Link>
              </Button>
              <Button asChild variant={loc.pathname.startsWith("/roommates") ? "secondary" : "ghost"} size="sm">
                <Link to="/roommates"><Users className="mr-1.5 h-4 w-4" />Roommates</Link>
              </Button>
              {user && (
                <Button asChild variant={loc.pathname.startsWith("/student/favorites") || loc.pathname === "/favorites" ? "secondary" : "ghost"} size="sm">
                  <Link to="/student/favorites"><Heart className="mr-1.5 h-4 w-4" />Favorites</Link>
                </Button>
              )}
            </>
          )}
          {user && (
            <Button asChild variant="ghost" size="sm">
              <Link to={dashPath}><LayoutDashboard className="mr-1.5 h-4 w-4" />Dashboard</Link>
            </Button>
          )}
        </nav>

        <div className="flex items-center gap-2">
          {user && <NotificationsBell />}
          {user ? (
            <Button variant="outline" size="sm" onClick={signOut}>
              <LogOut className="mr-1.5 h-4 w-4" />Sign out
            </Button>
          ) : (
            <>
              <Button asChild variant="ghost" size="sm"><Link to="/auth">Sign in</Link></Button>
              <Button asChild size="sm" className="bg-gradient-primary shadow-soft"><Link to="/auth?mode=signup">Get started</Link></Button>
            </>
          )}
        </div>
      </div>
    </header>
  );
};
