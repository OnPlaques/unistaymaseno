import { useState } from "react";
import { Navigate } from "react-router-dom";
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
      <Card className="w-full max-w-sm space-y-5 p-6 shadow-card">
        <div className="text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary"><ShieldCheck className="h-6 w-6" /></div>
          <h1 className="text-2xl font-extrabold">UniStay Admin</h1>
          <p className="text-sm text-muted-foreground">Sign in to manage the platform.</p>
        </div>

        {signedInNotAdmin ? (
          <div className="space-y-3 text-center">
            <p className="text-sm text-muted-foreground">{user?.email} does not have admin access.</p>
            <Button variant="outline" className="w-full" onClick={signOut}>Sign out and use another account</Button>
          </div>
        ) : (
          <>
            <form onSubmit={signIn} className="space-y-3">
              <div><Label htmlFor="admin-email">Email</Label><Input id="admin-email" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required /></div>
              <div><Label htmlFor="admin-password">Password</Label><Input id="admin-password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required /></div>
              <Button type="submit" className="w-full bg-gradient-primary" disabled={busy || loading}>{busy ? "…" : "Sign in"}</Button>
            </form>
            <div className="flex items-center gap-3 text-xs text-muted-foreground"><span className="h-px flex-1 bg-border" />or<span className="h-px flex-1 bg-border" /></div>
            <Button variant="outline" className="w-full" onClick={google} disabled={busy}>Continue with Google</Button>
          </>
        )}
      </Card>
    </div>
  );
};

export default AdminLogin;
