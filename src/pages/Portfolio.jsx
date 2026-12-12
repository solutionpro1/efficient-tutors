import { Link } from "react-router-dom";
import { BookOpen, TrendingUp, Clock, ArrowRight } from "lucide-react";

const caseStudies = [
  {
    track: "Secondary & Exam Prep (Ages 14–18)",
    title: "Structured Mathematics & Further Maths Mastery",
    challenge:
      "Students struggled to keep up with fragmented class links, missed worksheets, and last-minute exam revision.",
    approach:
      "Moved all weekly live sessions, recorded topic breakdowns, and worked past-question PDFs into a single organized learning track.",
    highlights: ["Weekly live problem-solving", "24/7 video replays", "Direct in-app homework Q&A"],
  },
  {
    track: "Foundational Learning (Ages 8–13)",
    title: "Confidence Building in Core Numeracy & Literacy",
    challenge:
      "Younger learners needed a calm, distraction-free environment without parents having to manage WhatsApp groups.",
    approach:
      "Introduced bite-sized visual lessons, guided worksheets, and scheduled tutor check-ins inside one parent-friendly portal.",
    highlights: ["Clear step-by-step modules", "Safe in-app tutor messaging", "Monthly progress summaries"],
  },
  {
    track: "University & Career Skills (Ages 19–29)",
    title: "Quantitative Methods & Coursework Support",
    challenge:
      "Busy university students and young professionals needed flexible review materials alongside live 1-on-1 coaching.",
    approach:
      "Paired on-demand recorded lectures with targeted live coaching sessions focused on real coursework and exams.",
    highlights: ["Flexible self-paced library", "Targeted 1-on-1 live sessions", "Downloadable formula sheets"],
  },
];

export default function Portfolio() {
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 space-y-16">
      <div className="max-w-3xl">
        <span className="text-xs uppercase tracking-widest text-gold font-bold">
          Portfolio & Case Studies
        </span>
        <h1 className="text-4xl sm:text-5xl font-bold text-navy mt-3 mb-5">
          How Efficient Tutors Delivers Results
        </h1>
        <p className="text-lg text-ink/75 leading-relaxed">
          Explore how our all-in-one learning workflow supports learners across primary,
          secondary, and university stages.
        </p>
      </div>

      {/* Case Studies */}
      <div className="space-y-8">
        {caseStudies.map((item) => (
          <div
            key={item.title}
            className="p-8 sm:p-10 rounded-3xl bg-white border border-navy/10 shadow-sm grid lg:grid-cols-12 gap-8 items-start"
          >
            <div className="lg:col-span-7 space-y-4">
              <span className="inline-block px-3 py-1 rounded-full bg-gold/15 text-navy text-xs font-bold">
                {item.track}
              </span>
              <h2 className="text-2xl sm:text-3xl font-bold text-navy">{item.title}</h2>
              <div className="space-y-3 text-sm text-ink/75 leading-relaxed">
                <p>
                  <strong className="text-navy">The Challenge:</strong> {item.challenge}
                </p>
                <p>
                  <strong className="text-navy">Our Approach:</strong> {item.approach}
                </p>
              </div>
            </div>

            <div className="lg:col-span-5 bg-cream rounded-2xl p-6 border border-navy/5 space-y-4">
              <h3 className="text-sm uppercase tracking-wider font-bold text-navy flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-gold" /> Key Program Pillars
              </h3>
              <ul className="space-y-2.5 text-sm text-navy/85">
                {item.highlights.map((hl) => (
                  <li key={hl} className="flex items-center gap-2.5">
                    <BookOpen className="w-4 h-4 text-gold shrink-0" />
                    <span>{hl}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        ))}
      </div>

      {/* Bottom CTA */}
      <div className="rounded-3xl bg-navy text-cream p-10 flex flex-col md:flex-row items-center justify-between gap-6">
        <div className="flex items-start gap-4">
          <div className="w-11 h-11 rounded-xl bg-gold/20 text-gold flex items-center justify-center shrink-0">
            <Clock className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-2xl font-bold text-white">Ready to start your own track?</h2>
            <p className="text-sm text-cream/75 mt-1">
              Pick a tutoring package and get instant access to your student dashboard.
            </p>
          </div>
        </div>
        <Link
          to="/pricing"
          className="inline-flex items-center gap-2 px-7 py-3.5 rounded-full bg-gold text-navy font-bold hover:bg-gold-light transition-colors shrink-0"
        >
          View Packages <ArrowRight className="w-4 h-4" />
        </Link>
      </div>
    </div>
  );
}