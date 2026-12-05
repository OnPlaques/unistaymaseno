import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { Helmet } from "react-helmet-async";

export const LEGAL_UPDATED = "1 December 2026";
export const LEGAL_EMAIL = "unistaymaseno@gmail.com";

const LEGAL_META: Record<string, { path: string; description: string }> = {
  "Privacy Policy": { path: "/privacy", description: "How UniStay collects, uses and protects your information when you search for student housing around Maseno University." },
  "Terms of Service": { path: "/terms", description: "The terms for using UniStay: how students, landlords and roommates use the platform to find verified housing around Maseno University." },
};

export const LegalPage = ({ title, children }: { title: string; children: ReactNode }) => (
  <main className="mx-auto max-w-3xl px-4 py-10 sm:px-6 sm:py-14">
    <Helmet>
      <title>{`${title} | UniStay Maseno`}</title>
      {LEGAL_META[title] && <meta name="description" content={LEGAL_META[title].description} />}
      {LEGAL_META[title] && <link rel="canonical" href={`https://unistaymaseno.com${LEGAL_META[title].path}`} />}
    </Helmet>
    <h1 className="text-3xl font-extrabold tracking-tight text-slate-900">{title}</h1>
    <p className="mt-2 text-sm text-slate-500">Last updated: {LEGAL_UPDATED}</p>
    <div className="mt-8 space-y-8 text-[15px] leading-7 text-slate-700 [&_h2]:mb-2 [&_h2]:text-lg [&_h2]:font-bold [&_h2]:text-slate-900 [&_li]:mt-1 [&_ul]:list-disc [&_ul]:pl-5">
      {children}
    </div>
    <p className="mt-10 border-t pt-6 text-sm text-slate-500">
      <Link to="/privacy" className="underline">Privacy Policy</Link> · <Link to="/terms" className="underline">Terms of Service</Link> · <Link to="/" className="underline">Back to UniStay</Link>
    </p>
  </main>
);
