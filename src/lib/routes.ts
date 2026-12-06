import { lazy } from "react";

// One loader per page. The same function feeds React.lazy and route prefetching, so a prefetched
// page is already in cache by the time the user taps its link.
export const loaders = {
  Index: () => import("@/pages/Index"),
  Houses: () => import("@/pages/Houses"),
  Auth: () => import("@/pages/Auth"),
  HostelDetail: () => import("@/pages/HostelDetail"),
  Roommates: () => import("@/pages/Roommates"),
  StudentDashboard: () => import("@/pages/StudentDashboard"),
  Favorites: () => import("@/pages/Favorites"),
  LandlordDashboard: () => import("@/pages/LandlordDashboard"),
  AdminDashboard: () => import("@/pages/AdminDashboard"),
  AgentDashboard: () => import("@/pages/AgentDashboard"),
  NotFound: () => import("@/pages/NotFound"),
  OAuthConsent: () => import("@/pages/OAuthConsent"),
  AdminLogin: () => import("@/pages/AdminLogin"),
  Privacy: () => import("@/pages/Privacy"),
  Terms: () => import("@/pages/Terms"),
} as const;

export const pages = {
  Index: lazy(loaders.Index),
  Houses: lazy(loaders.Houses),
  Auth: lazy(loaders.Auth),
  HostelDetail: lazy(loaders.HostelDetail),
  Roommates: lazy(loaders.Roommates),
  StudentDashboard: lazy(loaders.StudentDashboard),
  Favorites: lazy(loaders.Favorites),
  LandlordDashboard: lazy(loaders.LandlordDashboard),
  AdminDashboard: lazy(loaders.AdminDashboard),
  AgentDashboard: lazy(loaders.AgentDashboard),
  NotFound: lazy(loaders.NotFound),
  OAuthConsent: lazy(loaders.OAuthConsent),
  AdminLogin: lazy(loaders.AdminLogin),
  Privacy: lazy(loaders.Privacy),
  Terms: lazy(loaders.Terms),
};

const pathToLoader: Array<[RegExp, keyof typeof loaders]> = [
  [/^\/$/, "Index"],
  [/^\/houses/, "Houses"],
  [/^\/auth/, "Auth"],
  [/^\/admin\/?$/, "AdminLogin"],
  [/^\/privacy/, "Privacy"],
  [/^\/terms/, "Terms"],
  [/^\/hostels\//, "HostelDetail"],
  [/^\/roommates/, "Roommates"],
  [/^\/(student\/favorites|favorites)/, "Favorites"],
  [/^\/student/, "StudentDashboard"],
  [/^\/landlord/, "LandlordDashboard"],
  [/^\/admin/, "AdminDashboard"],
  [/^\/agent/, "AgentDashboard"],
];

const warmed = new Set<string>();

/** Start downloading a page's code ahead of time (on hover, focus or touch-start of a link). */
export const prefetchRoute = (to: string) => {
  const path = to.split(/[?#]/)[0] || "/";
  const hit = pathToLoader.find(([re]) => re.test(path));
  if (!hit || warmed.has(hit[1])) return;
  warmed.add(hit[1]);
  loaders[hit[1]]().catch(() => warmed.delete(hit[1]));
};
