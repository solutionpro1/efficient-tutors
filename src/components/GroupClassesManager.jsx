import { useMemo, useState } from "react";
import {
  Plus,
  Pencil,
  Trash2,
  Eye,
  EyeOff,
  Users,
  UserCheck,
  BookOpen,
  Calendar,
  Clock,
  GraduationCap,
  Search,
  AlertCircle,
  X,
} from "lucide-react";
import { supabase } from "../lib/supabase";
import { useToast } from "../lib/ToastContext";

const DAYS_OF_WEEK = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
];

const TIME_OPTIONS = [
  "08:00",
  "08:30",
  "09:00",
  "09:30",
  "10:00",
  "10:30",
  "11:00",
  "11:30",
  "12:00",
  "12:30",
  "13:00",
  "13:30",
  "14:00",
  "14:30",
  "15:00",
  "15:30",
  "16:00",
  "16:30",
  "17:00",
  "17:30",
  "18:00",
  "18:30",
  "19:00",
  "19:30",
  "20:00",
  "20:30",
  "21:00",
];

const QUICK_LEVELS = [
  "JSS 1–3",
  "SS 1–3",
  "WAEC",
  "JAMB / UTME",
  "NECO",
  "Grade 6–9",
  "Grade 10–12",
  "IGCSE",
  "SAT",
  "A-Levels",
];

const BILLING_CYCLE_LABELS = {
  monthly: "Monthly",
  one_time: "One-Time",
  termly: "Per Term",
  free: "Free",
};

