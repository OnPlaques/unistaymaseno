import { Navigate, useLocation } from "react-router-dom";
import { useAuth, Role } from "@/contexts/AuthContext";

// Routes that students may visit but landlords/admins must not.
const STUDENT_ONLY_PREFIXES = ["/roommates", "/student"];
// Routes only landlords may visit.
const LANDLORD_ONLY_PREFIXES = ["/landlord"];
// Routes only admins may visit.
const ADMIN_ONLY_PREFIXES = ["/admin"];

const matches = (path: string, prefixes: string[]) =>
  prefixes.some(p => path === p || path.startsWith(p + "/"));

export const RequireAuth = ({ children, role }: { children: JSX.Element; role?: Role }) => {
  const { user, role: userRole, loading } = useAuth();
  const { pathname } = useLocation();
  if (loading) return <div className="flex min-h-screen items-center justify-center text-muted-foreground">Loading…</div>;
  if (!user) return <Navigate to="/auth" replace />;
  if (!userRole) return <Navigate to="/auth" replace />;
  if (role && userRole !== role) return <Navigate to="/" replace />;

  // Cross-role route guards (defence-in-depth on top of role= prop)
  if (userRole === "landlord" && (matches(pathname, STUDENT_ONLY_PREFIXES) || matches(pathname, ADMIN_ONLY_PREFIXES))) {
    return <Navigate to="/landlord/dashboard" replace />;
  }
  if (userRole === "admin" && (matches(pathname, STUDENT_ONLY_PREFIXES) || matches(pathname, LANDLORD_ONLY_PREFIXES))) {
    return <Navigate to="/admin/dashboard" replace />;
  }
  if (userRole === "student" && (matches(pathname, LANDLORD_ONLY_PREFIXES) || matches(pathname, ADMIN_ONLY_PREFIXES))) {
    return <Navigate to="/student/dashboard" replace />;
  }
  return children;
};
