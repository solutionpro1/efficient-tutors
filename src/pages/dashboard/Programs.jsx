import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  CreditCard,
  AlertCircle,
  GraduationCap,
  Layers,
  Search,
  Sparkles,
  X,
  Lock,
} from "lucide-react";
import { supabase } from "../../lib/supabase";
import { useAuth } from "../../lib/AuthContext";
import ReceiptModal from "../../components/ReceiptModal";

const BILLING_LABELS = {
  monthly: "/ month",
  one_time: "one-time",
  termly: "/ term",
  free: "Free",
};

const QUICK_CLASS_LEVELS = {
  nigerian: ["JSS 1", "JSS 2", "JSS 3", "SS 1", "SS 2", "SS 3"],
  international: [
    "Grade 6 (Year 7)",
    "Grade 7 (Year 8)",
    "Grade 8 (Year 9)",
    "Grade 9 (Year 10)",
    "Grade 10 (Year 11)",
    "Grade 11 (Year 12)",
    "Grade 12 (Year 13)",
  ],
};

function formatNaira(amount) {
  return `₦${Number(amount || 0).toLocaleString("en-NG")}`;
}

function format12Hour(timeStr = "") {
  if (!timeStr) return "";
  const [hRaw, m] = timeStr.slice(0, 5).split(":").map(Number);
  const period = hRaw >= 12 ? "PM" : "AM";
  const h12 = hRaw % 12 === 0 ? 12 : hRaw % 12;
  return `${h12}:${String(m).padStart(2, "0")} ${period}`;
}

