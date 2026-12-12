import { Link } from "react-router-dom";
import { Target, Award, Users, ArrowRight } from "lucide-react";

const values = [
  {
    icon: Target,
    title: "Built for Efficiency",
    text: "No more hunting through WhatsApp chats for class links or lost PDFs. Every lesson, recording, and message lives in one organized dashboard.",
  },
  {
    icon: Award,
    title: "Structured Academic Rigor",
    text: "Our curriculum blends clear step-by-step explanations with guided practice so students build lasting mastery, not just exam cramming.",
  },
  {
    icon: Users,
    title: "Human, Accessible Mentorship",
    text: "Whether a learner is 8 or 29, our tutors adapt pace and explanations to match how each student thinks best.",
  },
];

export default function About() {
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 space-y-20">
      {/* Header */}
      <section className="max-w-3xl">
        <span className="text-xs uppercase tracking-widest text-gold font-bold">
          About Efficient Tutors
        </span>
        <h1 className="text-4xl sm:text-5xl font-bold text-navy mt-3 mb-6 leading-tight">
          Education Without the Clutter.
        </h1>
        <p className="text-lg text-ink/75 leading-relaxed">
          Efficient Tutors was created to solve a simple frustration: online learning
          shouldn't require juggling five different apps. We bring study materials,
          recorded videos, live online classes, and direct tutor chat together under
          one calm, focused roof.
        </p>
      </section>

      {/* Values Grid */}
      <section className="grid md:grid-cols-3 gap-8">
        {values.map((item) => {
          const Icon = item.icon;
          return (
            <div
              key={item.title}
              className="p-8 rounded-2xl bg-white border border-navy/10 shadow-sm"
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

      {/* Bottom CTA */}
      <section className="rounded-3xl bg-navy text-cream p-10 flex flex-col md:flex-row items-center justify-between gap-6">
        <div>
          <h2 className="text-2xl sm:text-3xl font-bold text-white">
            Want to see how our classes work?
          </h2>
          <p className="text-cream/75 mt-2">
            Explore our tutoring tracks or pick a package to join your first live session.
          </p>
        </div>
        <Link
          to="/pricing"
          className="inline-flex items-center gap-2 px-7 py-3.5 rounded-full bg-gold text-navy font-bold hover:bg-gold-light transition-colors shrink-0"
        >
          View Packages <ArrowRight className="w-4 h-4" />
        </Link>
      </section>
    </div>
  );
}