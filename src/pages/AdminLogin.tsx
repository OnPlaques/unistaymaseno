import { useEffect, useState } from "react";
import { Navigate } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import { ShieldCheck } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

// The one address admins use to sign in: /admin
const AdminLogin = () => {
  const { user, role, loading, signOut } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [fullName, setFullName] = useState("");
  const [reqStatus, setReqStatus] = useState<"loading" | "none" | "pending" | "approved" | "rejected">("loading");

  // A signed-in non-admin can ask for admin access; an existing admin must approve it.
  useEffect(() => {
    if (!user || role === "admin") return;
    let live = true;
    (async () => {
      const { data } = await (supabase as any).from("admin_access_requests").select("status").eq("user_id", user.id).maybeSingle();
      if (live) setReqStatus((data?.status as any) ?? "none");
    })();
    return () => { live = false; };
  }, [user, role]);

  const requestAccess = async () => {
    if (!user) return;
    setBusy(true);
    const meta: any = user.user_metadata ?? {};
    const { error } = await (supabase as any).from("admin_access_requests").insert({
      user_id: user.id,
      email: user.email,
      full_name: (meta.full_name || meta.name || fullName || "").trim() || null,
    });
    setBusy(false);
    if (error) { toast.error("Could not send the request. Please try again."); return; }
    setReqStatus("pending");
  };

  const signUp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < 8) { toast.error("Use a password of at least 8 characters."); return; }
    setBusy(true);
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: { data: { full_name: fullName.trim(), role: "student" }, emailRedirectTo: `${window.location.origin}/admin` },
    });
    setBusy(false);
    if (error) { toast.error(error.message); return; }
    if (!data.session) toast.success("Check your email to confirm your account, then come back here to request access.");
  };

  if (!loading && user && role === "admin") return <Navigate to="/admin/dashboard" replace />;

  const signIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    setBusy(false);
    if (error) toast.error("Wrong email or password.");
  };

  const google = async () => {
    setBusy(true);
    try { sessionStorage.setItem("unistay:postAuthNext", "/admin/dashboard"); } catch { /* ignore */ }
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${window.location.origin}/auth` },
    });
    if (error) { toast.error("Google sign-in failed. Please try again."); setBusy(false); }
  };

  const signedInNotAdmin = !loading && user && role !== "admin";

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-soft px-4 py-10">
      <Helmet><title>Admin sign in | UniStay</title><meta name="robots" content="noindex,nofollow" /></Helmet>
      <Card className="w-full max-w-sm space-y-5 p-6 shadow-card">
        <div className="text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary"><ShieldCheck className="h-6 w-6" /></div>
          <h1 className="text-2xl font-extrabold">UniStay Admin</h1>
          <p className="text-sm text-muted-foreground">Sign in to manage the platform.</p>
        </div>

        {signedInNotAdmin ? (
          <div className="space-y-3 text-center">
            <p className="text-sm text-muted-foreground">{user?.email} does not have admin access yet.</p>
            {reqStatus === "loading" && <p className="text-xs text-muted-foreground">Checking…</p>}
            {reqStatus === "none" && <Button className="w-full bg-gradient-primary" onClick={requestAccess} disabled={busy}>{busy ? "…" : "Request admin access"}</Button>}
            {reqStatus === "pending" && <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">Request sent. An existing admin needs to approve it. Sign in again once you hear back.</p>}
            {reqStatus === "rejected" && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">Your request was declined.</p>}
            {reqStatus === "approved" && <p className="rounded-lg bg-green-50 px-3 py-2 text-sm text-green-700">Approved. Sign out and back in to continue.</p>}
            <Button variant="outline" className="w-full" onClick={signOut}>Sign out and use another account</Button>
          </div>
        ) : (
          <>
            <form onSubmit={mode === "signin" ? signIn : signUp} className="space-y-3">
              {mode === "signup" && <div><Label htmlFor="admin-name">Full name</Label><Input id="admin-name" autoComplete="name" value={fullName} onChange={(e) => setFullName(e.target.value)} required /></div>}
              <div><Label htmlFor="admin-email">Email</Label><Input id="admin-email" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required /></div>
              <div><Label htmlFor="admin-password">Password</Label><Input id="admin-password" type="password" autoComplete={mode === "signin" ? "current-password" : "new-password"} value={password} onChange={(e) => setPassword(e.target.value)} required /></div>
              <Button type="submit" className="w-full bg-gradient-primary" disabled={busy || loading}>{busy ? "…" : mode === "signin" ? "Sign in" : "Create account"}</Button>
            </form>
            <div className="flex items-center gap-3 text-xs text-muted-foreground"><span className="h-px flex-1 bg-border" />or<span className="h-px flex-1 bg-border" /></div>
            <Button variant="outline" className="w-full" onClick={google} disabled={busy}>Continue with Google</Button>
            <p className="text-center text-xs text-muted-foreground">
              {mode === "signin" ? "New admin? " : "Already approved? "}
              <button type="button" className="font-semibold text-primary hover:underline" onClick={() => setMode(mode === "signin" ? "signup" : "signin")}>{mode === "signin" ? "Create an account" : "Sign in"}</button>
              {mode === "signup" && <span className="mt-1 block">After signing up you request access. An existing admin must approve you.</span>}
            </p>
          </>
        )}
      </Card>
    </div>
  );
};

export default AdminLogin;
