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
  AlertCircle,
  Globe,
  GraduationCap,
  Search,
  Trash2,
  Pencil,
  Receipt,
} from "lucide-react";
import { supabase } from "../../lib/supabase";
import { useAuth } from "../../lib/AuthContext";

const CURRICULUM_CONFIG = {
  nigerian: {
    label: "Nigerian Curriculum",
    subtitle: "JSS 1 – SS 3 • WAEC, JAMB & NECO",
    levels: ["JSS 1", "JSS 2", "JSS 3", "SS 1", "SS 2", "SS 3"],
    exams: ["WAEC", "JAMB / UTME", "NECO", "BECE", "School Support"],
  },
  international: {
    label: "International Curriculum",
    subtitle: "Grade 6 – Grade 12 • IGCSE, SAT, IB & A-Levels",
    levels: [
      "Grade 6 (Year 7)",
      "Grade 7 (Year 8)",
      "Grade 8 (Year 9)",
      "Grade 9 (Year 10)",
      "Grade 10 (Year 11)",
      "Grade 11 (Year 12)",
      "Grade 12 (Year 13)",
    ],
    exams: ["IGCSE", "SAT", "GCSE", "A-Levels", "IB", "AP", "School Support"],
  },
};

const DAYS_OF_WEEK = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
];

const START_TIMES = [
  "08:00",
  "09:00",
  "10:00",
  "11:00",
  "12:00",
  "13:00",
  "14:00",
  "15:00",
  "16:00",
  "17:00",
  "18:00",
  "19:00",
  "20:00",
];

const STATUS_BADGES = {
  active: {
    label: "Active • Paid",
    cls: "bg-emerald-50 text-emerald-800 border-emerald-200",
  },
  confirmed: {
    label: "Confirmed",
    cls: "bg-emerald-50 text-emerald-800 border-emerald-200",
  },
  invoiced: {
    label: "Invoice Ready",
    cls: "bg-sky-50 text-sky-800 border-sky-200",
  },
  pending: {
    label: "Pending Review",
    cls: "bg-amber-50 text-amber-800 border-amber-200",
  },
  paused: {
    label: "Paused",
    cls: "bg-slate-100 text-slate-600 border-slate-200",
  },
};

function formatNaira(amount) {
  return `₦${Number(amount || 0).toLocaleString("en-NG")}`;
}

function toMinutes(timeStr) {
  if (!timeStr) return 0;
  const [h, m] = timeStr.slice(0, 5).split(":").map(Number);
  return h * 60 + m;
}

function addOneHour(timeStr) {
  const total = toMinutes(timeStr) + 60;
  const h = String(Math.floor(total / 60) % 24).padStart(2, "0");
  const m = String(total % 60).padStart(2, "0");
  return `${h}:${m}`;
}

function format12Hour(timeStr) {
  if (!timeStr) return "";
  const [hRaw, m] = timeStr.slice(0, 5).split(":").map(Number);
  const period = hRaw >= 12 ? "PM" : "AM";
  const h12 = hRaw % 12 === 0 ? 12 : hRaw % 12;
  return `${h12}:${String(m).padStart(2, "0")} ${period}`;
}

function getDefaultDate(offsetDays = 2) {
  const date = new Date();
  date.setDate(date.getDate() + offsetDays);
  return date.toISOString().split("T")[0];
}

function buildAppointments(frequencyType, count, existing = []) {
  const slots = [];
  for (let i = 0; i < count; i++) {
    const prev = existing[i];
    if (frequencyType === "weekly") {
      slots.push({
        day_of_week: prev?.day_of_week || DAYS_OF_WEEK[i % 6],
        appointment_date: "",
        start_time: prev?.start_time ? prev.start_time.slice(0, 5) : "16:00",
      });
    } else {
      slots.push({
        day_of_week: "",
        appointment_date: prev?.appointment_date || getDefaultDate(i * 7 + 2),
        start_time: prev?.start_time ? prev.start_time.slice(0, 5) : "16:00",
      });
    }
  }
  return slots;
}

function getCourseMonthlyHours(course) {
  const weeks = Number(course.weeks_per_month) || 4;
  return course.frequency_type === "weekly"
    ? Number(course.contacts_count) * weeks
    : Number(course.contacts_count);
}

function getCourseMonthlyCost(course) {
  return getCourseMonthlyHours(course) * (Number(course.hourly_rate_ngn) || 0);
}

