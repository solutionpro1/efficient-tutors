import { Link } from "react-router-dom";
import {
  Check,
  Sparkles,
  Globe,
  MessageCircle,
  ArrowRight,
  ShieldCheck,
} from "lucide-react";
import { SITE } from "../data/siteContent";
import { useAuth } from "../lib/AuthContext";

const plans = [
  {
    name: "Self-Paced Hub",
    badge: "Independent Study",
    price: "₦15,000",
    period: "/ month",
    description:
      "Ideal for motivated learners who want structured video lessons, PDF study packs, and 24/7 AI study help.",
    features: [
      "Full access to recorded video library",
      "Downloadable PDF notes & topic worksheets",
      "24/7 AI Study Assistant for instant explanations",
      "WAEC & UTME revision guides across core subjects",
      "In-app Q&A messaging inside course channels",
    ],
    featured: false,
    ctaText: "Start Self-Paced",
  },
  {
    name: "WAEC / UTME Live Scholar",
    badge: "Most Popular",
    price: "₦35,000",
    period: "/ month",
    description:
      "Our flagship track—pairs built-in in-browser live classes with full Learning Hub access and exam drills.",
    features: [
      "Everything in Self-Paced Hub",
      "Weekly built-in in-browser live classes (no external links)",
      "Direct in-app tutor chat for fast feedback",
      "Guided WAEC & UTME past-question walkthroughs",
      "Math, English, Sciences & Social Sciences tracks",
    ],
    featured: true,
    ctaText: "Enroll in Live Scholar",
  },
  {
    name: "1-on-1 Private Mastery",
    badge: "Online or In-Person",
    price: "₦75,000",
    period: "/ month",
    description:
      "Personalized pacing and dedicated exam or coursework coaching tailored strictly to one student.",
    features: [
      "Everything in WAEC / UTME Live Scholar",
      "Private 1-on-1 live classes (online or in-person option)",
      "Custom study roadmap & weak-topic recovery",
      "Priority same-day tutor feedback",
      "Flexible scheduling for Nigerian & international time zones",
    ],
    featured: false,
    ctaText: "Start 1-on-1 Mastery",
  },
];

export default function Pricing() {
  const { user } = useAuth();
  const enrollTarget = user ? "/dashboard/courses" : "/signup";

  const whatsappCustomUrl = `https://wa.me/${SITE.whatsappNumber}?text=${encodeURIComponent(
    `Hello ${SITE.brandName}, I'd like details on In-Person tutoring or International Student pricing.`
  )}`;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 space-y-16">
      {/* Header */}
      <div className="text-center max-w-2xl mx-auto space-y-4">
        <span className="inline-flex items-center gap-2 text-xs uppercase tracking-widest text-gold font-bold">
          <Sparkles className="w-3.5 h-3.5" /> Pricing &amp; Packages
        </span>
        <h1 className="text-4xl sm:text-5xl font-bold text-navy leading-tight">
          Simple Plans for Real Exam Results
        </h1>
        <p className="text-ink/75 leading-relaxed">
          Every plan unlocks the {SITE.brandName} portal with recorded lessons,
          downloadable PDF worksheets, and our 24/7 AI Study Assistant—with
          built-in in-browser live classes on Scholar and Private tracks.
        </p>
      </div>

      {/* Pricing Cards */}
      <div className="grid md:grid-cols-3 gap-8 items-stretch">
        {plans.map((plan) => (
          <div
            key={plan.name}
            className={`rounded-3xl p-8 flex flex-col justify-between border transition-all ${
              plan.featured
                ? "bg-navy text-cream border-gold shadow-2xl md:scale-[1.02]"
                : "bg-white text-navy border-navy/10 shadow-sm hover:border-gold/50"
            }`}
          >
            <div>
              <span
                className={`inline-block px-3 py-1 rounded-full text-xs font-bold mb-4 ${
                  plan.featured
                    ? "bg-gold text-navy"
                    : "bg-navy/5 text-navy/75"
                }`}
              >
                {plan.badge}
              </span>

              <h2 className="text-2xl font-bold">{plan.name}</h2>
              <p
                className={`text-sm mt-2 leading-relaxed ${
                  plan.featured ? "text-cream/75" : "text-ink/70"
                }`}
              >
                {plan.description}
              </p>

              <div className="my-6 flex items-baseline gap-1">
                <span className="text-4xl font-bold font-serif">
                  {plan.price}
                </span>
                <span
                  className={`text-sm ${
                    plan.featured ? "text-cream/70" : "text-ink/60"
                  }`}
                >
                  {plan.period}
                </span>
              </div>

              <ul className="space-y-3 mb-8">
                {plan.features.map((feat) => (
                  <li key={feat} className="flex items-start gap-2.5 text-sm">
                    <Check className="w-4 h-4 text-gold shrink-0 mt-0.5" />
                    <span>{feat}</span>
                  </li>
                ))}
              </ul>
            </div>

            <Link
              to={enrollTarget}
              className={`block w-full text-center py-3.5 rounded-xl font-bold transition-colors ${
                plan.featured
                  ? "bg-gold text-navy hover:bg-gold-light"
                  : "bg-navy text-cream hover:bg-navy-light"
              }`}
            >
              {user ? "Open Courses to Enroll" : plan.ctaText}
            </Link>
          </div>
        ))}
      </div>

      {/* Payment & Flexibility Note */}
      <div className="flex flex-wrap items-center justify-center gap-x-8 gap-y-3 text-xs sm:text-sm text-navy/75">
        <span className="inline-flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-gold" />
          Open Portal Enrollment Active (Paystack &amp; Card Checkout Ready)
        </span>
        <span className="inline-flex items-center gap-2">
          <Globe className="w-4 h-4 text-gold" />
          International Students Welcome Worldwide
        </span>
      </div>

      {/* In-Person & International Banner */}
      <section className="rounded-3xl bg-white border border-navy/10 p-8 sm:p-10 shadow-sm flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
        <div className="space-y-2 max-w-2xl">
          <span className="text-xs uppercase tracking-widest text-gold font-bold">
            Custom &amp; Global Options
          </span>
          <h2 className="text-2xl font-bold text-navy">
            Looking for In-Person Tutorials, Sibling Discounts, or International Billing?
          </h2>
          <p className="text-sm text-ink/75 leading-relaxed">
            Reach out to our team for scheduled in-person classes, multi-student
            family plans, or international cohort timing outside Nigeria.
          </p>
        </div>

        <div className="flex flex-wrap gap-3 shrink-0">
          <Link
            to="/contact"
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-navy text-cream text-sm font-bold hover:bg-navy-light transition-colors"
          >
            Request Custom Plan <ArrowRight className="w-4 h-4" />
          </Link>
          <a
            href={whatsappCustomUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-2 px-5 py-3 rounded-xl border border-navy/15 text-navy text-sm font-bold hover:border-gold transition-colors"
          >
            <MessageCircle className="w-4 h-4 text-emerald-600" /> WhatsApp Us
          </a>
        </div>
      </section>
    </div>
  );
}