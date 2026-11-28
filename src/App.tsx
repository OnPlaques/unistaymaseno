import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider } from "@/contexts/AuthContext";
import { RequireAuth } from "@/components/RequireAuth";
import Index from "./pages/Index";
import Auth from "./pages/Auth";
import HostelDetail from "./pages/HostelDetail";
import Roommates from "./pages/Roommates";
import StudentDashboard from "./pages/StudentDashboard";
import Favorites from "./pages/Favorites";
import LandlordDashboard from "./pages/LandlordDashboard";
import AdminDashboard from "./pages/AdminDashboard";
import AgentDashboard from "./pages/AgentDashboard";
import NotFound from "./pages/NotFound";
import OAuthConsent from "./pages/OAuthConsent";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <AuthProvider>
          <Routes>
            <Route path="/" element={<Index />} />
            <Route path="/auth" element={<Auth />} />
            <Route path="/.lovable/oauth/consent" element={<OAuthConsent />} />
            <Route path="/hostels/:id" element={<HostelDetail />} />
            <Route path="/roommates" element={<RequireAuth role="student"><Roommates /></RequireAuth>} />
            <Route path="/student" element={<RequireAuth role="student"><StudentDashboard /></RequireAuth>} />
            <Route path="/student/dashboard" element={<RequireAuth role="student"><StudentDashboard /></RequireAuth>} />
            <Route path="/student/favorites" element={<RequireAuth role="student"><Favorites /></RequireAuth>} />
            <Route path="/favorites" element={<RequireAuth role="student"><Favorites /></RequireAuth>} />
            <Route path="/landlord" element={<RequireAuth role="landlord"><LandlordDashboard /></RequireAuth>} />
            <Route path="/landlord/dashboard" element={<RequireAuth role="landlord"><LandlordDashboard /></RequireAuth>} />
            <Route path="/admin" element={<RequireAuth role="admin"><AdminDashboard /></RequireAuth>} />
            <Route path="/admin/dashboard" element={<RequireAuth role="admin"><AdminDashboard /></RequireAuth>} />
            <Route path="/agent" element={<RequireAuth role="agent"><AgentDashboard /></RequireAuth>} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </AuthProvider>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
