import { Link } from "react-router-dom";
import {
  Video,
  BookOpen,
  MessageSquare,
  ShieldCheck,
  ArrowRight,
  Sparkles,
  GraduationCap,
  Globe,
  CheckCircle2,
} from "lucide-react";
import { SITE, SUBJECT_TRACKS, PROGRAM_FEATURES } from "../data/siteContent";

const featureIcons = [
  Video,
  BookOpen,
  GraduationCap,
  ShieldCheck,
  MessageSquare,
  Globe,
];

const ageTracks = [
  {
    badge: "Ages 8 – 13",
    title: "Foundational Mastery",
    detail:
      "Confidence-building lessons in Mathematics, English, and Sciences with structured, student-friendly guidance.",
  },
  {
    badge: "Ages 14 – 18",
    title: "WAEC, UTME & Exam Prep",
    detail:
      "Targeted coaching for WAEC, UTME (JAMB), IGCSE, and SAT—with past-question drills, study guides, and live revision built for top scores.",
  },
  {
    badge: "Ages 19 – 29 • Global",
    title: "University & International",
    detail:
      "Advanced coursework support, quantitative reasoning, and flexible online cohorts open to international students worldwide.",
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
              {SITE.audienceNote}
            </div>

            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-bold text-navy leading-[1.12]">
              Your Pathway to{" "}
              <span className="text-gold">Academic Excellence.</span>
            </h1>

            <p className="text-lg text-ink/75 max-w-xl leading-relaxed">
              Master Mathematics, English, Sciences, and Social Sciences with
              built-in in-browser live classes, downloadable PDF worksheets,
              direct tutor chat, and 24/7 AI study support—all in one focused
              portal.
            </p>

            <div className="flex flex-wrap gap-4 pt-2">
              <Link
                to="/signup"
                className="inline-flex items-center gap-2 px-7 py-3.5 rounded-full bg-navy text-cream font-semibold hover:bg-navy-light transition-all shadow-md"
              >
                Start Learning Free <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to="/services"
                className="inline-flex items-center gap-2 px-7 py-3.5 rounded-full border border-navy/20 text-navy font-semibold hover:border-navy transition-all"
              >
                Explore Programs
              </Link>
            </div>

            <div className="pt-4 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-ink/70">
              <span className="flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-gold" /> Built-In Live Classroom
              </span>
              <span className="flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-gold" /> Online &amp; In-Person
              </span>
              <span className="flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-gold" /> Qualified Expert Tutors
              </span>
            </div>
          </div>

          {/* Right Visual Card: Live Classroom Preview */}
          <div className="lg:col-span-5">
            <div className="bg-navy text-cream rounded-3xl p-7 shadow-2xl border border-gold/20 relative">
              <div className="flex items-center justify-between border-b border-white/10 pb-4 mb-5">
                <div>
                  <span className="text-xs uppercase tracking-widest text-gold font-semibold">
                    In-Browser Classroom Ready
                  </span>
                  <h3 className="text-xl font-bold text-white mt-1">
                    UTME Math: Quadratic Equations
                  </h3>
                </div>
                <span className="px-3 py-1 rounded-full bg-emerald-500/20 text-emerald-300 text-xs font-semibold shrink-0">
                  ● Live Now
                </span>
              </div>

              <div className="space-y-3 text-sm text-cream/80 mb-6">
                <div className="p-3.5 rounded-xl bg-white/5 flex justify-between">
                  <span>In-Browser Live Video</span>
                  <span className="text-gold font-semibold">No External Links</span>
                </div>
                <div className="p-3.5 rounded-xl bg-white/5 flex justify-between">
                  <span>Recorded Lessons &amp; PDFs</span>
                  <span className="text-gold font-semibold">Included</span>
                </div>
                <div className="p-3.5 rounded-xl bg-white/5 flex justify-between">
                  <span>Tutor Chat &amp; AI Study Help</span>
                  <span className="text-gold font-semibold">24/7 Active</span>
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
              Why {SITE.brandName}
            </span>
            <h2 className="text-3xl sm:text-4xl font-bold text-navy mt-2">
              Everything a Student Needs to Excel
            </h2>
          </div>

          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {PROGRAM_FEATURES.map((item, idx) => {
              const Icon = featureIcons[idx] || Sparkles;
              return (
                <div
                  key={item.title}
                  className="p-7 rounded-2xl bg-cream border border-navy/10 hover:border-gold/50 transition-all"
                >
                  <div className="w-12 h-12 rounded-xl bg-navy text-gold flex items-center justify-center mb-5">
                    <Icon className="w-6 h-6" />
                  </div>
                  <h3 className="text-xl font-bold text-navy mb-2.5">
                    {item.title}
                  </h3>
                  <p className="text-sm text-ink/75 leading-relaxed">
                    {item.description}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* CORE SUBJECTS */}
      <section className="py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between mb-12 gap-4">
            <div>
              <span className="text-xs uppercase tracking-widest text-gold font-bold">
                Subject Coverage
              </span>
              <h2 className="text-3xl sm:text-4xl font-bold text-navy mt-2">
                Focused Coaching Across Core Subjects
              </h2>
            </div>
            <Link
              to="/resources"
              className="text-sm font-semibold text-navy hover:text-gold inline-flex items-center gap-1"
            >
              Browse study resources <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {SUBJECT_TRACKS.map((subject) => (
              <div
                key={subject.name}
                className="p-6 rounded-2xl bg-white border border-navy/10 shadow-sm hover:border-gold/50 transition-all space-y-3"
              >
                <div className="inline-flex items-center gap-2 text-gold font-bold text-xs uppercase tracking-wider">
                  <CheckCircle2 className="w-4 h-4" /> Core Track
                </div>
                <h3 className="text-xl font-bold text-navy">{subject.name}</h3>
                <p className="text-sm text-ink/75 leading-relaxed">
                  {subject.topics}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* LEARNING TRACKS (AGES 8-29) */}
      <section className="py-20 bg-white border-t border-navy/5">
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
            <Link
              to="/services"
              className="text-sm font-semibold text-navy hover:text-gold inline-flex items-center gap-1"
            >
              View all programs <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="grid md:grid-cols-3 gap-6">
            {ageTracks.map((track) => (
              <div
                key={track.title}
                className="p-7 rounded-2xl bg-cream/60 border border-navy/10 shadow-sm flex flex-col justify-between"
              >
                <div>
                  <span className="inline-block px-3 py-1 rounded-full bg-navy/5 text-navy text-xs font-bold mb-4">
                    {track.badge}
                  </span>
                  <h3 className="text-xl font-bold text-navy mb-2">
                    {track.title}
                  </h3>
                  <p className="text-sm text-ink/75 leading-relaxed">
                    {track.detail}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA BANNER */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="rounded-3xl bg-navy text-cream px-8 py-14 text-center shadow-xl">
          <span className="inline-block text-xs uppercase tracking-widest text-gold font-bold mb-3">
            Online Worldwide • In-Person Available
          </span>
          <h2 className="text-3xl sm:text-4xl font-bold text-white mb-4">
            Ready to Secure Your Spot?
          </h2>
          <p className="text-cream/75 max-w-xl mx-auto mb-8">
            Create your student account to unlock built-in live classes,
            downloadable study materials, direct tutor chat, and guided WAEC &amp;
            UTME preparation.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-4">
            <Link
              to="/signup"
              className="inline-flex items-center gap-2 px-8 py-4 rounded-full bg-gold text-navy font-bold hover:bg-gold-light transition-colors"
            >
              Register Now <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              to="/contact"
              className="inline-flex items-center gap-2 px-8 py-4 rounded-full border border-white/25 text-cream font-semibold hover:border-gold hover:text-gold transition-colors"
            >
              Inquire About In-Person Classes
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}