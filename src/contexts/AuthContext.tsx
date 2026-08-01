import { createContext, useContext, useEffect, useState, ReactNode } from "react";
import { Session, User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";

export type Role = "student" | "landlord" | "admin" | "agent";

interface AuthCtx {
  session: Session | null;
  user: User | null;
  role: Role | null;
  loading: boolean;
  signOut: () => Promise<void>;
  refreshRole: () => Promise<void>;
}

const Ctx = createContext<AuthCtx>({
  session: null, user: null, role: null, loading: true,
  signOut: async () => {}, refreshRole: async () => {},
});

const normalizeRole = (value: unknown): Role | null =>
  value === "admin" || value === "agent" || value === "landlord" || value === "student" ? value : null;

const fetchRoleFor = async (uid: string): Promise<Role | null> => {
  // SECURITY: Only trust roles from the user_roles table. Never fall back to
  // user_metadata.role — that value is user-controllable via supabase.auth.updateUser
  // and would allow trivial client-side privilege escalation.
  const { data, error } = await supabase.from("user_roles").select("role").eq("user_id", uid);
  if (error || !data || data.length === 0) return null;
  const roles = data.map((r) => normalizeRole(r.role)).filter(Boolean) as Role[];
  if (roles.length === 0) return null;
  // Priority: admin > agent > landlord > student
  if (roles.includes("admin")) return "admin";
  if (roles.includes("agent")) return "agent";
  if (roles.includes("landlord")) return "landlord";
  return "student";
};

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [role, setRole] = useState<Role | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    let roleRequest = 0;

    // Subscribe FIRST, but never await inside the callback (avoid deadlocks).
    const { data: sub } = supabase.auth.onAuthStateChange((_event, sess) => {
      if (!mounted) return;
      setSession(sess);
      setUser(sess?.user ?? null);
      if (!sess?.user) {
        setRole(null);
        setLoading(false);
        return;
      }
      // Mark loading and fetch role in a deferred microtask.
      setLoading(true);
      setRole(null);
      const requestId = ++roleRequest;
      setTimeout(() => {
        fetchRoleFor(sess.user.id).then((r) => {
          if (!mounted || requestId !== roleRequest) return;
          setRole(r);
          setLoading(false);
        });
      }, 0);
    });

    // Then check existing session.
    supabase.auth.getSession().then(async ({ data: { session: sess } }) => {
      if (!mounted) return;
      setSession(sess);
      setUser(sess?.user ?? null);
      if (!sess?.user) {
        setLoading(false);
        return;
      }
      const requestId = ++roleRequest;
      const r = await fetchRoleFor(sess.user.id);
      if (!mounted || requestId !== roleRequest) return;
      setRole(r);
      setLoading(false);
    });

    return () => { mounted = false; sub.subscription.unsubscribe(); };
  }, []);

  const refreshRole = async () => {
    if (user) setRole(await fetchRoleFor(user.id));
  };

  const signOut = async () => {
    await supabase.auth.signOut();
    setRole(null);
  };

  return (
    <Ctx.Provider value={{ session, user, role, loading, signOut, refreshRole }}>
      {children}
    </Ctx.Provider>
  );
};

export const useAuth = () => useContext(Ctx);
