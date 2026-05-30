import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { Header } from "@/components/Header";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Heart, Users, Building2, UserCircle } from "lucide-react";
import { CAMPUSES, Campus } from "@/lib/unistay";
import { toast } from "sonner";

const StudentDashboard = () => {
  const { user } = useAuth();
  const [count, setCount] = useState(0);
  const [campus, setCampus] = useState<Campus | "">("");
  const [gender, setGender] = useState<"male" | "female" | "">("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    supabase.from("hostels").select("*", { count: "exact", head: true }).eq("approval_status", "approved")
      .then(({ count }) => setCount(count ?? 0));
  }, []);

  useEffect(() => {
    if (!user) return;
    supabase.from("profiles").select("campus,gender").eq("id", user.id).maybeSingle()
      .then(({ data }) => {
        if (data?.campus) setCampus(data.campus as Campus);
        if (data?.gender === "male" || data?.gender === "female") setGender(data.gender);
      });
  }, [user]);

  const saveProfile = async () => {
    if (!user) return;
    if (!campus || !gender) { toast.error("Campus and gender are required"); return; }
    setSaving(true);
    const { error } = await supabase.from("profiles").update({ campus, gender }).eq("id", user.id);
    setSaving(false);
    if (error) { toast.error(error.message); return; }
    toast.success("Profile updated");
  };

  const complete = !!campus && !!gender;

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <div className="container py-8">
        <h1 className="mb-2 text-3xl font-extrabold">Welcome back 👋</h1>
        <p className="mb-6 text-muted-foreground">{user?.email}</p>

        <Card id="profile" className="mb-6 space-y-4 p-6 shadow-card">
          <div className="flex items-center gap-2">
            <UserCircle className="h-6 w-6 text-primary" />
            <div>
              <h2 className="text-lg font-bold">My Profile</h2>
              <p className="text-xs text-muted-foreground">Campus and gender are required to use the roommate finder.</p>
            </div>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <Label>My Campus *</Label>
              <Select value={campus} onValueChange={(v) => setCampus(v as Campus)}>
                <SelectTrigger><SelectValue placeholder="Select your campus" /></SelectTrigger>
                <SelectContent>
                  {CAMPUSES.map(c => <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>My Gender *</Label>
              <Select value={gender} onValueChange={(v) => setGender(v as "male" | "female")}>
                <SelectTrigger><SelectValue placeholder="Select your gender" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="male">Male</SelectItem>
                  <SelectItem value="female">Female</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <Button onClick={saveProfile} disabled={saving || !complete} className="bg-gradient-primary">
            {saving ? "Saving…" : "Save profile"}
          </Button>
        </Card>

        <div className="grid gap-4 md:grid-cols-3">
          <Card className="space-y-2 p-6 shadow-card">
            <Building2 className="h-8 w-8 text-primary" />
            <div className="text-2xl font-extrabold">{count}</div>
            <p className="text-sm text-muted-foreground">Verified hostels available</p>
            <Button asChild size="sm" className="w-full"><Link to="/">Browse hostels</Link></Button>
          </Card>
          <Card className="space-y-2 p-6 shadow-card">
            <Users className="h-8 w-8 text-accent" />
            <div className="text-lg font-bold">Roommate match</div>
            <p className="text-sm text-muted-foreground">Find someone compatible to share with.</p>
            <Button asChild size="sm" variant="secondary" className="w-full"><Link to="/roommates">Open finder</Link></Button>
          </Card>
          <Card className="space-y-2 p-6 shadow-card">
            <Heart className="h-8 w-8 text-destructive" />
            <div className="text-lg font-bold">Stay safe</div>
            <p className="text-sm text-muted-foreground">All listings are landlord-verified and admin-reviewed.</p>
          </Card>
        </div>
      </div>
    </div>
  );
};

export default StudentDashboard;
