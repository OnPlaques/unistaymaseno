import { Navigate, useLocation } from "react-router-dom";
import { useAuth, Role } from "@/contexts/AuthContext";
import { DelayedFallback } from "@/components/DelayedFallback";

// Routes that students may visit but landlords/admins must not.
const STUDENT_ONLY_PREFIXES = ["/roommates", "/student"];
// Routes only landlords may visit.
const LANDLORD_ONLY_PREFIXES = ["/landlord"];
// Routes only admins may visit.
const ADMIN_ONLY_PREFIXES = ["/admin"];
// Routes only agents may visit.
const AGENT_ONLY_PREFIXES = ["/agent"];

const matches = (path: string, prefixes: string[]) =>
  prefixes.some(p => path === p || path.startsWith(p + "/"));

export const RequireAuth = ({ children, role }: { children: JSX.Element; role?: Role }) => {
  const { user, role: userRole, loading } = useAuth();
  const { pathname } = useLocation();
  // Wait for auth before showing anything protected; show a skeleton only if it takes longer than ~300ms.
  if (loading) return <DelayedFallback variant={pathname.startsWith("/roommates") ? "cards" : "dashboard"} />;
  if (!user) return <Navigate to={role === "admin" ? "/admin" : "/auth"} replace />;
  if (!userRole) return <Navigate to={role === "admin" ? "/admin" : "/auth"} replace />;
  if (role && userRole !== role) {
    if (userRole === "agent") return <Navigate to="/agent" replace />;
    return <Navigate to="/" replace />;
  }

  // Cross-role route guards (defence-in-depth on top of role= prop)
  if (userRole === "landlord" && (matches(pathname, STUDENT_ONLY_PREFIXES) || matches(pathname, ADMIN_ONLY_PREFIXES) || matches(pathname, AGENT_ONLY_PREFIXES))) {
    return <Navigate to="/landlord/dashboard" replace />;
  }
  if (userRole === "admin" && (matches(pathname, STUDENT_ONLY_PREFIXES) || matches(pathname, LANDLORD_ONLY_PREFIXES) || matches(pathname, AGENT_ONLY_PREFIXES))) {
    return <Navigate to="/admin/dashboard" replace />;
  }
  if (userRole === "student" && (matches(pathname, LANDLORD_ONLY_PREFIXES) || matches(pathname, ADMIN_ONLY_PREFIXES) || matches(pathname, AGENT_ONLY_PREFIXES))) {
    return <Navigate to="/student/dashboard" replace />;
  }
  if (userRole === "agent" && (matches(pathname, STUDENT_ONLY_PREFIXES) || matches(pathname, LANDLORD_ONLY_PREFIXES) || matches(pathname, ADMIN_ONLY_PREFIXES))) {
    return <Navigate to="/agent" replace />;
  }
  return children;
};
