import { Suspense, lazy } from "react";
import { Outlet, useLocation } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { DelayedFallback } from "@/components/DelayedFallback";
import { ScrollManager } from "@/components/ScrollManager";

// The assistant loads on its own, after the page, so it never slows the first paint.
const AssistantWidget = lazy(() => import("@/components/assistant/AssistantWidget"));
const SignInNudge = lazy(() => import("@/components/SignInNudge"));
const hideAssistant = (path: string) => /^\/(landlord|admin|agent|auth|oauth)/.test(path);

// Account areas are for signed-in people only. Keep them out of search results.
const isPrivateArea = (path: string) => /^\/(student|favorites|landlord|admin|agent|oauth|\.lovable)/.test(path);

const isDashboard = (path: string) => /^\/(student\/dashboard|student$|landlord|admin|agent)/.test(path);

/**
 * Persistent shell: the header and footer stay mounted while pages change, so the top of the screen
 * never blinks. Only the page area suspends or shows an error, and an error in one page never
 * takes the header down or blanks the whole app.
 */
export const Layout = ({ chrome = true }: { chrome?: boolean }) => {
  const { pathname } = useLocation();
  const privateMeta = isPrivateArea(pathname) ? <Helmet><meta name="robots" content="noindex, nofollow" /></Helmet> : null;
  const page = (
    <ErrorBoundary resetKey={pathname} inline>
      <Suspense fallback={<DelayedFallback variant={isDashboard(pathname) ? "dashboard" : "cards"} />}>
        <Outlet />
      </Suspense>
    </ErrorBoundary>
  );
  if (!chrome) return <><ScrollManager />{privateMeta}{page}</>;
  return (
    <div className="flex min-h-screen flex-col">
      <ScrollManager />
      {privateMeta}
      <Header />
      <div className="layout-page">{page}</div>
      <Footer />
      <Suspense fallback={null}><SignInNudge /></Suspense>
      {!hideAssistant(pathname) && <Suspense fallback={null}><AssistantWidget /></Suspense>}
    </div>
  );
};
