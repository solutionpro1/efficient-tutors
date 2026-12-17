import { Link } from "react-router-dom";
import {
  Target,
  Award,
  Users,
  Globe,
  Video,
  BookOpen,
  ArrowRight,
  CheckCircle2,
} from "lucide-react";
import { SITE, SUBJECT_TRACKS } from "../data/siteContent";

const values = [
  {
    icon: Video,
    title: "Built-In Live Classroom, Zero Clutter",
    text: "No more hunting through scattered chats for meeting links or lost worksheets. Live classes, recorded videos, downloadable PDFs, and tutor messaging all live inside one organized portal.",
  },
  {
    icon: Award,
    title: "Clarity Over Cramming",
    text: "We break down challenging topics across Mathematics, English, Sciences, and Social Sciences into step-by-step lessons backed by past-question drills and proven exam techniques.",
  },
  {
    icon: Users,
    title: "Human & AI-Backed Mentorship",
    text: "Qualified tutors adapt pace and explanations to each learner—from foundational learners (ages 8–13) to WAEC, UTME, and university students—supported 24/7 by our AI Study Assistant.",
  },
];

const deliveryHighlights = [
  {
    icon: Target,
    title: "WAEC & UTME (JAMB) Focus",
    detail:
      "Structured revision plans, timed drills, and guided past-question walkthroughs designed to help students aim for 300+ in UTME and top WAEC grades.",
  },
  {
    icon: BookOpen,
    title: "Online & In-Person Options",
    detail:
      "Attend interactive in-browser live classes from home or arrange dedicated in-person tutorials tailored to your schedule.",
  },
  {
    icon: Globe,
    title: "International Students Welcome",
    detail:
      "Flexible online cohorts and digital study packs make it easy for learners outside Nigeria to study with experienced mentors from anywhere.",
  },
];

export default function About() {
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 space-y-20">
      {/* Header */}
      <section className="max-w-3xl space-y-5">
        <span className="text-xs uppercase tracking-widest text-gold font-bold">
          About {SITE.brandName}
        </span>
        <h1 className="text-4xl sm:text-5xl font-bold text-navy leading-tight">
          Personalized Tutoring Built for Real Academic Excellence.
        </h1>
        <p className="text-lg text-ink/75 leading-relaxed">
          {SITE.brandName} brings experienced teaching and modern learning tools
          together under one calm, focused roof. Whether you are preparing for
          WAEC and UTME in Nigeria, booking in-person tutorials, or joining
          remotely as an international student, every course combines built-in
          in-browser live classes, structured digital study guides, direct tutor
          chat, and round-the-clock AI study support.
        </p>
      </section>

      {/* Core Pillars */}
      <section className="grid md:grid-cols-3 gap-8">
        {values.map((item) => {
          const Icon = item.icon;
          return (
            <div
              key={item.title}
              className="p-8 rounded-2xl bg-white border border-navy/10 shadow-sm hover:border-gold/40 transition-colors"
            >
              <div className="w-12 h-12 rounded-xl bg-navy text-gold flex items-center justify-center mb-5">
                <Icon className="w-6 h-6" />
              </div>
              <h2 className="text-xl font-bold text-navy mb-3">{item.title}</h2>
              <p className="text-sm text-ink/75 leading-relaxed">{item.text}</p>
            </div>
          );
        })}
      </section>

      {/* Who We Serve & How We Teach */}
      <section className="bg-white rounded-3xl border border-navy/10 p-8 sm:p-12 shadow-sm space-y-10">
        <div className="max-w-2xl">
          <span className="text-xs uppercase tracking-widest text-gold font-bold">
            How We Support Every Learner
          </span>
          <h2 className="text-3xl font-bold text-navy mt-2">
            Flexible Programs Built Around Your Goals
          </h2>
        </div>

        <div className="grid md:grid-cols-3 gap-6">
          {deliveryHighlights.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                className="p-6 rounded-2xl bg-cream/70 border border-navy/10 space-y-3"
              >
                <Icon className="w-6 h-6 text-gold" />
                <h3 className="text-lg font-bold text-navy">{item.title}</h3>
                <p className="text-sm text-ink/75 leading-relaxed">
                  {item.detail}
                </p>
              </div>
            );
          })}
        </div>

        <div className="pt-6 border-t border-navy/10">
          <p className="text-xs uppercase tracking-widest font-bold text-navy/60 mb-4">
            Core Academic Tracks
          </p>
          <div className="flex flex-wrap gap-3">
            {SUBJECT_TRACKS.map((subject) => (
              <span
                key={subject.name}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-navy/5 text-navy text-sm font-semibold"
              >
                <CheckCircle2 className="w-4 h-4 text-gold" />
                {subject.name}
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* Bottom CTA */}
      <section className="rounded-3xl bg-navy text-cream p-10 flex flex-col md:flex-row items-center justify-between gap-6 shadow-xl">
        <div className="max-w-xl">
          <h2 className="text-2xl sm:text-3xl font-bold text-white">
            Ready to start learning with {SITE.brandName}?
          </h2>
          <p className="text-cream/75 mt-2">
            Create your free student account to explore courses, join built-in
            live classes, or reach out about personalized in-person tutoring.
          </p>
        </div>
        <div className="flex flex-wrap gap-3 shrink-0">
          <Link
            to="/signup"
            className="inline-flex items-center gap-2 px-7 py-3.5 rounded-full bg-gold text-navy font-bold hover:bg-gold-light transition-colors"
          >
            Register Now <ArrowRight className="w-4 h-4" />
          </Link>
          <Link
            to="/services"
            className="inline-flex items-center gap-2 px-6 py-3.5 rounded-full border border-white/25 text-cream font-semibold hover:border-gold hover:text-gold transition-colors"
          >
            Explore Services
          </Link>
        </div>
      </section>
    </div>
  );
}