export default function Programs() {
  const { user } = useAuth();

  const [loading, setLoading] = useState(true);
  const [classes, setClasses] = useState([]);
  const [enrollments, setEnrollments] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [studentProfile, setStudentProfile] = useState(null);

  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("all"); // all | program | general_class

  // Enrollment Modal state
  const [enrollTarget, setEnrollTarget] = useState(null);
  const [pickedSubjects, setPickedSubjects] = useState([]);
  const [trackInput, setTrackInput] = useState("nigerian");
  const [levelInput, setLevelInput] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // Instant Checkout / Test Bypass Modal state
  const [testModal, setTestModal] = useState(null);
  const [verifying, setVerifying] = useState(false);
  const [payingId, setPayingId] = useState(null);
  const [activeReceipt, setActiveReceipt] = useState(null);

  const [feedback, setFeedback] = useState({ type: "", text: "" });

  const loadData = useCallback(async () => {
    if (!user) return;
    setLoading(true);

    const [
      { data: classRows, error: classErr },
      { data: enrollRows, error: enrollErr },
      { data: subjectRows },
      { data: profRow },
    ] = await Promise.all([
      supabase
        .from("group_classes")
        .select("*")
        .eq("is_active", true)
        .order("created_at", { ascending: false }),
      supabase
        .from("group_enrollments")
        .select("*")
        .eq("student_id", user.id)
        .order("enrolled_at", { ascending: false }),
      supabase
        .from("subjects")
        .select("id, name, category")
        .eq("is_active", true)
        .order("name", { ascending: true }),
      supabase
        .from("profiles")
        .select("full_name, curriculum_track, class_level, exam_focus")
        .eq("id", user.id)
        .maybeSingle(),
    ]);

    if (classErr || enrollErr) {
      setFeedback({
        type: "error",
        text:
          (classErr || enrollErr)?.message ||
          "Could not load programs and general classes.",
      });
    } else {
      setClasses(classRows || []);
      setEnrollments(enrollRows || []);
    }

    setSubjects(subjectRows || []);
    setStudentProfile(profRow || null);
    setTrackInput(
      profRow?.curriculum_track === "international"
        ? "international"
        : "nigerian"
    );
    setLevelInput(profRow?.class_level || "");
    setLoading(false);
  }, [user]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const enrollmentsByClassId = useMemo(() => {
    const map = {};
    enrollments.forEach((e) => {
      map[e.class_id] = e;
    });
    return map;
  }, [enrollments]);

  const filteredClasses = useMemo(() => {
    const term = search.trim().toLowerCase();
    return classes.filter((cls) => {
      const matchesType =
        typeFilter === "all" || cls.class_type === typeFilter;
      const matchesTerm =
        !term ||
        String(cls.title || "").toLowerCase().includes(term) ||
        String(cls.description || "").toLowerCase().includes(term) ||
        (cls.target_levels || []).some((l) =>
          String(l).toLowerCase().includes(term)
        ) ||
        (cls.fixed_subjects || []).some((s) =>
          String(s).toLowerCase().includes(term)
        ) ||
        (cls.required_subjects || []).some((s) =>
          String(s).toLowerCase().includes(term)
        ) ||
        (cls.allowed_subjects || []).some((s) =>
          String(s).toLowerCase().includes(term)
        );
      return matchesType && matchesTerm;
    });
  }, [classes, search, typeFilter]);

  function openEnrollModal(cls) {
    setFeedback({ type: "", text: "" });
    const existing = enrollmentsByClassId[cls.id];
    const required = Array.isArray(cls.required_subjects)
      ? cls.required_subjects.filter(Boolean)
      : [];
    const allowed = Array.isArray(cls.allowed_subjects)
      ? cls.allowed_subjects.filter(Boolean)
      : [];

    if (cls.subject_mode === "student_choice") {
      const validPool = new Set(
        allowed.length > 0
          ? [...required, ...allowed]
          : [...required, ...subjects.map((s) => s.name)]
      );
      const prevPicked = Array.isArray(existing?.selected_subjects)
        ? existing.selected_subjects.filter((s) => validPool.has(s))
        : [];
      const maxAllowed = Number(cls.max_subjects) || 4;
      const merged = Array.from(new Set([...required, ...prevPicked])).slice(
        0,
        Math.max(maxAllowed, required.length)
      );
      setPickedSubjects(merged);
    } else {
      setPickedSubjects(
        Array.isArray(cls.fixed_subjects) ? cls.fixed_subjects : []
      );
    }

    setEnrollTarget(cls);
  }

  function togglePickedSubject(subjectName) {
    if (!enrollTarget) return;
    const required = Array.isArray(enrollTarget.required_subjects)
      ? enrollTarget.required_subjects
      : [];
    if (required.includes(subjectName)) return; // Compulsory subjects stay locked

    const maxAllowed = Number(enrollTarget.max_subjects) || 4;
    setPickedSubjects((prev) => {
      if (prev.includes(subjectName)) {
        return prev.filter((s) => s !== subjectName);
      }
      if (prev.length >= maxAllowed) {
        return prev;
      }
      return [...prev, subjectName];
    });
  }

  async function launchInvoiceCheckout(invoiceId, fallbackTitle = "") {
    setPayingId(invoiceId);
    setFeedback({ type: "", text: "" });

    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session?.access_token) {
        throw new Error("Your session expired. Please log in again.");
      }

      const res = await fetch("/api/paystack/initialize", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({ invoiceId }),
      });

      const payload = await res.json();
      if (!res.ok) {
        throw new Error(payload.error || "Could not start payment checkout.");
      }

      if (payload.mode === "paystack" && payload.authorization_url) {
        window.location.href = payload.authorization_url;
        return;
      }

      if (payload.mode === "test_bypass") {
        setTestModal({
          reference: payload.reference,
          amount_ngn: payload.amount_ngn,
          invoice_number: payload.invoice_number,
          title: fallbackTitle,
        });
      }
    } catch (err) {
      setFeedback({
        type: "error",
        text: err.message || "Payment initialization failed.",
      });
    } finally {
      setPayingId(null);
    }
  }

  async function handleConfirmEnroll(e) {
    e.preventDefault();
    if (!enrollTarget) return;

    if (
      enrollTarget.subject_mode === "student_choice" &&
      pickedSubjects.length === 0
    ) {
      setFeedback({
        type: "error",
        text: "Please select at least one subject for this program.",
      });
      return;
    }

    setSubmitting(true);
    setFeedback({ type: "", text: "" });

    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session?.access_token) {
        throw new Error("Your session expired. Please sign in again.");
      }

      const res = await fetch("/api/enrollments/join-class", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          classId: enrollTarget.id,
          selectedSubjects: pickedSubjects,
          curriculumTrack: trackInput,
          classLevel: levelInput,
          examFocus: studentProfile?.exam_focus || "",
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Could not complete enrollment.");
      }

      const classTitle = enrollTarget.title;
      setEnrollTarget(null);

      if (data.mode === "enrolled_free") {
        await loadData();
        setFeedback({
          type: "success",
          text: `You are now enrolled in ${classTitle}! Your class schedule is active on your dashboard.`,
        });
        return;
      }

      if (data.mode === "payment_required" && data.invoice?.id) {
        await loadData();
        await launchInvoiceCheckout(data.invoice.id, classTitle);
      }
    } catch (err) {
      setFeedback({
        type: "error",
        text: err.message || "Enrollment failed.",
      });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleVerifyTestPayment(reference) {
    setVerifying(true);
    setFeedback({ type: "", text: "" });

    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session?.access_token) {
        throw new Error("Your session expired. Please sign in again.");
      }

      const res = await fetch("/api/paystack/verify", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({ reference }),
      });

      const payload = await res.json();
      if (!res.ok) {
        throw new Error(payload.error || "Payment verification failed.");
      }

      setTestModal(null);
      await loadData();
      setFeedback({
        type: "success",
        text: `Payment confirmed! You are now enrolled and your Official Receipt (${payload.invoice?.receipt_number || ""}) is ready.`,
      });
      if (payload.invoice) {
        setActiveReceipt(payload.invoice);
      }
    } catch (err) {
      setFeedback({
        type: "error",
        text: err.message || "Could not verify payment.",
      });
    } finally {
      setVerifying(false);
    }
  }

  // Strictly enforce allowed_subjects when configured; otherwise use active Subject Bank
  const selectableSubjectPool = useMemo(() => {
    if (!enrollTarget) return [];
    const required = Array.isArray(enrollTarget.required_subjects)
      ? enrollTarget.required_subjects.filter(Boolean)
      : [];
    const allowed = Array.isArray(enrollTarget.allowed_subjects)
      ? enrollTarget.allowed_subjects.filter(Boolean)
      : [];

    if (allowed.length > 0) {
      return Array.from(new Set([...required, ...allowed]));
    }
    return Array.from(new Set([...required, ...subjects.map((s) => s.name)]));
  }, [enrollTarget, subjects]);

  const activeEnrollmentCount = enrollments.filter(
    (e) => e.status === "active"
  ).length;

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-7">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <Link
            to="/dashboard"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-gold hover:underline mb-1"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Back to Dashboard
          </Link>
          <h1 className="text-2xl sm:text-3xl font-bold text-navy">
            Exam Programs &amp; General Classes
          </h1>
          <p className="text-xs sm:text-sm text-ink/70 mt-1 max-w-2xl">
            Join fixed-price exam prep cohorts (like JAMB 4-subject bundles) or
            flexible group classes with instant enrollment—you can also hold a{" "}
            <Link
              to="/dashboard/study-plan"
              className="font-bold text-navy underline hover:text-gold"
            >
              1-on-1 private plan
            </Link>{" "}
            at the same time.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {activeEnrollmentCount > 0 && (
            <span className="px-3.5 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold">
              {activeEnrollmentCount} Active{" "}
              {activeEnrollmentCount === 1 ? "Enrollment" : "Enrollments"}
            </span>
          )}
          <Link
            to="/dashboard/study-plan"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-navy/15 bg-white text-navy text-xs sm:text-sm font-bold hover:border-gold"
          >
            1-on-1 Private Setup <ArrowRight className="w-4 h-4 text-gold" />
          </Link>
        </div>
      </div>

      {/* Feedback */}
      {feedback.text && (
        <div
          className={`p-4 rounded-2xl border text-sm flex items-center justify-between gap-3 ${
            feedback.type === "error"
              ? "bg-rose-50 border-rose-200 text-rose-800"
              : "bg-emerald-50 border-emerald-200 text-emerald-800"
          }`}
        >
          <div className="flex items-center gap-2.5">
            {feedback.type === "error" ? (
              <AlertCircle className="w-4 h-4 shrink-0" />
            ) : (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            )}
            <span>{feedback.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedback({ type: "", text: "" })}
            className="opacity-60 hover:opacity-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Search & Filter Controls */}
      <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-navy/40 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search JAMB, WAEC, IGCSE, SAT, or subject..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-navy/15 bg-white text-sm focus:outline-none focus:border-gold"
          />
        </div>

        <div className="flex gap-2">
          {[
            { key: "all", label: "All Tracks" },
            { key: "program", label: "Exam Programs" },
            { key: "general_class", label: "General Classes" },
          ].map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setTypeFilter(tab.key)}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-colors ${
                typeFilter === tab.key
                  ? "bg-navy text-cream"
                  : "bg-white text-navy border border-navy/15 hover:border-gold"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Catalog Grid */}
      {loading ? (
        <div className="py-16 text-center text-sm text-navy/60">
          Loading available programs and general classes...
        </div>
      ) : filteredClasses.length === 0 ? (
        <div className="bg-white rounded-3xl border border-navy/10 p-12 text-center space-y-3">
          <Layers className="w-10 h-10 text-gold mx-auto" />
          <h2 className="text-lg font-bold text-navy">
            {classes.length === 0
              ? "No Programs or General Classes Open Right Now"
              : "No classes match your filter"}
          </h2>
          <p className="text-xs sm:text-sm text-ink/70 max-w-md mx-auto">
            {classes.length === 0
              ? "Check back soon for upcoming exam cohorts, or customize a personalized 1-on-1 tutoring schedule right away."
              : "Try clearing your search or switching tabs."}
          </p>
          {classes.length === 0 && (
            <Link
              to="/dashboard/study-plan"
              className="inline-flex items-center gap-2 mt-2 px-5 py-2.5 rounded-xl bg-navy text-cream text-xs sm:text-sm font-bold hover:bg-navy-light"
            >
              Build a 1-on-1 Study Plan{" "}
              <ArrowRight className="w-4 h-4 text-gold" />
            </Link>
          )}
        </div>
      ) : (
        <div className="grid md:grid-cols-2 gap-6">
          {filteredClasses.map((cls) => {
            const existing = enrollmentsByClassId[cls.id];
            const isEnrolled = existing?.status === "active";
            const isPendingPayment = existing?.status === "pending_payment";
            const isFree =
              cls.billing_cycle === "free" || Number(cls.price_ngn) <= 0;

            return (
              <div
                key={cls.id}
                className={`bg-white rounded-3xl border p-6 shadow-sm flex flex-col justify-between gap-5 transition-all ${
                  isEnrolled
                    ? "border-emerald-300 ring-1 ring-emerald-200"
                    : "border-navy/10 hover:border-gold"
                }`}
              >
                <div className="space-y-4">
                  {/* Top Row: Badges + Price */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                            cls.class_type === "general_class"
                              ? "bg-sky-100 text-sky-900"
                              : "bg-navy text-gold"
                          }`}
                        >
                          {cls.class_type === "general_class"
                            ? "General Class"
                            : "Exam Program"}
                        </span>

                        {isEnrolled && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold uppercase">
                            <CheckCircle2 className="w-3 h-3" /> Enrolled
                          </span>
                        )}

                        {isPendingPayment && (
                          <span className="px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900 text-[10px] font-bold uppercase">
                            Payment Pending
                          </span>
                        )}
                      </div>

                      <h2 className="text-xl font-bold text-navy leading-snug">
                        {cls.title}
                      </h2>
                    </div>

                    <div className="text-right shrink-0">
                      <p className="text-xl font-bold text-navy">
                        {isFree ? "Free" : formatNaira(cls.price_ngn)}
                      </p>
                      <p className="text-[11px] font-semibold text-gold">
                        {isFree
                          ? "Instant Access"
                          : BILLING_LABELS[cls.billing_cycle] || "/ month"}
                      </p>
                    </div>
                  </div>

                  {cls.description && (
                    <p className="text-xs sm:text-sm text-ink/75 leading-relaxed">
                      {cls.description}
                    </p>
                  )}

                  {/* Target Levels */}
                  {(cls.target_levels || []).length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {cls.target_levels.map((lvl) => (
                        <span
                          key={lvl}
                          className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-cream border border-navy/10 text-[11px] font-semibold text-navy"
                        >
                          <GraduationCap className="w-3 h-3 text-gold" />
                          {lvl}
                        </span>
                      ))}
                    </div>
                  )}

                  {/* Subject Structure */}
                  <div className="p-3.5 rounded-2xl bg-cream/60 border border-navy/10 text-xs space-y-1">
                    <p className="font-bold text-navy inline-flex items-center gap-1.5">
                      <BookOpen className="w-3.5 h-3.5 text-gold" />
                      {cls.subject_mode === "student_choice"
                        ? `Choose up to ${cls.max_subjects} subjects`
                        : "Included Subjects"}
                    </p>

                    {isEnrolled && (existing.selected_subjects || []).length > 0 ? (
                      <p className="text-emerald-900 font-semibold">
                        Your subjects: {existing.selected_subjects.join(", ")}
                      </p>
                    ) : cls.subject_mode === "student_choice" ? (
                      <div className="text-ink/70 space-y-0.5">
                        {(cls.required_subjects || []).length > 0 && (
                          <p>
                            <strong>Compulsory:</strong>{" "}
                            {cls.required_subjects.join(", ")}
                          </p>
                        )}
                        <p>
                          {(cls.allowed_subjects || []).length > 0 ? (
                            <>
                              <strong>Available Electives:</strong>{" "}
                              {cls.allowed_subjects.join(", ")}
                            </>
                          ) : (
                            "Pick your preferred electives from the Subject Bank during checkout."
                          )}
                        </p>
                      </div>
                    ) : (cls.fixed_subjects || []).length > 0 ? (
                      <p className="text-ink/70">
                        {cls.fixed_subjects.join(", ")}
                      </p>
                    ) : (
                      <p className="text-ink/65">General syllabus included.</p>
                    )}
                  </div>

                  {/* Timetable Slots */}
                  {(cls.schedule_slots || []).length > 0 && (
                    <div className="space-y-1.5">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-navy/60">
                        Class Schedule
                      </p>
                      {cls.schedule_slots.map((slot, idx) => (
                        <div
                          key={idx}
                          className="flex items-center justify-between text-xs px-3 py-1.5 rounded-xl bg-cream/50 border border-navy/10"
                        >
                          <span className="font-semibold text-navy inline-flex items-center gap-1.5">
                            <Calendar className="w-3.5 h-3.5 text-gold" />
                            {slot.frequency_type === "monthly" ||
                            slot.appointment_date
                              ? slot.appointment_date
                              : `Every ${slot.day_of_week}`}
                          </span>
                          <span className="inline-flex items-center gap-1 font-mono text-[11px] font-bold text-gold">
                            <Clock className="w-3 h-3" />
                            {format12Hour(slot.start_time)} –{" "}
                            {format12Hour(slot.end_time)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}

                  {(cls.start_date || cls.end_date) && (
                    <p className="text-[11px] text-ink/65">
                      {cls.start_date ? `Starts ${cls.start_date}` : ""}
                      {cls.start_date && cls.end_date ? " • " : ""}
                      {cls.end_date ? `Ends ${cls.end_date}` : ""}
                    </p>
                  )}
                </div>

                {/* Action Footer */}
                <div className="pt-3 border-t border-navy/10 flex flex-wrap items-center justify-between gap-2">
                  {isEnrolled ? (
                    <Link
                      to="/dashboard/live"
                      className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-emerald-700 text-white text-xs sm:text-sm font-bold hover:bg-emerald-800 transition-colors"
                    >
                      <CheckCircle2 className="w-4 h-4" /> Enrolled — Enter Live
                      Classes
                    </Link>
                  ) : isPendingPayment && existing?.invoice_id ? (
                    <div className="w-full flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={payingId === existing.invoice_id}
                        onClick={() =>
                          launchInvoiceCheckout(existing.invoice_id, cls.title)
                        }
                        className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-navy text-cream text-xs sm:text-sm font-bold hover:bg-navy-light disabled:opacity-60"
                      >
                        <CreditCard className="w-4 h-4 text-gold" />
                        {payingId === existing.invoice_id
                          ? "Opening Checkout..."
                          : `Complete Payment (${formatNaira(cls.price_ngn)})`}
                      </button>
                      {cls.subject_mode === "student_choice" && (
                        <button
                          type="button"
                          onClick={() => openEnrollModal(cls)}
                          className="px-3.5 py-3 rounded-xl border border-navy/15 text-navy text-xs font-bold hover:border-gold"
                        >
                          Edit Subjects
                        </button>
                      )}
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => openEnrollModal(cls)}
                      className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-navy text-cream text-xs sm:text-sm font-bold hover:bg-navy-light transition-colors"
                    >
                      {isFree ? (
                        <>
                          <Sparkles className="w-4 h-4 text-gold" /> Join Free
                          Class Instantly
                        </>
                      ) : (
                        <>
                          <CreditCard className="w-4 h-4 text-gold" /> Enroll
                          &amp; Pay {formatNaira(cls.price_ngn)} Now
                        </>
                      )}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ================= ENROLLMENT & SUBJECT PICKER MODAL ================= */}
      {enrollTarget && (
        <div
          className="fixed inset-0 z-50 bg-navy/60 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => !submitting && setEnrollTarget(null)}
        >
          <form
            onSubmit={handleConfirmEnroll}
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-3xl max-w-lg w-full max-h-[90vh] overflow-y-auto p-6 sm:p-7 shadow-2xl border border-navy/10 space-y-5"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="text-xs uppercase tracking-widest text-gold font-bold">
                  {enrollTarget.class_type === "general_class"
                    ? "General Class Enrollment"
                    : "Program Registration"}
                </span>
                <h3 className="text-xl font-bold text-navy mt-1">
                  {enrollTarget.title}
                </h3>
                <p className="text-xs text-ink/70 mt-0.5">
                  {enrollTarget.billing_cycle === "free" ||
                  Number(enrollTarget.price_ngn) <= 0
                    ? "Free Class • Instant Activation"
                    : `${formatNaira(enrollTarget.price_ngn)} ${
                        BILLING_LABELS[enrollTarget.billing_cycle] || ""
                      } • Instant Paystack Checkout`}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEnrollTarget(null)}
                className="text-navy/50 hover:text-navy"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Optional Class Level picker if student hasn't saved one yet */}
            {!studentProfile?.class_level && (
              <div className="p-4 rounded-2xl bg-cream/70 border border-navy/10 space-y-3">
                <p className="text-xs font-bold uppercase tracking-wider text-navy/75">
                  Your Class / Grade Level (Optional)
                </p>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { key: "nigerian", label: "Nigerian (JSS / SS)" },
                    { key: "international", label: "International (Grade)" },
                  ].map((t) => (
                    <button
                      key={t.key}
                      type="button"
                      onClick={() => {
                        setTrackInput(t.key);
                        setLevelInput("");
                      }}
                      className={`py-2 px-3 rounded-xl text-xs font-bold border ${
                        trackInput === t.key
                          ? "bg-navy text-cream border-navy"
                          : "bg-white text-navy border-navy/15"
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
                <select
                  value={levelInput}
                  onChange={(e) => setLevelInput(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-navy/15 bg-white text-sm text-navy"
                >
                  <option value="">Select class / grade...</option>
                  {QUICK_CLASS_LEVELS[trackInput].map((lvl) => (
                    <option key={lvl} value={lvl}>
                      {lvl}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Subject Picker for Student-Choice Bundles (e.g., JAMB 4-Subject) */}
            {enrollTarget.subject_mode === "student_choice" ? (
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wider text-navy/75">
                      Select Your Subjects
                    </p>
                    <p className="text-[11px] text-ink/60 mt-0.5">
                      {(enrollTarget.allowed_subjects || []).length > 0
                        ? "Choose from this program's approved electives."
                        : "Choose from all active subjects in our Subject Bank."}
                    </p>
                  </div>
                  <span className="px-2.5 py-0.5 rounded-full bg-navy text-gold text-xs font-bold shrink-0">
                    {pickedSubjects.length} / {enrollTarget.max_subjects || 4}
                  </span>
                </div>

                {selectableSubjectPool.length === 0 ? (
                  <p className="text-xs text-ink/65">
                    No active subjects available yet. Contact Admin.
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {selectableSubjectPool.map((subjName) => {
                      const isRequired = (
                        enrollTarget.required_subjects || []
                      ).includes(subjName);
                      const isPicked = pickedSubjects.includes(subjName);
                      const limitReached =
                        !isPicked &&
                        pickedSubjects.length >=
                          (Number(enrollTarget.max_subjects) || 4);

                      return (
                        <button
                          key={subjName}
                          type="button"
                          disabled={limitReached}
                          onClick={() => togglePickedSubject(subjName)}
                          className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold border transition-all ${
                            isRequired
                              ? "bg-navy text-gold border-navy cursor-default"
                              : isPicked
                              ? "bg-navy text-cream border-navy"
                              : "bg-cream/60 text-navy border-navy/15 hover:border-gold disabled:opacity-40"
                          }`}
                        >
                          {isRequired ? (
                            <Lock className="w-3 h-3" />
                          ) : isPicked ? (
                            <Check className="w-3.5 h-3.5 text-gold" />
                          ) : null}
                          {subjName}
                          {isRequired ? " (Required)" : ""}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            ) : (
              <div className="p-4 rounded-2xl bg-cream/70 border border-navy/10 space-y-2 text-xs">
                <p className="font-bold text-navy">Included in This Class:</p>
                {(enrollTarget.fixed_subjects || []).length > 0 ? (
                  <p className="text-ink/75">
                    {enrollTarget.fixed_subjects.join(", ")}
                  </p>
                ) : (
                  <p className="text-ink/75">{enrollTarget.title}</p>
                )}
              </div>
            )}

            <div className="flex items-center justify-end gap-3 pt-2 border-t border-navy/10">
              <button
                type="button"
                disabled={submitting}
                onClick={() => setEnrollTarget(null)}
                className="px-4 py-2.5 rounded-xl border border-navy/15 text-navy text-xs font-bold hover:border-gold"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-navy text-cream text-xs sm:text-sm font-bold hover:bg-navy-light disabled:opacity-50"
              >
                {submitting
                  ? "Preparing..."
                  : enrollTarget.billing_cycle === "free" ||
                    Number(enrollTarget.price_ngn) <= 0
                  ? "Confirm Free Enrollment"
                  : `Proceed to Pay ${formatNaira(enrollTarget.price_ngn)}`}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ================= TEST BYPASS CHECKOUT MODAL ================= */}
      {testModal && (
        <div className="fixed inset-0 z-50 bg-navy/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-7 shadow-2xl border border-navy/10 space-y-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900 text-[11px] font-bold uppercase tracking-wider">
                  Paystack Test Bypass Mode
                </span>
                <h3 className="text-xl font-bold text-navy mt-2">
                  Instant Class Checkout
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setTestModal(null)}
                className="text-navy/50 hover:text-navy"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs text-ink/75 leading-relaxed">
              Live Paystack keys are not active yet. Simulate payment below to
              activate your enrollment immediately and generate your Official
              Receipt.
            </p>

            <div className="p-4 rounded-2xl bg-cream border border-navy/10 text-sm space-y-1.5">
              {testModal.title && (
                <div className="flex justify-between gap-2">
                  <span className="text-ink/70">Class</span>
                  <span className="font-bold text-navy text-right">
                    {testModal.title}
                  </span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-ink/70">Invoice</span>
                <span className="font-bold text-navy">
                  {testModal.invoice_number}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-ink/70">Reference</span>
                <span className="font-mono text-xs font-bold text-navy">
                  {testModal.reference}
                </span>
              </div>
              <div className="flex justify-between pt-1 border-t border-navy/10">
                <span className="font-semibold text-navy">Amount</span>
                <span className="font-bold text-gold text-base">
                  {formatNaira(testModal.amount_ngn)}
                </span>
              </div>
            </div>

            <div className="flex flex-col gap-2.5">
              <button
                type="button"
                disabled={verifying}
                onClick={() => handleVerifyTestPayment(testModal.reference)}
                className="w-full py-3 rounded-xl bg-navy text-cream font-bold text-sm hover:bg-navy-light transition-colors disabled:opacity-60"
              >
                {verifying
                  ? "Confirming Payment..."
                  : "Simulate Successful Payment & Activate Class"}
              </button>
              <button
                type="button"
                disabled={verifying}
                onClick={() => setTestModal(null)}
                className="w-full py-2.5 rounded-xl border border-navy/15 text-navy font-semibold text-xs hover:border-gold"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Official Payment Receipt Popup */}
      <ReceiptModal
        receipt={activeReceipt}
        onClose={() => setActiveReceipt(null)}
      />
    </div>
  );
}