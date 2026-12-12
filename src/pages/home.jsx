import { Link } from "react-router-dom";
import { Video, BookOpen, MessageSquare, ShieldCheck, ArrowRight, Sparkles } from "lucide-react";

const features = [
  {
    icon: Video,
    title: "Built-In Live Online Classes",
    description:
      "Join scheduled interactive sessions directly inside your dashboard—no scattered WhatsApp links or external apps required.",
  },
  {
    icon: BookOpen,
    title: "Structured Videos & Study Notes",
    description:
      "Revisit recorded lessons, worksheets, and curated practice materials anytime at your own pace.",
  },
  {
    icon: MessageSquare,
    title: "Direct In-App Tutor Chat",
    description:
      "Ask questions, share assignments, and get fast feedback from your tutor in a safe, focused learning space.",
  },
];

const ageTracks = [
  {
    badge: "Ages 8 – 13",
    title: "Foundational Mastery",
    detail: "Confidence-building lessons in Mathematics, English, and Sciences with visual, friendly guidance.",
  },
  {
    badge: "Ages 14 – 18",
    title: "Secondary & Exam Prep",
    detail: "Targeted coaching for WAEC, IGCSE, SAT, JAMB, and A-Levels with timed drills and live revision.",
  },
  {
    badge: "Ages 19 – 29",
    title: "University & Career Skills",
    detail: "Advanced coursework support, quantitative reasoning, and practical academic mentorship.",
  },
];

export default function Home() {
  return (
    <div>
      {/* HERO SECTION */}
      <section className="relative overflow-hidden py-20 lg:py-28">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-7 space-y-6">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-gold/15 text-navy text-xs font-semibold tracking-wide">
              <Sparkles className="w-3.5 h-3.5 text-gold" />
              All-in-One Education Portal • Ages 8 to 29
            </div>

            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-bold text-navy leading-[1.12]">
              Smarter Tutoring, <span className="text-gold">Zero</span> Distractions.
            </h1>

            <p className="text-lg text-ink/75 max-w-xl leading-relaxed">
              Access study materials, watch crystal-clear lesson videos, attend live
              online classes, and chat directly with your tutor—all from one unified
              platform built for real academic efficiency.
            </p>

            <div className="flex flex-wrap gap-4 pt-2">
              <Link
                to="/pricing"
                className="inline-flex items-center gap-2 px-7 py-3.5 rounded-full bg-navy text-cream font-semibold hover:bg-navy-light transition-all shadow-md"
              >
                Explore Packages <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to="/services"
                className="inline-flex items-center gap-2 px-7 py-3.5 rounded-full border border-navy/20 text-navy font-semibold hover:border-navy transition-all"
              >
                How It Works
              </Link>
            </div>

            <div className="pt-4 flex items-center gap-6 text-sm text-ink/70">
              <span className="flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-gold" /> No WhatsApp links needed
              </span>
              <span className="flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-gold" /> Verified Expert Tutors
              </span>
            </div>
          </div>

          {/* Right Visual Card: Live Classroom Preview */}
          <div className="lg:col-span-5">
            <div className="bg-navy text-cream rounded-3xl p-7 shadow-2xl border border-gold/20 relative">
              <div className="flex items-center justify-between border-b border-white/10 pb-4 mb-5">
                <div>
                  <span className="text-xs uppercase tracking-widest text-gold font-semibold">
                    Live Classroom Ready
                  </span>
                  <h3 className="text-xl font-bold text-white mt-1">
                    Quadratic Equations & Graphs
                  </h3>
                </div>
                <span className="px-3 py-1 rounded-full bg-emerald-500/20 text-emerald-300 text-xs font-semibold">
                  ● Live Now
                </span>
              </div>

              <div className="space-y-3 text-sm text-cream/80 mb-6">
                <div className="p-3.5 rounded-xl bg-white/5 flex justify-between">
                  <span>Recorded Lesson & Notes</span>
                  <span className="text-gold font-semibold">Included</span>
                </div>
                <div className="p-3.5 rounded-xl bg-white/5 flex justify-between">
                  <span>In-App Tutor Chat</span>
                  <span className="text-gold font-semibold">Active</span>
                </div>
              </div>

              <Link
                to="/signup"
                className="block w-full text-center py-3.5 rounded-xl bg-gold text-navy font-bold hover:bg-gold-light transition-colors"
              >
                Enter Student Portal
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* CORE FEATURES */}
      <section className="py-20 bg-white border-y border-navy/5">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-14">
            <span className="text-xs uppercase tracking-widest text-gold font-bold">
              Why Efficient Tutors
            </span>
            <h2 className="text-3xl sm:text-4xl font-bold text-navy mt-2">
              Everything a Student Needs in One Place
            </h2>
          </div>

          <div className="grid md:grid-cols-3 gap-8">
            {features.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="p-8 rounded-2xl bg-cream border border-navy/10 hover:border-gold/50 transition-all"
                >
                  <div className="w-12 h-12 rounded-xl bg-navy text-gold flex items-center justify-center mb-5">
                    <Icon className="w-6 h-6" />
                  </div>
                  <h3 className="text-xl font-bold text-navy mb-3">{item.title}</h3>
                  <p className="text-sm text-ink/75 leading-relaxed">{item.description}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* LEARNING TRACKS (AGES 8-29) */}
      <section className="py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between mb-12 gap-4">
            <div>
              <span className="text-xs uppercase tracking-widest text-gold font-bold">
                Tailored Pathways
              </span>
              <h2 className="text-3xl sm:text-4xl font-bold text-navy mt-2">
                Designed for Every Stage of Learning
              </h2>
            </div>
            <Link to="/services" className="text-sm font-semibold text-navy hover:text-gold inline-flex items-center gap-1">
              View all programs <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="grid md:grid-cols-3 gap-6">
            {ageTracks.map((track) => (
              <div
                key={track.title}
                className="p-7 rounded-2xl bg-white border border-navy/10 shadow-sm flex flex-col justify-between"
              >
                <div>
                  <span className="inline-block px-3 py-1 rounded-full bg-navy/5 text-navy text-xs font-bold mb-4">
                    {track.badge}
                  </span>
                  <h3 className="text-xl font-bold text-navy mb-2">{track.title}</h3>
                  <p className="text-sm text-ink/75 leading-relaxed">{track.detail}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA BANNER */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="rounded-3xl bg-navy text-cream px-8 py-14 text-center shadow-xl">
          <h2 className="text-3xl sm:text-4xl font-bold text-white mb-4">
            Ready to Experience Truly Efficient Learning?
          </h2>
          <p className="text-cream/75 max-w-xl mx-auto mb-8">
            Create your free student account or choose a tutoring package to unlock live
            classes, study materials, and direct tutor support.
          </p>
          <Link
            to="/signup"
            className="inline-flex items-center gap-2 px-8 py-4 rounded-full bg-gold text-navy font-bold hover:bg-gold-light transition-colors"
          >
            Get Started Today <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </section>
    </div>
  );
}