import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  BookOpen,
  Video,
  MessageSquare,
  ClipboardCheck,
  Shield,
  LogOut,
  ArrowRight,
  Award,
  Sparkles,
  Calendar,
  Clock,
} from "lucide-react";
import { useAuth } from "../../lib/AuthContext";
import { supabase } from "../../lib/supabase";
import { SITE } from "../../data/siteContent";
import BrandLogo from "../../components/BrandLogo";
import StudyPlanSetup from "./StudyPlanSetup";

function format12Hour(timeStr) {
  if (!timeStr) return "";
  const [hRaw, m] = timeStr.slice(0, 5).split(":").map(Number);
  const period = hRaw >= 12 ? "PM" : "AM";
  const h12 = hRaw % 12 === 0 ? 12 : hRaw % 12;
  return `${h12}:${String(m).padStart(2, "0")} ${period}`;
}

export default function Dashboard() {
  const { user, profile, signOut } = useAuth();
  const navigate = useNavigate();

  const [stats, setStats] = useState({
    enrollments: 0,
    attempts: 0,
    bestScore: null,
  });
  const [studyPlans, setStudyPlans] = useState([]);
  const [planLoaded, setPlanLoaded] = useState(false);
  const [skipSetup, setSkipSetup] = useState(false);

  const isAdmin = ["admin", "super_admin"].includes(profile?.role);
  const isTutor = profile?.role === "tutor";
  const isStudent = !isAdmin && !isTutor;

  const roleLabel =
    profile?.role === "super_admin"
      ? "Super Admin"
      : profile?.role === "admin"
      ? "Admin"
      : isTutor
      ? "Tutor"
      : "Student";

  const loadDashboardData = useCallback(async () => {
    if (!user) return;

    const [
      { count: enrollCount },
      { data: attemptRows },
      { data: planRows, error: planErr },
    ] = await Promise.all([
      supabase
        .from("enrollments")
        .select("id", { count: "exact", head: true })
        .eq("student_id", user.id),
      supabase
        .from("quiz_attempts")
        .select("score, total_questions")
        .eq("student_id", user.id),
      supabase
        .from("student_course_plans")
        .select(
          "id, subject_name, frequency_type, contacts_count, status, course_appointments(id, frequency_type, day_of_week, appointment_date, start_time, end_time)"
        )
        .eq("student_id", user.id)
        .order("created_at", { ascending: true }),
    ]);

    const attemptsList = attemptRows || [];
    const best =
      attemptsList.length > 0
        ? Math.max(
            ...attemptsList.map((a) =>
              Math.round((a.score / Math.max(1, a.total_questions)) * 100)
            )
          )
        : null;

    setStats({
      enrollments: enrollCount || 0,
      attempts: attemptsList.length,
      bestScore: best,
    });

    if (!planErr) {
      setStudyPlans(planRows || []);
    }
    setPlanLoaded(true);
  }, [user]);

  useEffect(() => {
    loadDashboardData();
  }, [loadDashboardData]);

  async function handleLogout() {
    await signOut();
    navigate("/login");
  }

  // First-time student onboarding: open the Subject & 1-Hour Appointment form right after login
  if (isStudent && planLoaded && studyPlans.length === 0 && !skipSetup) {
    return (
      <div className="max-w-5xl mx-auto px-4 pt-8 pb-12 space-y-4">
        <div className="rounded-2xl bg-navy text-cream px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="text-xs uppercase tracking-widest text-gold font-bold">
              Step 1 of Your Student Setup
            </p>
            <p className="text-sm text-cream/90">
              Welcome,{" "}
              <strong>
                {profile?.full_name || user?.email?.split("@")[0] || "Scholar"}
              </strong>
              ! Tell us the subject(s) you want and book your 1-hour contact
              appointments below.
            </p>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setSkipSetup(true)}
              className="text-xs font-semibold text-cream/80 hover:text-gold transition-colors"
            >
              Skip for now →
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-white/20 text-xs font-semibold hover:border-gold hover:text-gold transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" /> Sign Out
            </button>
          </div>
        </div>

        <StudyPlanSetup onComplete={loadDashboardData} />
      </div>
    );
  }

  const modules = [
    {
      title: "Courses & Study Materials",
      description:
        "Enroll in courses, watch recorded video lessons, and download PDF revision sheets.",
      icon: BookOpen,
      to: "/dashboard/courses",
      cta: "Open Learning Hub",
      badge: `${stats.enrollments} Enrolled`,
    },
    {
      title: "Built-In Live Classes",
      description:
        "Join interactive in-browser classrooms directly from your dashboard with zero external links.",
      icon: Video,
      to: "/dashboard/live",
      cta: "Enter Live Classes",
      badge: "In-Browser",
    },
    {
      title: "UTME & WAEC CBT Quizzes",
      description:
        "Take timed multiple-choice practice tests with instant grading and answer explanations.",
      icon: ClipboardCheck,
      to: "/dashboard/quizzes",
      cta: "Start CBT Practice",
      badge: "New • Timed CBT",
      highlight: true,
    },
    {
      title: "In-App Tutor Chat",
      description:
        "Message your tutor inside dedicated course channels for direct homework and exam feedback.",
      icon: MessageSquare,
      to: "/dashboard/chat",
      cta: "Open Tutor Chat",
      badge: "Direct Support",
    },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-10">
      {/* Top Welcome Banner */}
      <section className="rounded-3xl bg-navy text-cream p-7 sm:p-10 shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="flex items-start gap-4">
          <BrandLogo size="md" darkBg />
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-3 py-0.5 rounded-full bg-gold text-navy text-xs font-bold uppercase tracking-wider">
                {roleLabel} Portal
              </span>
              <span className="text-xs text-cream/70">{SITE.brandName}</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold text-white">
              Welcome back,{" "}
              {profile?.full_name || user?.email?.split("@")[0] || "Scholar"}
            </h1>
            <p className="text-sm text-cream/75 max-w-xl">
              Manage your 1-hour subject appointments, jump into built-in live
              classes, download PDFs, or sharpen your speed with timed CBT
              practice.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          {isAdmin && (
            <Link
              to="/dashboard/admin"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gold text-navy text-xs sm:text-sm font-bold hover:bg-gold-light transition-colors"
            >
              <Shield className="w-4 h-4" /> Admin Control Center
            </Link>
          )}
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-white/20 text-cream text-xs sm:text-sm font-semibold hover:border-gold hover:text-gold transition-colors"
          >
            <LogOut className="w-4 h-4" /> Sign Out
          </button>
        </div>
      </section>

      {/* Quick Progress Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="p-5 rounded-2xl bg-white border border-navy/10 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs uppercase tracking-wider font-bold text-navy/60">
              {isStudent ? "Selected Subjects" : "Enrolled Courses"}
            </p>
            <p className="text-2xl font-bold text-navy mt-1">
              {isStudent ? studyPlans.length : stats.enrollments}
            </p>
          </div>
          <BookOpen className="w-7 h-7 text-gold" />
        </div>

        <div className="p-5 rounded-2xl bg-white border border-navy/10 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs uppercase tracking-wider font-bold text-navy/60">
              CBT Mocks Taken
            </p>
            <p className="text-2xl font-bold text-navy mt-1">
              {stats.attempts}
            </p>
          </div>
          <ClipboardCheck className="w-7 h-7 text-gold" />
        </div>

        <div className="p-5 rounded-2xl bg-white border border-navy/10 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs uppercase tracking-wider font-bold text-navy/60">
              Best CBT Score
            </p>
            <p className="text-2xl font-bold text-navy mt-1">
              {stats.bestScore !== null ? `${stats.bestScore}%` : "—"}
            </p>
          </div>
          <Award className="w-7 h-7 text-gold" />
        </div>
      </section>

      {/* Student Subject & 1-Hour Contact Appointments Summary */}
      {isStudent && (
        <section className="rounded-3xl bg-white border border-navy/10 shadow-sm p-6 sm:p-7 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="w-11 h-11 rounded-2xl bg-navy text-gold flex items-center justify-center shrink-0">
                <Calendar className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-lg sm:text-xl font-bold text-navy">
                  My Subjects &amp; 1-Hour Contact Appointments
                </h2>
                <p className="text-xs sm:text-sm text-ink/70">
                  {studyPlans.length > 0
                    ? "Your personalized weekly/monthly contact schedule (1 hour per course session)."
                    : "You haven't selected your subjects or contact appointments yet."}
                </p>
              </div>
            </div>

            <Link
              to="/dashboard/study-plan"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-navy text-cream text-xs sm:text-sm font-bold hover:bg-navy-light transition-colors self-start sm:self-auto"
            >
              {studyPlans.length > 0
                ? "Manage Schedule"
                : "Set Up Subjects & Appointments"}{" "}
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          {studyPlans.length > 0 && (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {studyPlans.map((plan) => (
                <div
                  key={plan.id}
                  className="p-4 rounded-2xl bg-cream border border-navy/10 space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-bold text-navy text-sm">
                        {plan.subject_name}
                      </p>
                      <p className="text-xs text-ink/70">
                        {plan.contacts_count}{" "}
                        {plan.contacts_count === 1 ? "contact" : "contacts"} /{" "}
                        {plan.frequency_type === "weekly" ? "week" : "month"} •
                        1 hr
                      </p>
                    </div>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                        plan.status === "confirmed"
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-amber-100 text-amber-800"
                      }`}
                    >
                      {plan.status === "confirmed" ? "Confirmed" : "Pending"}
                    </span>
                  </div>

                  <div className="space-y-1.5 pt-1">
                    {(plan.course_appointments || []).map((appt) => (
                      <div
                        key={appt.id}
                        className="flex items-center justify-between text-xs bg-white px-3 py-1.5 rounded-lg border border-navy/10"
                      >
                        <span className="font-semibold text-navy">
                          {appt.frequency_type === "weekly"
                            ? appt.day_of_week
                            : appt.appointment_date}
                        </span>
                        <span className="inline-flex items-center gap-1 font-mono text-[11px] text-gold font-bold">
                          <Clock className="w-3 h-3" />
                          {format12Hour(appt.start_time)}–
                          {format12Hour(appt.end_time)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Core LMS Module Cards */}
      <section className="grid md:grid-cols-2 gap-6">
        {modules.map((mod) => {
          const Icon = mod.icon;
          return (
            <Link
              key={mod.title}
              to={mod.to}
              className={`group p-7 rounded-3xl border transition-all flex flex-col justify-between space-y-5 ${
                mod.highlight
                  ? "bg-cream border-gold/60 shadow-md hover:shadow-lg"
                  : "bg-white border-navy/10 shadow-sm hover:border-gold/50"
              }`}
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="w-12 h-12 rounded-2xl bg-navy text-gold flex items-center justify-center">
                    <Icon className="w-6 h-6" />
                  </div>
                  <span
                    className={`px-3 py-1 rounded-full text-xs font-bold ${
                      mod.highlight
                        ? "bg-gold text-navy"
                        : "bg-navy/5 text-navy/75"
                    }`}
                  >
                    {mod.badge}
                  </span>
                </div>

                <h2 className="text-xl font-bold text-navy group-hover:text-gold transition-colors">
                  {mod.title}
                </h2>
                <p className="text-sm text-ink/75 leading-relaxed">
                  {mod.description}
                </p>
              </div>

              <span className="inline-flex items-center gap-1.5 text-sm font-bold text-navy group-hover:text-gold transition-colors">
                {mod.cta} <ArrowRight className="w-4 h-4" />
              </span>
            </Link>
          );
        })}
      </section>

      {/* AI Study Assistant Tip */}
      <section className="p-6 rounded-2xl bg-white border border-navy/10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gold/15 text-gold flex items-center justify-center shrink-0">
            <Sparkles className="w-5 h-5" />
          </div>
          <div>
            <p className="text-sm font-bold text-navy">
              Need instant step-by-step help while studying?
            </p>
            <p className="text-xs text-ink/70">
              Click the Study Assistant button at the bottom-right corner
              anytime for fast WAEC/UTME explanations.
            </p>
          </div>
        </div>
        <Link
          to="/contact"
          className="text-xs font-bold text-navy hover:text-gold shrink-0"
        >
          Contact Support ({SITE.primaryPhoneDisplay}) →
        </Link>
      </section>
    </div>
  );
}