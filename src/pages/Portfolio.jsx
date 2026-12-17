import { Link } from "react-router-dom";
import {
  BookOpen,
  TrendingUp,
  Clock,
  ArrowRight,
  Sparkles,
  Video,
  Globe,
  CheckCircle2,
} from "lucide-react";
import { SITE } from "../data/siteContent";
import { useAuth } from "../lib/AuthContext";

const caseStudies = [
  {
    track: "WAEC & UTME Exam Prep (Ages 14–18)",
    title: "Structured Mathematics, Sciences & English Mastery",
    challenge:
      "Exam candidates often lose study momentum juggling scattered meeting links, missing past-question PDFs, and rushed last-minute revision.",
    approach:
      "We bring weekly built-in in-browser live classes, recorded topic breakdowns, downloadable PDF worksheets, and 24/7 AI study guidance into one organized exam-prep hub—built to help learners aim for strong WAEC grades and 300+ UTME scores.",
    highlights: [
      "Built-in live problem-solving (no external links)",
      "Worked WAEC & UTME past-question PDFs",
      "Direct in-app tutor chat & 24/7 AI Study Assistant",
    ],
  },
  {
    track: "Foundational Learning (Ages 8–13)",
    title: "Confidence Building in Core Numeracy, Literacy & Science",
    challenge:
      "Younger students need calm, step-by-step guidance without parents having to chase class links or manage noisy messaging groups.",
    approach:
      "We combine paced online or in-person tutorials with clear visual lessons, downloadable practice sheets, and structured tutor check-ins inside one distraction-free portal.",
    highlights: [
      "Step-by-step Math, English & Science modules",
      "Online & in-person tutorial flexibility",
      "Safe, focused in-app tutor communication",
    ],
  },
  {
    track: "University & International Learners (Ages 19–29 • Worldwide)",
    title: "Flexible Cross-Border Coaching & Coursework Support",
    challenge:
      "University students and international learners outside Nigeria need reliable exam-aligned mentorship that fits busy schedules and different time zones.",
    approach:
      "We pair on-demand recorded lectures and formula guides with scheduled 1-on-1 or small-group in-browser live classes so students can study smoothly from anywhere.",
    highlights: [
      "24/7 on-demand video & PDF study library",
      "Live in-browser coaching across time zones",
      "Targeted coursework & quantitative exam drills",
    ],
  },
];

const workflowSteps = [
  {
    icon: Video,
    title: "Join Live in Your Browser",
    detail:
      "Enter scheduled classes with one click from your dashboard—zero external apps or broken links.",
  },
  {
    icon: BookOpen,
    title: "Revise With Videos & PDFs",
    detail:
      "Rewatch topic explanations and download structured worksheets anytime before tests and exams.",
  },
  {
    icon: Globe,
    title: "Stay Supported Anywhere",
    detail:
      "Ask questions in course chat channels or get instant step-by-step help from our AI Study Assistant.",
  },
];

export default function Portfolio() {
  const { user } = useAuth();
  const portalTarget = user ? "/dashboard/courses" : "/signup";

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 space-y-16">
      {/* Header */}
      <section className="max-w-3xl space-y-4">
        <span className="inline-flex items-center gap-2 text-xs uppercase tracking-widest text-gold font-bold">
          <Sparkles className="w-3.5 h-3.5" /> Success Pathways &amp; Case Studies
        </span>
        <h1 className="text-4xl sm:text-5xl font-bold text-navy leading-tight">
          How {SITE.brandName} Delivers Real Results
        </h1>
        <p className="text-lg text-ink/75 leading-relaxed">
          Explore how our unified learning portal supports learners across
          foundational school years, WAEC &amp; UTME preparation, in-person
          tutorials, and international online cohorts.
        </p>
      </section>

      {/* 3-Step Workflow Strip */}
      <section className="grid md:grid-cols-3 gap-6">
        {workflowSteps.map((step) => {
          const Icon = step.icon;
          return (
            <div
              key={step.title}
              className="p-6 rounded-2xl bg-white border border-navy/10 shadow-sm space-y-3"
            >
              <div className="w-11 h-11 rounded-xl bg-navy text-gold flex items-center justify-center">
                <Icon className="w-5 h-5" />
              </div>
              <h2 className="text-lg font-bold text-navy">{step.title}</h2>
              <p className="text-sm text-ink/75 leading-relaxed">{step.detail}</p>
            </div>
          );
        })}
      </section>

      {/* Case Studies */}
      <section className="space-y-8">
        {caseStudies.map((item) => (
          <div
            key={item.title}
            className="p-8 sm:p-10 rounded-3xl bg-white border border-navy/10 shadow-sm hover:border-gold/50 transition-colors grid lg:grid-cols-12 gap-8 items-start"
          >
            <div className="lg:col-span-7 space-y-4">
              <span className="inline-block px-3 py-1 rounded-full bg-gold/15 text-navy text-xs font-bold">
                {item.track}
              </span>
              <h2 className="text-2xl sm:text-3xl font-bold text-navy leading-snug">
                {item.title}
              </h2>
              <div className="space-y-3 text-sm text-ink/75 leading-relaxed">
                <p>
                  <strong className="text-navy">The Challenge:</strong>{" "}
                  {item.challenge}
                </p>
                <p>
                  <strong className="text-navy">Our Approach:</strong>{" "}
                  {item.approach}
                </p>
              </div>
            </div>

            <div className="lg:col-span-5 bg-cream/70 rounded-2xl p-6 border border-navy/10 space-y-4">
              <h3 className="text-sm uppercase tracking-wider font-bold text-navy flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-gold" /> Key Program Pillars
              </h3>
              <ul className="space-y-2.5 text-sm text-navy/85">
                {item.highlights.map((hl) => (
                  <li key={hl} className="flex items-start gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-gold shrink-0 mt-0.5" />
                    <span>{hl}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        ))}
      </section>

      {/* Bottom CTA */}
      <section className="rounded-3xl bg-navy text-cream p-10 flex flex-col md:flex-row items-center justify-between gap-6 shadow-xl">
        <div className="flex items-start gap-4 max-w-xl">
          <div className="w-11 h-11 rounded-xl bg-gold/20 text-gold flex items-center justify-center shrink-0">
            <Clock className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-2xl font-bold text-white">
              Ready to start your own track?
            </h2>
            <p className="text-sm text-cream/75 mt-1">
              Create your student account or view packages to unlock built-in
              live classes, study notes, and direct tutor support.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-3 shrink-0">
          <Link
            to={portalTarget}
            className="inline-flex items-center gap-2 px-7 py-3.5 rounded-full bg-gold text-navy font-bold hover:bg-gold-light transition-colors"
          >
            {user ? "Open Courses" : "Register Now"}{" "}
            <ArrowRight className="w-4 h-4" />
          </Link>
          <Link
            to="/pricing"
            className="inline-flex items-center gap-2 px-6 py-3.5 rounded-full border border-white/25 text-cream font-semibold hover:border-gold hover:text-gold transition-colors"
          >
            View Packages
          </Link>
        </div>
      </section>
    </div>
  );
}