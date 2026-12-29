import { useEffect, useMemo, useState } from "react";
import {
  X,
  GraduationCap,
  Mail,
  Phone,
  BookOpen,
  Layers,
  Receipt,
  Award,
  Clock,
  UserCheck,
  Users,
  Save,
  Calendar,
  CheckCircle2,
  XCircle,
} from "lucide-react";
import { supabase } from "../lib/supabase";
import { useToast } from "../lib/ToastContext";
import UserAvatar from "./UserAvatar";

const STATUS_BADGES = {
  active: "bg-emerald-50 text-emerald-800 border-emerald-200",
  confirmed: "bg-emerald-50 text-emerald-800 border-emerald-200",
  paid: "bg-emerald-50 text-emerald-800 border-emerald-200",
  invoiced: "bg-sky-50 text-sky-800 border-sky-200",
  pending: "bg-amber-50 text-amber-900 border-amber-200",
  pending_payment: "bg-amber-50 text-amber-900 border-amber-200",
  unpaid: "bg-amber-50 text-amber-900 border-amber-200",
  paused: "bg-slate-100 text-slate-700 border-slate-200",
  cancelled: "bg-rose-50 text-rose-700 border-rose-200",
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

function formatDurationLabel(mins = 60) {
  const m = Number(mins) || 60;
  if (m === 60) return "1 hr";
  if (m === 90) return "1 hr 30 mins";
  if (m === 120) return "2 hrs";
  if (m % 60 === 0) return `${m / 60} hrs`;
  return `${m} mins`;
}

function formatLevel(student) {
  const parts = [];
  if (student?.class_level) parts.push(student.class_level);
  if (student?.exam_focus) parts.push(student.exam_focus);
  if (parts.length > 0) return parts.join(" • ");
  if (student?.curriculum_track === "international") return "International Track";
  if (student?.curriculum_track === "nigerian") return "Nigerian Track";
  return "";
}

export default function Student360Drawer({
  student,
  plans = [],
  groupEnrollments = [],
  groupClassesById = {},
  invoices = [],
  profilesById = {},
  onClose,
  onOpenReceipt,
  onStudentUpdated,
}) {
  const { toast } = useToast();

  const [attempts, setAttempts] = useState([]);
  const [loadingAttempts, setLoadingAttempts] = useState(false);

  const [parentForm, setParentForm] = useState({
    parent_name: "",
    parent_phone: "",
    parent_email: "",
  });
  const [savingParent, setSavingParent] = useState(false);

  useEffect(() => {
    if (!student) return;
    setParentForm({
      parent_name: student.parent_name || "",
      parent_phone: student.parent_phone || "",
      parent_email: student.parent_email || "",
    });
  }, [student]);

  // Load this student's CBT quiz attempts on demand
  useEffect(() => {
    if (!student?.id) {
      setAttempts([]);
      return;
    }

    let cancelled = false;
    setLoadingAttempts(true);

    supabase
      .from("quiz_attempts")
      .select(
        "id, quiz_id, score, total_questions, completed_at, quizzes(title, subject, exam_type)"
      )
      .eq("student_id", student.id)
      .order("completed_at", { ascending: false })
      .limit(20)
      .then(({ data, error }) => {
        if (cancelled) return;
        if (!error && Array.isArray(data)) {
          setAttempts(data);
        } else {
          setAttempts([]);
        }
        setLoadingAttempts(false);
      });

    return () => {
      cancelled = true;
    };
  }, [student?.id]);

  // Close on Escape key & lock background scroll while open
  useEffect(() => {
    if (!student) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    function onKeyDown(e) {
      if (e.key === "Escape") onClose?.();
    }
    window.addEventListener("keydown", onKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [student, onClose]);

  const metrics = useMemo(() => {
    const activeGroupCount = groupEnrollments.filter(
      (e) => e.status === "active"
    ).length;
    const paidTotal = invoices
      .filter((i) => i.status === "paid")
      .reduce((sum, i) => sum + Number(i.amount_ngn || 0), 0);
    const unpaidTotal = invoices
      .filter((i) => i.status === "unpaid")
      .reduce((sum, i) => sum + Number(i.amount_ngn || 0), 0);

    const avgScore =
      attempts.length > 0
        ? Math.round(
            attempts.reduce(
              (sum, a) =>
                sum +
                Math.round(
                  (Number(a.score || 0) /
                    Math.max(1, Number(a.total_questions) || 1)) *
                    100
                ),
              0
            ) / attempts.length
          )
        : null;

    return {
      activeGroupCount,
      paidTotal,
      unpaidTotal,
      avgScore,
    };
  }, [groupEnrollments, invoices, attempts]);

  if (!student) return null;

  const levelBadge = formatLevel(student);

  async function handleSaveParentContact(e) {
    e.preventDefault();
    setSavingParent(true);
    try {
      const payload = {
        parent_name: parentForm.parent_name.trim() || null,
        parent_phone: parentForm.parent_phone.trim() || null,
        parent_email: parentForm.parent_email.trim() || null,
      };

      const { error } = await supabase
        .from("profiles")
        .update(payload)
        .eq("id", student.id);

      if (error) throw error;

      toast.success(
        `Saved parent/guardian contact for ${student.full_name || "student"}.`,
        "Guardian Saved"
      );
      if (onStudentUpdated) {
        onStudentUpdated(student.id, payload);
      }
    } catch (err) {
      toast.error(
        err.message || "Could not save parent/guardian contact.",
        "Save Failed"
      );
    } finally {
      setSavingParent(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-navy/60 backdrop-blur-sm flex justify-end"
      onClick={onClose}
    >
      <aside
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl bg-cream h-full overflow-y-auto shadow-2xl border-l border-navy/15 flex flex-col"
      >
        {/* Top Sticky Header */}
        <div className="sticky top-0 z-10 bg-navy text-cream px-6 py-5 flex items-start justify-between gap-4 border-b border-white/10">
          <div className="flex items-start gap-3.5 min-w-0">
            <UserAvatar
              src={student.avatar_url}
              name={student.full_name}
              email={student.email}
              size="lg"
              className="ring-2 ring-gold/50 mt-0.5"
            />
            <div className="space-y-1.5 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-2.5 py-0.5 rounded-full bg-gold text-navy text-[10px] font-extrabold uppercase tracking-wider">
                  Student 360°
                </span>
                {levelBadge && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-white/10 text-cream text-[11px] font-semibold">
                    <GraduationCap className="w-3 h-3 text-gold" />
                    {levelBadge}
                  </span>
                )}
              </div>

              <h2 className="text-xl sm:text-2xl font-bold text-white truncate">
                {student.full_name || "Unnamed Student"}
              </h2>

              <div className="flex flex-wrap items-center gap-3 text-xs text-cream/75">
                {student.email && (
                  <a
                    href={`mailto:${student.email}`}
                    className="inline-flex items-center gap-1 hover:text-gold"
                  >
                    <Mail className="w-3.5 h-3.5 text-gold" />
                    {student.email}
                  </a>
                )}
                {student.phone && (
                  <a
                    href={`tel:${student.phone}`}
                    className="inline-flex items-center gap-1 hover:text-gold"
                  >
                    <Phone className="w-3.5 h-3.5 text-gold" />
                    {student.phone}
                  </a>
                )}
                {student.created_at && (
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5 text-gold" />
                    Joined {new Date(student.created_at).toLocaleDateString()}
                  </span>
                )}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Student 360 drawer"
            className="p-2 rounded-xl bg-white/10 text-cream hover:bg-white/20 transition-colors shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Drawer Body */}
        <div className="p-5 sm:p-6 space-y-6 flex-1">
          {/* KPI Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-3.5 rounded-2xl bg-white border border-navy/10">
              <p className="text-[10px] uppercase tracking-wider font-bold text-navy/60">
                Programs
              </p>
              <p className="text-xl font-bold text-navy mt-0.5">
                {metrics.activeGroupCount}
              </p>
            </div>
            <div className="p-3.5 rounded-2xl bg-white border border-navy/10">
              <p className="text-[10px] uppercase tracking-wider font-bold text-navy/60">
                1-on-1 Subjects
              </p>
              <p className="text-xl font-bold text-navy mt-0.5">
                {plans.length}
              </p>
            </div>
            <div className="p-3.5 rounded-2xl bg-white border border-navy/10">
              <p className="text-[10px] uppercase tracking-wider font-bold text-navy/60">
                Total Paid
              </p>
              <p className="text-lg font-bold text-emerald-700 mt-0.5">
                {formatNaira(metrics.paidTotal)}
              </p>
            </div>
            <div className="p-3.5 rounded-2xl bg-white border border-navy/10">
              <p className="text-[10px] uppercase tracking-wider font-bold text-navy/60">
                CBT Average
              </p>
              <p className="text-xl font-bold text-navy mt-0.5">
                {metrics.avgScore !== null ? `${metrics.avgScore}%` : "—"}
              </p>
            </div>
          </div>

          {/* Parent / Guardian Contact Card (Editable by Admin) */}
          <form
            onSubmit={handleSaveParentContact}
            className="bg-white rounded-3xl border border-navy/10 p-5 space-y-4 shadow-xs"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-gold" />
                <h3 className="text-sm font-bold text-navy uppercase tracking-wider">
                  Parent / Guardian Contact (Invoice &amp; Receipt CC)
                </h3>
              </div>
              {parentForm.parent_phone && (
                <a
                  href={`tel:${parentForm.parent_phone}`}
                  className="inline-flex items-center gap-1 text-xs font-bold text-gold hover:underline"
                >
                  <Phone className="w-3.5 h-3.5" /> Call
                </a>
              )}
            </div>

            <div className="grid sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-navy/70 mb-1">
                  Parent Name
                </label>
                <input
                  type="text"
                  placeholder="e.g. Mrs. Adeyemi"
                  value={parentForm.parent_name}
                  onChange={(e) =>
                    setParentForm((p) => ({
                      ...p,
                      parent_name: e.target.value,
                    }))
                  }
                  className="w-full px-3 py-2 rounded-xl border border-navy/15 text-xs sm:text-sm text-navy focus:outline-none focus:border-gold"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-navy/70 mb-1">
                  Parent Phone / WhatsApp
                </label>
                <input
                  type="tel"
                  placeholder="+234 80..."
                  value={parentForm.parent_phone}
                  onChange={(e) =>
                    setParentForm((p) => ({
                      ...p,
                      parent_phone: e.target.value,
                    }))
                  }
                  className="w-full px-3 py-2 rounded-xl border border-navy/15 text-xs sm:text-sm text-navy focus:outline-none focus:border-gold"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-navy/70 mb-1">
                  Parent Email (Auto CC)
                </label>
                <input
                  type="email"
                  placeholder="parent@email.com"
                  value={parentForm.parent_email}
                  onChange={(e) =>
                    setParentForm((p) => ({
                      ...p,
                      parent_email: e.target.value,
                    }))
                  }
                  className="w-full px-3 py-2 rounded-xl border border-navy/15 text-xs sm:text-sm text-navy focus:outline-none focus:border-gold"
                />
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={savingParent}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-navy text-cream text-xs font-bold hover:bg-navy-light disabled:opacity-50"
              >
                <Save className="w-3.5 h-3.5 text-gold" />
                {savingParent ? "Saving..." : "Save Guardian Contact"}
              </button>
            </div>
          </form>

          {/* Programs & General Classes */}
          <section className="bg-white rounded-3xl border border-navy/10 p-5 space-y-3 shadow-xs">
            <div className="flex items-center gap-2">
              <Layers className="w-4 h-4 text-gold" />
              <h3 className="text-sm font-bold text-navy uppercase tracking-wider">
                Exam Programs &amp; General Classes ({groupEnrollments.length})
              </h3>
            </div>

            {groupEnrollments.length === 0 ? (
              <p className="text-xs text-ink/65 py-2">
                Not enrolled in any Exam Program or General Class yet.
              </p>
            ) : (
              <div className="space-y-2.5">
                {groupEnrollments.map((enr) => {
                  const cls = groupClassesById[enr.class_id];
                  return (
                    <div
                      key={enr.id}
                      className="p-3.5 rounded-2xl bg-cream/60 border border-navy/10 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                    >
                      <div className="space-y-0.5">
                        <p className="font-bold text-navy text-sm">
                          {cls?.title || "Group Class"}
                        </p>
                        {(enr.selected_subjects || []).length > 0 && (
                          <p className="text-xs text-ink/75">
                            <strong>Subjects:</strong>{" "}
                            {enr.selected_subjects.join(", ")}
                          </p>
                        )}
                      </div>
                      <span
                        className={`self-start sm:self-auto px-2.5 py-0.5 rounded-full text-[11px] font-bold border capitalize ${
                          STATUS_BADGES[enr.status] || STATUS_BADGES.pending
                        }`}
                      >
                        {String(enr.status || "").replace("_", " ")}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* 1-on-1 Private Plans */}
          <section className="bg-white rounded-3xl border border-navy/10 p-5 space-y-3 shadow-xs">
            <div className="flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-gold" />
              <h3 className="text-sm font-bold text-navy uppercase tracking-wider">
                1-on-1 Private Plans ({plans.length})
              </h3>
            </div>

            {plans.length === 0 ? (
              <p className="text-xs text-ink/65 py-2">
                No 1-on-1 private tutoring plans submitted yet.
              </p>
            ) : (
              <div className="space-y-3">
                {plans.map((plan) => {
                  const assignedTutor = plan.assigned_tutor_id
                    ? profilesById[plan.assigned_tutor_id]
                    : null;

                  return (
                    <div
                      key={plan.id}
                      className="p-3.5 rounded-2xl bg-cream/60 border border-navy/10 space-y-2"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="font-bold text-navy text-sm">
                            {plan.subject_name}
                          </p>
                          <p className="text-xs text-ink/70">
                            {plan.contacts_count} sessions /{" "}
                            {plan.frequency_type === "weekly" ? "week" : "month"}{" "}
                            • {formatDurationLabel(plan.duration_minutes)}
                          </p>
                        </div>
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border capitalize ${
                            STATUS_BADGES[plan.status] || STATUS_BADGES.pending
                          }`}
                        >
                          {plan.status}
                        </span>
                      </div>

                      <div className="text-xs text-navy/80 inline-flex items-center gap-1.5">
                        {assignedTutor ? (
                          <UserAvatar
                            src={assignedTutor.avatar_url}
                            name={assignedTutor.full_name}
                            email={assignedTutor.email}
                            size="xs"
                          />
                        ) : (
                          <UserCheck className="w-3.5 h-3.5 text-gold" />
                        )}
                        <span>
                          <strong>Assigned Tutor:</strong>{" "}
                          {assignedTutor
                            ? assignedTutor.full_name || assignedTutor.email
                            : "Unassigned"}
                        </span>
                      </div>

                      {(plan.course_appointments || []).length > 0 && (
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {plan.course_appointments.map((a) => (
                            <span
                              key={a.id}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-navy/10 text-[11px] font-semibold text-navy"
                            >
                              <Clock className="w-3 h-3 text-gold" />
                              {a.frequency_type === "weekly"
                                ? a.day_of_week
                                : a.appointment_date}{" "}
                              ({format12Hour(a.start_time)}–
                              {format12Hour(a.end_time)})
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Invoices & Receipts */}
          <section className="bg-white rounded-3xl border border-navy/10 p-5 space-y-3 shadow-xs">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Receipt className="w-4 h-4 text-gold" />
                <h3 className="text-sm font-bold text-navy uppercase tracking-wider">
                  Billing &amp; Receipts ({invoices.length})
                </h3>
              </div>
              {metrics.unpaidTotal > 0 && (
                <span className="px-2.5 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-900 text-[11px] font-bold">
                  Outstanding: {formatNaira(metrics.unpaidTotal)}
                </span>
              )}
            </div>

            {invoices.length === 0 ? (
              <p className="text-xs text-ink/65 py-2">
                No invoices issued for this student yet.
              </p>
            ) : (
              <div className="space-y-2">
                {invoices.map((inv) => (
                  <div
                    key={inv.id}
                    className="p-3.5 rounded-2xl bg-cream/60 border border-navy/10 flex flex-wrap items-center justify-between gap-2"
                  >
                    <div>
                      <p className="font-bold text-navy text-xs font-mono">
                        {inv.invoice_number}
                        {inv.class_title ? ` • ${inv.class_title}` : ""}
                      </p>
                      <p className="text-[11px] text-ink/65">
                        {new Date(inv.created_at).toLocaleDateString()} •{" "}
                        <strong className="text-navy">
                          {formatNaira(inv.amount_ngn)}
                        </strong>
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border capitalize ${
                          STATUS_BADGES[inv.status] || STATUS_BADGES.unpaid
                        }`}
                      >
                        {inv.status}
                      </span>
                      {inv.status === "paid" && onOpenReceipt && (
                        <button
                          type="button"
                          onClick={() => onOpenReceipt(inv)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-navy text-gold text-[11px] font-bold hover:bg-navy-light"
                        >
                          <Receipt className="w-3 h-3" /> Receipt
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* CBT Performance History */}
          <section className="bg-white rounded-3xl border border-navy/10 p-5 space-y-3 shadow-xs">
            <div className="flex items-center gap-2">
              <Award className="w-4 h-4 text-gold" />
              <h3 className="text-sm font-bold text-navy uppercase tracking-wider">
                Recent CBT Quiz Attempts ({attempts.length})
              </h3>
            </div>

            {loadingAttempts ? (
              <p className="text-xs text-navy/60 py-2">
                Loading CBT results...
              </p>
            ) : attempts.length === 0 ? (
              <p className="text-xs text-ink/65 py-2">
                No CBT practice tests attempted yet.
              </p>
            ) : (
              <div className="space-y-2">
                {attempts.slice(0, 8).map((att) => {
                  const total = Math.max(1, Number(att.total_questions) || 1);
                  const pct = Math.round((Number(att.score || 0) / total) * 100);
                  const passed = pct >= 70;
                  return (
                    <div
                      key={att.id}
                      className="p-3 rounded-2xl bg-cream/60 border border-navy/10 flex items-center justify-between gap-2 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-bold text-navy truncate">
                          {att.quizzes?.title || "CBT Mock Test"}
                        </p>
                        <p className="text-[11px] text-ink/65">
                          {att.quizzes?.subject || "General"} •{" "}
                          {att.completed_at
                            ? new Date(att.completed_at).toLocaleDateString()
                            : "—"}
                        </p>
                      </div>
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full font-bold shrink-0 ${
                          passed
                            ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                            : "bg-rose-50 text-rose-700 border border-rose-200"
                        }`}
                      >
                        {passed ? (
                          <CheckCircle2 className="w-3 h-3" />
                        ) : (
                          <XCircle className="w-3 h-3" />
                        )}
                        {att.score}/{att.total_questions} ({pct}%)
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </aside>
    </div>
  );
}