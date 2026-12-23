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
  Receipt,
  Lock,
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

function formatNaira(amount) {
  return `₦${Number(amount || 0).toLocaleString("en-NG")}`;
}

const PLAN_BADGES = {
  active: { label: "Active • Paid", cls: "bg-emerald-100 text-emerald-800" },
  confirmed: { label: "Confirmed", cls: "bg-emerald-100 text-emerald-800" },
  invoiced: { label: "Invoice Ready", cls: "bg-amber-100 text-amber-900" },
  pending: { label: "Pending Review", cls: "bg-slate-100 text-slate-700" },
  paused: { label: "Paused", cls: "bg-slate-100 text-slate-600" },
};

export default function Dashboard() {
  const { user, profile, signOut } = useAuth();
  const navigate = useNavigate();

  const [stats, setStats] = useState({ attempts: 0, bestScore: null });
  const [studyPlans, setStudyPlans] = useState([]);
  const [invoices, setInvoices] = useState([]);
  const [dataLoaded, setDataLoaded] = useState(false);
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
      { data: attemptRows },
      { data: planRows, error: planErr },
      { data: invRows, error: invErr },
    ] = await Promise.all([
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
      supabase
        .from("invoices")
        .select("id, invoice_number, receipt_number, amount_ngn, status, due_date")
        .eq("student_id", user.id)
        .order("created_at", { ascending: false }),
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

    setStats({ attempts: attemptsList.length, bestScore: best });
    if (!planErr) setStudyPlans(planRows || []);
    if (!invErr) setInvoices(invRows || []);
    setDataLoaded(true);
  }, [user]);

  useEffect(() => {
    loadDashboardData();
  }, [loadDashboardData]);

  async function handleLogout() {
    await signOut();
    navigate("/login");
  }

  const unpaidInvoice = invoices.find((i) => i.status === "unpaid");
  const hasPaidInvoice = invoices.some((i) => i.status === "paid");
  const hasActivePlan = studyPlans.some((p) => p.status === "active");
  const isPortalUnlocked = !isStudent || hasPaidInvoice || hasActivePlan;

  // First-time student onboarding: open Subject & 1-Hour Appointment Builder right after login
  if (isStudent && dataLoaded && studyPlans.length === 0 && !skipSetup) {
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
              ! Select your subject(s) and book your 1-hour contact appointments
              below.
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

  const lockedDestination = unpaidInvoice
    ? "/dashboard/invoices"
    : studyPlans.length === 0
    ? "/dashboard/study-plan"
    : "/dashboard/invoices";

  const modules = [
    {
      title: "Invoices & Receipts",
      description:
        "Review your approved schedule summary, pay securely with Paystack, and print official receipts.",
      icon: Receipt,
      to: "/dashboard/invoices",
      cta: unpaidInvoice ? "Pay Pending Invoice" : "View Billing & Receipts",
      badge: unpaidInvoice
        ? `Due: ${formatNaira(unpaidInvoice.amount_ngn)}`
        : hasPaidInvoice
        ? "Paid • Active"
        : "Billing",
      highlight: Boolean(unpaidInvoice),
      locked: false,
    },
    {
      title: "Built-In Live Classes",
      description:
        "Join interactive in-browser classrooms directly from your dashboard for your scheduled 1-hour sessions.",
      icon: Video,
      to: isPortalUnlocked ? "/dashboard/live" : lockedDestination,
      cta: isPortalUnlocked ? "Enter Live Classes" : "Pay Invoice to Unlock",
      badge: isPortalUnlocked ? "In-Browser" : "Locked",
      locked: !isPortalUnlocked,
    },
    {
      title: "UTME & WAEC CBT Quizzes",
      description:
        "Take timed multiple-choice practice tests with instant grading and answer explanations.",
      icon: ClipboardCheck,
      to: isPortalUnlocked ? "/dashboard/quizzes" : lockedDestination,
      cta: isPortalUnlocked ? "Start CBT Practice" : "Pay Invoice to Unlock",
      badge: isPortalUnlocked ? "Timed CBT" : "Locked",
      highlight: isPortalUnlocked,
      locked: !isPortalUnlocked,
    },
    {
      title: "In-App Tutor Chat",
      description:
        "Message your tutor inside dedicated channels for direct homework and exam feedback.",
      icon: MessageSquare,
      to: isPortalUnlocked ? "/dashboard/chat" : lockedDestination,
      cta: isPortalUnlocked ? "Open Tutor Chat" : "Pay Invoice to Unlock",
      badge: isPortalUnlocked ? "Direct Support" : "Locked",
      locked: !isPortalUnlocked,
    },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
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
              Manage your 1-hour subject appointments, view invoices and
              receipts, and access your live classrooms and CBT practice.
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

      {/* Unpaid Invoice / Pending Approval Banner for Students */}
      {isStudent && unpaidInvoice && (
        <section className="rounded-3xl bg-amber-50 border-2 border-gold/60 p-6 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-sm">
          <div className="flex items-start gap-3">
            <div className="w-11 h-11 rounded-2xl bg-navy text-gold flex items-center justify-center shrink-0">
              <Receipt className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs uppercase tracking-widest font-bold text-amber-900">
                Schedule Approved • Invoice Ready
              </p>
              <h2 className="text-lg font-bold text-navy mt-0.5">
                {unpaidInvoice.invoice_number} —{" "}
                {formatNaira(unpaidInvoice.amount_ngn)} Due
              </h2>
              <p className="text-xs sm:text-sm text-ink/75 mt-0.5">
                Complete payment to activate your 1-hour contact appointments
                and unlock Live Classes, CBT Quizzes, and Tutor Chat.
              </p>
            </div>
          </div>

          <Link
            to="/dashboard/invoices"
            className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-navy text-cream text-sm font-bold hover:bg-navy-light transition-colors shrink-0"
          >
            View Invoice &amp; Pay <ArrowRight className="w-4 h-4 text-gold" />
          </Link>
        </section>
      )}

      {isStudent && !unpaidInvoice && !isPortalUnlocked && studyPlans.length > 0 && (
        <section className="rounded-2xl bg-cream border border-navy/15 px-5 py-4 flex items-center gap-3 text-sm text-navy">
          <Clock className="w-5 h-5 text-gold shrink-0" />
          <p>
            <strong>Schedule Under Review:</strong> Your subjects and 1-hour
            appointments have been submitted. Once approved, your invoice will
            appear here so you can pay and unlock full portal access.
          </p>
        </section>
      )}

      {/* Quick Progress Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="p-5 rounded-2xl bg-white border border-navy/10 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs uppercase tracking-wider font-bold text-navy/60">
              Selected Subjects
            </p>
            <p className="text-2xl font-bold text-navy mt-1">
              {studyPlans.length}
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
                    ? "Your enrolled tutoring subjects and weekly/monthly 1-hour slots."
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
              {studyPlans.map((plan) => {
                const badge =
                  PLAN_BADGES[plan.status] || PLAN_BADGES.pending;
                return (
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
                          {plan.frequency_type === "weekly" ? "week" : "month"}{" "}
                          • 1 hr
                        </p>
                      </div>
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${badge.cls}`}
                      >
                        {badge.label}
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
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Core Portal Module Cards */}
      <section className="grid md:grid-cols-2 gap-6">
        {modules.map((mod) => {
          const Icon = mod.icon;
          return (
            <Link
              key={mod.title}
              to={mod.to}
              className={`group p-7 rounded-3xl border transition-all flex flex-col justify-between space-y-5 ${
                mod.locked
                  ? "bg-white/75 border-navy/10 opacity-85 hover:border-amber-300"
                  : mod.highlight
                  ? "bg-cream border-gold/60 shadow-md hover:shadow-lg"
                  : "bg-white border-navy/10 shadow-sm hover:border-gold/50"
              }`}
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div
                    className={`w-12 h-12 rounded-2xl flex items-center justify-center ${
                      mod.locked
                        ? "bg-navy/10 text-navy/50"
                        : "bg-navy text-gold"
                    }`}
                  >
                    <Icon className="w-6 h-6" />
                  </div>
                  <span
                    className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold ${
                      mod.locked
                        ? "bg-amber-50 text-amber-900 border border-amber-200"
                        : mod.highlight
                        ? "bg-gold text-navy"
                        : "bg-navy/5 text-navy/75"
                    }`}
                  >
                    {mod.locked && <Lock className="w-3 h-3" />}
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