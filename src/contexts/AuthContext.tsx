import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, ReactNode } from "react";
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

// One role lookup per user, shared by every caller. Auth events (token refresh, tab refocus, the
// startup session check) all ask for the role; they now share a single request instead of each
// firing their own and flipping the whole app back to "Loading…".
const roleByUid = new Map<string, Promise<Role | null>>();
const getRole = (uid: string, force = false) => {
  if (force) roleByUid.delete(uid);
  let p = roleByUid.get(uid);
  if (!p) {
    p = fetchRoleFor(uid);
    roleByUid.set(uid, p);
    // Never cache "no role yet": a brand-new account's role row can arrive a moment late.
    p.then((r) => { if (r == null) roleByUid.delete(uid); }, () => roleByUid.delete(uid));
  }
  return p;
};

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [role, setRole] = useState<Role | null>(null);
  const [loading, setLoading] = useState(true);
  const loadedFor = useRef<string | null>(null);

  useEffect(() => {
    let mounted = true;
    let roleRequest = 0;

    const apply = (sess: Session | null) => {
      if (!mounted) return;
      if (!sess?.user) {
        loadedFor.current = null;
        roleByUid.clear();
        setSession(null);
        setUser(null);
        setRole(null);
        setLoading(false);
        return;
      }
      const uid = sess.user.id;
      setSession(sess);
      // Keep the same user object while the person is unchanged, so effects that depend on `user`
      // do not re-run (and refetch everything) on every token refresh or tab refocus.
      setUser((prev) => (prev?.id === uid ? prev : sess.user));
      // Same person, role already known: nothing to reload, and no "Loading…" flash.
      if (loadedFor.current === uid) return;

      setLoading(true);
      setRole(null);
      const requestId = ++roleRequest;
      // Deferred so we never await Supabase calls inside the auth callback (avoids deadlocks).
      setTimeout(() => {
        getRole(uid).then((r) => {
          if (!mounted || requestId !== roleRequest) return;
          if (r) loadedFor.current = uid;
          setRole(r);
          setLoading(false);
        });
      }, 0);
    };

    const { data: sub } = supabase.auth.onAuthStateChange((_event, sess) => apply(sess));
    supabase.auth.getSession().then(({ data: { session: sess } }) => apply(sess));

    return () => { mounted = false; sub.subscription.unsubscribe(); };
  }, []);

  const refreshRole = useCallback(async () => {
    if (user) setRole(await getRole(user.id, true));
  }, [user]);

  const signOut = useCallback(async () => {
    await supabase.auth.signOut();
    loadedFor.current = null;
    roleByUid.clear();
    setRole(null);
  }, []);

  const value = useMemo(
    () => ({ session, user, role, loading, signOut, refreshRole }),
    [session, user, role, loading, signOut, refreshRole],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
};

export const useAuth = () => useContext(Ctx);