const ENROLLMENT_STATUS_BADGES = {
  active: "bg-emerald-50 text-emerald-800 border-emerald-200",
  pending_payment: "bg-amber-50 text-amber-900 border-amber-200",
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

function createEmptySlot() {
  return {
    frequency_type: "weekly",
    day_of_week: "Saturday",
    appointment_date: "",
    start_time: "16:00",
    end_time: "17:00",
  };
}

function createEmptyClassForm(classType = "program") {
  return {
    id: null,
    title: "",
    class_type: classType,
    description: "",
    curriculum_track: "all",
    target_levels: [],
    price_ngn: classType === "program" ? 25000 : 10000,
    billing_cycle: "monthly",
    subject_mode: classType === "program" ? "student_choice" : "fixed",
    fixed_subjects: [],
    required_subjects: [],
    allowed_subjects: [],
    max_subjects: 4,
    schedule_slots: [createEmptySlot()],
    start_date: "",
    end_date: "",
    max_students: "",
    tutor_ids: [],
    is_active: true,
  };
}

export default function GroupClassesManager({
  classes = [],
  classTutors = [],
  enrollments = [],
  tutors = [],
  subjects = [],
  loading = false,
  error = "",
  onRefresh,
}) {
  const { toast, confirm } = useToast();

  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");
  const [modal, setModal] = useState(null);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const [rosterClass, setRosterClass] = useState(null);
  const [updatingEnrollmentId, setUpdatingEnrollmentId] = useState(null);

  const activeSubjects = useMemo(() => {
    return subjects.filter((s) => s.is_active);
  }, [subjects]);

  const tutorsById = useMemo(() => {
    const map = {};
    tutors.forEach((t) => {
      map[t.id] = t;
    });
    return map;
  }, [tutors]);

  const tutorIdsByClass = useMemo(() => {
    const map = {};
    classTutors.forEach((row) => {
      if (!map[row.class_id]) map[row.class_id] = [];
      map[row.class_id].push(row.tutor_id);
    });
    return map;
  }, [classTutors]);

  const enrollmentsByClass = useMemo(() => {
    const map = {};
    enrollments.forEach((e) => {
      if (!map[e.class_id]) map[e.class_id] = [];
      map[e.class_id].push(e);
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

  function openCreate(classType = "program") {
    setModal(createEmptyClassForm(classType));
  }

  function openEdit(cls) {
    const existingSlots =
      Array.isArray(cls.schedule_slots) && cls.schedule_slots.length > 0
        ? cls.schedule_slots.map((s) => ({
            frequency_type:
              s.frequency_type || (s.appointment_date ? "monthly" : "weekly"),
            day_of_week: s.day_of_week || "Saturday",
            appointment_date: s.appointment_date || "",
            start_time: s.start_time ? s.start_time.slice(0, 5) : "16:00",
            end_time: s.end_time ? s.end_time.slice(0, 5) : "17:00",
          }))
        : [createEmptySlot()];

    setModal({
      id: cls.id,
      title: cls.title || "",
      class_type: cls.class_type || "program",
      description: cls.description || "",
      curriculum_track: cls.curriculum_track || "all",
      target_levels: Array.isArray(cls.target_levels) ? cls.target_levels : [],
      price_ngn: Number(cls.price_ngn || 0),
      billing_cycle: cls.billing_cycle || "monthly",
      subject_mode: cls.subject_mode || "fixed",
      fixed_subjects: Array.isArray(cls.fixed_subjects)
        ? cls.fixed_subjects
        : [],
      required_subjects: Array.isArray(cls.required_subjects)
        ? cls.required_subjects
        : [],
      allowed_subjects: Array.isArray(cls.allowed_subjects)
        ? cls.allowed_subjects
        : [],
      max_subjects: Number(cls.max_subjects || 4),
      schedule_slots: existingSlots,
      start_date: cls.start_date || "",
      end_date: cls.end_date || "",
      max_students: cls.max_students ?? "",
      tutor_ids: tutorIdsByClass[cls.id] || [],
      is_active: Boolean(cls.is_active),
    });
  }

  function toggleArrayField(field, value) {
    setModal((prev) => {
      const current = prev[field] || [];
      const exists = current.includes(value);
      return {
        ...prev,
        [field]: exists
          ? current.filter((v) => v !== value)
          : [...current, value],
      };
    });
  }

  function addSubjectToField(field, subjectName) {
    if (!subjectName) return;
    setModal((prev) => {
      const current = prev[field] || [];
      if (current.includes(subjectName)) return prev;

      const next = {
        ...prev,
        [field]: [...current, subjectName],
      };

      // If marked compulsory, remove it from electives to prevent duplicates
      if (field === "required_subjects") {
        next.allowed_subjects = (prev.allowed_subjects || []).filter(
          (s) => s !== subjectName
        );
      }

      return next;
    });
  }

  function removeSubjectFromField(field, subjectName) {
    setModal((prev) => ({
      ...prev,
      [field]: (prev[field] || []).filter((s) => s !== subjectName),
    }));
  }

  function addScheduleSlot() {
    setModal((prev) => ({
      ...prev,
      schedule_slots: [...(prev.schedule_slots || []), createEmptySlot()],
    }));
  }

  function updateScheduleSlot(index, field, value) {
    setModal((prev) => ({
      ...prev,
      schedule_slots: (prev.schedule_slots || []).map((slot, i) =>
        i === index ? { ...slot, [field]: value } : slot
      ),
    }));
  }

  function removeScheduleSlot(index) {
    setModal((prev) => ({
      ...prev,
      schedule_slots: (prev.schedule_slots || []).filter((_, i) => i !== index),
    }));
  }

  async function handleSaveClass(e) {
    e.preventDefault();
    if (!modal) return;

    const cleanTitle = modal.title.trim();
    if (!cleanTitle) {
      toast.error("Class or Program title is required.", "Missing Field");
      return;
    }

    const isFree =
      modal.billing_cycle === "free" || Number(modal.price_ngn) <= 0;

    const validSlots = (modal.schedule_slots || [])
      .map((s) => ({
        frequency_type: s.frequency_type || "weekly",
        day_of_week:
          (s.frequency_type || "weekly") === "weekly" ? s.day_of_week : null,
        appointment_date:
          s.frequency_type === "monthly" ? s.appointment_date || null : null,
        start_time: s.start_time || "16:00",
        end_time: s.end_time || "17:00",
      }))
      .filter((s) =>
        s.frequency_type === "monthly"
          ? Boolean(s.appointment_date)
          : Boolean(s.day_of_week)
      );

    const parsedMaxStudents =
      String(modal.max_students).trim() === ""
        ? null
        : Math.max(1, Math.round(Number(modal.max_students)));

    const requiredList =
      modal.subject_mode === "student_choice"
        ? modal.required_subjects || []
        : [];
    const allowedList =
      modal.subject_mode === "student_choice"
        ? (modal.allowed_subjects || []).filter(
            (s) => !requiredList.includes(s)
          )
        : [];

    const wasEdit = Boolean(modal.id);
    const kindLabel =
      modal.class_type === "general_class" ? "General Class" : "Exam Program";

    setSaving(true);

    try {
      const payload = {
        title: cleanTitle,
        class_type: modal.class_type || "program",
        description: modal.description.trim() || null,
        curriculum_track: modal.curriculum_track || "all",
        target_levels: modal.target_levels || [],
        price_ngn: isFree
          ? 0
          : Math.max(0, Math.round(Number(modal.price_ngn) || 0)),
        billing_cycle: isFree ? "free" : modal.billing_cycle || "monthly",
        subject_mode: modal.subject_mode || "fixed",
        fixed_subjects:
          modal.subject_mode === "fixed" ? modal.fixed_subjects || [] : [],
        required_subjects: requiredList,
        allowed_subjects: allowedList,
        max_subjects:
          modal.subject_mode === "student_choice"
            ? Math.min(12, Math.max(1, Math.round(Number(modal.max_subjects) || 4)))
            : Math.max(1, (modal.fixed_subjects || []).length || 1),
        schedule_slots: validSlots,
        start_date: modal.start_date || null,
        end_date: modal.end_date || null,
        max_students: parsedMaxStudents,
        is_active: Boolean(modal.is_active),
        updated_at: new Date().toISOString(),
      };

      let classId = modal.id;
      if (classId) {
        const { error: updErr } = await supabase
          .from("group_classes")
          .update(payload)
          .eq("id", classId);
        if (updErr) throw updErr;
      } else {
        const { data: inserted, error: insErr } = await supabase
          .from("group_classes")
          .insert(payload)
          .select("id")
          .single();
        if (insErr) throw insErr;
        classId = inserted.id;
      }

      // Sync assigned tutors in group_class_tutors
      const { error: delTutorErr } = await supabase
        .from("group_class_tutors")
        .delete()
        .eq("class_id", classId);
      if (delTutorErr) throw delTutorErr;

      const selectedTutorIds = Array.from(new Set(modal.tutor_ids || []));
      if (selectedTutorIds.length > 0) {
        const { error: insTutorErr } = await supabase
          .from("group_class_tutors")
          .insert(
            selectedTutorIds.map((tid) => ({
              class_id: classId,
              tutor_id: tid,
            }))
          );
        if (insTutorErr) throw insTutorErr;
      }

      setModal(null);
      await onRefresh();
      toast.success(
        wasEdit
          ? `Saved changes to "${cleanTitle}".`
          : `Published "${cleanTitle}" (${isFree ? "Free" : formatNaira(payload.price_ngn)}). Students can enroll immediately.`,
        wasEdit ? `${kindLabel} Updated` : `${kindLabel} Published`
      );
    } catch (err) {
      toast.error(
        err.message || "Could not save program or class.",
        "Save Failed"
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleToggleActive(cls) {
    setBusyId(cls.id);
    try {
      const nextActive = !cls.is_active;
      const { error: err } = await supabase
        .from("group_classes")
        .update({ is_active: nextActive, updated_at: new Date().toISOString() })
        .eq("id", cls.id);
      if (err) throw err;
      await onRefresh();
      toast.success(
        nextActive
          ? `"${cls.title}" is now open for student enrollment.`
          : `"${cls.title}" is now hidden from new enrollments.`,
        nextActive ? "Enrollment Open" : "Class Hidden"
      );
    } catch (err) {
      toast.error(
        err.message || "Could not update class visibility.",
        "Update Failed"
      );
    } finally {
      setBusyId(null);
    }
  }

  async function handleDeleteClass(cls) {
    const confirmed = await confirm({
      title: `Delete "${cls.title}"?`,
      message:
        "This permanently removes the class and all student enrollments linked to it. Use Hide instead if you want to preserve enrollment history.",
      confirmText: "Delete Class",
      tone: "danger",
    });
    if (!confirmed) return;

    setBusyId(cls.id);
    try {
      const { error: err } = await supabase
        .from("group_classes")
        .delete()
        .eq("id", cls.id);
      if (err) throw err;
      await onRefresh();
      toast.success(`Deleted "${cls.title}".`, "Deleted");
    } catch (err) {
      toast.error(err.message || "Could not delete class.", "Delete Failed");
    } finally {
      setBusyId(null);
    }
  }

  async function handleEnrollmentStatusChange(enrollment, nextStatus) {
    setUpdatingEnrollmentId(enrollment.id);
    try {
      const { error: err } = await supabase
        .from("group_enrollments")
        .update({ status: nextStatus, updated_at: new Date().toISOString() })
        .eq("id", enrollment.id);
      if (err) throw err;
      await onRefresh();
      toast.success(
        `${enrollment.student_name || "Student"}'s status updated to ${nextStatus.replace("_", " ")}.`,
        "Roster Updated"
      );
    } catch (err) {
      toast.error(
        err.message || "Could not update student enrollment.",
        "Update Failed"
      );
    } finally {
      setUpdatingEnrollmentId(null);
    }
  }

  const rosterEnrollments = rosterClass
    ? enrollmentsByClass[rosterClass.id] || []
    : [];

  // Filtered dropdown lists inside the modal
  const availableFixedOptions = useMemo(() => {
    if (!modal) return [];
    const picked = new Set(modal.fixed_subjects || []);
    return activeSubjects.filter((s) => !picked.has(s.name));
  }, [activeSubjects, modal]);

  const availableRequiredOptions = useMemo(() => {
    if (!modal) return [];
    const picked = new Set(modal.required_subjects || []);
    return activeSubjects.filter((s) => !picked.has(s.name));
  }, [activeSubjects, modal]);

  const availableAllowedOptions = useMemo(() => {
    if (!modal) return [];
    const excluded = new Set([
      ...(modal.required_subjects || []),
      ...(modal.allowed_subjects || []),
    ]);
    return activeSubjects.filter((s) => !excluded.has(s.name));
  }, [activeSubjects, modal]);

  return (
    <section className="bg-white rounded-3xl border border-navy/10 p-6 sm:p-8 shadow-sm space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <span className="text-xs uppercase tracking-widest text-gold font-bold">
            One-to-Many &amp; Group Learning
          </span>
          <h2 className="text-2xl font-bold text-navy mt-0.5">
            Programs &amp; General Classes
          </h2>
          <p className="text-xs sm:text-sm text-ink/70 mt-0.5">
            Create fixed-price Exam Programs (like JAMB 4-subject bundles) or
            flexible General Classes by picking subjects straight from your
            Subject Bank.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => openCreate("program")}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-navy text-cream text-xs sm:text-sm font-bold hover:bg-navy-light"
          >
            <Plus className="w-4 h-4 text-gold" /> New Program
          </button>
          <button
            type="button"
            onClick={() => openCreate("general_class")}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-gold/20 text-navy text-xs sm:text-sm font-bold hover:bg-gold/30"
          >
            <Plus className="w-4 h-4" /> New General Class
          </button>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-sm flex items-start gap-2.5">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="w-4 h-4 text-navy/40 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search programs, classes, subjects..."
            className="pl-10 pr-4 py-2 rounded-xl border border-navy/15 text-sm focus:outline-none focus:border-gold w-full"
          />
        </div>

        <div className="flex gap-2">
          {[
            { key: "all", label: "All" },
            { key: "program", label: "Exam Programs" },
            { key: "general_class", label: "General Classes" },
          ].map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setTypeFilter(tab.key)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-colors ${
                typeFilter === tab.key
                  ? "bg-navy text-cream"
                  : "bg-cream text-navy border border-navy/10 hover:border-gold"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Cards Grid */}
      {loading ? (
        <div className="py-12 text-center text-sm text-navy/60">
          Loading programs and general classes...
        </div>
      ) : filteredClasses.length === 0 ? (
        <div className="py-12 text-center bg-cream/50 rounded-2xl border border-navy/10 space-y-3">
          <GraduationCap className="w-10 h-10 text-gold mx-auto" />
          <p className="text-sm font-bold text-navy">
            {classes.length === 0
              ? "No Programs or General Classes created yet"
              : "No classes match your filter"}
          </p>
          <p className="text-xs text-ink/70 max-w-md mx-auto">
            Set up a JAMB 4-Subject Program, a WAEC Revision Cohort, or a
            Weekend General Class with subjects picked from your Subject Bank.
          </p>
          {classes.length === 0 && (
            <div className="flex items-center justify-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => openCreate("program")}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-navy text-cream text-xs font-bold"
              >
                <Plus className="w-4 h-4 text-gold" /> Create First Program
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="grid md:grid-cols-2 gap-5">
          {filteredClasses.map((cls) => {
            const assignedIds = tutorIdsByClass[cls.id] || [];
            const assignedNames = assignedIds
              .map((id) => tutorsById[id]?.full_name || tutorsById[id]?.email)
              .filter(Boolean);

            const classEnrollments = enrollmentsByClass[cls.id] || [];
            const activeCount = classEnrollments.filter(
              (e) => e.status === "active"
            ).length;
            const pendingCount = classEnrollments.filter(
              (e) => e.status === "pending_payment"
            ).length;

            const isFree =
              cls.billing_cycle === "free" || Number(cls.price_ngn) <= 0;

            return (
              <div
                key={cls.id}
                className={`p-5 rounded-3xl border flex flex-col justify-between gap-4 transition-all ${
                  cls.is_active
                    ? "bg-cream/50 border-navy/10"
                    : "bg-slate-50 border-slate-200 opacity-75"
                }`}
              >
                <div className="space-y-3">
                  {/* Top Badges & Price */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                            cls.class_type === "general_class"
                              ? "bg-sky-100 text-sky-900"
                              : "bg-navy text-gold"
                          }`}
                        >
                          {cls.class_type === "general_class"
                            ? "General Class"
                            : "Exam Program"}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                            cls.is_active
                              ? "bg-emerald-100 text-emerald-800"
                              : "bg-slate-200 text-slate-700"
                          }`}
                        >
                          {cls.is_active ? "Open" : "Hidden"}
                        </span>
                      </div>
                      <h3 className="text-lg font-bold text-navy leading-snug">
                        {cls.title}
                      </h3>
                    </div>

                    <div className="text-right shrink-0">
                      <p className="text-lg font-bold text-navy">
                        {isFree ? "Free" : formatNaira(cls.price_ngn)}
                      </p>
                      <p className="text-[11px] font-semibold text-gold">
                        {BILLING_CYCLE_LABELS[cls.billing_cycle] || "Monthly"}
                      </p>
                    </div>
                  </div>

                  {cls.description && (
                    <p className="text-xs text-ink/75 leading-relaxed">
                      {cls.description}
                    </p>
                  )}

                  {/* Subject Rule Summary */}
                  <div className="p-3 rounded-2xl bg-white border border-navy/10 text-xs space-y-1">
                    <p className="font-bold text-navy inline-flex items-center gap-1.5">
                      <BookOpen className="w-3.5 h-3.5 text-gold" />
                      {cls.subject_mode === "student_choice"
                        ? `Student picks up to ${cls.max_subjects} subjects`
                        : "Fixed Subjects"}
                    </p>
                    {cls.subject_mode === "student_choice" && (
                      <>
                        {(cls.required_subjects || []).length > 0 && (
                          <p className="text-ink/70">
                            <strong>Compulsory:</strong>{" "}
                            {cls.required_subjects.join(", ")}
                          </p>
                        )}
                        <p className="text-ink/70">
                          <strong>Elective Pool:</strong>{" "}
                          {(cls.allowed_subjects || []).length > 0
                            ? cls.allowed_subjects.join(", ")
                            : "All active subjects in Subject Bank"}
                        </p>
                      </>
                    )}
                    {cls.subject_mode === "fixed" &&
                      (cls.fixed_subjects || []).length > 0 && (
                        <p className="text-ink/70">
                          {cls.fixed_subjects.join(", ")}
                        </p>
                      )}
                  </div>

                  {/* Timetable Slots */}
                  {(cls.schedule_slots || []).length > 0 && (
                    <div className="space-y-1">
                      {cls.schedule_slots.map((slot, idx) => (
                        <div
                          key={idx}
                          className="flex items-center justify-between text-xs px-3 py-1.5 rounded-xl bg-white border border-navy/10"
                        >
                          <span className="font-semibold text-navy inline-flex items-center gap-1">
                            <Calendar className="w-3 h-3 text-gold" />
                            {slot.frequency_type === "monthly" ||
                            slot.appointment_date
                              ? slot.appointment_date
                              : `Every ${slot.day_of_week}`}
                          </span>
                          <span className="inline-flex items-center gap-1 font-mono text-[11px] font-bold text-gold">
                            <Clock className="w-3 h-3" />
                            {format12Hour(slot.start_time)}–
                            {format12Hour(slot.end_time)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Tutors & Enrollment Count */}
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-ink/70 pt-1">
                    <span className="inline-flex items-center gap-1">
                      <UserCheck className="w-3.5 h-3.5 text-gold" />
                      {assignedNames.length > 0
                        ? assignedNames.join(", ")
                        : "No tutor assigned yet"}
                    </span>
                    <span className="font-bold text-navy">
                      {activeCount}
                      {cls.max_students ? ` / ${cls.max_students}` : ""} active
                      {pendingCount > 0 ? ` • ${pendingCount} unpaid` : ""}
                    </span>
                  </div>
                </div>

                {/* Action Footer */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-navy/10">
                  <button
                    type="button"
                    onClick={() => setRosterClass(cls)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-navy text-cream text-xs font-bold hover:bg-navy-light"
                  >
                    <Users className="w-3.5 h-3.5 text-gold" /> Roster (
                    {classEnrollments.length})
                  </button>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => openEdit(cls)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white border border-navy/15 text-navy text-xs font-bold hover:border-gold"
                    >
                      <Pencil className="w-3.5 h-3.5" /> Edit
                    </button>
                    <button
                      type="button"
                      disabled={busyId === cls.id}
                      onClick={() => handleToggleActive(cls)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white border border-navy/15 text-navy text-xs font-bold hover:border-gold disabled:opacity-50"
                    >
                      {cls.is_active ? (
                        <>
                          <EyeOff className="w-3.5 h-3.5" /> Hide
                        </>
                      ) : (
                        <>
                          <Eye className="w-3.5 h-3.5 text-emerald-700" /> Open
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      disabled={busyId === cls.id}
                      onClick={() => handleDeleteClass(cls)}
                      className="p-1.5 rounded-lg border border-rose-200 text-rose-700 hover:bg-rose-50 disabled:opacity-50"
                      title="Delete class"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ================= CREATE / EDIT CLASS MODAL ================= */}
      {modal && (
        <div
          className="fixed inset-0 z-50 bg-navy/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5"
          onClick={() => !saving && setModal(null)}
        >
          <form
            onSubmit={handleSaveClass}
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-3xl max-w-2xl w-full max-h-[92vh] overflow-y-auto p-6 sm:p-7 shadow-2xl border border-navy/10 space-y-5"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="text-xs uppercase tracking-widest text-gold font-bold">
                  Flexible Group Class Builder
                </span>
                <h3 className="text-xl font-bold text-navy mt-1">
                  {modal.id
                    ? "Edit Program / General Class"
                    : "Create Program or General Class"}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setModal(null)}
                className="text-navy/50 hover:text-navy"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Type Switcher */}
            <div className="grid grid-cols-2 gap-3">
              {[
                {
                  value: "program",
                  title: "Exam Program / Cohort",
                  desc: "e.g., JAMB 4-Subject Bundle, WAEC Prep",
                },
                {
                  value: "general_class",
                  title: "General Class",
                  desc: "e.g., Weekend Physics Drill, Free Masterclass",
                },
              ].map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() =>
                    setModal((prev) => ({ ...prev, class_type: opt.value }))
                  }
                  className={`p-3.5 rounded-2xl border-2 text-left transition-all ${
                    modal.class_type === opt.value
                      ? "bg-navy text-cream border-navy"
                      : "bg-cream/50 text-navy border-navy/10 hover:border-gold"
                  }`}
                >
                  <p className="text-sm font-bold">{opt.title}</p>
                  <p
                    className={`text-[11px] mt-0.5 ${
                      modal.class_type === opt.value
                        ? "text-cream/75"
                        : "text-ink/65"
                    }`}
                  >
                    {opt.desc}
                  </p>
                </button>
              ))}
            </div>

            {/* Title & Description */}
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-navy/70 mb-1">
                  Class / Program Title *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. JAMB 2027 4-Subject Intensive Program"
                  value={modal.title}
                  onChange={(e) =>
                    setModal((prev) => ({ ...prev, title: e.target.value }))
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl border border-navy/15 text-sm font-semibold text-navy focus:outline-none focus:border-gold"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-navy/70 mb-1">
                  Description
                </label>
                <textarea
                  rows={2}
                  placeholder="What students will cover, class format, or exam target..."
                  value={modal.description}
                  onChange={(e) =>
                    setModal((prev) => ({
                      ...prev,
                      description: e.target.value,
                    }))
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl border border-navy/15 text-sm text-navy focus:outline-none focus:border-gold"
                />
              </div>
            </div>

            {/* Pricing & Billing Cycle */}
            <div className="grid sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-navy/70 mb-1">
                  Billing Model
                </label>
                <select
                  value={modal.billing_cycle}
                  onChange={(e) =>
                    setModal((prev) => ({
                      ...prev,
                      billing_cycle: e.target.value,
                      price_ngn: e.target.value === "free" ? 0 : prev.price_ngn,
                    }))
                  }
                  className="w-full px-3 py-2.5 rounded-xl border border-navy/15 bg-white text-sm font-bold text-navy focus:outline-none focus:border-gold"
                >
                  <option value="monthly">Monthly Fee</option>
                  <option value="one_time">One-Time Fee</option>
                  <option value="termly">Per Term</option>
                  <option value="free">Free (₦0)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-navy/70 mb-1">
                  Price (₦ NGN)
                </label>
                <input
                  type="number"
                  min={0}
                  step={500}
                  disabled={modal.billing_cycle === "free"}
                  required={modal.billing_cycle !== "free"}
                  value={modal.billing_cycle === "free" ? 0 : modal.price_ngn}
                  onChange={(e) =>
                    setModal((prev) => ({ ...prev, price_ngn: e.target.value }))
                  }
                  className="w-full px-3 py-2.5 rounded-xl border border-navy/15 text-sm font-bold text-navy focus:outline-none focus:border-gold disabled:bg-slate-100 disabled:text-slate-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-navy/70 mb-1">
                  Curriculum Track
                </label>
                <select
                  value={modal.curriculum_track}
                  onChange={(e) =>
                    setModal((prev) => ({
                      ...prev,
                      curriculum_track: e.target.value,
                    }))
                  }
                  className="w-full px-3 py-2.5 rounded-xl border border-navy/15 bg-white text-sm text-navy focus:outline-none focus:border-gold"
                >
                  <option value="all">All Curricula</option>
                  <option value="nigerian">Nigerian (JSS/SS)</option>
                  <option value="international">International (Grade)</option>
                </select>
              </div>
            </div>

            {/* Target Levels */}
            <div className="space-y-2">
              <label className="block text-xs font-bold uppercase tracking-wider text-navy/70">
                Recommended Levels / Exams (Optional)
              </label>
              <div className="flex flex-wrap gap-1.5">
                {QUICK_LEVELS.map((lvl) => {
                  const active = (modal.target_levels || []).includes(lvl);
                  return (
                    <button
                      key={lvl}
                      type="button"
                      onClick={() => toggleArrayField("target_levels", lvl)}
                      className={`px-3 py-1 rounded-full text-xs font-bold border transition-colors ${
                        active
                          ? "bg-navy text-cream border-navy"
                          : "bg-cream/60 text-navy border-navy/15 hover:border-gold"
                      }`}
                    >
                      {active ? "✓ " : "+ "}
                      {lvl}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Subject Rules — Powered Strictly by System Subject Bank Dropdowns */}
            <div className="p-4 rounded-2xl bg-cream/60 border border-navy/10 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <label className="text-xs font-bold uppercase tracking-wider text-navy">
                  Subject Selection (From Subject Bank)
                </label>
                <div className="flex gap-2">
                  {[
                    { value: "fixed", label: "Fixed Subjects" },
                    { value: "student_choice", label: "Student Picks Bundle" },
                  ].map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() =>
                        setModal((prev) => ({
                          ...prev,
                          subject_mode: opt.value,
                        }))
                      }
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold border ${
                        modal.subject_mode === opt.value
                          ? "bg-navy text-cream border-navy"
                          : "bg-white text-navy border-navy/15"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {activeSubjects.length === 0 ? (
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>
                    No active subjects in your <strong>Subject Bank</strong>{" "}
                    yet. Add subjects under the Subject Bank tab first so you
                    can pick them here.
                  </span>
                </div>
              ) : modal.subject_mode === "fixed" ? (
                <div className="space-y-2.5">
                  <div>
                    <label className="block text-[11px] font-bold text-navy/70 mb-1">
                      Add Subject(s) Included in This Class
                    </label>
                    <select
                      value=""
                      onChange={(e) =>
                        addSubjectToField("fixed_subjects", e.target.value)
                      }
                      className="w-full px-3.5 py-2.5 rounded-xl border border-navy/15 bg-white text-sm font-semibold text-navy focus:outline-none focus:border-gold"
                    >
                      <option value="">
                        {availableFixedOptions.length > 0
                          ? "Select a subject from Subject Bank..."
                          : "All active subjects added"}
                      </option>
                      {availableFixedOptions.map((subj) => (
                        <option key={subj.id} value={subj.name}>
                          {subj.name} ({subj.category || "General"})
                        </option>
                      ))}
                    </select>
                  </div>

                  {(modal.fixed_subjects || []).length > 0 ? (
                    <div className="flex flex-wrap gap-1.5">
                      {modal.fixed_subjects.map((name) => (
                        <span
                          key={name}
                          className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-navy text-cream text-xs font-bold"
                        >
                          {name}
                          <button
                            type="button"
                            onClick={() =>
                              removeSubjectFromField("fixed_subjects", name)
                            }
                            className="text-gold hover:text-white"
                            aria-label={`Remove ${name}`}
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </span>
                      ))}
                    </div>
                  ) : (
                    <p className="text-[11px] text-ink/60">
                      No subjects picked yet — use the dropdown above.
                    </p>
                  )}
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="grid sm:grid-cols-2 gap-3 items-center">
                    <div>
                      <label className="block text-[11px] font-bold text-navy/70 mb-1">
                        Max Subjects Student Can Pick (e.g., 4 for JAMB)
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={12}
                        value={modal.max_subjects}
                        onChange={(e) =>
                          setModal((prev) => ({
                            ...prev,
                            max_subjects: e.target.value,
                          }))
                        }
                        className="w-full px-3 py-2 rounded-xl border border-navy/15 bg-white text-sm font-bold text-navy"
                      />
                    </div>
                    <p className="text-[11px] text-ink/70 pt-2 sm:pt-4">
                      Pick any <strong>compulsory</strong> subject(s) and
                      optionally limit which <strong>electives</strong> students
                      can choose from.
                    </p>
                  </div>

                  {/* Compulsory Subjects Dropdown */}
                  <div className="space-y-2">
                    <label className="block text-[11px] font-bold text-navy/70">
                      Compulsory Subject(s) (Optional — e.g., English Language)
                    </label>
                    <select
                      value=""
                      onChange={(e) =>
                        addSubjectToField("required_subjects", e.target.value)
                      }
                      className="w-full px-3.5 py-2 rounded-xl border border-navy/15 bg-white text-sm font-semibold text-navy focus:outline-none focus:border-gold"
                    >
                      <option value="">
                        {availableRequiredOptions.length > 0
                          ? "Pick a compulsory subject from Subject Bank..."
                          : "All active subjects marked compulsory"}
                      </option>
                      {availableRequiredOptions.map((subj) => (
                        <option key={subj.id} value={subj.name}>
                          {subj.name} ({subj.category || "General"})
                        </option>
                      ))}
                    </select>

                    {(modal.required_subjects || []).length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {modal.required_subjects.map((name) => (
                          <span
                            key={name}
                            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-gold text-navy text-xs font-bold"
                          >
                            {name} (Compulsory)
                            <button
                              type="button"
                              onClick={() =>
                                removeSubjectFromField(
                                  "required_subjects",
                                  name
                                )
                              }
                              className="hover:opacity-70"
                              aria-label={`Remove ${name}`}
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Allowed Elective Subjects Dropdown */}
                  <div className="space-y-2 pt-2 border-t border-navy/10">
                    <label className="block text-[11px] font-bold text-navy/70">
                      Allowed Elective Subject(s) (Leave empty to allow all
                      active Subject Bank subjects)
                    </label>
                    <select
                      value=""
                      onChange={(e) =>
                        addSubjectToField("allowed_subjects", e.target.value)
                      }
                      className="w-full px-3.5 py-2 rounded-xl border border-navy/15 bg-white text-sm font-semibold text-navy focus:outline-none focus:border-gold"
                    >
                      <option value="">
                        {availableAllowedOptions.length > 0
                          ? "Restrict electives by picking from Subject Bank..."
                          : "No remaining subjects to add"}
                      </option>
                      {availableAllowedOptions.map((subj) => (
                        <option key={subj.id} value={subj.name}>
                          {subj.name} ({subj.category || "General"})
                        </option>
                      ))}
                    </select>

                    {(modal.allowed_subjects || []).length > 0 ? (
                      <div className="flex flex-wrap gap-1.5">
                        {modal.allowed_subjects.map((name) => (
                          <span
                            key={name}
                            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white border border-navy/20 text-navy text-xs font-bold"
                          >
                            {name}
                            <button
                              type="button"
                              onClick={() =>
                                removeSubjectFromField("allowed_subjects", name)
                              }
                              className="text-rose-600 hover:text-rose-800"
                              aria-label={`Remove ${name}`}
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </span>
                        ))}
                      </div>
                    ) : (
                      <p className="text-[11px] text-ink/60">
                        Currently open to all active subjects in your Subject
                        Bank.
                      </p>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Admin-Defined Class Timetable */}
            <div className="p-4 rounded-2xl bg-cream/60 border border-navy/10 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-bold uppercase tracking-wider text-navy">
                  Class Timetable (Admin-Defined)
                </label>
                <button
                  type="button"
                  onClick={addScheduleSlot}
                  className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-navy text-cream text-xs font-bold"
                >
                  <Plus className="w-3.5 h-3.5 text-gold" /> Add Slot
                </button>
              </div>

              <div className="space-y-2.5">
                {(modal.schedule_slots || []).map((slot, idx) => (
                  <div
                    key={idx}
                    className="p-3 rounded-xl bg-white border border-navy/10 grid sm:grid-cols-12 gap-2 items-end"
                  >
                    <div className="sm:col-span-3">
                      <label className="block text-[10px] font-bold text-navy/65 mb-1">
                        Type
                      </label>
                      <select
                        value={slot.frequency_type}
                        onChange={(e) =>
                          updateScheduleSlot(
                            idx,
                            "frequency_type",
                            e.target.value
                          )
                        }
                        className="w-full px-2.5 py-1.5 rounded-lg border border-navy/15 bg-white text-xs font-semibold"
                      >
                        <option value="weekly">Weekly</option>
                        <option value="monthly">Specific Date</option>
                      </select>
                    </div>

                    <div className="sm:col-span-3">
                      <label className="block text-[10px] font-bold text-navy/65 mb-1">
                        {slot.frequency_type === "weekly" ? "Day" : "Date"}
                      </label>
                      {slot.frequency_type === "weekly" ? (
                        <select
                          value={slot.day_of_week}
                          onChange={(e) =>
                            updateScheduleSlot(
                              idx,
                              "day_of_week",
                              e.target.value
                            )
                          }
                          className="w-full px-2.5 py-1.5 rounded-lg border border-navy/15 bg-white text-xs"
                        >
                          {DAYS_OF_WEEK.map((d) => (
                            <option key={d} value={d}>
                              {d}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <input
                          type="date"
                          value={slot.appointment_date}
                          onChange={(e) =>
                            updateScheduleSlot(
                              idx,
                              "appointment_date",
                              e.target.value
                            )
                          }
                          className="w-full px-2.5 py-1.5 rounded-lg border border-navy/15 bg-white text-xs"
                        />
                      )}
                    </div>

                    <div className="sm:col-span-2">
                      <label className="block text-[10px] font-bold text-navy/65 mb-1">
                        Start
                      </label>
                      <select
                        value={slot.start_time}
                        onChange={(e) =>
                          updateScheduleSlot(idx, "start_time", e.target.value)
                        }
                        className="w-full px-2.5 py-1.5 rounded-lg border border-navy/15 bg-white text-xs"
                      >
                        {TIME_OPTIONS.map((t) => (
                          <option key={t} value={t}>
                            {format12Hour(t)}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="sm:col-span-3">
                      <label className="block text-[10px] font-bold text-navy/65 mb-1">
                        End
                      </label>
                      <select
                        value={slot.end_time}
                        onChange={(e) =>
                          updateScheduleSlot(idx, "end_time", e.target.value)
                        }
                        className="w-full px-2.5 py-1.5 rounded-lg border border-navy/15 bg-white text-xs"
                      >
                        {TIME_OPTIONS.map((t) => (
                          <option key={t} value={t}>
                            {format12Hour(t)}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="sm:col-span-1 text-right">
                      {modal.schedule_slots.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeScheduleSlot(idx)}
                          className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50"
                          title="Remove slot"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Dates & Capacity */}
            <div className="grid sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-navy/70 mb-1">
                  Start Date (Optional)
                </label>
                <input
                  type="date"
                  value={modal.start_date}
                  onChange={(e) =>
                    setModal((prev) => ({ ...prev, start_date: e.target.value }))
                  }
                  className="w-full px-3 py-2 rounded-xl border border-navy/15 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-navy/70 mb-1">
                  End Date (Optional)
                </label>
                <input
                  type="date"
                  value={modal.end_date}
                  onChange={(e) =>
                    setModal((prev) => ({ ...prev, end_date: e.target.value }))
                  }
                  className="w-full px-3 py-2 rounded-xl border border-navy/15 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-navy/70 mb-1">
                  Max Students (Optional)
                </label>
                <input
                  type="number"
                  min={1}
                  placeholder="Unlimited"
                  value={modal.max_students}
                  onChange={(e) =>
                    setModal((prev) => ({
                      ...prev,
                      max_students: e.target.value,
                    }))
                  }
                  className="w-full px-3 py-2 rounded-xl border border-navy/15 text-sm"
                />
              </div>
            </div>

            {/* Assign Tutors (One-to-Many) */}
            <div className="space-y-2">
              <label className="block text-xs font-bold uppercase tracking-wider text-navy/70">
                Assign Tutor(s) to This Class
              </label>
              {tutors.length === 0 ? (
                <p className="text-xs text-ink/65">
                  No tutors found yet. Promote a user to Tutor under Users &amp;
                  Roles.
                </p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {tutors.map((t) => {
                    const selected = (modal.tutor_ids || []).includes(t.id);
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => toggleArrayField("tutor_ids", t.id)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors ${
                          selected
                            ? "bg-navy text-cream border-navy"
                            : "bg-cream/60 text-navy border-navy/15 hover:border-gold"
                        }`}
                      >
                        {selected ? "✓ " : "+ "}
                        {t.full_name || t.email}
                        {t.role !== "tutor" ? ` (${t.role.replace("_", " ")})` : ""}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <label className="flex items-center gap-2.5 text-sm font-semibold text-navy cursor-pointer">
              <input
                type="checkbox"
                checked={modal.is_active}
                onChange={(e) =>
                  setModal((prev) => ({ ...prev, is_active: e.target.checked }))
                }
                className="w-4 h-4 accent-navy rounded"
              />
              Open immediately for students to enroll
            </label>

            <div className="flex items-center justify-end gap-3 pt-2 border-t border-navy/10">
              <button
                type="button"
                disabled={saving}
                onClick={() => setModal(null)}
                className="px-4 py-2.5 rounded-xl border border-navy/15 text-navy text-xs font-bold hover:border-gold"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2.5 rounded-xl bg-navy text-cream text-xs sm:text-sm font-bold hover:bg-navy-light disabled:opacity-50"
              >
                {saving
                  ? "Saving..."
                  : modal.id
                  ? "Save Changes"
                  : "Publish Class"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ================= CLASS ROSTER MODAL ================= */}
      {rosterClass && (
        <div
          className="fixed inset-0 z-50 bg-navy/60 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setRosterClass(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-3xl max-w-2xl w-full max-h-[85vh] overflow-y-auto p-6 sm:p-7 shadow-2xl border border-navy/10 space-y-5"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="text-xs uppercase tracking-widest text-gold font-bold">
                  Class Roster
                </span>
                <h3 className="text-xl font-bold text-navy mt-0.5">
                  {rosterClass.title}
                </h3>
                <p className="text-xs text-ink/70">
                  {rosterEnrollments.length} total{" "}
                  {rosterEnrollments.length === 1 ? "student" : "students"}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRosterClass(null)}
                className="text-navy/50 hover:text-navy"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {rosterEnrollments.length === 0 ? (
              <div className="py-10 text-center text-sm text-ink/65 bg-cream/50 rounded-2xl border border-navy/10">
                No students have enrolled in this class yet.
              </div>
            ) : (
              <div className="space-y-3">
                {rosterEnrollments.map((enr) => (
                  <div
                    key={enr.id}
                    className="p-4 rounded-2xl bg-cream/60 border border-navy/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="space-y-1">
                      <p className="font-bold text-navy text-sm">
                        {enr.student_name || "Student"}
                      </p>
                      <p className="text-xs text-ink/65">
                        {enr.student_email || "—"}
                        {enr.class_level ? ` • ${enr.class_level}` : ""}
                      </p>
                      {(enr.selected_subjects || []).length > 0 && (
                        <p className="text-xs text-navy/80">
                          <strong>Subjects:</strong>{" "}
                          {enr.selected_subjects.join(", ")}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border capitalize ${
                          ENROLLMENT_STATUS_BADGES[enr.status] ||
                          ENROLLMENT_STATUS_BADGES.pending_payment
                        }`}
                      >
                        {enr.status.replace("_", " ")}
                      </span>
                      <select
                        disabled={updatingEnrollmentId === enr.id}
                        value={enr.status}
                        onChange={(e) =>
                          handleEnrollmentStatusChange(enr, e.target.value)
                        }
                        className="px-2.5 py-1 rounded-lg border border-navy/15 bg-white text-xs font-bold text-navy"
                      >
                        <option value="active">Active</option>
                        <option value="pending_payment">Pending Payment</option>
                        <option value="paused">Paused</option>
                        <option value="cancelled">Cancelled</option>
                      </select>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}