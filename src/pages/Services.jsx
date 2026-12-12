import { Link } from "react-router-dom";
import { Video, PlayCircle, MessageSquare, FileText, CheckCircle2 } from "lucide-react";

const offerings = [
  {
    icon: Video,
    title: "Live In-Browser Online Classes",
    description:
      "Attend scheduled 1-on-1 or small-group sessions directly inside your student dashboard—zero external links needed.",
    points: ["Interactive audio, video & screen sharing", "Automatic session reminders", "Instant attendance tracking"],
  },
  {
    icon: PlayCircle,
    title: "On-Demand Video Lessons",
    description:
      "Missed a concept? Rewatch clear, structured topic breakdowns anytime from your phone or laptop.",
    points: ["Organized by subject and level", "Replayable 24/7", "Paired with summary notes"],
  },
  {
    icon: FileText,
    title: "Downloadable Study Materials",
    description:
      "Curated worksheets, past questions, and revision guides uploaded directly by your tutor.",
    points: ["PDF notes & practice drills", "Exam-focused worked examples", "Progress checkpoints"],
  },
  {
    icon: MessageSquare,
    title: "Direct In-App Tutor Chat",
    description:
      "Message your tutor inside the portal whenever you get stuck on homework—no WhatsApp distractions.",
    points: ["Safe, moderated academic space", "Fast feedback on questions", "All study conversations in one place"],
  },
];

export default function Services() {
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 space-y-16">
      <div className="max-w-3xl">
        <span className="text-xs uppercase tracking-widest text-gold font-bold">
          Services & Offerings
        </span>
        <h1 className="text-4xl sm:text-5xl font-bold text-navy mt-3 mb-5">
          Everything Built Into One Portal
        </h1>
        <p className="text-lg text-ink/75">
          From foundational primary support to university coursework, every student gets
          the complete Efficient Tutors toolkit.
        </p>
      </div>

      <div className="grid md:grid-cols-2 gap-8">
        {offerings.map((item) => {
          const Icon = item.icon;
          return (
            <div
              key={item.title}
              className="p-8 rounded-2xl bg-white border border-navy/10 shadow-sm space-y-4"
            >
              <div className="w-12 h-12 rounded-xl bg-navy text-gold flex items-center justify-center">
                <Icon className="w-6 h-6" />
              </div>
              <h2 className="text-2xl font-bold text-navy">{item.title}</h2>
              <p className="text-sm text-ink/75 leading-relaxed">{item.description}</p>
              <ul className="space-y-2 pt-2">
                {item.points.map((pt) => (
                  <li key={pt} className="flex items-center gap-2 text-sm text-navy/85">
                    <CheckCircle2 className="w-4 h-4 text-gold shrink-0" />
                    {pt}
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </div>

      <div className="text-center pt-4">
        <Link
          to="/pricing"
          className="inline-block px-8 py-4 rounded-full bg-navy text-cream font-semibold hover:bg-navy-light transition-colors"
        >
          See Tutoring Packages & Pricing
        </Link>
      </div>
    </div>
  );
}