function parseExamFocus(str) {
  if (!str) return [];
  return String(str)
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

export default function StudyPlanSetup({ onComplete }) {
  const { user, profile } = useAuth();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState(true);
  const [step, setStep] = useState(1); // 1: Class Level | 2: Subjects | 3: 1-Hour Slots & Review

  // Catalog from Supabase
  const [availableSubjects, setAvailableSubjects] = useState([]);
  const [savedPlans, setSavedPlans] = useState([]);

  // Step 1: Class Level & Curriculum
  const [curriculumTrack, setCurriculumTrack] = useState("nigerian");
  const [classLevel, setClassLevel] = useState("");
  const [selectedExams, setSelectedExams] = useState([]);

  // Step 2: Subject catalog filters
  const [subjectSearch, setSubjectSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("All");

  // Step 2 & 3: Selected courses with pricing + appointments
  const [selectedCourses, setSelectedCourses] = useState([]);
  const [notes, setNotes] = useState("");

  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");

    let activeUser = user;
    if (!activeUser) {
      const {
        data: { user: fetchedUser },
      } = await supabase.auth.getUser();
      activeUser = fetchedUser;
    }

    if (!activeUser) {
      setLoading(false);
      return;
    }

    const [
      { data: subjectRows, error: subjErr },
      { data: planRows, error: planErr },
      { data: profileRow },
    ] = await Promise.all([
      supabase
        .from("subjects")
        .select("*")
        .eq("is_active", true)
        .order("category", { ascending: true })
        .order("name", { ascending: true }),
      supabase
        .from("student_course_plans")
        .select("*, course_appointments(*)")
        .eq("student_id", activeUser.id)
        .order("created_at", { ascending: true }),
      supabase
        .from("profiles")
        .select("full_name, curriculum_track, class_level, exam_focus")
        .eq("id", activeUser.id)
        .maybeSingle(),
    ]);

    if (subjErr) {
      setError("Could not load available subjects: " + subjErr.message);
    }
    if (planErr) {
      setError("Could not load your study plan: " + planErr.message);
    }

    const activeCatalog = subjectRows || [];
    setAvailableSubjects(activeCatalog);

    const plans = planRows || [];
    setSavedPlans(plans);

    // Hydrate curriculum & class level from saved plans or profile
    const savedTrack =
      plans[0]?.curriculum_track || profileRow?.curriculum_track || "nigerian";
    const savedLevel = plans[0]?.class_level || profileRow?.class_level || "";
    const savedExams = parseExamFocus(
      plans[0]?.exam_focus || profileRow?.exam_focus || ""
    );

    setCurriculumTrack(
      savedTrack === "international" ? "international" : "nigerian"
    );
    setClassLevel(savedLevel);
    setSelectedExams(savedExams);

    if (plans.length > 0) {
      const byId = {};
      const byName = {};
      activeCatalog.forEach((s) => {
        byId[s.id] = s;
        byName[s.name.trim().toLowerCase()] = s;
      });

      setNotes(plans[0]?.notes || "");
      setSelectedCourses(
        plans.map((p) => {
          const catalogMatch =
            (p.subject_id && byId[p.subject_id]) ||
            byName[String(p.subject_name || "").trim().toLowerCase()] ||
            null;

          return {
            subject_id: catalogMatch?.id || p.subject_id || null,
            subject_name: catalogMatch?.name || p.subject_name,
            category: catalogMatch?.category || "General",
            hourly_rate_ngn:
              catalogMatch?.hourly_rate_ngn ?? Number(p.hourly_rate_ngn || 0),
            weeks_per_month:
              catalogMatch?.weeks_per_month ?? Number(p.weeks_per_month || 4),
            frequency_type: p.frequency_type,
            contacts_count: p.contacts_count,
            appointments: buildAppointments(
              p.frequency_type,
              p.contacts_count,
              p.course_appointments || []
            ),
          };
        })
      );
      setEditing(false);
    } else {
      setEditing(true);
      setStep(1);
    }

    setLoading(false);
  }, [user]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Step 1 handlers
  function handleSwitchTrack(nextTrack) {
    setCurriculumTrack(nextTrack);
    setClassLevel("");
    setSelectedExams([]);
    setError("");
  }

  function toggleExamFocus(exam) {
    setSelectedExams((prev) =>
      prev.includes(exam) ? prev.filter((e) => e !== exam) : [...prev, exam]
    );
  }

  // Step 2 handlers (Admin-created subjects only)
  const subjectCategories = useMemo(() => {
    const cats = new Set(["All"]);
    availableSubjects.forEach((s) => {
      if (s.category) cats.add(s.category);
    });
    return Array.from(cats);
  }, [availableSubjects]);

  const filteredSubjects = useMemo(() => {
    const term = subjectSearch.trim().toLowerCase();
    return availableSubjects.filter((s) => {
      const matchesCat =
        categoryFilter === "All" || s.category === categoryFilter;
      const matchesTerm =
        !term ||
        String(s.name || "").toLowerCase().includes(term) ||
        String(s.category || "").toLowerCase().includes(term) ||
        String(s.description || "").toLowerCase().includes(term);
      return matchesCat && matchesTerm;
    });
  }, [availableSubjects, subjectSearch, categoryFilter]);

  function toggleSubject(subjectObj) {
    setError("");
    setNotice("");
    const exists = selectedCourses.some(
      (c) =>
        (subjectObj.id && c.subject_id === subjectObj.id) ||
        c.subject_name.toLowerCase() === subjectObj.name.toLowerCase()
    );

    if (exists) {
      setSelectedCourses((prev) =>
        prev.filter(
          (c) =>
            !(
              (subjectObj.id && c.subject_id === subjectObj.id) ||
              c.subject_name.toLowerCase() === subjectObj.name.toLowerCase()
            )
        )
      );
      return;
    }

    setSelectedCourses((prev) => [
      ...prev,
      {
        subject_id: subjectObj.id,
        subject_name: subjectObj.name,
        category: subjectObj.category || "General",
        hourly_rate_ngn: Number(subjectObj.hourly_rate_ngn || 0),
        weeks_per_month: Number(subjectObj.weeks_per_month || 4),
        frequency_type: "weekly",
        contacts_count: 2,
        appointments: buildAppointments("weekly", 2),
      },
    ]);
  }

  function removeCourse(subjectName) {
    setSelectedCourses((prev) =>
      prev.filter((c) => c.subject_name !== subjectName)
    );
  }

  // Step 3 handlers
  function updateCourseFrequency(subjectName, frequencyType) {
    setSelectedCourses((prev) =>
      prev.map((course) => {
        if (course.subject_name !== subjectName) return course;
        const maxCount = frequencyType === "weekly" ? 5 : 12;
        const nextCount = Math.min(course.contacts_count, maxCount);
        return {
          ...course,
          frequency_type: frequencyType,
          contacts_count: nextCount,
          appointments: buildAppointments(
            frequencyType,
            nextCount,
            course.appointments
          ),
        };
      })
    );
  }

  function updateCourseCount(subjectName, count) {
    setSelectedCourses((prev) =>
      prev.map((course) => {
        if (course.subject_name !== subjectName) return course;
        return {
          ...course,
          contacts_count: count,
          appointments: buildAppointments(
            course.frequency_type,
            count,
            course.appointments
          ),
        };
      })
    );
  }

  function updateAppointmentSlot(subjectName, index, field, value) {
    setSelectedCourses((prev) =>
      prev.map((course) => {
        if (course.subject_name !== subjectName) return course;
        const updated = course.appointments.map((slot, i) =>
          i === index ? { ...slot, [field]: value } : slot
        );
        return { ...course, appointments: updated };
      })
    );
  }

  // Detect overlapping 1-hour slots across courses
  const clashes = useMemo(() => {
    const flat = [];
    selectedCourses.forEach((course) => {
      course.appointments.forEach((slot, idx) => {
        const key =
          course.frequency_type === "weekly"
            ? `weekly:${slot.day_of_week}`
            : `monthly:${slot.appointment_date}`;
        flat.push({
          subject: course.subject_name,
          slotNum: idx + 1,
          key,
          label:
            course.frequency_type === "weekly"
              ? slot.day_of_week
              : slot.appointment_date,
          startMin: toMinutes(slot.start_time),
          startTime: slot.start_time,
        });
      });
    });

    const found = [];
    for (let i = 0; i < flat.length; i++) {
      for (let j = i + 1; j < flat.length; j++) {
        if (
          flat[i].key === flat[j].key &&
          Math.abs(flat[i].startMin - flat[j].startMin) < 60
        ) {
          found.push(
            `${flat[i].subject} (Session ${flat[i].slotNum}) overlaps with ${flat[j].subject} (Session ${flat[j].slotNum}) on ${flat[i].label} at ${format12Hour(flat[i].startTime)}.`
          );
        }
      }
    }
    return found;
  }, [selectedCourses]);

  // Live hours & NGN cost summary
  const summary = useMemo(() => {
    let totalMonthlyHours = 0;
    let totalMonthlyCost = 0;

    selectedCourses.forEach((c) => {
      totalMonthlyHours += getCourseMonthlyHours(c);
      totalMonthlyCost += getCourseMonthlyCost(c);
    });

    return {
      subjectCount: selectedCourses.length,
      totalMonthlyHours,
      totalMonthlyCost,
    };
  }, [selectedCourses]);

  // Wizard step navigation with validation
  function goToStep(targetStep) {
    setError("");
    if (targetStep >= 2 && !classLevel) {
      setError("Please select your class level before continuing.");
      return;
    }
    if (targetStep >= 3 && selectedCourses.length === 0) {
      setError("Please select at least one subject before scheduling slots.");
      return;
    }
    setStep(targetStep);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function handleSavePlan(e) {
    e.preventDefault();
    setError("");
    setNotice("");

    if (!classLevel) {
      setStep(1);
      setError("Please select your class level first.");
      return;
    }

    if (selectedCourses.length === 0) {
      setStep(2);
      setError("Select at least one subject to build your contact schedule.");
      return;
    }

    if (clashes.length > 0) {
      setError(
        "Please resolve the overlapping 1-hour appointment times below before submitting."
      );
      return;
    }

    for (const course of selectedCourses) {
      for (const slot of course.appointments) {
        if (course.frequency_type === "monthly" && !slot.appointment_date) {
          setError(`Choose a date for every ${course.subject_name} session.`);
          return;
        }
      }
    }

    setSaving(true);

    const {
      data: { user: activeUser },
    } = await supabase.auth.getUser();

    if (!activeUser) {
      setError("Your session expired. Please log in again.");
      setSaving(false);
      return;
    }

    const examFocusText = selectedExams.join(", ") || null;
    const studentName =
      profile?.full_name || activeUser.email?.split("@")[0] || "Student";

    // Sync student's class level onto their profile (non-blocking if RLS differs)
    await supabase
      .from("profiles")
      .update({
        curriculum_track: curriculumTrack,
        class_level: classLevel,
        exam_focus: examFocusText,
      })
      .eq("id", activeUser.id);

    // Replace existing plan cleanly (cascade removes old appointments)
    const { error: deleteErr } = await supabase
      .from("student_course_plans")
      .delete()
      .eq("student_id", activeUser.id);

    if (deleteErr) {
      setError("Could not update your previous plan: " + deleteErr.message);
      setSaving(false);
      return;
    }

    for (const course of selectedCourses) {
      const { data: insertedPlan, error: planErr } = await supabase
        .from("student_course_plans")
        .insert({
          student_id: activeUser.id,
          student_name: studentName,
          subject_id: course.subject_id || null,
          subject_name: course.subject_name,
          hourly_rate_ngn: Number(course.hourly_rate_ngn || 0),
          weeks_per_month: Number(course.weeks_per_month || 4),
          curriculum_track: curriculumTrack,
          class_level: classLevel,
          exam_focus: examFocusText,
          frequency_type: course.frequency_type,
          contacts_count: course.contacts_count,
          duration_minutes: 60,
          status: "pending",
          notes: notes.trim() || null,
        })
        .select()
        .single();

      if (planErr) {
        setError(`Failed saving ${course.subject_name}: ${planErr.message}`);
        setSaving(false);
        return;
      }

      const appointmentRows = course.appointments.map((slot) => ({
        plan_id: insertedPlan.id,
        student_id: activeUser.id,
        subject_name: course.subject_name,
        frequency_type: course.frequency_type,
        day_of_week:
          course.frequency_type === "weekly" ? slot.day_of_week : null,
        appointment_date:
          course.frequency_type === "monthly" ? slot.appointment_date : null,
        start_time: slot.start_time,
        end_time: addOneHour(slot.start_time),
      }));

      const { error: apptErr } = await supabase
        .from("course_appointments")
        .insert(appointmentRows);

      if (apptErr) {
        setError(
          `Saved ${course.subject_name}, but failed saving appointments: ${apptErr.message}`
        );
        setSaving(false);
        return;
      }
    }

    setSaving(false);
    setNotice(
      "Your class level, subjects, and 1-hour appointments have been submitted! Once approved, your invoice will appear in Invoices & Receipts."
    );
    await loadData();
    if (onComplete) onComplete();
  }

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-16 text-center text-sm text-navy/60">
        Loading your study plan builder...
      </div>
    );
  }

  const activeTrackConfig = CURRICULUM_CONFIG[curriculumTrack];
  const levelDisplay = [classLevel, selectedExams.join(", ")]
    .filter(Boolean)
    .join(" • ");
  const hasInvoicedOrActive = savedPlans.some((p) =>
    ["invoiced", "active"].includes(p.status)
  );

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          {!onComplete && (
            <Link
              to="/dashboard"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-gold hover:underline mb-1"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Back to Dashboard
            </Link>
          )}
          <h1 className="text-2xl sm:text-3xl font-bold text-navy">
            {editing ? "Build Your Learning Schedule" : "My Study Plan"}
          </h1>
          <p className="text-xs sm:text-sm text-ink/70 mt-1">
            {editing
              ? "Complete the 3 quick steps below. Every tutoring contact runs for 1 hour."
              : "Your registered class level, subjects, pricing, and 1-hour appointment slots."}
          </p>
        </div>

        {!editing && (
          <div className="flex items-center gap-2.5 self-start sm:self-auto">
            {savedPlans.some((p) => p.status === "invoiced") && (
              <Link
                to="/dashboard/invoices"
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-gold text-navy text-xs sm:text-sm font-bold hover:opacity-90"
              >
                <Receipt className="w-4 h-4" /> Pay Invoice
              </Link>
            )}
            <button
              type="button"
              onClick={() => {
                setEditing(true);
                setStep(1);
                setNotice("");
                setError("");
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-navy text-cream text-xs sm:text-sm font-bold hover:bg-navy-light transition-colors"
            >
              <Pencil className="w-3.5 h-3.5 text-gold" /> Edit Schedule
            </button>
          </div>
        )}
      </div>

      {/* Feedback Banners */}
      {error && (
        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-sm flex items-center gap-2.5">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {notice && (
        <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm flex items-center gap-2.5">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {/* ================= READ-ONLY SAVED PLAN VIEW ================= */}
      {!editing && savedPlans.length > 0 && (
        <div className="space-y-6">
          {/* Summary Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-white p-5 rounded-2xl border border-navy/10 shadow-sm">
              <p className="text-[11px] uppercase tracking-wider text-navy/60 font-bold">
                Class &amp; Exam Track
              </p>
              <p className="text-base font-bold text-navy mt-1">
                {levelDisplay || "Not specified"}
              </p>
              <p className="text-xs text-ink/60 mt-0.5 capitalize">
                {curriculumTrack === "international"
                  ? "International Curriculum"
                  : "Nigerian Curriculum"}
              </p>
            </div>

            <div className="bg-white p-5 rounded-2xl border border-navy/10 shadow-sm">
              <p className="text-[11px] uppercase tracking-wider text-navy/60 font-bold">
                Subjects &amp; Contact Hours
              </p>
              <p className="text-xl font-bold text-navy mt-1">
                {savedPlans.length}{" "}
                {savedPlans.length === 1 ? "Subject" : "Subjects"} •{" "}
                {summary.totalMonthlyHours} hrs/mo
              </p>
              <p className="text-xs text-ink/60 mt-0.5">
                1 hour per scheduled session
              </p>
            </div>

            <div className="bg-navy text-cream p-5 rounded-2xl shadow-sm">
              <p className="text-[11px] uppercase tracking-wider text-gold font-bold">
                Est. Monthly Tuition
              </p>
              <p className="text-2xl font-bold text-white mt-1">
                {formatNaira(summary.totalMonthlyCost)}
              </p>
              <p className="text-xs text-cream/70 mt-0.5">
                Billed in NGN via Paystack
              </p>
            </div>
          </div>

          {/* Subject Cards */}
          <div className="grid md:grid-cols-2 gap-5">
            {savedPlans.map((plan) => {
              const badge =
                STATUS_BADGES[plan.status] || STATUS_BADGES.pending;
              const monthlyHours = getCourseMonthlyHours(plan);
              const monthlyCost = getCourseMonthlyCost(plan);

              return (
                <div
                  key={plan.id}
                  className="bg-white p-6 rounded-3xl border border-navy/10 shadow-sm space-y-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h2 className="text-lg font-bold text-navy">
                        {plan.subject_name}
                      </h2>
                      <p className="text-xs text-ink/70 mt-0.5">
                        {plan.contacts_count}{" "}
                        {plan.contacts_count === 1 ? "contact" : "contacts"} /{" "}
                        {plan.frequency_type === "weekly" ? "week" : "month"} •{" "}
                        {monthlyHours} hrs/mo
                      </p>
                      {Number(plan.hourly_rate_ngn) > 0 && (
                        <p className="text-xs font-bold text-navy mt-1">
                          {formatNaira(plan.hourly_rate_ngn)}/hr →{" "}
                          <span className="text-gold">
                            {formatNaira(monthlyCost)}/mo
                          </span>
                        </p>
                      )}
                    </div>
                    <span
                      className={`px-2.5 py-1 rounded-full text-[11px] font-bold border shrink-0 ${badge.cls}`}
                    >
                      {badge.label}
                    </span>
                  </div>

                  <div className="space-y-2">
                    {(plan.course_appointments || []).map((appt, idx) => (
                      <div
                        key={appt.id}
                        className="flex items-center justify-between px-3.5 py-2 rounded-xl bg-cream border border-navy/10 text-xs"
                      >
                        <span className="font-semibold text-navy">
                          Slot {idx + 1}:{" "}
                          {appt.frequency_type === "weekly"
                            ? `Every ${appt.day_of_week}`
                            : appt.appointment_date}
                        </span>
                        <span className="inline-flex items-center gap-1 font-mono text-[11px] font-bold text-gold">
                          <Clock className="w-3 h-3" />
                          {format12Hour(appt.start_time)} –{" "}
                          {format12Hour(appt.end_time)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ================= 3-STEP GUIDED WIZARD ================= */}
      {editing && (
        <form onSubmit={handleSavePlan} className="space-y-6">
          {/* Notice when editing an existing plan */}
          {hasInvoicedOrActive && (
            <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>
                Note: Submitting a modified schedule sends it back to Admin for
                updated approval and billing.
              </span>
            </div>
          )}

          {/* Stepper Indicator */}
          <div className="bg-white rounded-2xl border border-navy/10 p-3 sm:p-4 shadow-sm">
            <div className="grid grid-cols-3 gap-2">
              {[
                { num: 1, label: "Class & Exam", icon: GraduationCap },
                { num: 2, label: "Subjects", icon: BookOpen },
                { num: 3, label: "1-Hr Slots", icon: Calendar },
              ].map((s) => {
                const Icon = s.icon;
                const isActive = step === s.num;
                const isDone = step > s.num;
                return (
                  <button
                    key={s.num}
                    type="button"
                    onClick={() => goToStep(s.num)}
                    className={`flex items-center justify-center sm:justify-start gap-2 px-3 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all ${
                      isActive
                        ? "bg-navy text-cream shadow-sm"
                        : isDone
                        ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                        : "bg-cream/60 text-navy/60 hover:text-navy"
                    }`}
                  >
                    <span
                      className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${
                        isActive
                          ? "bg-gold text-navy"
                          : isDone
                          ? "bg-emerald-600 text-white"
                          : "bg-navy/10 text-navy/70"
                      }`}
                    >
                      {isDone ? <Check className="w-3.5 h-3.5" /> : s.num}
                    </span>
                    <span className="truncate hidden xs:inline sm:inline">
                      {s.label}
                    </span>
                    <Icon className="w-4 h-4 sm:hidden shrink-0" />
                  </button>
                );
              })}
            </div>
          </div>

          {/* ---------- STEP 1: CLASS LEVEL & CURRICULUM ---------- */}
          {step === 1 && (
            <section className="bg-white p-6 sm:p-8 rounded-3xl border border-navy/10 shadow-sm space-y-6">
              <div>
                <span className="text-xs uppercase tracking-widest text-gold font-bold">
                  Step 1 of 3
                </span>
                <h2 className="text-xl font-bold text-navy mt-0.5">
                  Select Your Curriculum &amp; Class Level
                </h2>
                <p className="text-xs sm:text-sm text-ink/70 mt-1">
                  Whether you study in Nigeria or abroad, choose the system that
                  matches your school.
                </p>
              </div>

              {/* Curriculum Track Toggle */}
              <div className="grid sm:grid-cols-2 gap-3">
                {[
                  { key: "nigerian", icon: GraduationCap },
                  { key: "international", icon: Globe },
                ].map(({ key, icon: Icon }) => {
                  const cfg = CURRICULUM_CONFIG[key];
                  const active = curriculumTrack === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => handleSwitchTrack(key)}
                      className={`p-4 rounded-2xl border-2 text-left transition-all flex items-start gap-3 ${
                        active
                          ? "bg-navy text-cream border-navy shadow-md"
                          : "bg-cream/50 text-navy border-navy/10 hover:border-gold"
                      }`}
                    >
                      <div
                        className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                          active
                            ? "bg-gold text-navy"
                            : "bg-navy/10 text-navy"
                        }`}
                      >
                        <Icon className="w-5 h-5" />
                      </div>
                      <div>
                        <p className="font-bold text-sm">{cfg.label}</p>
                        <p
                          className={`text-xs mt-0.5 ${
                            active ? "text-cream/75" : "text-ink/70"
                          }`}
                        >
                          {cfg.subtitle}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Class / Grade Picker */}
              <div className="space-y-2.5">
                <label className="block text-xs font-bold uppercase tracking-wider text-navy/70">
                  {curriculumTrack === "international"
                    ? "Your Current Grade / Year *"
                    : "Your Current Class *"}
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  {activeTrackConfig.levels.map((lvl) => {
                    const selected = classLevel === lvl;
                    return (
                      <button
                        key={lvl}
                        type="button"
                        onClick={() => {
                          setClassLevel(lvl);
                          setError("");
                        }}
                        className={`py-3 px-4 rounded-xl text-sm font-bold border transition-all ${
                          selected
                            ? "bg-navy text-cream border-navy shadow-sm"
                            : "bg-cream/60 text-navy border-navy/15 hover:border-gold"
                        }`}
                      >
                        {selected ? "✓ " : ""}
                        {lvl}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Optional Exam Focus Pills */}
              <div className="space-y-2.5">
                <label className="block text-xs font-bold uppercase tracking-wider text-navy/70">
                  Target Exam / Focus (Optional — select all that apply)
                </label>
                <div className="flex flex-wrap gap-2">
                  {activeTrackConfig.exams.map((exam) => {
                    const selected = selectedExams.includes(exam);
                    return (
                      <button
                        key={exam}
                        type="button"
                        onClick={() => toggleExamFocus(exam)}
                        className={`px-3.5 py-2 rounded-full text-xs font-bold border transition-colors ${
                          selected
                            ? "bg-gold text-navy border-gold"
                            : "bg-white text-navy border-navy/15 hover:border-gold"
                        }`}
                      >
                        {selected ? "✓ " : "+ "}
                        {exam}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Step 1 Footer */}
              <div className="flex items-center justify-between pt-4 border-t border-navy/10">
                {savedPlans.length > 0 ? (
                  <button
                    type="button"
                    onClick={() => setEditing(false)}
                    className="px-4 py-2.5 rounded-xl border border-navy/15 text-navy text-xs sm:text-sm font-bold hover:border-gold"
                  >
                    Cancel
                  </button>
                ) : (
                  <span className="text-xs text-ink/60">
                    Required to match you with the right tutor
                  </span>
                )}

                <button
                  type="button"
                  onClick={() => goToStep(2)}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-navy text-cream text-sm font-bold hover:bg-navy-light transition-colors"
                >
                  Continue to Subjects <ArrowRight className="w-4 h-4 text-gold" />
                </button>
              </div>
            </section>
          )}

          {/* ---------- STEP 2: PICK ADMIN-CREATED SUBJECTS ---------- */}
          {step === 2 && (
            <section className="bg-white p-6 sm:p-8 rounded-3xl border border-navy/10 shadow-sm space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                <div>
                  <span className="text-xs uppercase tracking-widest text-gold font-bold">
                    Step 2 of 3 • {levelDisplay}
                  </span>
                  <h2 className="text-xl font-bold text-navy mt-0.5">
                    Select Your Subjects
                  </h2>
                  <p className="text-xs sm:text-sm text-ink/70 mt-1">
                    Each subject shows its official rate per 1-hour session in
                    NGN (₦). Tap to add or remove.
                  </p>
                </div>
                <span className="px-3 py-1.5 rounded-full bg-navy text-gold text-xs font-bold self-start shrink-0">
                  {selectedCourses.length} Selected
                </span>
              </div>

              {availableSubjects.length === 0 ? (
                <div className="py-12 px-6 text-center rounded-2xl bg-cream/60 border border-navy/10 space-y-3">
                  <BookOpen className="w-10 h-10 text-gold mx-auto" />
                  <h3 className="text-base font-bold text-navy">
                    No Subjects Published Yet
                  </h3>
                  <p className="text-xs sm:text-sm text-ink/70 max-w-md mx-auto">
                    Our admin team is currently setting up available subjects
                    and pricing. Please check back shortly or reach out to
                    support.
                  </p>
                </div>
              ) : (
                <>
                  {/* Search & Category Filter */}
                  <div className="flex flex-col sm:flex-row gap-3">
                    <div className="relative flex-1">
                      <Search className="w-4 h-4 text-navy/40 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={subjectSearch}
                        onChange={(e) => setSubjectSearch(e.target.value)}
                        placeholder="Search subjects (e.g. Mathematics, Physics, SAT)..."
                        className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-navy/15 text-sm focus:outline-none focus:border-gold"
                      />
                    </div>

                    {subjectCategories.length > 2 && (
                      <select
                        value={categoryFilter}
                        onChange={(e) => setCategoryFilter(e.target.value)}
                        className="px-3.5 py-2.5 rounded-xl border border-navy/15 bg-white text-sm font-semibold text-navy focus:outline-none focus:border-gold"
                      >
                        {subjectCategories.map((cat) => (
                          <option key={cat} value={cat}>
                            {cat === "All" ? "All Categories" : cat}
                          </option>
                        ))}
                      </select>
                    )}
                  </div>

                  {/* Subject Cards Grid */}
                  {filteredSubjects.length === 0 ? (
                    <div className="py-8 text-center text-sm text-ink/65 bg-cream/40 rounded-2xl border border-navy/10">
                      No subjects match &ldquo;{subjectSearch}&rdquo;.
                    </div>
                  ) : (
                    <div className="grid sm:grid-cols-2 gap-3.5">
                      {filteredSubjects.map((subj) => {
                        const isSelected = selectedCourses.some(
                          (c) =>
                            c.subject_id === subj.id ||
                            c.subject_name.toLowerCase() ===
                              subj.name.toLowerCase()
                        );
                        return (
                          <button
                            key={subj.id}
                            type="button"
                            onClick={() => toggleSubject(subj)}
                            className={`text-left p-4 rounded-2xl border-2 transition-all flex flex-col justify-between gap-3 ${
                              isSelected
                                ? "bg-navy text-cream border-navy shadow-md"
                                : "bg-cream/40 text-navy border-navy/10 hover:border-gold"
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div>
                                <p className="font-bold text-sm sm:text-base leading-snug">
                                  {subj.name}
                                </p>
                                <p
                                  className={`text-[11px] font-semibold mt-0.5 ${
                                    isSelected ? "text-gold" : "text-navy/60"
                                  }`}
                                >
                                  {subj.category || "General"}
                                </p>
                              </div>
                              <span
                                className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 ${
                                  isSelected
                                    ? "bg-gold text-navy"
                                    : "bg-white border border-navy/20 text-transparent"
                                }`}
                              >
                                <Check className="w-3.5 h-3.5" />
                              </span>
                            </div>

                            {subj.description && (
                              <p
                                className={`text-xs leading-relaxed ${
                                  isSelected ? "text-cream/75" : "text-ink/70"
                                }`}
                              >
                                {subj.description}
                              </p>
                            )}

                            <div
                              className={`flex items-center justify-between pt-2 border-t text-xs ${
                                isSelected
                                  ? "border-white/15"
                                  : "border-navy/10"
                              }`}
                            >
                              <span
                                className={
                                  isSelected ? "text-cream/75" : "text-ink/65"
                                }
                              >
                                1-hr contact rate
                              </span>
                              <span
                                className={`font-bold text-sm ${
                                  isSelected ? "text-gold" : "text-navy"
                                }`}
                              >
                                {formatNaira(subj.hourly_rate_ngn)}/hr
                              </span>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </>
              )}

              {/* Step 2 Footer */}
              <div className="flex items-center justify-between gap-3 pt-4 border-t border-navy/10">
                <button
                  type="button"
                  onClick={() => goToStep(1)}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-navy/15 text-navy text-xs sm:text-sm font-bold hover:border-gold"
                >
                  <ArrowLeft className="w-4 h-4" /> Back
                </button>

                <button
                  type="button"
                  disabled={selectedCourses.length === 0}
                  onClick={() => goToStep(3)}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-navy text-cream text-sm font-bold hover:bg-navy-light transition-colors disabled:opacity-45"
                >
                  Schedule 1-Hour Slots{" "}
                  <ArrowRight className="w-4 h-4 text-gold" />
                </button>
              </div>
            </section>
          )}

          {/* ---------- STEP 3: 1-HOUR APPOINTMENTS & REVIEW ---------- */}
          {step === 3 && (
            <div className="space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-white px-6 py-4 rounded-2xl border border-navy/10">
                <div>
                  <span className="text-xs uppercase tracking-widest text-gold font-bold">
                    Step 3 of 3 • {levelDisplay}
                  </span>
                  <h2 className="text-lg font-bold text-navy">
                    Book Your 1-Hour Contact Appointments
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => goToStep(2)}
                  className="text-xs font-bold text-gold hover:underline self-start sm:self-auto"
                >
                  + Add / Change Subjects
                </button>
              </div>

              {selectedCourses.map((course) => {
                const maxContacts =
                  course.frequency_type === "weekly" ? 5 : 12;
                const monthlyHours = getCourseMonthlyHours(course);
                const monthlyCost = getCourseMonthlyCost(course);

                return (
                  <div
                    key={course.subject_name}
                    className="bg-white p-6 rounded-3xl border border-navy/10 shadow-sm space-y-5"
                  >
                    {/* Course Header */}
                    <div className="flex flex-wrap items-start justify-between gap-3 border-b border-navy/10 pb-4">
                      <div>
                        <h3 className="text-lg font-bold text-navy">
                          {course.subject_name}
                        </h3>
                        <p className="text-xs text-ink/70 mt-0.5">
                          {formatNaira(course.hourly_rate_ngn)}/hr •{" "}
                          {monthlyHours} hrs/month →{" "}
                          <strong className="text-navy">
                            {formatNaira(monthlyCost)}/month
                          </strong>
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => removeCourse(course.subject_name)}
                        className="inline-flex items-center gap-1 text-xs font-bold text-rose-600 hover:underline"
                      >
                        <Trash2 className="w-3.5 h-3.5" /> Remove
                      </button>
                    </div>

                    {/* Frequency & Count */}
                    <div className="grid sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-[11px] font-bold uppercase tracking-wider text-navy/70 mb-1.5">
                          Schedule Type
                        </label>
                        <div className="grid grid-cols-2 gap-2">
                          {[
                            { value: "weekly", label: "Weekly Recurring" },
                            { value: "monthly", label: "Monthly Dates" },
                          ].map((opt) => (
                            <button
                              key={opt.value}
                              type="button"
                              onClick={() =>
                                updateCourseFrequency(
                                  course.subject_name,
                                  opt.value
                                )
                              }
                              className={`py-2.5 px-3 rounded-xl text-xs font-bold border transition-colors ${
                                course.frequency_type === opt.value
                                  ? "bg-navy text-cream border-navy"
                                  : "bg-cream/60 text-navy border-navy/15 hover:border-gold"
                              }`}
                            >
                              {opt.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div>
                        <label className="block text-[11px] font-bold uppercase tracking-wider text-navy/70 mb-1.5">
                          Sessions{" "}
                          {course.frequency_type === "weekly"
                            ? "Per Week"
                            : "Per Month"}
                        </label>
                        <select
                          value={course.contacts_count}
                          onChange={(e) =>
                            updateCourseCount(
                              course.subject_name,
                              Number(e.target.value)
                            )
                          }
                          className="w-full px-3.5 py-2.5 rounded-xl border border-navy/15 bg-white text-sm font-semibold text-navy focus:outline-none focus:border-gold"
                        >
                          {Array.from(
                            { length: maxContacts },
                            (_, i) => i + 1
                          ).map((n) => (
                            <option key={n} value={n}>
                              {n} {n === 1 ? "session" : "sessions"}{" "}
                              {course.frequency_type === "weekly"
                                ? "/ week"
                                : "/ month"}{" "}
                              ({n} {n === 1 ? "hr" : "hrs"})
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    {/* 1-Hour Slots */}
                    <div className="space-y-2.5">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-navy/70">
                        1-Hour Appointment Slots
                      </p>

                      {course.appointments.map((slot, idx) => (
                        <div
                          key={idx}
                          className="grid sm:grid-cols-3 gap-3 items-center p-3.5 rounded-2xl bg-cream/70 border border-navy/10"
                        >
                          <div>
                            <label className="block text-[11px] font-bold text-navy/70 mb-1">
                              {course.frequency_type === "weekly"
                                ? `Session ${idx + 1} Day`
                                : `Session ${idx + 1} Date`}
                            </label>
                            {course.frequency_type === "weekly" ? (
                              <select
                                value={slot.day_of_week}
                                onChange={(e) =>
                                  updateAppointmentSlot(
                                    course.subject_name,
                                    idx,
                                    "day_of_week",
                                    e.target.value
                                  )
                                }
                                className="w-full px-3 py-2 rounded-xl border border-navy/15 bg-white text-sm text-navy focus:outline-none focus:border-gold"
                              >
                                {DAYS_OF_WEEK.map((day) => (
                                  <option key={day} value={day}>
                                    {day}
                                  </option>
                                ))}
                              </select>
                            ) : (
                              <input
                                type="date"
                                required
                                value={slot.appointment_date}
                                onChange={(e) =>
                                  updateAppointmentSlot(
                                    course.subject_name,
                                    idx,
                                    "appointment_date",
                                    e.target.value
                                  )
                                }
                                className="w-full px-3 py-2 rounded-xl border border-navy/15 bg-white text-sm text-navy focus:outline-none focus:border-gold"
                              />
                            )}
                          </div>

                          <div>
                            <label className="block text-[11px] font-bold text-navy/70 mb-1">
                              Start Time
                            </label>
                            <select
                              value={slot.start_time}
                              onChange={(e) =>
                                updateAppointmentSlot(
                                  course.subject_name,
                                  idx,
                                  "start_time",
                                  e.target.value
                                )
                              }
                              className="w-full px-3 py-2 rounded-xl border border-navy/15 bg-white text-sm text-navy focus:outline-none focus:border-gold"
                            >
                              {START_TIMES.map((time) => (
                                <option key={time} value={time}>
                                  {format12Hour(time)}
                                </option>
                              ))}
                            </select>
                          </div>

                          <div className="sm:text-right pt-1 sm:pt-4">
                            <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white border border-navy/10 font-mono text-xs font-bold text-navy">
                              <Clock className="w-3.5 h-3.5 text-gold" />
                              {format12Hour(slot.start_time)} –{" "}
                              {format12Hour(addOneHour(slot.start_time))}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}

              {/* Clash Warning */}
              {clashes.length > 0 && (
                <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-sm space-y-1">
                  <p className="font-bold flex items-center gap-1.5">
                    <AlertCircle className="w-4 h-4" /> Schedule Clash Detected
                  </p>
                  <ul className="list-disc pl-5 space-y-0.5 text-xs">
                    {clashes.map((msg, i) => (
                      <li key={i}>{msg}</li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Optional Goals / Notes */}
              <div className="bg-white p-6 rounded-3xl border border-navy/10 shadow-sm space-y-2">
                <label className="block text-sm font-bold text-navy">
                  Learning Goals or Tutor Preferences (Optional)
                </label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="e.g. Preparing for May/June WAEC or SAT Math — need extra help with Calculus."
                  className="w-full px-4 py-2.5 rounded-xl border border-navy/15 text-sm focus:outline-none focus:border-gold"
                />
              </div>

              {/* Final Cost & Submit Card */}
              <div className="bg-navy text-cream p-6 sm:p-7 rounded-3xl shadow-lg space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <p className="text-xs uppercase tracking-widest text-gold font-bold">
                      Estimated Monthly Tuition
                    </p>
                    <p className="text-2xl sm:text-3xl font-bold text-white">
                      {formatNaira(summary.totalMonthlyCost)}
                      <span className="text-xs font-normal text-cream/70 ml-2">
                        / month
                      </span>
                    </p>
                    <p className="text-xs text-cream/75">
                      {levelDisplay} • {summary.subjectCount}{" "}
                      {summary.subjectCount === 1 ? "Subject" : "Subjects"} •{" "}
                      {summary.totalMonthlyHours} Contact Hours / Month
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 shrink-0">
                    <button
                      type="button"
                      onClick={() => goToStep(2)}
                      className="inline-flex items-center gap-1.5 px-4 py-3 rounded-xl border border-white/20 text-xs sm:text-sm font-bold hover:border-gold hover:text-gold transition-colors"
                    >
                      <ArrowLeft className="w-4 h-4" /> Back
                    </button>
                    <button
                      type="submit"
                      disabled={
                        saving ||
                        clashes.length > 0 ||
                        selectedCourses.length === 0
                      }
                      className="px-6 py-3 rounded-xl bg-gold text-navy font-bold text-sm hover:opacity-95 transition-opacity disabled:opacity-50"
                    >
                      {saving
                        ? "Submitting Schedule..."
                        : "Submit Schedule for Approval"}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </form>
      )}
    </div>
  );
}