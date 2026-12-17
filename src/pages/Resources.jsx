import { useState } from "react";
import { Link } from "react-router-dom";
import {
  FileText,
  PlayCircle,
  Clock,
  ArrowRight,
  Sparkles,
  BookOpen,
  ChevronDown,
  ChevronUp,
  CheckCircle2,
} from "lucide-react";
import { SITE } from "../data/siteContent";
import { useAuth } from "../lib/AuthContext";

const categories = ["All", "WAEC & UTME", "Core Subjects", "Study Habits", "Parent Guides"];

const articles = [
  {
    id: 1,
    category: "WAEC & UTME",
    type: "Exam Guide",
    readTime: "5 min read",
    title: "How to Build a 4-Week WAEC & UTME Revision Plan That Works",
    summary:
      "Turn large syllabuses into focused 45-minute study blocks using timed past questions, active recall, and weekly tutor check-ins.",
    keyPoints: [
      "Audit past questions first to spot high-frequency syllabus topics.",
      "Pair 30 minutes of concept review with 15 minutes of timed drills.",
      "Rewatch recorded portal lessons on weak topics every weekend.",
    ],
  },
  {
    id: 2,
    category: "Core Subjects",
    type: "Checklist",
    readTime: "4 min read",
    title: "5 Common Algebra & Calculation Traps in Timed Math Exams",
    summary:
      "Avoid sign errors, factorizing mistakes, and unit-conversion slips across Mathematics, Physics, and Chemistry papers.",
    keyPoints: [
      "Always rewrite negative signs before expanding brackets.",
      "Convert all Physics and Chemistry units to SI before substituting values.",
      "Substitute your final answer back into the original equation when time allows.",
    ],
  },
  {
    id: 3,
    category: "Study Habits",
    type: "Video Note",
    readTime: "4 min read",
    title: "Why Learning Inside One Portal Beats Juggling External Links",
    summary:
      "Keeping built-in live classes, downloadable PDF notes, and tutor chat under one roof helps students retain more with fewer distractions.",
    keyPoints: [
      "Zero lost meeting links or buried worksheets in chat threads.",
      "Every recorded lesson sits directly beside its downloadable PDF notes.",
      "Use the 24/7 AI Study Assistant between live sessions whenever you get stuck.",
    ],
  },
  {
    id: 4,
    category: "Core Subjects",
    type: "Study Sheet",
    readTime: "5 min read",
    title: "Scoring High in English Comprehension, Lexis & Essay Writing",
    summary:
      "Practical structure tips for organizing arguments clearly, managing essay time, and answering inference questions accurately.",
    keyPoints: [
      "Spend the first 4 minutes outlining your essay paragraphs before writing.",
      "Base comprehension answers strictly on the passage rather than outside assumptions.",
      "Review common idioms, collocations, and sentence-structure patterns weekly.",
    ],
  },
  {
    id: 5,
    category: "Parent Guides",
    type: "Guide",
    readTime: "6 min read",
    title: "Supporting Students (Online or In-Person) Through Exam Season",
    summary:
      "Simple routines for creating a calm study space, tracking course progress, and balancing schoolwork for learners in Nigeria and abroad.",
    keyPoints: [
      "Keep a consistent class schedule and quiet study spot with minimal phone noise.",
      "Review weekly completed lessons and downloaded worksheets together.",
      "Reach out early through our tutor channels whenever a subject feels overwhelming.",
    ],
  },
];

const portalPacks = [
  {
    subject: "Mathematics",
    pack: "Quadratic Equations, Calculus & UTME Speed Drills (PDF + Video)",
  },
  {
    subject: "Sciences",
    pack: "WAEC Physics Formula Sheet, Chemistry Stoichiometry & Biology Diagrams",
  },
  {
    subject: "English Language",
    pack: "Essay Frameworks, Lexis & Structure Revision Pack",
  },
  {
    subject: "Social Sciences",
    pack: "Topic Summaries & Structured Exam Practice Sheets",
  },
];

