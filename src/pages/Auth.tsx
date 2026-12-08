import { Helmet } from "react-helmet-async";
import { useEffect, useState } from "react";
import { useNavigate, useSearchParams, Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { z } from "zod";
import { CAMPUSES, Campus } from "@/lib/unistay";

const schema = z.object({
  email: z.string().trim().email().max(255),
  password: z.string().min(6).max(72),
  full_name: z.string().trim().min(2).max(100).optional(),
  whatsapp: z.string().trim().min(7).max(20).optional(),
});

/** Only same-site paths are allowed after sign-in. Rejects //host, /\\host, scheme tricks and control characters. */
const safeLocalPath = (p: string | null): string | null => {
  if (!p || !p.startsWith("/") || p.startsWith("//") || p.includes("\\") || /[\u0000-\u001f]/.test(p)) return null;
  try { return new URL(p, window.location.origin).origin === window.location.origin ? p : null; } catch { return null; }
};

const Auth = () => {
  const [params] = useSearchParams();
  const nav = useNavigate();
  const initialMode = params.get("mode") === "signup" ? "signup" : "signin";
  const initialRole = (params.get("role") as "student" | "landlord") || "student";

  const [tab, setTab] = useState(initialMode);
  const [role, setRole] = useState<"student" | "landlord">(initialRole);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [campus, setCampus] = useState<Campus | "">("");
  const [busy, setBusy] = useState(false);

  const nextParam = params.get("next");
  const safeNext = safeLocalPath(nextParam);

  const redirect = (r: string | null) => {
    let stashed: string | null = null;
    try { stashed = sessionStorage.getItem("unistay:postAuthNext"); } catch { /* ignore */ }
    const target = safeNext || safeLocalPath(stashed);
    try { sessionStorage.removeItem("unistay:postAuthNext"); } catch { /* ignore */ }
    if (target) { window.location.href = target; return; }
    if (r === "admin") nav("/admin/dashboard");
    else if (r === "landlord") nav("/landlord/dashboard");
    else nav("/student/dashboard");
  };

  const resolveAndRedirect = async (uid: string, fallback: "student" | "landlord" = "student") => {
    const { data: roles } = await supabase.from("user_roles").select("role").eq("user_id", uid);
    const r = roles?.map(x => x.role) ?? [];
    const top = r.includes("admin") ? "admin" : r.includes("landlord") ? "landlord" : fallback;
    redirect(top);
  };

  // If user is already authenticated (or becomes authenticated after Google
  // OAuth returns and the SDK finishes parsing the URL hash), route by role.
  useEffect(() => {
    let cancelled = false;
    let done = false;

    const handleSession = async (uid: string) => {
      if (cancelled || done) return;
      done = true;
      await resolveAndRedirect(uid);
    };

    // 1) Existing session (already signed in)
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session?.user) handleSession(session.user.id);
    });

    // 2) New session after OAuth redirect (hash parsing happens async)
    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if ((event === "SIGNED_IN" || event === "INITIAL_SESSION") && session?.user) {
        handleSession(session.user.id);
      }
    });

    return () => { cancelled = true; sub.subscription.unsubscribe(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);


  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true);
    const v = schema.safeParse({ email, password });
    if (!v.success) { toast.error("Check email & password"); setBusy(false); return; }
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) { toast.error(error.message); setBusy(false); return; }
    const { data: { user } } = await supabase.auth.getUser();
    if (user) {
      toast.success("Welcome back!");
      await resolveAndRedirect(user.id);
    }
    setBusy(false);
  };

  // Never let a slow or stuck request leave the button locked.
  const withTimeout = <T,>(p: PromiseLike<T>, ms = 20000): Promise<T> =>
    Promise.race([Promise.resolve(p), new Promise<T>((_, rej) => setTimeout(() => rej(new Error("timeout")), ms))]);

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    const v = schema.safeParse({ email, password, full_name: name, whatsapp });
    if (!v.success) { toast.error(v.error.errors[0].message); return; }
    if (role === "landlord" && !campus) { toast.error("Please select your campus"); return; }
    setBusy(true);
    try {
      const { data, error } = await withTimeout(supabase.auth.signUp({
        email: email.trim(), password,
        options: {
          emailRedirectTo: safeNext ? `${window.location.origin}${safeNext}` : window.location.origin,
          data: { full_name: name.trim(), whatsapp: whatsapp.trim(), role, campus: role === "landlord" ? campus : null },
        },
      }));
      if (error) { toast.error(error.message); return; }
      // Already registered: Supabase returns a user with no identities instead of an error.
      if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
        toast.error("This email already has an account. Please sign in instead.");
        setTab("signin");
        return;
      }
      if (!data.session) {
        toast.success("Account created. Check your email and tap the confirmation link, then sign in.");
        setTab("signin");
        return;
      }
      // The database trigger already created the profile and role; this only fills in extra fields.
      withTimeout(Promise.resolve(supabase.from("profiles").upsert({
        id: data.user!.id, full_name: name.trim(), whatsapp: whatsapp.trim(), phone: whatsapp.trim(),
        ...(role === "landlord" && campus ? { campus } : {}),
      } as any))).catch(() => { /* best effort */ });
      toast.success(role === "landlord" ? "Landlord account created!" : "Student account created!");
      redirect(role);
    } catch (err: any) {
      toast.error(err?.message === "timeout"
        ? "That took too long. Check your connection and try again."
        : "Could not create the account. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const handleGoogle = async () => {
    setBusy(true);
    // Stash the intended next path so we can honour it after the OAuth round-trip.
    // redirect_uri MUST be the plain origin (a full same-origin public URL) — passing
    // /auth?next=... caused the tab to blink because the OAuth wrapper sets
    // window.location.href before the SDK can persist the session.
    try {
      if (safeNext) sessionStorage.setItem("unistay:postAuthNext", safeNext);
      else sessionStorage.removeItem("unistay:postAuthNext");
    } catch { /* ignore storage errors */ }

    // Native Supabase Google sign-in (works on any domain, including Cloudflare).
    // Supabase sends the browser to Google, then back here with the session in the URL.
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${window.location.origin}/auth` },
    });
    if (error) { toast.error("Google sign-in failed. Please try again or use email."); setBusy(false); }
    // On success the browser is navigating away to Google; onAuthStateChange routes us after we return.
  };


  return (
    <div className="min-h-screen bg-gradient-soft">
      <Helmet>
        <title>Create Account or Sign In | UniStay Maseno</title>
        <meta name="description" content="Create a free UniStay account to find student hostels near Maseno University, match with roommates, or list your house as a landlord. Already registered? Sign in." />
        <link rel="canonical" href="https://unistaymaseno.com/auth" />
      </Helmet>
      <main className="container flex items-center justify-center py-10">
        <Card className="w-full max-w-md p-6 shadow-card">
          <div className="mb-4 text-center">
            <h1 className="text-2xl font-extrabold">Welcome to UNISTAY</h1>
            <p className="text-sm text-muted-foreground">Safer hostels & smarter roommates</p>
            {params.get("redirect") === "houses" && (
              <div className="mt-3 rounded-xl border border-primary/30 bg-primary/5 p-3 text-sm text-foreground">
                Create an account or log in to view available houses.
              </div>
            )}
          </div>

          <Tabs value={tab} onValueChange={setTab}>
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="signin">Sign in</TabsTrigger>
              <TabsTrigger value="signup">Sign up</TabsTrigger>
            </TabsList>

            <TabsContent value="signin">
              <form onSubmit={handleSignIn} className="space-y-3 pt-4">
                <div><Label htmlFor="signin-email">Email</Label><Input id="signin-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required /></div>
                <div><Label htmlFor="signin-password">Password</Label><Input id="signin-password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required /></div>
                <Button type="submit" className="w-full bg-gradient-primary" disabled={busy}>{busy ? "…" : "Sign in"}</Button>
              </form>
            </TabsContent>

            <TabsContent value="signup">
              <form onSubmit={handleSignUp} className="space-y-3 pt-4">
                <div>
                  <Label>I am a</Label>
                  <RadioGroup value={role} onValueChange={(v) => setRole(v as "student" | "landlord")} className="mt-1.5 grid grid-cols-2 gap-2">
                    <label className={`flex cursor-pointer items-center gap-2 rounded-xl border-2 p-3 transition-base ${role === "student" ? "border-primary bg-secondary" : "border-border"}`}>
                      <RadioGroupItem value="student" /><span className="font-medium">Student</span>
                    </label>
                    <label className={`flex cursor-pointer items-center gap-2 rounded-xl border-2 p-3 transition-base ${role === "landlord" ? "border-primary bg-secondary" : "border-border"}`}>
                      <RadioGroupItem value="landlord" /><span className="font-medium">Landlord</span>
                    </label>
                  </RadioGroup>
                </div>
                {role === "landlord" && (
                  <>
                    <div className="rounded-xl border bg-secondary/60 p-3 text-sm text-muted-foreground">
                      Landlord accounts open a dedicated listing dashboard only. Roommate matching and student browsing are disabled for this role.
                    </div>
                    <div>
                      <Label htmlFor="signup-campus">Campus *</Label>
                      <Select value={campus} onValueChange={(v) => setCampus(v as Campus)}>
                        <SelectTrigger id="signup-campus"><SelectValue placeholder="Select your campus" /></SelectTrigger>
                        <SelectContent>
                          {CAMPUSES.map((c) => (
                            <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </>
                )}
                <div><Label htmlFor="signup-name">Full name</Label><Input id="signup-name" value={name} onChange={(e) => setName(e.target.value)} required maxLength={100} /></div>
                <div><Label htmlFor="signup-whatsapp">WhatsApp number</Label><Input id="signup-whatsapp" value={whatsapp} onChange={(e) => setWhatsapp(e.target.value)} placeholder="+254…" required maxLength={20} /></div>
                <div><Label htmlFor="signup-email">Email</Label><Input id="signup-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required /></div>
                <div><Label htmlFor="signup-password">Password</Label><Input id="signup-password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={6} /></div>
                <Button type="submit" className="w-full bg-gradient-primary" disabled={busy}>{busy ? "…" : role === "landlord" ? "Create landlord account" : "Create student account"}</Button>
              </form>
            </TabsContent>
          </Tabs>

          <div className="my-4 flex items-center gap-3">
            <div className="h-px flex-1 bg-border" />
            <span className="text-xs text-muted-foreground">or</span>
            <div className="h-px flex-1 bg-border" />
          </div>
          <Button variant="outline" className="w-full" onClick={handleGoogle} disabled={busy}>Continue with Google</Button>

          <p className="mt-4 text-center text-xs text-muted-foreground">
            <Link to="/" className="inline-flex [@media(pointer:coarse)]:min-h-11 items-center hover:underline">← Back to home</Link>
          </p>
        </Card>
      </main>
    </div>
  );
};

export default Auth;
