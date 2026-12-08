import { Link } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import { ArrowRight, BadgeCheck, Camera, ClipboardList, MessageCircle, Phone, ShieldCheck, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

const TITLE = "List Your House or Hostel for Maseno Students | UniStay";
const DESCRIPTION =
  "Landlords near Maseno University: list your house, bedsitter or hostel on UniStay, reach students looking for a place, and get calls and WhatsApp messages from verified students.";
const SIGNUP = "/auth?mode=signup&role=landlord";

const BENEFITS = [
  { icon: Users, title: "Reach students directly", text: "Maseno, Kisumu City and Odera Akang’o students search UniStay for a place near campus. Your listing is in front of them." },
  { icon: Phone, title: "Calls and WhatsApp", text: "Interested students call or message you straight away. You answer on your own phone." },
  { icon: BadgeCheck, title: "A verified badge", text: "Verified landlords get a badge that students trust, so your house stands out from unknown listings." },
  { icon: ClipboardList, title: "Manage everything in one place", text: "See reservation requests, confirm or decline them, and update how many places are left from your phone." },
];

const STEPS = [
  { icon: ShieldCheck, title: "Create your landlord account", text: "Sign up with your name, phone and WhatsApp number. It takes about a minute." },
  { icon: Camera, title: "Add your place", text: "Upload clear photos, set the rent, location and rules. Hostels can add room types with their prices." },
  { icon: MessageCircle, title: "Get found and contacted", text: "After a quick review by the UniStay team, students can see your listing and reach you." },
];

const FAQ = [
  { q: "Who can list on UniStay?", a: "Owners and caretakers of houses, bedsitters, single rooms and hostels near Maseno University, Kisumu City Campus and Odera Akang’o Campus." },
  { q: "Can I list a hostel with girls' and boys' rooms?", a: "Yes. A hostel can have several room types, and each one can be set for girls, boys or anyone." },
  { q: "How do students contact me?", a: "Students tap Contact Landlord on your listing and choose Call or WhatsApp. They can then send a reservation request that you confirm or decline." },
  { q: "How do I become verified?", a: "Add your ID when you sign up, then tap Request verification on your dashboard. The UniStay team reviews it." },
];

const ForLandlords = () => (
  <main>
    <Helmet>
      <title>{TITLE}</title>
      <meta name="description" content={DESCRIPTION} />
      <link rel="canonical" href="https://unistaymaseno.com/for-landlords" />
      <meta property="og:title" content={TITLE} />
      <meta property="og:description" content={DESCRIPTION} />
      <meta property="og:url" content="https://unistaymaseno.com/for-landlords" />
      <meta property="og:image" content="https://unistaymaseno.com/og-image.png" />
      <script type="application/ld+json">{JSON.stringify({
        "@context": "https://schema.org",
        "@type": "FAQPage",
        mainEntity: FAQ.map(f => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
      })}</script>
    </Helmet>

    <section className="bg-[#0f2740] text-white">
      <div className="container py-14 sm:py-20">
        <p className="text-sm font-semibold uppercase tracking-wider text-amber-400">UniStay for landlords</p>
        <h1 className="mt-3 max-w-2xl text-3xl font-extrabold tracking-tight sm:text-5xl">List your house or hostel for Maseno students</h1>
        <p className="mt-4 max-w-xl text-base text-slate-300 sm:text-lg">Put your place in front of students who are searching for a room near campus, and let them call or WhatsApp you directly.</p>
        <div className="mt-7 flex flex-wrap gap-3">
          <Button asChild size="lg" className="rounded-full bg-amber-500 px-7 text-white hover:bg-amber-600">
            <Link to={SIGNUP}>Create landlord account <ArrowRight className="ml-2 h-4 w-4" /></Link>
          </Button>
          <Button asChild size="lg" variant="outline" className="rounded-full border-white/30 bg-transparent px-7 text-white hover:bg-white/10 hover:text-white">
            <Link to="/auth">Sign in</Link>
          </Button>
        </div>
      </div>
    </section>

    <section className="container py-12 sm:py-16">
      <h2 className="text-2xl font-extrabold tracking-tight text-slate-900">Why list on UniStay</h2>
      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        {BENEFITS.map(b => (
          <Card key={b.title} className="flex gap-4 p-5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-600"><b.icon className="h-5 w-5" /></div>
            <div><h3 className="font-bold text-slate-900">{b.title}</h3><p className="mt-1 text-sm text-slate-600">{b.text}</p></div>
          </Card>
        ))}
      </div>
    </section>

    <section className="bg-slate-50">
      <div className="container py-12 sm:py-16">
        <h2 className="text-2xl font-extrabold tracking-tight text-slate-900">How to list in three steps</h2>
        <ol className="mt-6 grid gap-4 md:grid-cols-3">
          {STEPS.map((s, i) => (
            <li key={s.title}>
              <Card className="h-full p-5">
                <div className="flex items-center gap-3">
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#0f2740] text-sm font-bold text-white">{i + 1}</span>
                  <s.icon className="h-5 w-5 text-amber-600" />
                </div>
                <h3 className="mt-3 font-bold text-slate-900">{s.title}</h3>
                <p className="mt-1 text-sm text-slate-600">{s.text}</p>
              </Card>
            </li>
          ))}
        </ol>
      </div>
    </section>

    <section className="container py-12 sm:py-16">
      <h2 className="text-2xl font-extrabold tracking-tight text-slate-900">Questions landlords ask</h2>
      <dl className="mt-6 grid gap-4 md:grid-cols-2">
        {FAQ.map(f => (
          <Card key={f.q} className="p-5">
            <dt className="font-bold text-slate-900">{f.q}</dt>
            <dd className="mt-1 text-sm text-slate-600">{f.a}</dd>
          </Card>
        ))}
      </dl>
      <div className="mt-10 flex flex-wrap items-center gap-3">
        <Button asChild size="lg" className="rounded-full bg-amber-500 px-7 text-white hover:bg-amber-600"><Link to={SIGNUP}>List your place</Link></Button>
        <Button asChild size="lg" variant="outline" className="rounded-full px-7"><Link to="/houses">See how listings look</Link></Button>
      </div>
    </section>
  </main>
);

export default ForLandlords;