export default function Resources() {
  const { user } = useAuth();
  const [activeCategory, setActiveCategory] = useState("All");
  const [expandedId, setExpandedId] = useState(null);

  const portalTarget = user ? "/dashboard/courses" : "/signup";
  const portalLabel = user ? "Open Learning Hub" : "Unlock Full Portal";

  const filtered =
    activeCategory === "All"
      ? articles
      : articles.filter((a) => a.category === activeCategory);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 space-y-16">
      {/* Header */}
      <section className="max-w-3xl space-y-4">
        <span className="inline-flex items-center gap-2 text-xs uppercase tracking-widest text-gold font-bold">
          <Sparkles className="w-3.5 h-3.5" /> Study Guides &amp; Portal Resources
        </span>
        <h1 className="text-4xl sm:text-5xl font-bold text-navy leading-tight">
          Study Guides, Worksheets &amp; Exam Insights
        </h1>
        <p className="text-lg text-ink/75 leading-relaxed">
          Practical revision strategies curated by {SITE.brandName}. Enrolled
          students unlock full recorded video lessons, downloadable PDF
          worksheets, built-in live classes, and 24/7 AI study support inside
          the Learning Hub.
        </p>
      </section>

      {/* Portal Study Packs Preview */}
      <section className="bg-white rounded-3xl border border-navy/10 p-7 sm:p-10 shadow-sm space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <span className="text-xs uppercase tracking-widest text-gold font-bold">
              Inside Your Learning Hub
            </span>
            <h2 className="text-2xl sm:text-3xl font-bold text-navy mt-1">
              Downloadable PDF Packs &amp; Video Lessons
            </h2>
          </div>
          <Link
            to={portalTarget}
            className="inline-flex items-center gap-1.5 text-sm font-bold text-navy hover:text-gold transition-colors"
          >
            {portalLabel} <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {portalPacks.map((item) => (
            <div
              key={item.subject}
              className="p-5 rounded-2xl bg-cream/70 border border-navy/10 flex flex-col justify-between space-y-3"
            >
              <div className="space-y-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-gold uppercase tracking-wider">
                  <BookOpen className="w-3.5 h-3.5" /> {item.subject}
                </span>
                <p className="text-sm font-semibold text-navy leading-snug">
                  {item.pack}
                </p>
              </div>
              <Link
                to={portalTarget}
                className="text-xs font-bold text-navy/75 hover:text-gold inline-flex items-center gap-1 pt-1"
              >
                {user ? "View in Courses" : "Sign up to access"}{" "}
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          ))}
        </div>
      </section>

      {/* Category Filter */}
      <section className="space-y-8">
        <div className="flex flex-wrap gap-2.5">
          {categories.map((cat) => (
            <button
              key={cat}
              onClick={() => setActiveCategory(cat)}
              className={`px-4 py-2 rounded-full text-sm font-semibold transition-colors ${
                activeCategory === cat
                  ? "bg-navy text-cream"
                  : "bg-white text-navy/80 border border-navy/15 hover:border-gold"
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {/* Articles Grid */}
        <div className="grid md:grid-cols-2 gap-8">
          {filtered.map((post) => {
            const isExpanded = expandedId === post.id;
            return (
              <article
                key={post.id}
                className="p-8 rounded-2xl bg-white border border-navy/10 shadow-sm flex flex-col justify-between space-y-5 hover:border-gold/60 transition-colors"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between text-xs font-semibold">
                    <span className="px-3 py-1 rounded-full bg-gold/15 text-navy">
                      {post.category}
                    </span>
                    <span className="flex items-center gap-1 text-ink/60">
                      <Clock className="w-3.5 h-3.5" /> {post.readTime}
                    </span>
                  </div>

                  <h2 className="text-2xl font-bold text-navy leading-snug">
                    {post.title}
                  </h2>
                  <p className="text-sm text-ink/75 leading-relaxed">
                    {post.summary}
                  </p>

                  {isExpanded && (
                    <div className="mt-4 p-4 rounded-xl bg-cream/80 border border-navy/10 space-y-2.5">
                      <p className="text-xs uppercase tracking-wider font-bold text-navy/70">
                        Key Takeaways
                      </p>
                      <ul className="space-y-2">
                        {post.keyPoints.map((pt) => (
                          <li
                            key={pt}
                            className="flex items-start gap-2 text-xs sm:text-sm text-navy/90"
                          >
                            <CheckCircle2 className="w-4 h-4 text-gold shrink-0 mt-0.5" />
                            <span>{pt}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>

                <div className="pt-4 border-t border-navy/5 flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => setExpandedId(isExpanded ? null : post.id)}
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-navy/80 hover:text-gold transition-colors"
                  >
                    {post.type === "Video Note" ? (
                      <PlayCircle className="w-4 h-4 text-gold" />
                    ) : (
                      <FileText className="w-4 h-4 text-gold" />
                    )}
                    {isExpanded ? "Hide Takeaways" : `Read ${post.type}`}
                    {isExpanded ? (
                      <ChevronUp className="w-3.5 h-3.5" />
                    ) : (
                      <ChevronDown className="w-3.5 h-3.5" />
                    )}
                  </button>

                  <Link
                    to={portalTarget}
                    className="inline-flex items-center gap-1 text-sm font-bold text-navy hover:text-gold transition-colors"
                  >
                    {portalLabel} <ArrowRight className="w-4 h-4" />
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Bottom CTA */}
      <section className="rounded-3xl bg-navy text-cream p-10 flex flex-col md:flex-row items-center justify-between gap-6 shadow-xl">
        <div className="max-w-xl">
          <h2 className="text-2xl sm:text-3xl font-bold text-white">
            Want full worksheets, videos &amp; live revision classes?
          </h2>
          <p className="text-cream/75 mt-2">
            Open your student account to download PDF study materials, join
            in-browser live classes, and ask our AI Study Assistant anytime.
          </p>
        </div>
        <Link
          to={portalTarget}
          className="inline-flex items-center gap-2 px-7 py-3.5 rounded-full bg-gold text-navy font-bold hover:bg-gold-light transition-colors shrink-0"
        >
          {user ? "Go to Courses" : "Create Free Account"}{" "}
          <ArrowRight className="w-4 h-4" />
        </Link>
      </section>
    </div>
  );
}