import { Navigate } from "react-router-dom";
import { useAuth, Role } from "@/contexts/AuthContext";

export const RequireAuth = ({ children, role }: { children: JSX.Element; role?: Role }) => {
  const { user, role: userRole, loading } = useAuth();
  if (loading) return <div className="flex min-h-screen items-center justify-center text-muted-foreground">Loading…</div>;
  if (!user) return <Navigate to="/auth" replace />;
  if (role && userRole !== role) return <Navigate to="/" replace />;
  return children;
};
