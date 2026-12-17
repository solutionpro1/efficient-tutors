import { Link } from "react-router-dom";
import {
  Video,
  PlayCircle,
  MessageSquare,
  FileText,
  CheckCircle2,
  GraduationCap,
  Users,
  Globe,
  ArrowRight,
  Sparkles,
} from "lucide-react";
import { SITE, SUBJECT_TRACKS } from "../data/siteContent";

const programs = [
  {
    icon: GraduationCap,
    badge: "Most Popular",
    title: "WAEC & UTME (JAMB) Online Classes",
    description:
      "Structured exam preparation combining built-in in-browser live classes, topic-by-topic study guides, and past-question walkthroughs aimed at 300+ UTME scores and strong WAEC grades.",
    points: [
      "Live interactive revision inside your dashboard",
      "Worked past questions & timed exam techniques",
      "Downloadable PDF summary sheets for every topic",
    ],
  },
  {
    icon: Users,
    badge: "Online & In-Person",
    title: "1-on-1 & Small-Group Tutorials",
    description:
      "Tailored academic coaching across Mathematics, English, Sciences, and Social Sciences—available online through our portal or via scheduled in-person sessions.",
    points: [
      "Paced to match each student (ages 8 to 29)",
      "Focused homework help & weak-topic recovery",
      "Flexible scheduling for busy school calendars",
    ],
  },
  {
    icon: Globe,
    badge: "Worldwide Access",
    title: "International Student Program",
    description:
      "Remote live classes and self-paced study packs built for learners outside Nigeria who want experienced, exam-aligned mentorship from anywhere in the world.",
    points: [
      "In-browser classroom with zero external links",
      "24/7 access to recorded lessons & worksheets",
      "Direct tutor messaging & AI Study Assistant",
    ],
  },
];

const portalTools = [
  {
    icon: Video,
    title: "Built-In In-Browser Live Classes",
    description:
      "Join scheduled interactive sessions directly inside your student dashboard—no switching between external meeting links or scattered chats.",
    points: [
      "Interactive audio, video & screen sharing",
      "Clear session schedule inside your portal",
      "One-click entry from laptop or phone",
    ],
  },
  {
    icon: PlayCircle,
    title: "On-Demand Video Lessons",
    description:
      "Need to revise a tough topic? Rewatch clear, structured video breakdowns anytime at your own pace.",
    points: [
      "Organized by course and age track",
      "Replayable 24/7 before tests and exams",
      "Paired directly with lesson worksheets",
    ],
  },
  {
    icon: FileText,
    title: "Downloadable PDF Study Materials",
    description:
      "Curated notes, revision sheets, and practice drills uploaded straight into each lesson by your tutor.",
    points: [
      "Direct PDF downloads inside each course",
      "Step-by-step worked examples",
      "Organized neatly by week and topic",
    ],
  },
  {
    icon: MessageSquare,
    title: "In-App Tutor Chat & AI Study Help",
    description:
      "Ask questions inside dedicated course channels and get quick step-by-step explanations anytime from our built-in AI Study Assistant.",
    points: [
      "Focused, distraction-free academic space",
      "Direct feedback from qualified tutors",
      "Instant 24/7 study guidance between classes",
    ],
  },
];

