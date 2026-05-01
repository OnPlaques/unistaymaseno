import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { Header } from "@/components/Header";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Heart, Users, Building2 } from "lucide-react";

const StudentDashboard = () => {
  const { user } = useAuth();
  const [count, setCount] = useState(0);
  useEffect(() => {
    supabase.from("hostels").select("*", { count: "exact", head: true }).eq("approval_status", "approved")
      .then(({ count }) => setCount(count ?? 0));
  }, []);

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <div className="container py-8">
        <h1 className="mb-2 text-3xl font-extrabold">Welcome back 👋</h1>
        <p className="mb-6 text-muted-foreground">{user?.email}</p>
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
