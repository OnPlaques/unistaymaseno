import { lazy } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider } from "@/contexts/AuthContext";
import { RequireAuth } from "@/components/RequireAuth";
import { Layout } from "@/components/Layout";
import { pages } from "@/lib/routes";
import { startRoutePrefetch } from "@/lib/idlePrefetch";

startRoutePrefetch();

const AdminOptimizePhotos = lazy(() => import("@/pages/AdminOptimizePhotos"));
const AdminImportOlder = lazy(() => import("@/pages/AdminImportOlder"));
const { Index, Houses, Auth, ForLandlords, HostelDetail, Roommates, StudentDashboard, LandlordDashboard, AdminDashboard, AgentDashboard, NotFound, OAuthConsent, Privacy, Terms, AdminLogin } = pages;

// Cached data shows instantly when you revisit a page or tab, and refreshes quietly in the background.
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60_000,
      gcTime: 10 * 60_000,
      refetchOnWindowFocus: false,
      retry: 1,
    },
  },
});

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Sonner />
      <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <AuthProvider>
          <Routes>
            <Route element={<Layout chrome={false} />}>
              <Route path="/student" element={<RequireAuth role="student"><StudentDashboard /></RequireAuth>} />
              <Route path="/student/dashboard" element={<RequireAuth role="student"><StudentDashboard /></RequireAuth>} />
              <Route path="/landlord" element={<RequireAuth role="landlord"><LandlordDashboard /></RequireAuth>} />
              <Route path="/landlord/dashboard" element={<RequireAuth role="landlord"><LandlordDashboard /></RequireAuth>} />
            </Route>
            <Route element={<Layout />}>
              <Route path="/" element={<Index />} />
              <Route path="/houses" element={<Houses />} />
              <Route path="/auth" element={<Auth />} />
              <Route path="/for-landlords" element={<ForLandlords />} />
              <Route path="/privacy" element={<Privacy />} />
              <Route path="/terms" element={<Terms />} />
              <Route path="/hostels/:id" element={<HostelDetail />} />
              <Route path="/roommates" element={<RequireAuth role="student"><Roommates /></RequireAuth>} />
              <Route path="/student/favorites" element={<Navigate to="/student" replace />} />
              <Route path="/favorites" element={<Navigate to="/student" replace />} />
              {/* Common admin addresses: sign in first, then land on the dashboard. */}
              <Route path="/admin/login" element={<Navigate to="/admin" replace />} />
              <Route path="/admin-login" element={<Navigate to="/admin" replace />} />
              <Route path="/login" element={<Navigate to="/auth" replace />} />
              {/* Any other /admin/... address opens the dashboard instead of a 404. */}
              <Route path="/admin/*" element={<Navigate to="/admin/dashboard" replace />} />
            </Route>
            <Route element={<Layout chrome={false} />}>
              <Route path="/admin" element={<AdminLogin />} />
              <Route path="/admin/optimize-photos" element={<RequireAuth role="admin"><AdminOptimizePhotos /></RequireAuth>} />
              <Route path="/admin/import-older" element={<RequireAuth role="admin"><AdminImportOlder /></RequireAuth>} />
              <Route path="/admin/dashboard" element={<RequireAuth role="admin"><AdminDashboard /></RequireAuth>} />
              <Route path="/.lovable/oauth/consent" element={<OAuthConsent />} />
              <Route path="/agent" element={<RequireAuth role="agent"><AgentDashboard /></RequireAuth>} />
              <Route path="*" element={<NotFound />} />
            </Route>
          </Routes>
        </AuthProvider>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