export default function Services() {
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 space-y-20">
      {/* Header */}
      <section className="max-w-3xl space-y-5">
        <span className="inline-flex items-center gap-2 text-xs uppercase tracking-widest text-gold font-bold">
          <Sparkles className="w-3.5 h-3.5" /> Programs &amp; Portal Services
        </span>
        <h1 className="text-4xl sm:text-5xl font-bold text-navy leading-tight">
          Structured Tutoring Built Into One Smart Portal.
        </h1>
        <p className="text-lg text-ink/75 leading-relaxed">
          From foundational school support to intensive WAEC, UTME (JAMB), and
          international exam prep, {SITE.brandName} gives every learner built-in
          in-browser live classes, curated study materials, and responsive
          mentorship.
        </p>
      </section>

      {/* 3 Core Programs */}
      <section className="space-y-8">
        <div>
          <span className="text-xs uppercase tracking-widest text-gold font-bold">
            Tutoring Programs
          </span>
          <h2 className="text-3xl font-bold text-navy mt-2">
            Choose the Learning Format That Fits You
          </h2>
        </div>

        <div className="grid lg:grid-cols-3 gap-6">
          {programs.map((program) => {
            const Icon = program.icon;
            return (
              <div
                key={program.title}
                className="p-7 rounded-2xl bg-white border border-navy/10 shadow-sm hover:border-gold/50 transition-all flex flex-col justify-between space-y-6"
              >
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <div className="w-12 h-12 rounded-xl bg-navy text-gold flex items-center justify-center">
                      <Icon className="w-6 h-6" />
                    </div>
                    <span className="px-3 py-1 rounded-full bg-gold/15 text-navy text-xs font-bold">
                      {program.badge}
                    </span>
                  </div>
                  <h3 className="text-xl font-bold text-navy">
                    {program.title}
                  </h3>
                  <p className="text-sm text-ink/75 leading-relaxed">
                    {program.description}
                  </p>
                  <ul className="space-y-2 pt-1">
                    {program.points.map((pt) => (
                      <li
                        key={pt}
                        className="flex items-start gap-2 text-sm text-navy/85"
                      >
                        <CheckCircle2 className="w-4 h-4 text-gold shrink-0 mt-0.5" />
                        <span>{pt}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <Link
                  to={
                    program.badge === "Online & In-Person"
                      ? "/contact"
                      : "/signup"
                  }
                  className="inline-flex items-center gap-1.5 text-sm font-bold text-navy hover:text-gold transition-colors"
                >
                  {program.badge === "Online & In-Person"
                    ? "Request a session"
                    : "Enroll in portal"}
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            );
          })}
        </div>
      </section>

      {/* Core Subjects Strip */}
      <section className="bg-white rounded-3xl border border-navy/10 p-8 sm:p-10 shadow-sm space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <span className="text-xs uppercase tracking-widest text-gold font-bold">
              Subjects Covered
            </span>
            <h2 className="text-2xl sm:text-3xl font-bold text-navy mt-1">
              Core Tracks Across Every Level
            </h2>
          </div>
          <Link
            to="/resources"
            className="text-sm font-semibold text-navy hover:text-gold inline-flex items-center gap-1"
          >
            Preview study resources <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {SUBJECT_TRACKS.map((subject) => (
            <div
              key={subject.name}
              className="p-5 rounded-2xl bg-cream/70 border border-navy/10 space-y-2"
            >
              <h3 className="text-lg font-bold text-navy">{subject.name}</h3>
              <p className="text-xs sm:text-sm text-ink/75 leading-relaxed">
                {subject.topics}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Portal Toolkit */}
      <section className="space-y-8">
        <div>
          <span className="text-xs uppercase tracking-widest text-gold font-bold">
            Inside Your Dashboard
          </span>
          <h2 className="text-3xl font-bold text-navy mt-2">
            Every Tool You Need in One Place
          </h2>
        </div>

        <div className="grid md:grid-cols-2 gap-8">
          {portalTools.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                className="p-8 rounded-2xl bg-white border border-navy/10 shadow-sm space-y-4"
              >
                <div className="w-12 h-12 rounded-xl bg-navy text-gold flex items-center justify-center">
                  <Icon className="w-6 h-6" />
                </div>
                <h3 className="text-2xl font-bold text-navy">{item.title}</h3>
                <p className="text-sm text-ink/75 leading-relaxed">
                  {item.description}
                </p>
                <ul className="space-y-2 pt-2">
                  {item.points.map((pt) => (
                    <li
                      key={pt}
                      className="flex items-center gap-2 text-sm text-navy/85"
                    >
                      <CheckCircle2 className="w-4 h-4 text-gold shrink-0" />
                      {pt}
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      </section>

      {/* Bottom CTA */}
      <section className="rounded-3xl bg-navy text-cream p-10 flex flex-col md:flex-row items-center justify-between gap-6 shadow-xl">
        <div className="max-w-xl">
          <h2 className="text-2xl sm:text-3xl font-bold text-white">
            Ready to join your first live class?
          </h2>
          <p className="text-cream/75 mt-2">
            Explore our packages or create your student account to start
            learning right away.
          </p>
        </div>
        <div className="flex flex-wrap gap-3 shrink-0">
          <Link
            to="/pricing"
            className="inline-flex items-center gap-2 px-7 py-3.5 rounded-full bg-gold text-navy font-bold hover:bg-gold-light transition-colors"
          >
            See Packages &amp; Pricing <ArrowRight className="w-4 h-4" />
          </Link>
          <Link
            to="/contact"
            className="inline-flex items-center gap-2 px-6 py-3.5 rounded-full border border-white/25 text-cream font-semibold hover:border-gold hover:text-gold transition-colors"
          >
            Book In-Person
          </Link>
        </div>
      </section>
    </div>
  );
}