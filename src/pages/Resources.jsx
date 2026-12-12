import { useState } from "react";
import { Link } from "react-router-dom";
import { FileText, PlayCircle, Clock, ArrowRight } from "lucide-react";

const categories = ["All", "Exam Prep", "Study Habits", "Parent Guides"];

const articles = [
  {
    id: 1,
    category: "Exam Prep",
    type: "Guide",
    readTime: "5 min read",
    title: "How to Build a 4-Week Revision Timetable That Actually Works",
    summary:
      "Break large syllabuses into focused 45-minute study blocks with active recall and spaced practice.",
  },
  {
    id: 2,
    category: "Study Habits",
    type: "Video Note",
    readTime: "4 min read",
    title: "Why Switching Between Apps Kills Study Focus (And What to Do Instead)",
    summary:
      "Keeping notes, videos, and tutor questions in one workspace helps students retain significantly more per session.",
  },
  {
    id: 3,
    category: "Parent Guides",
    type: "Guide",
    readTime: "6 min read",
    title: "Supporting Learners Aged 8–13 Through Online Classes",
    summary:
      "Simple routines for setting up a calm study corner, tracking weekly milestones, and encouraging independent problem-solving.",
  },
  {
    id: 4,
    category: "Exam Prep",
    type: "Checklist",
    readTime: "3 min read",
    title: "5 Common Algebra Mistakes Students Make Under Timed Conditions",
    summary:
      "Spot sign errors, factorizing traps, and pacing mistakes before exam day with our quick self-check list.",
  },
];

export default function Resources() {
  const [activeCategory, setActiveCategory] = useState("All");

  const filtered =
    activeCategory === "All"
      ? articles
      : articles.filter((a) => a.category === activeCategory);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 space-y-12">
      <div className="max-w-3xl">
        <span className="text-xs uppercase tracking-widest text-gold font-bold">
          Blog & Learning Resources
        </span>
        <h1 className="text-4xl sm:text-5xl font-bold text-navy mt-3 mb-4">
          Study Guides & Insights
        </h1>
        <p className="text-lg text-ink/75">
          Practical tips, revision strategies, and learning guides curated by Efficient
          Tutors. Enrolled students unlock full downloadable worksheets and video lessons
          inside the portal.
        </p>
      </div>

      {/* Category Filter */}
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
        {filtered.map((post) => (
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

              <h2 className="text-2xl font-bold text-navy leading-snug">{post.title}</h2>
              <p className="text-sm text-ink/75 leading-relaxed">{post.summary}</p>
            </div>

            <div className="pt-4 border-t border-navy/5 flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-navy/70">
                {post.type === "Video Note" ? (
                  <PlayCircle className="w-4 h-4 text-gold" />
                ) : (
                  <FileText className="w-4 h-4 text-gold" />
                )}
                {post.type}
              </span>
              <Link
                to="/signup"
                className="inline-flex items-center gap-1 text-sm font-bold text-navy hover:text-gold transition-colors"
              >
                Access Full Portal <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}