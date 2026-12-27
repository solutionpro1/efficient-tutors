import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  LayoutDashboard,
  BookOpen,
  Calendar,
  Receipt,
  Inbox,
  Users,
  Shield,
  Search,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  Lock,
  Clock,
  Send,
  X,
  Banknote,
  Ban,
  Plus,
  Pencil,
  Trash2,
  Eye,
  EyeOff,
  GraduationCap,
  Layers,
  UserCheck,
  Sliders,
} from "lucide-react";
import { useAuth } from "../../lib/AuthContext";
import { supabase } from "../../lib/supabase";
import { SITE } from "../../data/siteContent";
import LeadsManager from "../../components/LeadsManager";
import ReceiptModal from "../../components/ReceiptModal";
import GroupClassesManager from "../../components/GroupClassesManager";

const ROLE_BADGES = {
  super_admin: "bg-navy text-gold border-navy",
  admin: "bg-gold/20 text-navy border-gold/40",
  tutor: "bg-sky-100 text-sky-800 border-sky-200",
  student: "bg-emerald-50 text-emerald-800 border-emerald-200",
};

const PLAN_STATUS_BADGES = {
  active: "bg-emerald-50 text-emerald-800 border-emerald-200",
  confirmed: "bg-emerald-50 text-emerald-800 border-emerald-200",
  invoiced: "bg-sky-50 text-sky-800 border-sky-200",
  pending: "bg-amber-50 text-amber-800 border-amber-200",
  paused: "bg-slate-100 text-slate-700 border-slate-200",
};

const INVOICE_STATUS_BADGES = {
  paid: "bg-emerald-50 text-emerald-800 border-emerald-200",
  unpaid: "bg-amber-50 text-amber-900 border-amber-200",
  cancelled: "bg-slate-100 text-slate-600 border-slate-200",
};

const TRACK_BADGES = {
  one_on_one: { label: "1-on-1", cls: "bg-navy/5 text-navy" },
  program: { label: "Program", cls: "bg-navy text-gold" },
  general_class: { label: "General Class", cls: "bg-sky-100 text-sky-900" },
};

const SUBJECT_CATEGORIES = [
  "Mathematics",
  "Sciences",
  "Languages & Literature",
  "Commercial & Social Sciences",
  "International Exams (IGCSE / SAT)",
  "Tech & Coding",
  "General",
];

function format12Hour(timeStr = "") {
  if (!timeStr) return "";
  const [hRaw, m] = timeStr.slice(0, 5).split(":").map(Number);
  const period = hRaw >= 12 ? "PM" : "AM";
  const h12 = hRaw % 12 === 0 ? 12 : hRaw % 12;
  return `${h12}:${String(m).padStart(2, "0")} ${period}`;
}

function formatNaira(amount) {
  return `₦${Number(amount || 0).toLocaleString("en-NG")}`;
}

function formatDurationLabel(mins = 60) {
  const m = Number(mins) || 60;
  if (m === 60) return "1 hr";
  if (m === 90) return "1 hr 30 mins";
  if (m === 120) return "2 hrs";
  if (m % 60 === 0) return `${m / 60} hrs`;
  return `${m} mins`;
}

function getDefaultDueDate(daysAhead = 7) {
  const d = new Date();
  d.setDate(d.getDate() + daysAhead);
  return d.toISOString().split("T")[0];
}

function generateInvoiceNumber() {
  const now = new Date();
  const ym = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, "0")}`;
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `INV-${ym}-${rand}`;
}

function formatStudentLevel(level, examFocus, track) {
  const parts = [];
  if (level) parts.push(level);
  if (examFocus) parts.push(examFocus);
  if (parts.length > 0) return parts.join(" • ");
  if (track === "international") return "International Track";
  if (track === "nigerian") return "Nigerian Track";
  return "";
}

const EMPTY_SUBJECT_FORM = {
  id: null,
  name: "",
  category: "Sciences",
  description: "",
  is_active: true,
};

const EMPTY_ONE_ON_ONE_MODAL = {
  isEdit: false,
  subjectId: "",
  subjectName: "",
  hourly_rate_ngn: 5000,
  weeks_per_month: 4,
};

export default function SuperAdmin() {
  const { user, profile, loading: authLoading } = useAuth();
  const isAdmin = ["admin", "super_admin"].includes(profile?.role);
  const isSuperAdmin = profile?.role === "super_admin";

  const [activeSection, setActiveSection] = useState("overview");
  const [oneOnOneSubTab, setOneOnOneSubTab] = useState("schedules"); // schedules | pricing

  const [users, setUsers] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [groupClasses, setGroupClasses] = useState([]);
  const [groupClassTutors, setGroupClassTutors] = useState([]);
  const [groupEnrollments, setGroupEnrollments] = useState([]);
  const [studyPlans, setStudyPlans] = useState([]);
  const [invoices, setInvoices] = useState([]);
  const [newLeadsCount, setNewLeadsCount] = useState(0);

  const [billingSettings, setBillingSettings] = useState({
    hourly_rate_ngn: 5000,
    weeks_per_month: 4,
    default_note:
      "Payment activates your scheduled tutoring sessions and unlocks full portal access.",
  });
  const [savingNote, setSavingNote] = useState(false);

  const [subjectsError, setSubjectsError] = useState("");
  const [classesError, setClassesError] = useState("");
  const [plansError, setPlansError] = useState("");
  const [billingError, setBillingError] = useState("");

  const [loading, setLoading] = useState(true);
  const [subjectSearch, setSubjectSearch] = useState("");
  const [subjectCategoryFilter, setSubjectCategoryFilter] = useState("All");
  const [planSearch, setPlanSearch] = useState("");
  const [planStatusFilter, setPlanStatusFilter] = useState("all");
  const [invoiceSearch, setInvoiceSearch] = useState("");
  const [invoiceStatusFilter, setInvoiceStatusFilter] = useState("all");
  const [userSearch, setUserSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");

  const [updatingId, setUpdatingId] = useState(null);
  const [updatingPlanKey, setUpdatingPlanKey] = useState(null);
  const [updatingInvoiceId, setUpdatingInvoiceId] = useState(null);
  const [savingSubject, setSavingSubject] = useState(false);
  const [savingOneOnOne, setSavingOneOnOne] = useState(false);
  const [togglingSubjectId, setTogglingSubjectId] = useState(null);

  const [subjectModal, setSubjectModal] = useState(null);
  const [oneOnOneModal, setOneOnOneModal] = useState(null);
  const [invoiceDraft, setInvoiceDraft] = useState(null);
  const [sendingInvoice, setSendingInvoice] = useState(false);
  const [activeReceipt, setActiveReceipt] = useState(null);

  const [feedback, setFeedback] = useState({ type: "", text: "" });

  async function loadAdminData() {
    setLoading(true);
    setSubjectsError("");
    setClassesError("");
    setPlansError("");
    setBillingError("");

    try {
      const [
        { data: profileRows, error: profilesErr },
        { count: leadsCount },
        { data: subjectRows, error: subjectQueryErr },
        { data: classRows, error: classQueryErr },
        { data: classTutorRows, error: classTutorErr },
        { data: groupEnrollRows, error: groupEnrollErr },
        { data: planRows, error: planQueryErr },
        { data: settingsRow, error: settingsErr },
        { data: invoiceRows, error: invQueryErr },
      ] = await Promise.all([
        supabase
          .from("profiles")
          .select("*")
          .order("created_at", { ascending: false }),
        supabase
          .from("inquiries")
          .select("id", { count: "exact", head: true })
          .eq("status", "new"),
        supabase
          .from("subjects")
          .select("*")
          .order("name", { ascending: true }),
        supabase
          .from("group_classes")
          .select("*")
          .order("created_at", { ascending: false }),
        supabase.from("group_class_tutors").select("*"),
        supabase
          .from("group_enrollments")
          .select("*")
          .order("enrolled_at", { ascending: false }),
        supabase
          .from("student_course_plans")
          .select("*, course_appointments(*)")
          .order("created_at", { ascending: false }),
        supabase
          .from("billing_settings")
          .select("*")
          .eq("id", 1)
          .maybeSingle(),
        supabase
          .from("invoices")
          .select("*")
          .order("created_at", { ascending: false }),
      ]);

      if (profilesErr) throw profilesErr;

      setUsers(profileRows || []);
      setNewLeadsCount(leadsCount || 0);

      if (subjectQueryErr) {
        setSubjectsError(subjectQueryErr.message || "Could not load subjects.");
        setSubjects([]);
      } else {
        setSubjects(subjectRows || []);
      }

      if (classQueryErr || classTutorErr || groupEnrollErr) {
        setClassesError(
          (classQueryErr || classTutorErr || groupEnrollErr)?.message ||
            "Could not load Programs & General Classes."
        );
        setGroupClasses([]);
        setGroupClassTutors([]);
        setGroupEnrollments([]);
      } else {
        setGroupClasses(classRows || []);
        setGroupClassTutors(classTutorRows || []);
        setGroupEnrollments(groupEnrollRows || []);
      }

      if (planQueryErr) {
        setPlansError(
          planQueryErr.message || "Could not load student study plans."
        );
        setStudyPlans([]);
      } else {
        setStudyPlans(planRows || []);
      }

      if (settingsRow) {
        setBillingSettings({
          hourly_rate_ngn: Number(settingsRow.hourly_rate_ngn ?? 5000),
          weeks_per_month: Number(settingsRow.weeks_per_month ?? 4),
          default_note:
            settingsRow.default_note ||
            "Payment activates your scheduled tutoring sessions and unlocks full portal access.",
        });
      }

      if (settingsErr || invQueryErr) {
        setBillingError(
          (settingsErr || invQueryErr)?.message ||
            "Could not load billing records."
        );
        setInvoices([]);
      } else {
        setInvoices(invoiceRows || []);
      }
    } catch (err) {
      setFeedback({
        type: "error",
        text: err.message || "Could not load admin data from Supabase.",
      });
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (isAdmin) {
      loadAdminData();
    } else if (!authLoading) {
      setLoading(false);
    }
  }, [isAdmin, authLoading]);

  const profilesById = useMemo(() => {
    const map = {};
    users.forEach((u) => {
      map[u.id] = u;
    });
    return map;
  }, [users]);

  const assignableTutors = useMemo(() => {
    return users.filter((u) =>
      ["tutor", "admin", "super_admin"].includes(u.role)
    );
  }, [users]);

  const subjectsById = useMemo(() => {
    const map = {};
    subjects.forEach((s) => {
      map[s.id] = s;
    });
    return map;
  }, [subjects]);

  const subjectsByName = useMemo(() => {
    const map = {};
    subjects.forEach((s) => {
      map[String(s.name || "").trim().toLowerCase()] = s;
    });
    return map;
  }, [subjects]);

  // Subjects enabled for 1-on-1 Learning vs. available to pick from Subject Bank dropdown
  const oneOnOneSubjects = useMemo(() => {
    return subjects.filter((s) => s.is_one_on_one_enabled);
  }, [subjects]);

  const availableForOneOnOneDropdown = useMemo(() => {
    return subjects.filter((s) => s.is_active && !s.is_one_on_one_enabled);
  }, [subjects]);

  const latestOneOnOneInvoiceByStudent = useMemo(() => {
    const map = {};
    invoices.forEach((inv) => {
      const isOneOnOne =
        !inv.enrollment_type || inv.enrollment_type === "one_on_one";
      if (isOneOnOne && !map[inv.student_id]) {
        map[inv.student_id] = inv;
      }
    });
    return map;
  }, [invoices]);

  function resolvePlanPricing(plan) {
    const matchedSubject =
      (plan.subject_id && subjectsById[plan.subject_id]) ||
      subjectsByName[String(plan.subject_name || "").trim().toLowerCase()] ||
      null;

    const rate =
      Number(plan.hourly_rate_ngn) > 0
        ? Number(plan.hourly_rate_ngn)
        : matchedSubject && Number(matchedSubject.hourly_rate_ngn) > 0
        ? Number(matchedSubject.hourly_rate_ngn)
        : Number(billingSettings.hourly_rate_ngn) || 5000;

    const weeks =
      Number(plan.weeks_per_month) > 0
        ? Number(plan.weeks_per_month)
        : matchedSubject
        ? Number(matchedSubject.weeks_per_month)
        : Number(billingSettings.weeks_per_month) || 4;

    const durationMins = Number(plan.duration_minutes) || 60;
    const sessionHours = durationMins / 60;

    const sessionsPerMonth =
      plan.frequency_type === "weekly"
        ? Number(plan.contacts_count) * weeks
        : Number(plan.contacts_count);

    const monthlyHours = Number((sessionsPerMonth * sessionHours).toFixed(2));
    const subtotal = Math.round(monthlyHours * rate);

    return { rate, weeks, durationMins, monthlyHours, subtotal };
  }

  const groupedStudentPlans = useMemo(() => {
    const groupsMap = new Map();

    studyPlans.forEach((plan) => {
      const studentProfile = profilesById[plan.student_id];
      const studentName =
        studentProfile?.full_name || plan.student_name || "Unnamed Student";
      const studentEmail =
        studentProfile?.email || `ID: ${plan.student_id.slice(0, 8)}...`;

      if (!groupsMap.has(plan.student_id)) {
        groupsMap.set(plan.student_id, {
          student_id: plan.student_id,
          studentName,
          studentEmail,
          curriculum_track:
            plan.curriculum_track || studentProfile?.curriculum_track || "",
          class_level: plan.class_level || studentProfile?.class_level || "",
          exam_focus: plan.exam_focus || studentProfile?.exam_focus || "",
          notes: plan.notes || "",
          plans: [],
        });
      }

      const entry = groupsMap.get(plan.student_id);
      if (!entry.notes && plan.notes) entry.notes = plan.notes;
      if (!entry.class_level && plan.class_level) {
        entry.class_level = plan.class_level;
      }
      if (!entry.exam_focus && plan.exam_focus) {
        entry.exam_focus = plan.exam_focus;
      }
      if (!entry.curriculum_track && plan.curriculum_track) {
        entry.curriculum_track = plan.curriculum_track;
      }
      entry.plans.push(plan);
    });

    return Array.from(groupsMap.values()).map((group) => {
      let totalHours = 0;
      let totalAmount = 0;

      const enrichedPlans = group.plans.map((p) => {
        const pricing = resolvePlanPricing(p);
        if (p.status !== "paused") {
          totalHours += pricing.monthlyHours;
          totalAmount += pricing.subtotal;
        }
        return { ...p, _pricing: pricing };
      });

      const hasPending = enrichedPlans.some((p) => p.status === "pending");

      return {
        ...group,
        plans: enrichedPlans,
        estMonthlyHours: Number(totalHours.toFixed(2)),
        estAmountNgn: Math.round(totalAmount),
        hasPending,
        levelBadge: formatStudentLevel(
          group.class_level,
          group.exam_focus,
          group.curriculum_track
        ),
        latestInvoice: latestOneOnOneInvoiceByStudent[group.student_id] || null,
      };
    });
  }, [
    studyPlans,
    profilesById,
    latestOneOnOneInvoiceByStudent,
    subjectsById,
    subjectsByName,
    billingSettings,
  ]);

  const filteredStudentGroups = useMemo(() => {
    const term = planSearch.trim().toLowerCase();
    return groupedStudentPlans.filter((group) => {
      const matchesStatus =
        planStatusFilter === "all" ||
        group.plans.some((p) => p.status === planStatusFilter);
      const matchesSearch =
        !term ||
        group.studentName.toLowerCase().includes(term) ||
        group.studentEmail.toLowerCase().includes(term) ||
        group.levelBadge.toLowerCase().includes(term) ||
        group.plans.some((p) =>
          String(p.subject_name || "").toLowerCase().includes(term)
        );
      return matchesStatus && matchesSearch;
    });
  }, [groupedStudentPlans, planSearch, planStatusFilter]);

  const filteredSubjects = useMemo(() => {
    const term = subjectSearch.trim().toLowerCase();
    return subjects.filter((s) => {
      const matchesCat =
        subjectCategoryFilter === "All" || s.category === subjectCategoryFilter;
      const matchesTerm =
        !term ||
        String(s.name || "").toLowerCase().includes(term) ||
        String(s.category || "").toLowerCase().includes(term) ||
        String(s.description || "").toLowerCase().includes(term);
      return matchesCat && matchesTerm;
    });
  }, [subjects, subjectSearch, subjectCategoryFilter]);

  const filteredInvoices = useMemo(() => {
    const term = invoiceSearch.trim().toLowerCase();
    return invoices.filter((inv) => {
      const matchesStatus =
        invoiceStatusFilter === "all" || inv.status === invoiceStatusFilter;
      const matchesTerm =
        !term ||
        String(inv.invoice_number || "").toLowerCase().includes(term) ||
        String(inv.receipt_number || "").toLowerCase().includes(term) ||
        String(inv.class_title || "").toLowerCase().includes(term) ||
        String(inv.student_name || "").toLowerCase().includes(term) ||
        String(inv.student_email || "").toLowerCase().includes(term);
      return matchesStatus && matchesTerm;
    });
  }, [invoices, invoiceSearch, invoiceStatusFilter]);

  const filteredUsers = useMemo(() => {
    const term = userSearch.trim().toLowerCase();
    return users.filter((u) => {
      const matchesRole = roleFilter === "all" || u.role === roleFilter;
      const matchesSearch =
        !term ||
        String(u.full_name || "").toLowerCase().includes(term) ||
        String(u.email || "").toLowerCase().includes(term) ||
        String(u.class_level || "").toLowerCase().includes(term);
      return matchesRole && matchesSearch;
    });
  }, [users, roleFilter, userSearch]);

  const kpis = useMemo(() => {
    const pendingStudents = groupedStudentPlans.filter(
      (g) => g.hasPending
    ).length;
    const activeSubjects = subjects.filter((s) => s.is_active).length;
    const activeOneOnOneSubjects = subjects.filter(
      (s) => s.is_active && s.is_one_on_one_enabled
    ).length;
    const activeClasses = groupClasses.filter((c) => c.is_active).length;
    const activeGroupEnrollments = groupEnrollments.filter(
      (e) => e.status === "active"
    ).length;
    const unpaidInvoices = invoices.filter((i) => i.status === "unpaid").length;
    const paidRevenue = invoices
      .filter((i) => i.status === "paid")
      .reduce((sum, i) => sum + Number(i.amount_ngn || 0), 0);

    return {
      pendingStudents,
      activeSubjects,
      activeOneOnOneSubjects,
      activeClasses,
      activeGroupEnrollments,
      unpaidInvoices,
      paidRevenue,
      totalUsers: users.length,
      newLeads: newLeadsCount,
    };
  }, [
    groupedStudentPlans,
    subjects,
    groupClasses,
    groupEnrollments,
    invoices,
    users,
    newLeadsCount,
  ]);

  // --- GENERAL LMS SUBJECT BANK CRUD HANDLERS ---
  async function handleSaveSubject(e) {
    e.preventDefault();
    if (!subjectModal) return;

    const cleanName = subjectModal.name.trim();
    if (!cleanName) {
      setFeedback({ type: "error", text: "Subject name is required." });
      return;
    }

    setSavingSubject(true);
    setFeedback({ type: "", text: "" });

    try {
      const nowIso = new Date().toISOString();

      if (subjectModal.id) {
        // Preserve existing 1-on-1 pricing & toggle when editing general subject info
        const { error } = await supabase
          .from("subjects")
          .update({
            name: cleanName,
            category: subjectModal.category || "General",
            description: subjectModal.description.trim() || null,
            is_active: Boolean(subjectModal.is_active),
            updated_at: nowIso,
          })
          .eq("id", subjectModal.id);
        if (error) throw error;
        setFeedback({
          type: "success",
          text: `Updated "${cleanName}" in the Subject Bank.`,
        });
      } else {
        const { error } = await supabase.from("subjects").insert({
          name: cleanName,
          category: subjectModal.category || "General",
          description: subjectModal.description.trim() || null,
          hourly_rate_ngn: 0,
          weeks_per_month: 4,
          is_one_on_one_enabled: false,
          is_active: Boolean(subjectModal.is_active),
          updated_at: nowIso,
        });
        if (error) throw error;
        setFeedback({
          type: "success",
          text: `Added "${cleanName}" to the System Subject Bank. You can now pick it in 1-on-1 Learning or Programs & Classes.`,
        });
      }

      setSubjectModal(null);
      await loadAdminData();
    } catch (err) {
      setFeedback({
        type: "error",
        text: err.message || "Could not save subject.",
      });
    } finally {
      setSavingSubject(false);
    }
  }

  async function handleToggleSubjectActive(subj) {
    setTogglingSubjectId(subj.id);
    setFeedback({ type: "", text: "" });

    try {
      const nextActive = !subj.is_active;
      const { error } = await supabase
        .from("subjects")
        .update({
          is_active: nextActive,
          updated_at: new Date().toISOString(),
        })
        .eq("id", subj.id);
      if (error) throw error;

      setSubjects((prev) =>
        prev.map((s) =>
          s.id === subj.id ? { ...s, is_active: nextActive } : s
        )
      );
      setFeedback({
        type: "success",
        text: nextActive
          ? `"${subj.name}" is now active across the LMS.`
          : `"${subj.name}" is now hidden across the LMS.`,
      });
    } catch (err) {
      setFeedback({
        type: "error",
        text: err.message || "Could not update subject status.",
      });
    } finally {
      setTogglingSubjectId(null);
    }
  }

  async function handleDeleteSubject(subj) {
    const confirmed = window.confirm(
      `Delete "${subj.name}" permanently from the Subject Bank? (Tip: Click Hide instead to preserve history.)`
    );
    if (!confirmed) return;

    setTogglingSubjectId(subj.id);
    setFeedback({ type: "", text: "" });

    try {
      const { error } = await supabase
        .from("subjects")
        .delete()
        .eq("id", subj.id);
      if (error) throw error;

      setSubjects((prev) => prev.filter((s) => s.id !== subj.id));
      setFeedback({ type: "success", text: `Deleted "${subj.name}".` });
    } catch (err) {
      setFeedback({
        type: "error",
        text: err.message || "Could not delete subject.",
      });
    } finally {
      setTogglingSubjectId(null);
    }
  }

  // --- 1-ON-1 SUBJECT DROPDOWN ASSIGNMENT & PRICING ---
  function openAssignOneOnOneModal() {
    const firstAvailable = availableForOneOnOneDropdown[0];
    setOneOnOneModal({
      isEdit: false,
      subjectId: firstAvailable?.id || "",
      subjectName: firstAvailable?.name || "",
      hourly_rate_ngn: 5000,
      weeks_per_month: 4,
    });
  }

  function openEditOneOnOneModal(subj) {
    setOneOnOneModal({
      isEdit: true,
      subjectId: subj.id,
      subjectName: subj.name,
      hourly_rate_ngn: Number(subj.hourly_rate_ngn) || 5000,
      weeks_per_month: Number(subj.weeks_per_month) || 4,
    });
  }

  async function handleSaveOneOnOneSubject(e) {
    e.preventDefault();
    if (!oneOnOneModal?.subjectId) {
      setFeedback({
        type: "error",
        text: "Please select a subject from the Subject Bank dropdown.",
      });
      return;
    }

    setSavingOneOnOne(true);
    setFeedback({ type: "", text: "" });

    try {
      const rate = Math.max(
        0,
        Math.round(Number(oneOnOneModal.hourly_rate_ngn) || 0)
      );
      const weeks = Math.min(
        5,
        Math.max(1, Math.round(Number(oneOnOneModal.weeks_per_month) || 4))
      );

      const { error } = await supabase
        .from("subjects")
        .update({
          is_one_on_one_enabled: true,
          hourly_rate_ngn: rate,
          weeks_per_month: weeks,
          updated_at: new Date().toISOString(),
        })
        .eq("id", oneOnOneModal.subjectId);

      if (error) throw error;

      const label =
        subjectsById[oneOnOneModal.subjectId]?.name ||
        oneOnOneModal.subjectName ||
        "Subject";

      setOneOnOneModal(null);
      await loadAdminData();
      setFeedback({
        type: "success",
        text: oneOnOneModal.isEdit
          ? `Updated 1-on-1 rate for "${label}" (${formatNaira(rate)}/hr).`
          : `Enabled "${label}" for 1-on-1 Tutoring at ${formatNaira(rate)}/hr.`,
      });
    } catch (err) {
      setFeedback({
        type: "error",
        text: err.message || "Could not save 1-on-1 subject pricing.",
      });
    } finally {
      setSavingOneOnOne(false);
    }
  }

  async function handleRemoveFromOneOnOne(subj) {
    setTogglingSubjectId(`1on1:${subj.id}`);
    setFeedback({ type: "", text: "" });

    try {
      const { error } = await supabase
        .from("subjects")
        .update({
          is_one_on_one_enabled: false,
          updated_at: new Date().toISOString(),
        })
        .eq("id", subj.id);
      if (error) throw error;

      setSubjects((prev) =>
        prev.map((s) =>
          s.id === subj.id ? { ...s, is_one_on_one_enabled: false } : s
        )
      );
      setFeedback({
        type: "success",
        text: `Removed "${subj.name}" from 1-on-1 registration (still kept in Subject Bank).`,
      });
    } catch (err) {
      setFeedback({
        type: "error",
        text: err.message || "Could not update 1-on-1 subject.",
      });
    } finally {
      setTogglingSubjectId(null);
    }
  }

  // --- DEFAULT INVOICE NOTE ---
  async function handleSaveDefaultNote(e) {
    e.preventDefault();
    setSavingNote(true);
    setFeedback({ type: "", text: "" });

    try {
      const { error } = await supabase.from("billing_settings").upsert({
        id: 1,
        hourly_rate_ngn: Number(billingSettings.hourly_rate_ngn) || 5000,
        weeks_per_month: Number(billingSettings.weeks_per_month) || 4,
        default_note: billingSettings.default_note.trim(),
        updated_at: new Date().toISOString(),
      });
      if (error) throw error;
      setFeedback({ type: "success", text: "Default invoice note updated." });
    } catch (err) {
      setFeedback({
        type: "error",
        text: err.message || "Could not save default invoice note.",
      });
    } finally {
      setSavingNote(false);
    }
  }

  // --- 1-ON-1 TUTOR ASSIGNMENT ---
  async function handleAssignTutor(plan, tutorId, studentLabel) {
    setUpdatingPlanKey(`tutor:${plan.id}`);
    setFeedback({ type: "", text: "" });

    try {
      const nextTutorId = tutorId || null;
      const { error } = await supabase
        .from("student_course_plans")
        .update({
          assigned_tutor_id: nextTutorId,
          updated_at: new Date().toISOString(),
        })
        .eq("id", plan.id);
      if (error) throw error;

      setStudyPlans((prev) =>
        prev.map((p) =>
          p.id === plan.id ? { ...p, assigned_tutor_id: nextTutorId } : p
        )
      );

      const tutorName = nextTutorId
        ? profilesById[nextTutorId]?.full_name ||
          profilesById[nextTutorId]?.email ||
          "Tutor"
        : "Unassigned";

      setFeedback({
        type: "success",
        text: `Assigned ${studentLabel}'s ${plan.subject_name} to ${tutorName}.`,
      });
    } catch (err) {
      setFeedback({
        type: "error",
        text: err.message || "Could not assign tutor.",
      });
    } finally {
      setUpdatingPlanKey(null);
    }
  }

  async function handleAssignAllSubjectsToTutor(group, tutorId) {
    if (!tutorId) return;
    setUpdatingPlanKey(`groupTutor:${group.student_id}`);
    setFeedback({ type: "", text: "" });

    try {
      const planIds = group.plans.map((p) => p.id);
      const { error } = await supabase
        .from("student_course_plans")
        .update({
          assigned_tutor_id: tutorId,
          updated_at: new Date().toISOString(),
        })
        .in("id", planIds);
      if (error) throw error;

      setStudyPlans((prev) =>
        prev.map((p) =>
          planIds.includes(p.id) ? { ...p, assigned_tutor_id: tutorId } : p
        )
      );

      const tutorName =
        profilesById[tutorId]?.full_name ||
        profilesById[tutorId]?.email ||
        "Tutor";

      setFeedback({
        type: "success",
        text: `Assigned all of ${group.studentName}'s 1-on-1 subjects to ${tutorName}.`,
      });
    } catch (err) {
      setFeedback({
        type: "error",
        text: err.message || "Could not assign tutor to all subjects.",
      });
    } finally {
      setUpdatingPlanKey(null);
    }
  }

  // --- 1-ON-1 INVOICING & SCHEDULE APPROVAL ---
  function openInvoiceModal(group) {
    const billablePlans = group.plans.filter((p) => p.status !== "paused");
    const targetPlans = billablePlans.length > 0 ? billablePlans : group.plans;

    const items = targetPlans.map((p) => {
      const pricing = p._pricing || resolvePlanPricing(p);
      return {
        plan_id: p.id,
        subject_id: p.subject_id || null,
        subject_name: p.subject_name,
        frequency_type: p.frequency_type,
        contacts_count: p.contacts_count,
        duration_minutes: pricing.durationMins,
        weeks_per_month: pricing.weeks,
        hourly_rate_ngn: pricing.rate,
        monthly_hours: pricing.monthlyHours,
        subtotal_ngn: pricing.subtotal,
        appointments: (p.course_appointments || []).map((a) => ({
          frequency_type: a.frequency_type,
          day_of_week: a.day_of_week,
          appointment_date: a.appointment_date,
          start_time: a.start_time,
          end_time: a.end_time,
        })),
      };
    });

    const totalHours = Number(
      items.reduce((sum, i) => sum + i.monthly_hours, 0).toFixed(2)
    );
    const autoAmount = Math.round(
      items.reduce((sum, i) => sum + i.subtotal_ngn, 0)
    );
    const effectiveRate =
      totalHours > 0 ? Math.round(autoAmount / totalHours) : 0;

    setInvoiceDraft({
      student_id: group.student_id,
      studentName: group.studentName,
      studentEmail: group.studentEmail,
      levelBadge: group.levelBadge,
      items,
      totalHours,
      effectiveRate,
      autoAmount,
      amountNgn: autoAmount,
      dueDate: getDefaultDueDate(7),
      adminNote: billingSettings.default_note || "",
    });
  }

  async function triggerInvoiceEmail(invoiceId) {
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!session?.access_token) {
        return { emailSent: false, reason: "Missing active session token." };
      }

      const res = await fetch("/api/billing/send-invoice-email", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({ invoiceId }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        return {
          emailSent: false,
          reason: data.error || "Email request failed.",
        };
      }
      return data;
    } catch (err) {
      return { emailSent: false, reason: err.message };
    }
  }

  async function handleApproveAndSendInvoice(e) {
    e.preventDefault();
    if (!invoiceDraft) return;

    setSendingInvoice(true);
    setFeedback({ type: "", text: "" });

    try {
      const finalAmount = Math.max(
        0,
        Math.round(Number(invoiceDraft.amountNgn) || 0)
      );
      const invoiceNumber = generateInvoiceNumber();
      const nowIso = new Date().toISOString();

      await supabase
        .from("invoices")
        .update({ status: "cancelled", updated_at: nowIso })
        .eq("student_id", invoiceDraft.student_id)
        .eq("enrollment_type", "one_on_one")
        .eq("status", "unpaid");

      const { data: createdInvoice, error: insertErr } = await supabase
        .from("invoices")
        .insert({
          invoice_number: invoiceNumber,
          student_id: invoiceDraft.student_id,
          student_name: invoiceDraft.studentName,
          student_email: invoiceDraft.studentEmail.includes("@")
            ? invoiceDraft.studentEmail
            : null,
          enrollment_type: "one_on_one",
          items: invoiceDraft.items,
          total_hours: Math.round(invoiceDraft.totalHours),
          hourly_rate_ngn: invoiceDraft.effectiveRate,
          weeks_per_month: Number(billingSettings.weeks_per_month) || 4,
          amount_ngn: finalAmount,
          status: "unpaid",
          due_date: invoiceDraft.dueDate || null,
          admin_note: invoiceDraft.adminNote.trim() || null,
        })
        .select()
        .single();

      if (insertErr) throw insertErr;

      const planIds = invoiceDraft.items.map((i) => i.plan_id).filter(Boolean);
      if (planIds.length > 0) {
        const { error: planUpdErr } = await supabase
          .from("student_course_plans")
          .update({ status: "invoiced", updated_at: nowIso })
          .in("id", planIds);
        if (planUpdErr) throw planUpdErr;
      }

      const mailResult = await triggerInvoiceEmail(createdInvoice.id);

      setInvoiceDraft(null);
      await loadAdminData();

      setFeedback({
        type: "success",
        text: mailResult.emailSent
          ? `Approved schedule & emailed Invoice ${invoiceNumber} (${formatNaira(finalAmount)}) to ${invoiceDraft.studentName}.`
          : `Approved schedule & pushed Invoice ${invoiceNumber} (${formatNaira(finalAmount)}) to ${invoiceDraft.studentName}'s dashboard.${mailResult.reason ? ` (Email note: ${mailResult.reason})` : ""}`,
      });
    } catch (err) {
      setFeedback({
        type: "error",
        text: err.message || "Could not create and send invoice.",
      });
    } finally {
      setSendingInvoice(false);
    }
  }

  async function handleManualMarkPaid(inv) {
    setUpdatingInvoiceId(inv.id);
    setFeedback({ type: "", text: "" });

    try {
      const nowIso = new Date().toISOString();
      const receiptNumber =
        inv.receipt_number || `RCP-${inv.invoice_number.replace(/^INV-/, "")}`;
      const manualRef =
        inv.paystack_reference ||
        `MANUAL-${Date.now()}-${inv.id.replace(/-/g, "").slice(0, 6).toUpperCase()}`;

      const { error: invErr } = await supabase
        .from("invoices")
        .update({
          status: "paid",
          receipt_number: receiptNumber,
          paystack_reference: manualRef,
          payment_channel: "manual_admin",
          paid_at: nowIso,
          updated_at: nowIso,
        })
        .eq("id", inv.id);

      if (invErr) throw invErr;

      const isGroupInvoice = Boolean(
        inv.group_enrollment_id ||
          (inv.enrollment_type && inv.enrollment_type !== "one_on_one")
      );

      if (isGroupInvoice && inv.group_enrollment_id) {
        await supabase
          .from("group_enrollments")
          .update({
            status: "active",
            invoice_id: inv.id,
            updated_at: nowIso,
          })
          .eq("id", inv.group_enrollment_id);
      } else {
        await supabase
          .from("student_course_plans")
          .update({ status: "active", updated_at: nowIso })
          .eq("student_id", inv.student_id)
          .in("status", ["pending", "invoiced", "confirmed"]);
      }

      await loadAdminData();
      setFeedback({
        type: "success",
        text: `Marked ${inv.invoice_number} as PAID (${receiptNumber}) and activated ${inv.student_name || "student"}'s enrollment.`,
      });
    } catch (err) {
      setFeedback({
        type: "error",
        text: err.message || "Could not mark invoice as paid.",
      });
    } finally {
      setUpdatingInvoiceId(null);
    }
  }

  async function handleCancelInvoice(inv) {
    setUpdatingInvoiceId(inv.id);
    setFeedback({ type: "", text: "" });

    try {
      const { error } = await supabase
        .from("invoices")
        .update({ status: "cancelled", updated_at: new Date().toISOString() })
        .eq("id", inv.id);
      if (error) throw error;

      await loadAdminData();
      setFeedback({
        type: "success",
        text: `Cancelled invoice ${inv.invoice_number}.`,
      });
    } catch (err) {
      setFeedback({
        type: "error",
        text: err.message || "Could not cancel invoice.",
      });
    } finally {
      setUpdatingInvoiceId(null);
    }
  }

  async function handleResendInvoiceEmail(inv) {
    setUpdatingInvoiceId(inv.id);
    setFeedback({ type: "", text: "" });

    const res = await triggerInvoiceEmail(inv.id);
    setUpdatingInvoiceId(null);

    if (res.emailSent) {
      setFeedback({
        type: "success",
        text: `Resent Invoice ${inv.invoice_number} to ${inv.student_email}.`,
      });
    } else {
      setFeedback({
        type: "error",
        text: res.reason || "Could not resend invoice email.",
      });
    }
  }

  async function handlePlanStatusChange(plan, nextStatus, studentLabel) {
    setUpdatingPlanKey(plan.id);
    setFeedback({ type: "", text: "" });

    try {
      const { error } = await supabase
        .from("student_course_plans")
        .update({ status: nextStatus, updated_at: new Date().toISOString() })
        .eq("id", plan.id);
      if (error) throw error;

      setStudyPlans((prev) =>
        prev.map((p) => (p.id === plan.id ? { ...p, status: nextStatus } : p))
      );
      setFeedback({
        type: "success",
        text: `Updated ${studentLabel}'s ${plan.subject_name} schedule to ${nextStatus}.`,
      });
    } catch (err) {
      setFeedback({
        type: "error",
        text: err.message || "Could not update schedule status.",
      });
    } finally {
      setUpdatingPlanKey(null);
    }
  }

  async function handleRoleChange(targetUser, nextRole) {
    if (targetUser.id === user?.id) {
      setFeedback({
        type: "error",
        text: "You cannot change your own role from this panel.",
      });
      return;
    }

    if (nextRole === "super_admin" && !isSuperAdmin) {
      setFeedback({
        type: "error",
        text: "Only a Super Admin can assign the Super Admin role.",
      });
      return;
    }

    setUpdatingId(targetUser.id);
    setFeedback({ type: "", text: "" });

    try {
      const { error } = await supabase
        .from("profiles")
        .update({ role: nextRole })
        .eq("id", targetUser.id);
      if (error) throw error;

      setUsers((prev) =>
        prev.map((u) => (u.id === targetUser.id ? { ...u, role: nextRole } : u))
      );
      setFeedback({
        type: "success",
        text: `Updated ${targetUser.full_name || targetUser.email || "user"} to ${nextRole.replace("_", " ")}.`,
      });
    } catch (err) {
      setFeedback({
        type: "error",
        text:
          err.message ||
          "Failed to update role. Check Supabase RLS policies on profiles.",
      });
    } finally {
      setUpdatingId(null);
    }
  }

  if (authLoading) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-20 text-center text-sm text-navy/60">
        Verifying admin access...
      </div>
    );
  }

  if (!user || !isAdmin) {
    return (
      <div className="max-w-xl mx-auto px-4 py-20 text-center space-y-5">
        <div className="w-14 h-14 rounded-2xl bg-navy text-gold flex items-center justify-center mx-auto">
          <Lock className="w-7 h-7" />
        </div>
        <h1 className="text-3xl font-bold text-navy">Admin Access Required</h1>
        <p className="text-sm text-ink/75">
          This control center is restricted to {SITE.brandName} administrators.
        </p>
        <Link
          to="/dashboard"
          className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-navy text-cream text-sm font-bold hover:bg-navy-light transition-colors"
        >
          <ArrowLeft className="w-4 h-4" /> Return to Dashboard
        </Link>
      </div>
    );
  }

  const navItems = [
    { key: "overview", label: "Overview", icon: LayoutDashboard, badge: null },
    {
      key: "subjects",
      label: "Subject Bank",
      icon: BookOpen,
      badge: kpis.activeSubjects,
    },
    {
      key: "programs",
      label: "Programs & Classes",
      icon: Layers,
      badge: kpis.activeClasses,
    },
    {
      key: "schedules",
      label: "1-on-1 Learning",
      icon: Calendar,
      badge: kpis.pendingStudents > 0 ? kpis.pendingStudents : null,
      highlight: kpis.pendingStudents > 0,
    },
    {
      key: "invoices",
      label: "Invoices & Receipts",
      icon: Receipt,
      badge: kpis.unpaidInvoices > 0 ? kpis.unpaidInvoices : null,
    },
    {
      key: "leads",
      label: "Contact Leads",
      icon: Inbox,
      badge: kpis.newLeads > 0 ? kpis.newLeads : null,
    },
    {
      key: "users",
      label: "Users & Roles",
      icon: Users,
      badge: kpis.totalUsers,
    },
  ];

  const pendingGroups = groupedStudentPlans.filter((g) => g.hasPending);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
      <div className="flex flex-col lg:flex-row gap-6 items-start">
        {/* LEFT SIDEBAR (Desktop) */}
        <aside className="hidden lg:flex flex-col w-64 shrink-0 sticky top-20 bg-white rounded-3xl border border-navy/10 shadow-sm p-4 space-y-5">
          <div className="px-2 pt-1 pb-3 border-b border-navy/10 space-y-1">
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-navy text-gold text-[10px] font-bold uppercase tracking-wider">
              <Shield className="w-3 h-3" />
              {isSuperAdmin ? "Super Admin" : "Admin"}
            </span>
            <h1 className="text-lg font-bold text-navy leading-tight">
              Control Center
            </h1>
            <p className="text-xs text-ink/60">
              {profile?.full_name || user?.email}
            </p>
          </div>

          <nav className="space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeSection === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setActiveSection(item.key)}
                  className={`w-full flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl text-sm font-bold transition-all ${
                    isActive
                      ? "bg-navy text-cream shadow-sm"
                      : "text-navy/75 hover:bg-cream hover:text-navy"
                  }`}
                >
                  <span className="inline-flex items-center gap-2.5">
                    <Icon
                      className={`w-4 h-4 ${
                        isActive ? "text-gold" : "text-navy/50"
                      }`}
                    />
                    {item.label}
                  </span>
                  {item.badge !== null && (
                    <span
                      className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                        isActive
                          ? "bg-gold text-navy"
                          : item.highlight
                          ? "bg-amber-100 text-amber-900"
                          : "bg-navy/5 text-navy/70"
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          <div className="pt-3 border-t border-navy/10 space-y-2">
            <button
              type="button"
              onClick={() => setSubjectModal({ ...EMPTY_SUBJECT_FORM })}
              className="w-full inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-gold/20 text-navy text-xs font-bold hover:bg-gold/30 transition-colors"
            >
              <Plus className="w-4 h-4" /> Add to Subject Bank
            </button>
            <button
              type="button"
              onClick={loadAdminData}
              className="w-full inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl border border-navy/15 text-navy/75 text-xs font-bold hover:border-gold hover:text-navy transition-colors"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 text-gold ${loading ? "animate-spin" : ""}`}
              />
              Refresh Data
            </button>
          </div>
        </aside>

        {/* MOBILE TOP SECTION BAR */}
        <div className="lg:hidden w-full space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div>
              <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-widest text-gold">
                <Shield className="w-3 h-3" />{" "}
                {isSuperAdmin ? "Super Admin" : "Admin"}
              </span>
              <h1 className="text-xl font-bold text-navy">Control Center</h1>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setSubjectModal({ ...EMPTY_SUBJECT_FORM })}
                className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-navy text-cream text-xs font-bold"
              >
                <Plus className="w-3.5 h-3.5 text-gold" /> Subject
              </button>
              <button
                type="button"
                onClick={loadAdminData}
                aria-label="Refresh"
                className="p-2 rounded-xl bg-white border border-navy/15 text-navy"
              >
                <RefreshCw
                  className={`w-4 h-4 text-gold ${loading ? "animate-spin" : ""}`}
                />
              </button>
            </div>
          </div>

          <div className="flex gap-2 overflow-x-auto pb-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeSection === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setActiveSection(item.key)}
                  className={`shrink-0 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-colors ${
                    isActive
                      ? "bg-navy text-cream"
                      : "bg-white text-navy border border-navy/15"
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 text-gold" />
                  {item.label}
                  {item.badge !== null && (
                    <span
                      className={`ml-0.5 px-1.5 py-0.2 rounded-full text-[10px] ${
                        isActive
                          ? "bg-gold text-navy"
                          : "bg-navy/10 text-navy"
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* MAIN WORKSPACE CONTENT */}
        <main className="flex-1 min-w-0 w-full space-y-6">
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

          {/* ================= 1. OVERVIEW SECTION ================= */}
          {activeSection === "overview" && (
            <div className="space-y-6">
              <section className="rounded-3xl bg-navy text-cream p-6 sm:p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-md">
                <div>
                  <p className="text-xs uppercase tracking-widest text-gold font-bold">
                    {SITE.brandName} Admin Workspace
                  </p>
                  <h2 className="text-2xl font-bold text-white mt-1">
                    Welcome back,{" "}
                    {profile?.full_name?.split(" ")[0] || "Admin"}
                  </h2>
                  <p className="text-xs sm:text-sm text-cream/75 mt-1">
                    Add subjects once in your Subject Bank, then pick them by
                    dropdown for 1-on-1 Learning, Exam Programs, and General
                    Classes.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setActiveSection("programs")}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-white/10 text-cream text-xs sm:text-sm font-bold hover:bg-white/20"
                  >
                    <Layers className="w-4 h-4 text-gold" /> Programs &amp;
                    Classes
                  </button>
                  <button
                    type="button"
                    onClick={() => setSubjectModal({ ...EMPTY_SUBJECT_FORM })}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-gold text-navy text-xs sm:text-sm font-bold hover:opacity-95"
                  >
                    <Plus className="w-4 h-4" /> Add Subject
                  </button>
                </div>
              </section>

              {!loading && subjects.length === 0 && (
                <section className="rounded-2xl bg-amber-50 border border-amber-200 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <p className="text-sm font-bold text-amber-950">
                      Your Subject Bank is fresh and empty
                    </p>
                    <p className="text-xs text-amber-900/80">
                      Start by adding the subjects offered in your LMS. Once
                      added, you can pick them from a dropdown when setting up
                      1-on-1 pricing, Exam Programs, or General Classes.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveSection("subjects");
                      setSubjectModal({ ...EMPTY_SUBJECT_FORM });
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-navy text-cream text-xs font-bold shrink-0"
                  >
                    <Plus className="w-4 h-4 text-gold" /> Add First Subject
                  </button>
                </section>
              )}

              <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <button
                  type="button"
                  onClick={() => setActiveSection("subjects")}
                  className="text-left p-5 rounded-2xl bg-white border border-navy/10 shadow-sm hover:border-gold transition-colors"
                >
                  <div className="flex items-center justify-between">
                    <p className="text-[11px] uppercase tracking-wider font-bold text-navy/60">
                      Subject Bank
                    </p>
                    <BookOpen className="w-5 h-5 text-gold" />
                  </div>
                  <p className="text-3xl font-bold text-navy mt-2">
                    {kpis.activeSubjects}
                  </p>
                  <p className="text-[11px] text-ink/60 mt-1">
                    {kpis.activeOneOnOneSubjects} enabled for 1-on-1
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveSection("programs")}
                  className="text-left p-5 rounded-2xl bg-white border border-navy/10 shadow-sm hover:border-gold transition-colors"
                >
                  <div className="flex items-center justify-between">
                    <p className="text-[11px] uppercase tracking-wider font-bold text-navy/60">
                      Programs &amp; Classes
                    </p>
                    <Layers className="w-5 h-5 text-gold" />
                  </div>
                  <p className="text-3xl font-bold text-navy mt-2">
                    {kpis.activeClasses}
                  </p>
                  <p className="text-[11px] text-ink/60 mt-1">
                    {kpis.activeGroupEnrollments} active enrollments
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setActiveSection("schedules");
                    setOneOnOneSubTab("schedules");
                  }}
                  className="text-left p-5 rounded-2xl bg-white border border-navy/10 shadow-sm hover:border-gold transition-colors"
                >
                  <div className="flex items-center justify-between">
                    <p className="text-[11px] uppercase tracking-wider font-bold text-navy/60">
                      Pending 1-on-1
                    </p>
                    <Calendar className="w-5 h-5 text-amber-600" />
                  </div>
                  <p className="text-3xl font-bold text-amber-600 mt-2">
                    {kpis.pendingStudents}
                  </p>
                  <p className="text-[11px] text-ink/60 mt-1">
                    Awaiting approval &amp; invoice
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveSection("invoices")}
                  className="text-left p-5 rounded-2xl bg-white border border-navy/10 shadow-sm hover:border-gold transition-colors"
                >
                  <div className="flex items-center justify-between">
                    <p className="text-[11px] uppercase tracking-wider font-bold text-navy/60">
                      Paid Revenue
                    </p>
                    <Banknote className="w-5 h-5 text-emerald-700" />
                  </div>
                  <p className="text-2xl font-bold text-emerald-700 mt-2">
                    {formatNaira(kpis.paidRevenue)}
                  </p>
                  <p className="text-[11px] text-ink/60 mt-1">
                    {kpis.unpaidInvoices} unpaid invoices
                  </p>
                </button>
              </section>

              <div className="grid lg:grid-cols-2 gap-6">
                <section className="bg-white rounded-3xl border border-navy/10 p-6 shadow-sm space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="text-base font-bold text-navy">
                        Pending 1-on-1 Approvals
                      </h3>
                      <p className="text-xs text-ink/65">
                        Private students waiting for an invoice
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setActiveSection("schedules");
                        setOneOnOneSubTab("schedules");
                      }}
                      className="text-xs font-bold text-gold hover:underline inline-flex items-center gap-1"
                    >
                      View all <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {pendingGroups.length === 0 ? (
                    <div className="py-8 text-center text-xs text-ink/60 bg-cream/60 rounded-2xl border border-navy/5">
                      All caught up — no pending 1-on-1 student schedules.
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {pendingGroups.slice(0, 4).map((g) => (
                        <div
                          key={g.student_id}
                          className="p-4 rounded-2xl bg-cream/60 border border-navy/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                        >
                          <div>
                            <p className="font-bold text-navy text-sm">
                              {g.studentName}
                            </p>
                            <p className="text-xs text-ink/70">
                              {g.levelBadge ? `${g.levelBadge} • ` : ""}
                              {g.plans.length}{" "}
                              {g.plans.length === 1 ? "subject" : "subjects"} •{" "}
                              <strong className="text-navy">
                                {formatNaira(g.estAmountNgn)}
                              </strong>
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => openInvoiceModal(g)}
                            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-navy text-cream text-xs font-bold hover:bg-navy-light shrink-0"
                          >
                            <Send className="w-3.5 h-3.5 text-gold" /> Approve
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </section>

                <section className="bg-white rounded-3xl border border-navy/10 p-6 shadow-sm space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="text-base font-bold text-navy">
                        Recent Invoices &amp; Receipts
                      </h3>
                      <p className="text-xs text-ink/65">
                        Latest billing across 1-on-1, Programs &amp; Classes
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveSection("invoices")}
                      className="text-xs font-bold text-gold hover:underline inline-flex items-center gap-1"
                    >
                      View all <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {invoices.length === 0 ? (
                    <div className="py-8 text-center text-xs text-ink/60 bg-cream/60 rounded-2xl border border-navy/5">
                      No invoices issued yet.
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {invoices.slice(0, 4).map((inv) => {
                        const track =
                          TRACK_BADGES[inv.enrollment_type] ||
                          TRACK_BADGES.one_on_one;
                        return (
                          <div
                            key={inv.id}
                            className="p-3.5 rounded-2xl bg-cream/60 border border-navy/10 flex items-center justify-between gap-3"
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <p className="font-bold text-navy text-sm truncate">
                                  {inv.student_name || "Student"}
                                </p>
                                <span
                                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${track.cls}`}
                                >
                                  {track.label}
                                </span>
                              </div>
                              <p className="text-[11px] font-mono text-ink/65 truncate">
                                {inv.class_title || inv.invoice_number} •{" "}
                                {formatNaira(inv.amount_ngn)}
                              </p>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              <span
                                className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border capitalize ${
                                  INVOICE_STATUS_BADGES[inv.status] ||
                                  INVOICE_STATUS_BADGES.unpaid
                                }`}
                              >
                                {inv.status}
                              </span>
                              {inv.status === "paid" && (
                                <button
                                  type="button"
                                  onClick={() => setActiveReceipt(inv)}
                                  className="p-1.5 rounded-lg bg-navy text-gold hover:bg-navy-light"
                                  title="View Receipt"
                                >
                                  <Receipt className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>
              </div>
            </div>
          )}

          {/* ================= 2. CENTRAL LMS SUBJECT BANK ================= */}
          {activeSection === "subjects" && (
            <section className="bg-white rounded-3xl border border-navy/10 p-6 sm:p-8 shadow-sm space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <span className="text-xs uppercase tracking-widest text-gold font-bold">
                    Central LMS Subject Catalog
                  </span>
                  <h2 className="text-2xl font-bold text-navy mt-0.5">
                    System Subject Bank
                  </h2>
                  <p className="text-xs sm:text-sm text-ink/70 mt-0.5">
                    Add every subject offered on the platform once. Pick these
                    subjects from a dropdown when setting up{" "}
                    <strong>1-on-1 Learning</strong> or{" "}
                    <strong>Programs &amp; Classes</strong>.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setSubjectModal({ ...EMPTY_SUBJECT_FORM })}
                  className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-navy text-cream text-xs sm:text-sm font-bold hover:bg-navy-light shrink-0"
                >
                  <Plus className="w-4 h-4 text-gold" /> Add Subject
                </button>
              </div>

              {subjectsError && (
                <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-sm flex items-start gap-2.5">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{subjectsError}</span>
                </div>
              )}

              <div className="flex flex-col sm:flex-row gap-3">
                <div className="relative flex-1 max-w-sm">
                  <Search className="w-4 h-4 text-navy/40 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={subjectSearch}
                    onChange={(e) => setSubjectSearch(e.target.value)}
                    placeholder="Search subjects..."
                    className="pl-10 pr-4 py-2 rounded-xl border border-navy/15 text-sm focus:outline-none focus:border-gold w-full"
                  />
                </div>

                <select
                  value={subjectCategoryFilter}
                  onChange={(e) => setSubjectCategoryFilter(e.target.value)}
                  className="px-3.5 py-2 rounded-xl border border-navy/15 bg-white text-sm font-semibold text-navy focus:outline-none focus:border-gold"
                >
                  <option value="All">All Categories</option>
                  {SUBJECT_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              {loading ? (
                <div className="py-12 text-center text-sm text-navy/60">
                  Loading Subject Bank...
                </div>
              ) : filteredSubjects.length === 0 ? (
                <div className="py-12 text-center bg-cream/50 rounded-2xl border border-navy/10 space-y-3">
                  <BookOpen className="w-9 h-9 text-gold mx-auto" />
                  <p className="text-sm font-bold text-navy">
                    {subjects.length === 0
                      ? "No subjects in the Subject Bank yet"
                      : "No subjects match your search"}
                  </p>
                  <p className="text-xs text-ink/70 max-w-md mx-auto">
                    Add subjects like Mathematics, English Language, Physics,
                    Chemistry, IGCSE Biology, or SAT Prep so they appear in all
                    dropdowns across the LMS.
                  </p>
                  {subjects.length === 0 && (
                    <button
                      type="button"
                      onClick={() => setSubjectModal({ ...EMPTY_SUBJECT_FORM })}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-navy text-cream text-xs font-bold"
                    >
                      <Plus className="w-4 h-4 text-gold" /> Add First Subject
                    </button>
                  )}
                </div>
              ) : (
                <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {filteredSubjects.map((subj) => (
                    <div
                      key={subj.id}
                      className={`p-5 rounded-2xl border transition-all flex flex-col justify-between gap-3 ${
                        subj.is_active
                          ? "bg-cream/50 border-navy/10"
                          : "bg-slate-50 border-slate-200 opacity-75"
                      }`}
                    >
                      <div className="space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <h3 className="font-bold text-navy text-base leading-snug">
                              {subj.name}
                            </h3>
                            <p className="text-xs text-gold font-semibold mt-0.5">
                              {subj.category || "General"}
                            </p>
                          </div>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase shrink-0 ${
                              subj.is_active
                                ? "bg-emerald-100 text-emerald-800"
                                : "bg-slate-200 text-slate-700"
                            }`}
                          >
                            {subj.is_active ? "Active" : "Hidden"}
                          </span>
                        </div>

                        {subj.description && (
                          <p className="text-xs text-ink/75 leading-relaxed">
                            {subj.description}
                          </p>
                        )}

                        {subj.is_one_on_one_enabled && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-navy text-gold text-[10px] font-bold">
                            1-on-1: {formatNaira(subj.hourly_rate_ngn)}/hr
                          </span>
                        )}
                      </div>

                      <div className="flex items-center justify-end gap-1.5 pt-2 border-t border-navy/10">
                        <button
                          type="button"
                          onClick={() =>
                            setSubjectModal({
                              id: subj.id,
                              name: subj.name,
                              category: subj.category || "General",
                              description: subj.description || "",
                              is_active: subj.is_active,
                            })
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-navy/15 text-navy text-xs font-bold hover:border-gold"
                        >
                          <Pencil className="w-3.5 h-3.5" /> Edit
                        </button>
                        <button
                          type="button"
                          disabled={togglingSubjectId === subj.id}
                          onClick={() => handleToggleSubjectActive(subj)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-navy/15 text-navy text-xs font-bold hover:border-gold disabled:opacity-50"
                        >
                          {subj.is_active ? (
                            <>
                              <EyeOff className="w-3.5 h-3.5" /> Hide
                            </>
                          ) : (
                            <>
                              <Eye className="w-3.5 h-3.5 text-emerald-700" />{" "}
                              Show
                            </>
                          )}
                        </button>
                        <button
                          type="button"
                          disabled={togglingSubjectId === subj.id}
                          onClick={() => handleDeleteSubject(subj)}
                          className="p-1.5 rounded-lg border border-rose-200 text-rose-700 hover:bg-rose-50 disabled:opacity-50"
                          title="Delete subject"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}

          {/* ================= 3. PROGRAMS & GENERAL CLASSES SECTION ================= */}
          {activeSection === "programs" && (
            <GroupClassesManager
              classes={groupClasses}
              classTutors={groupClassTutors}
              enrollments={groupEnrollments}
              tutors={assignableTutors}
              subjects={subjects}
              loading={loading}
              error={classesError}
              onRefresh={loadAdminData}
              onFeedback={setFeedback}
            />
          )}

          {/* ================= 4. 1-ON-1 LEARNING SECTION (SCHEDULES + PRICING) ================= */}
          {activeSection === "schedules" && (
            <section className="bg-white rounded-3xl border border-navy/10 p-6 sm:p-8 shadow-sm space-y-6">
              {/* Sub-tab Switcher */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-navy/10">
                <div>
                  <span className="text-xs uppercase tracking-widest text-gold font-bold">
                    1-on-1 Private Tutoring
                  </span>
                  <h2 className="text-2xl font-bold text-navy mt-0.5">
                    {oneOnOneSubTab === "schedules"
                      ? "1-on-1 Schedules & Tutor Assignments"
                      : "1-on-1 Subjects & Hourly Pricing"}
                  </h2>
                </div>

                <div className="inline-flex p-1 rounded-2xl bg-cream border border-navy/10 self-start sm:self-auto">
                  <button
                    type="button"
                    onClick={() => setOneOnOneSubTab("schedules")}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-colors ${
                      oneOnOneSubTab === "schedules"
                        ? "bg-navy text-cream shadow-sm"
                        : "text-navy/75 hover:text-navy"
                    }`}
                  >
                    <Calendar className="w-3.5 h-3.5 text-gold" />
                    Student Schedules ({groupedStudentPlans.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setOneOnOneSubTab("pricing")}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-colors ${
                      oneOnOneSubTab === "pricing"
                        ? "bg-navy text-cream shadow-sm"
                        : "text-navy/75 hover:text-navy"
                    }`}
                  >
                    <Sliders className="w-3.5 h-3.5 text-gold" />
                    1-on-1 Pricing ({oneOnOneSubjects.length})
                  </button>
                </div>
              </div>

              {/* ---------- SUB-TAB A: 1-ON-1 SUBJECTS & PRICING (DROPDOWN PICKER) ---------- */}
              {oneOnOneSubTab === "pricing" && (
                <div className="space-y-5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-2xl bg-cream/70 border border-navy/10">
                    <p className="text-xs sm:text-sm text-ink/75">
                      Pick subjects from your{" "}
                      <strong>System Subject Bank</strong> and assign their
                      hourly 1-on-1 rate (₦). Only enabled subjects appear on
                      the student 1-on-1 setup wizard.
                    </p>

                    {subjects.length === 0 ? (
                      <button
                        type="button"
                        onClick={() => {
                          setActiveSection("subjects");
                          setSubjectModal({ ...EMPTY_SUBJECT_FORM });
                        }}
                        className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-navy text-cream text-xs font-bold shrink-0"
                      >
                        <Plus className="w-4 h-4 text-gold" /> Add to Subject
                        Bank First
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={availableForOneOnOneDropdown.length === 0}
                        onClick={openAssignOneOnOneModal}
                        className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-navy text-cream text-xs sm:text-sm font-bold hover:bg-navy-light disabled:opacity-45 shrink-0"
                      >
                        <Plus className="w-4 h-4 text-gold" />
                        {availableForOneOnOneDropdown.length === 0
                          ? "All Active Subjects Enabled"
                          : "Add Subject to 1-on-1"}
                      </button>
                    )}
                  </div>

                  {oneOnOneSubjects.length === 0 ? (
                    <div className="py-12 text-center bg-cream/40 rounded-2xl border border-navy/10 space-y-3">
                      <Sliders className="w-9 h-9 text-gold mx-auto" />
                      <p className="text-sm font-bold text-navy">
                        No subjects enabled for 1-on-1 Learning yet
                      </p>
                      <p className="text-xs text-ink/70 max-w-md mx-auto">
                        {subjects.length === 0
                          ? "First add your LMS subjects in the Subject Bank, then pick them here to set 1-on-1 hourly prices."
                          : "Click 'Add Subject to 1-on-1' above to pick a subject from your Subject Bank dropdown and set its hourly rate."}
                      </p>
                    </div>
                  ) : (
                    <div className="grid md:grid-cols-2 gap-4">
                      {oneOnOneSubjects.map((subj) => (
                        <div
                          key={subj.id}
                          className={`p-5 rounded-2xl border space-y-3 ${
                            subj.is_active
                              ? "bg-cream/50 border-navy/10"
                              : "bg-slate-50 border-slate-200 opacity-75"
                          }`}
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div>
                              <div className="flex flex-wrap items-center gap-2">
                                <h3 className="font-bold text-navy text-base">
                                  {subj.name}
                                </h3>
                                {!subj.is_active && (
                                  <span className="px-2 py-0.5 rounded-full bg-slate-200 text-slate-700 text-[10px] font-bold uppercase">
                                    Hidden in Bank
                                  </span>
                                )}
                              </div>
                              <p className="text-xs text-gold font-semibold mt-0.5">
                                {subj.category || "General"}
                              </p>
                            </div>

                            <div className="text-right shrink-0">
                              <p className="text-lg font-bold text-navy">
                                {formatNaira(subj.hourly_rate_ngn)}
                                <span className="text-xs font-normal text-ink/60">
                                  /hr
                                </span>
                              </p>
                              <p className="text-[11px] text-ink/65">
                                Monthly × {subj.weeks_per_month} wks
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center justify-end gap-2 pt-2 border-t border-navy/10">
                            <button
                              type="button"
                              onClick={() => openEditOneOnOneModal(subj)}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white border border-navy/15 text-navy text-xs font-bold hover:border-gold"
                            >
                              <Pencil className="w-3.5 h-3.5" /> Edit Rate
                            </button>
                            <button
                              type="button"
                              disabled={
                                togglingSubjectId === `1on1:${subj.id}`
                              }
                              onClick={() => handleRemoveFromOneOnOne(subj)}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-rose-200 text-rose-700 text-xs font-bold hover:bg-rose-50 disabled:opacity-50"
                            >
                              <X className="w-3.5 h-3.5" /> Remove from 1-on-1
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* ---------- SUB-TAB B: 1-ON-1 STUDENT SCHEDULES ---------- */}
              {oneOnOneSubTab === "schedules" && (
                <div className="space-y-6">
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    <p className="text-xs sm:text-sm text-ink/70">
                      Assign tutors to each student&apos;s subjects (tutors only
                      see students assigned to them) and click{" "}
                      <strong>Approve &amp; Send Invoice</strong>.
                    </p>

                    <div className="flex flex-col sm:flex-row gap-3 shrink-0">
                      <div className="relative">
                        <Search className="w-4 h-4 text-navy/40 absolute left-3.5 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          value={planSearch}
                          onChange={(e) => setPlanSearch(e.target.value)}
                          placeholder="Search student, class, subject..."
                          className="pl-10 pr-4 py-2 rounded-xl border border-navy/15 text-sm focus:outline-none focus:border-gold w-full sm:w-64"
                        />
                      </div>

                      <select
                        value={planStatusFilter}
                        onChange={(e) => setPlanStatusFilter(e.target.value)}
                        className="px-3.5 py-2 rounded-xl border border-navy/15 bg-white text-sm font-semibold text-navy focus:outline-none focus:border-gold"
                      >
                        <option value="all">All Statuses</option>
                        <option value="pending">Pending Review</option>
                        <option value="invoiced">Invoiced</option>
                        <option value="active">Active (Paid)</option>
                        <option value="paused">Paused</option>
                      </select>
                    </div>
                  </div>

                  {plansError ? (
                    <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-sm flex items-start gap-2.5">
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>{plansError}</span>
                    </div>
                  ) : loading ? (
                    <div className="py-10 text-center text-sm text-navy/60">
                      Loading student schedules...
                    </div>
                  ) : filteredStudentGroups.length === 0 ? (
                    <div className="py-10 text-center text-sm text-ink/70 bg-cream/50 rounded-2xl border border-navy/10">
                      {studyPlans.length === 0
                        ? "No students have submitted a 1-on-1 schedule yet."
                        : "No schedules match your current filter."}
                    </div>
                  ) : (
                    <div className="space-y-5">
                      {filteredStudentGroups.map((group) => (
                        <div
                          key={group.student_id}
                          className="p-5 sm:p-6 rounded-2xl bg-cream/60 border border-navy/10 space-y-4"
                        >
                          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-3 border-b border-navy/10">
                            <div>
                              <div className="flex flex-wrap items-center gap-2">
                                <h3 className="text-lg font-bold text-navy">
                                  {group.studentName}
                                </h3>
                                {group.levelBadge && (
                                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-gold/20 text-navy text-xs font-bold">
                                    <GraduationCap className="w-3.5 h-3.5 text-gold" />
                                    {group.levelBadge}
                                  </span>
                                )}
                                <span className="px-2.5 py-0.5 rounded-full bg-navy text-gold text-xs font-bold">
                                  {group.estMonthlyHours} hrs/mo •{" "}
                                  {formatNaira(group.estAmountNgn)}
                                </span>
                                {group.latestInvoice && (
                                  <span
                                    className={`px-2.5 py-0.5 rounded-full text-xs font-bold border capitalize ${
                                      INVOICE_STATUS_BADGES[
                                        group.latestInvoice.status
                                      ] || INVOICE_STATUS_BADGES.unpaid
                                    }`}
                                  >
                                    Invoice: {group.latestInvoice.status}
                                  </span>
                                )}
                              </div>
                              <p className="text-xs text-ink/70 mt-0.5">
                                {group.studentEmail}
                              </p>
                              {group.notes && (
                                <p className="text-xs text-navy/80 mt-2 bg-white px-3 py-1.5 rounded-lg border border-navy/10 inline-block">
                                  <strong>Goal / Notes:</strong> {group.notes}
                                </p>
                              )}
                            </div>

                            <div className="flex flex-wrap items-center gap-2 shrink-0">
                              {group.plans.length > 1 &&
                                assignableTutors.length > 0 && (
                                  <select
                                    disabled={
                                      updatingPlanKey ===
                                      `groupTutor:${group.student_id}`
                                    }
                                    defaultValue=""
                                    onChange={(e) => {
                                      if (e.target.value) {
                                        handleAssignAllSubjectsToTutor(
                                          group,
                                          e.target.value
                                        );
                                        e.target.value = "";
                                      }
                                    }}
                                    className="px-3 py-2 rounded-xl border border-navy/15 bg-white text-xs font-bold text-navy focus:outline-none focus:border-gold"
                                  >
                                    <option value="">
                                      Assign all to tutor...
                                    </option>
                                    {assignableTutors.map((t) => (
                                      <option key={t.id} value={t.id}>
                                        {t.full_name || t.email}
                                      </option>
                                    ))}
                                  </select>
                                )}

                              {group.latestInvoice?.status === "paid" && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setActiveReceipt(group.latestInvoice)
                                  }
                                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-emerald-300 bg-emerald-50 text-emerald-800 text-xs font-bold hover:bg-emerald-100"
                                >
                                  <Receipt className="w-4 h-4" /> Receipt
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => openInvoiceModal(group)}
                                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-navy text-cream text-xs font-bold hover:bg-navy-light transition-colors"
                              >
                                <Send className="w-4 h-4 text-gold" />
                                {group.latestInvoice?.status === "unpaid"
                                  ? "Update & Resend Invoice"
                                  : "Approve & Send Invoice"}
                              </button>
                            </div>
                          </div>

                          <div className="grid md:grid-cols-2 gap-4">
                            {group.plans.map((plan) => (
                              <div
                                key={plan.id}
                                className="p-4 rounded-2xl bg-white border border-navy/10 space-y-3"
                              >
                                <div className="flex items-start justify-between gap-2">
                                  <div>
                                    <p className="font-bold text-navy">
                                      {plan.subject_name}
                                    </p>
                                    <p className="text-xs text-ink/70">
                                      {plan.contacts_count}{" "}
                                      {plan.contacts_count === 1
                                        ? "session"
                                        : "sessions"}{" "}
                                      /{" "}
                                      {plan.frequency_type === "weekly"
                                        ? "week"
                                        : "month"}{" "}
                                      •{" "}
                                      {formatDurationLabel(
                                        plan._pricing.durationMins
                                      )}{" "}
                                      •{" "}
                                      <strong className="text-navy">
                                        {formatNaira(plan._pricing.subtotal)}/mo
                                      </strong>
                                    </p>
                                  </div>

                                  <div className="flex items-center gap-1.5">
                                    <span
                                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold border capitalize ${
                                        PLAN_STATUS_BADGES[plan.status] ||
                                        PLAN_STATUS_BADGES.pending
                                      }`}
                                    >
                                      {plan.status}
                                    </span>
                                    <select
                                      disabled={updatingPlanKey === plan.id}
                                      value={plan.status}
                                      onChange={(e) =>
                                        handlePlanStatusChange(
                                          plan,
                                          e.target.value,
                                          group.studentName
                                        )
                                      }
                                      className="px-2 py-1 rounded-lg border border-navy/15 bg-white text-[11px] font-bold text-navy focus:outline-none focus:border-gold disabled:opacity-50"
                                    >
                                      <option value="pending">Pending</option>
                                      <option value="invoiced">Invoiced</option>
                                      <option value="active">Active</option>
                                      <option value="paused">Pause</option>
                                    </select>
                                  </div>
                                </div>

                                <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-cream/60 border border-navy/10">
                                  <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-navy/75">
                                    <UserCheck className="w-3.5 h-3.5 text-gold" />
                                    Tutor:
                                  </span>
                                  <select
                                    disabled={
                                      updatingPlanKey === `tutor:${plan.id}`
                                    }
                                    value={plan.assigned_tutor_id || ""}
                                    onChange={(e) =>
                                      handleAssignTutor(
                                        plan,
                                        e.target.value,
                                        group.studentName
                                      )
                                    }
                                    className="px-2.5 py-1 rounded-lg border border-navy/15 bg-white text-xs font-semibold text-navy focus:outline-none focus:border-gold disabled:opacity-50 max-w-[190px]"
                                  >
                                    <option value="">Unassigned</option>
                                    {assignableTutors.map((t) => (
                                      <option key={t.id} value={t.id}>
                                        {t.full_name || t.email}
                                      </option>
                                    ))}
                                  </select>
                                </div>

                                <div className="space-y-1.5">
                                  {(plan.course_appointments || []).map(
                                    (appt, idx) => (
                                      <div
                                        key={appt.id}
                                        className="flex items-center justify-between text-xs px-3 py-1.5 rounded-lg bg-cream/70 border border-navy/10"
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
                                    )
                                  )}
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </section>
          )}

          {/* ================= 5. INVOICES & RECEIPTS SECTION ================= */}
          {activeSection === "invoices" && (
            <section className="bg-white rounded-3xl border border-navy/10 p-6 sm:p-8 shadow-sm space-y-6">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div>
                  <span className="text-xs uppercase tracking-widest text-gold font-bold">
                    Billing &amp; Revenue
                  </span>
                  <h2 className="text-2xl font-bold text-navy mt-0.5">
                    Issued Invoices &amp; Official Receipts
                  </h2>
                  <p className="text-xs sm:text-sm text-ink/70 mt-0.5">
                    Track Paystack payments across 1-on-1, Exam Programs, and
                    General Classes.
                  </p>
                </div>

                <div className="flex flex-col sm:flex-row gap-3">
                  <div className="relative">
                    <Search className="w-4 h-4 text-navy/40 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={invoiceSearch}
                      onChange={(e) => setInvoiceSearch(e.target.value)}
                      placeholder="Search invoice, student, class..."
                      className="pl-10 pr-4 py-2 rounded-xl border border-navy/15 text-sm focus:outline-none focus:border-gold w-full sm:w-64"
                    />
                  </div>
                  <select
                    value={invoiceStatusFilter}
                    onChange={(e) => setInvoiceStatusFilter(e.target.value)}
                    className="px-3.5 py-2 rounded-xl border border-navy/15 bg-white text-sm font-semibold text-navy focus:outline-none focus:border-gold"
                  >
                    <option value="all">All Invoices</option>
                    <option value="unpaid">Unpaid</option>
                    <option value="paid">Paid</option>
                    <option value="cancelled">Cancelled</option>
                  </select>
                </div>
              </div>

              {billingError && (
                <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-sm flex items-start gap-2.5">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{billingError}</span>
                </div>
              )}

              <form
                onSubmit={handleSaveDefaultNote}
                className="p-4 rounded-2xl bg-cream/70 border border-navy/10 flex flex-col sm:flex-row gap-3 items-stretch sm:items-end"
              >
                <div className="flex-1">
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-navy/70 mb-1">
                    Default Note Printed on New 1-on-1 Invoices
                  </label>
                  <input
                    type="text"
                    value={billingSettings.default_note}
                    onChange={(e) =>
                      setBillingSettings((prev) => ({
                        ...prev,
                        default_note: e.target.value,
                      }))
                    }
                    className="w-full px-3.5 py-2 rounded-xl border border-navy/15 bg-white text-sm text-navy focus:outline-none focus:border-gold"
                  />
                </div>
                <button
                  type="submit"
                  disabled={savingNote}
                  className="px-4 py-2 rounded-xl bg-navy text-cream text-xs font-bold hover:bg-navy-light disabled:opacity-50 shrink-0"
                >
                  {savingNote ? "Saving..." : "Save Note"}
                </button>
              </form>

              {filteredInvoices.length === 0 ? (
                <div className="py-10 text-center text-sm text-ink/70 bg-cream/50 rounded-2xl border border-navy/10">
                  {invoices.length === 0
                    ? "No invoices issued yet."
                    : "No invoices match your filter."}
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr className="border-b border-navy/10 text-xs uppercase tracking-wider text-navy/60">
                        <th className="py-3 pr-4">Invoice / Track</th>
                        <th className="py-3 pr-4">Student</th>
                        <th className="py-3 pr-4">Amount</th>
                        <th className="py-3 pr-4">Status</th>
                        <th className="py-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-navy/5">
                      {filteredInvoices.map((inv) => {
                        const track =
                          TRACK_BADGES[inv.enrollment_type] ||
                          TRACK_BADGES.one_on_one;
                        const isGroupInv =
                          inv.enrollment_type &&
                          inv.enrollment_type !== "one_on_one";

                        return (
                          <tr key={inv.id} className="hover:bg-cream/40">
                            <td className="py-3.5 pr-4">
                              <div className="flex items-center gap-1.5">
                                <p className="font-bold text-navy font-mono text-xs">
                                  {inv.invoice_number}
                                </p>
                                <span
                                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${track.cls}`}
                                >
                                  {track.label}
                                </span>
                              </div>
                              {inv.class_title && (
                                <p className="text-xs font-semibold text-navy/80 mt-0.5">
                                  {inv.class_title}
                                </p>
                              )}
                              {inv.receipt_number && (
                                <p className="text-[11px] font-mono text-emerald-700 font-semibold">
                                  {inv.receipt_number}
                                </p>
                              )}
                              <p className="text-[11px] text-ink/60">
                                {new Date(inv.created_at).toLocaleDateString()}
                              </p>
                            </td>

                            <td className="py-3.5 pr-4">
                              <p className="font-bold text-navy">
                                {inv.student_name || "Student"}
                              </p>
                              <p className="text-xs text-ink/65">
                                {inv.student_email || "—"}
                              </p>
                            </td>

                            <td className="py-3.5 pr-4">
                              <p className="font-bold text-navy">
                                {formatNaira(inv.amount_ngn)}
                              </p>
                              <p className="text-xs text-ink/65">
                                {isGroupInv
                                  ? inv.items?.[0]?.billing_cycle_label ||
                                    "Fixed Package"
                                  : `${inv.total_hours} hrs/mo`}
                              </p>
                            </td>

                            <td className="py-3.5 pr-4">
                              <span
                                className={`inline-block px-2.5 py-1 rounded-full text-xs font-bold border capitalize ${
                                  INVOICE_STATUS_BADGES[inv.status] ||
                                  INVOICE_STATUS_BADGES.unpaid
                                }`}
                              >
                                {inv.status}
                              </span>
                              {inv.payment_channel && inv.status === "paid" && (
                                <p className="text-[11px] text-ink/60 mt-0.5">
                                  via {inv.payment_channel}
                                </p>
                              )}
                            </td>

                            <td className="py-3.5 text-right">
                              <div className="inline-flex flex-wrap items-center justify-end gap-2">
                                {inv.status === "paid" && (
                                  <button
                                    type="button"
                                    onClick={() => setActiveReceipt(inv)}
                                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-navy text-cream text-xs font-bold hover:bg-navy-light"
                                  >
                                    <Receipt className="w-3.5 h-3.5 text-gold" />{" "}
                                    Receipt
                                  </button>
                                )}

                                {inv.status === "unpaid" && (
                                  <>
                                    <button
                                      type="button"
                                      disabled={updatingInvoiceId === inv.id}
                                      onClick={() => handleManualMarkPaid(inv)}
                                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-700 text-white text-xs font-bold hover:bg-emerald-800 disabled:opacity-50"
                                    >
                                      <CheckCircle2 className="w-3.5 h-3.5" />{" "}
                                      Mark Paid
                                    </button>
                                    <button
                                      type="button"
                                      disabled={updatingInvoiceId === inv.id}
                                      onClick={() =>
                                        handleResendInvoiceEmail(inv)
                                      }
                                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-navy/15 text-navy text-xs font-bold hover:border-gold disabled:opacity-50"
                                      title="Resend invoice email"
                                    >
                                      <Send className="w-3.5 h-3.5" /> Email
                                    </button>
                                    <button
                                      type="button"
                                      disabled={updatingInvoiceId === inv.id}
                                      onClick={() => handleCancelInvoice(inv)}
                                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-rose-200 text-rose-700 text-xs font-bold hover:bg-rose-50 disabled:opacity-50"
                                      title="Cancel invoice"
                                    >
                                      <Ban className="w-3.5 h-3.5" />
                                    </button>
                                  </>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          )}

          {/* ================= 6. CONTACT LEADS SECTION ================= */}
          {activeSection === "leads" && <LeadsManager />}

          {/* ================= 7. USERS & ROLES SECTION ================= */}
          {activeSection === "users" && (
            <section className="bg-white rounded-3xl border border-navy/10 p-6 sm:p-8 shadow-sm space-y-6">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div>
                  <span className="text-xs uppercase tracking-widest text-gold font-bold">
                    Access Control
                  </span>
                  <h2 className="text-2xl font-bold text-navy mt-0.5">
                    Users &amp; Role Management
                  </h2>
                  <p className="text-xs sm:text-sm text-ink/70 mt-0.5">
                    Promote verified instructors to Tutor or Admin, or inspect
                    student profiles.
                  </p>
                </div>

                <div className="flex flex-col sm:flex-row gap-3">
                  <div className="relative">
                    <Search className="w-4 h-4 text-navy/40 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={userSearch}
                      onChange={(e) => setUserSearch(e.target.value)}
                      placeholder="Search name, email, class..."
                      className="pl-10 pr-4 py-2 rounded-xl border border-navy/15 text-sm focus:outline-none focus:border-gold w-full sm:w-64"
                    />
                  </div>

                  <select
                    value={roleFilter}
                    onChange={(e) => setRoleFilter(e.target.value)}
                    className="px-3.5 py-2 rounded-xl border border-navy/15 bg-white text-sm font-semibold text-navy focus:outline-none focus:border-gold"
                  >
                    <option value="all">All Roles</option>
                    <option value="student">Students</option>
                    <option value="tutor">Tutors</option>
                    <option value="admin">Admins</option>
                    <option value="super_admin">Super Admins</option>
                  </select>
                </div>
              </div>

              {loading ? (
                <div className="py-10 text-center text-sm text-navy/60">
                  Loading user accounts...
                </div>
              ) : filteredUsers.length === 0 ? (
                <div className="py-10 text-center text-sm text-ink/70 bg-cream/50 rounded-2xl border border-navy/10">
                  No accounts match your search filter.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr className="border-b border-navy/10 text-xs uppercase tracking-wider text-navy/60">
                        <th className="py-3 pr-4">User</th>
                        <th className="py-3 pr-4">Class / Level</th>
                        <th className="py-3 pr-4">Role</th>
                        <th className="py-3 pr-4">Joined</th>
                        <th className="py-3 text-right">Change Role</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-navy/5">
                      {filteredUsers.map((account) => {
                        const isSelf = account.id === user?.id;
                        const roleKey = account.role || "student";
                        const levelText = formatStudentLevel(
                          account.class_level,
                          account.exam_focus,
                          account.curriculum_track
                        );
                        return (
                          <tr key={account.id} className="hover:bg-cream/40">
                            <td className="py-3.5 pr-4">
                              <p className="font-bold text-navy">
                                {account.full_name || "Unnamed User"}
                                {isSelf && (
                                  <span className="ml-2 text-[11px] font-semibold text-gold">
                                    (You)
                                  </span>
                                )}
                              </p>
                              <p className="text-xs text-ink/65">
                                {account.email ||
                                  `ID: ${account.id.slice(0, 8)}...`}
                              </p>
                            </td>

                            <td className="py-3.5 pr-4 text-xs text-navy/80">
                              {levelText || "—"}
                            </td>

                            <td className="py-3.5 pr-4">
                              <span
                                className={`inline-block px-2.5 py-1 rounded-full text-xs font-bold border capitalize ${
                                  ROLE_BADGES[roleKey] || ROLE_BADGES.student
                                }`}
                              >
                                {roleKey.replace("_", " ")}
                              </span>
                            </td>

                            <td className="py-3.5 pr-4 text-xs text-ink/65">
                              {account.created_at
                                ? new Date(
                                    account.created_at
                                  ).toLocaleDateString()
                                : "—"}
                            </td>

                            <td className="py-3.5 text-right">
                              <select
                                disabled={isSelf || updatingId === account.id}
                                value={roleKey}
                                onChange={(e) =>
                                  handleRoleChange(account, e.target.value)
                                }
                                className="px-3 py-1.5 rounded-lg border border-navy/15 bg-white text-xs font-bold text-navy focus:outline-none focus:border-gold disabled:opacity-45"
                              >
                                <option value="student">Student</option>
                                <option value="tutor">Tutor</option>
                                <option value="admin">Admin</option>
                                {isSuperAdmin && (
                                  <option value="super_admin">
                                    Super Admin
                                  </option>
                                )}
                              </select>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          )}
        </main>
      </div>

      {/* ================= MODALS ================= */}

      {/* Create / Edit General Subject Bank Modal (No Pricing Clutter) */}
      {subjectModal && (
        <div
          className="fixed inset-0 z-50 bg-navy/60 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => !savingSubject && setSubjectModal(null)}
        >
          <form
            onSubmit={handleSaveSubject}
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-3xl max-w-lg w-full p-6 sm:p-7 shadow-2xl border border-navy/10 space-y-5"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="text-xs uppercase tracking-widest text-gold font-bold">
                  System Subject Bank
                </span>
                <h3 className="text-xl font-bold text-navy mt-1">
                  {subjectModal.id ? "Edit Subject" : "Add Subject to LMS"}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSubjectModal(null)}
                className="text-navy/50 hover:text-navy"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-navy/70 mb-1">
                  Subject Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Mathematics, English Language, Physics, SAT Math"
                  value={subjectModal.name}
                  onChange={(e) =>
                    setSubjectModal((prev) => ({
                      ...prev,
                      name: e.target.value,
                    }))
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl border border-navy/15 text-sm font-semibold text-navy focus:outline-none focus:border-gold"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-navy/70 mb-1">
                  Category
                </label>
                <select
                  value={subjectModal.category}
                  onChange={(e) =>
                    setSubjectModal((prev) => ({
                      ...prev,
                      category: e.target.value,
                    }))
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl border border-navy/15 bg-white text-sm text-navy focus:outline-none focus:border-gold"
                >
                  {SUBJECT_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-navy/70 mb-1">
                  Short Description (Optional)
                </label>
                <textarea
                  rows={2}
                  placeholder="e.g. Covers JSS1–SS3, WAEC, JAMB & IGCSE syllabus."
                  value={subjectModal.description}
                  onChange={(e) =>
                    setSubjectModal((prev) => ({
                      ...prev,
                      description: e.target.value,
                    }))
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl border border-navy/15 text-sm text-navy focus:outline-none focus:border-gold"
                />
              </div>

              <label className="flex items-center gap-2.5 text-sm font-semibold text-navy cursor-pointer">
                <input
                  type="checkbox"
                  checked={subjectModal.is_active}
                  onChange={(e) =>
                    setSubjectModal((prev) => ({
                      ...prev,
                      is_active: e.target.checked,
                    }))
                  }
                  className="w-4 h-4 accent-navy rounded"
                />
                Active in LMS dropdowns
              </label>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                disabled={savingSubject}
                onClick={() => setSubjectModal(null)}
                className="px-4 py-2.5 rounded-xl border border-navy/15 text-navy text-xs font-bold hover:border-gold"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingSubject}
                className="px-5 py-2.5 rounded-xl bg-navy text-cream text-xs sm:text-sm font-bold hover:bg-navy-light disabled:opacity-50"
              >
                {savingSubject
                  ? "Saving..."
                  : subjectModal.id
                  ? "Save Changes"
                  : "Add Subject"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Assign / Edit 1-on-1 Subject Pricing Modal (Picks from Subject Bank Dropdown) */}
      {oneOnOneModal && (
        <div
          className="fixed inset-0 z-50 bg-navy/60 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => !savingOneOnOne && setOneOnOneModal(null)}
        >
          <form
            onSubmit={handleSaveOneOnOneSubject}
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-3xl max-w-lg w-full p-6 sm:p-7 shadow-2xl border border-navy/10 space-y-5"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="text-xs uppercase tracking-widest text-gold font-bold">
                  1-on-1 Tutoring Rate
                </span>
                <h3 className="text-xl font-bold text-navy mt-1">
                  {oneOnOneModal.isEdit
                    ? `Edit Rate: ${oneOnOneModal.subjectName}`
                    : "Pick Subject for 1-on-1 Learning"}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setOneOnOneModal(null)}
                className="text-navy/50 hover:text-navy"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4">
              {!oneOnOneModal.isEdit && (
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-navy/70 mb-1">
                    Select Subject from Subject Bank *
                  </label>
                  <select
                    required
                    value={oneOnOneModal.subjectId}
                    onChange={(e) => {
                      const chosen = subjectsById[e.target.value];
                      setOneOnOneModal((prev) => ({
                        ...prev,
                        subjectId: e.target.value,
                        subjectName: chosen?.name || "",
                      }));
                    }}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-navy/15 bg-white text-sm font-semibold text-navy focus:outline-none focus:border-gold"
                  >
                    <option value="">Choose a subject...</option>
                    {availableForOneOnOneDropdown.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} ({s.category || "General"})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-navy/70 mb-1">
                    Hourly Rate (₦ NGN / Hr) *
                  </label>
                  <input
                    type="number"
                    min={0}
                    step={100}
                    required
                    value={oneOnOneModal.hourly_rate_ngn}
                    onChange={(e) =>
                      setOneOnOneModal((prev) => ({
                        ...prev,
                        hourly_rate_ngn: e.target.value,
                      }))
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl border border-navy/15 text-base font-bold text-navy focus:outline-none focus:border-gold"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-navy/70 mb-1">
                    Monthly Billing Cycle
                  </label>
                  <select
                    value={oneOnOneModal.weeks_per_month}
                    onChange={(e) =>
                      setOneOnOneModal((prev) => ({
                        ...prev,
                        weeks_per_month: Number(e.target.value),
                      }))
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl border border-navy/15 bg-white text-sm font-bold text-navy focus:outline-none focus:border-gold"
                  >
                    {[1, 2, 3, 4, 5].map((w) => (
                      <option key={w} value={w}>
                        × {w} {w === 1 ? "week" : "weeks"} / month
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="p-3.5 rounded-2xl bg-cream border border-navy/10 text-xs text-ink/75">
                Preview: <strong>2 sessions/week (1 hr each)</strong> ={" "}
                <strong>
                  {2 * (Number(oneOnOneModal.weeks_per_month) || 4)} hrs/month
                </strong>{" "}
                ={" "}
                <strong className="text-navy">
                  {formatNaira(
                    2 *
                      (Number(oneOnOneModal.weeks_per_month) || 4) *
                      (Number(oneOnOneModal.hourly_rate_ngn) || 0)
                  )}
                  /month
                </strong>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                disabled={savingOneOnOne}
                onClick={() => setOneOnOneModal(null)}
                className="px-4 py-2.5 rounded-xl border border-navy/15 text-navy text-xs font-bold hover:border-gold"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingOneOnOne || !oneOnOneModal.subjectId}
                className="px-5 py-2.5 rounded-xl bg-navy text-cream text-xs sm:text-sm font-bold hover:bg-navy-light disabled:opacity-50"
              >
                {savingOneOnOne
                  ? "Saving..."
                  : oneOnOneModal.isEdit
                  ? "Save Rate"
                  : "Enable for 1-on-1"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Official Receipt Popup Modal */}
      <ReceiptModal
        receipt={activeReceipt}
        onClose={() => setActiveReceipt(null)}
      />

      {/* Approve & Send Invoice Modal (1-on-1 Per-Subject Auto-Calculated) */}
      {invoiceDraft && (
        <div
          className="fixed inset-0 z-50 bg-navy/60 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => !sendingInvoice && setInvoiceDraft(null)}
        >
          <form
            onSubmit={handleApproveAndSendInvoice}
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-3xl max-w-lg w-full max-h-[90vh] overflow-y-auto p-6 sm:p-7 shadow-2xl border border-navy/10 space-y-5"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="text-xs uppercase tracking-widest text-gold font-bold">
                  Approve 1-on-1 Schedule &amp; Bill Student
                </span>
                <h3 className="text-xl font-bold text-navy mt-1">
                  Invoice for {invoiceDraft.studentName}
                </h3>
                <p className="text-xs text-ink/70">
                  {invoiceDraft.studentEmail}
                  {invoiceDraft.levelBadge
                    ? ` • ${invoiceDraft.levelBadge}`
                    : ""}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setInvoiceDraft(null)}
                className="text-navy/50 hover:text-navy"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 rounded-2xl bg-cream border border-navy/10 space-y-2.5">
              {invoiceDraft.items.map((item, idx) => (
                <div
                  key={idx}
                  className="flex items-center justify-between text-xs border-b border-navy/10 last:border-0 pb-2 last:pb-0 gap-2"
                >
                  <div>
                    <p className="font-bold text-navy">{item.subject_name}</p>
                    <p className="text-ink/70">
                      {item.monthly_hours} hrs/mo (
                      {formatDurationLabel(item.duration_minutes)}/session) ×{" "}
                      {formatNaira(item.hourly_rate_ngn)}/hr
                    </p>
                  </div>
                  <span className="font-bold text-navy shrink-0">
                    {formatNaira(item.subtotal_ngn)}
                  </span>
                </div>
              ))}
              <div className="flex items-center justify-between pt-2 border-t border-navy/15 text-xs font-bold text-navy">
                <span>
                  Auto-Calculated Total ({invoiceDraft.totalHours} hrs/mo)
                </span>
                <span className="text-gold text-sm">
                  {formatNaira(invoiceDraft.autoAmount)}
                </span>
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-navy/70 mb-1">
                  Final Invoice Total (₦)
                </label>
                <input
                  type="number"
                  min={0}
                  step={100}
                  required
                  value={invoiceDraft.amountNgn}
                  onChange={(e) =>
                    setInvoiceDraft((prev) => ({
                      ...prev,
                      amountNgn: e.target.value,
                    }))
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl border border-navy/15 text-sm font-bold text-navy focus:outline-none focus:border-gold"
                />
                <p className="text-[11px] text-ink/60 mt-1">
                  Override only if giving a discount.
                </p>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-navy/70 mb-1">
                  Payment Due Date
                </label>
                <input
                  type="date"
                  value={invoiceDraft.dueDate}
                  onChange={(e) =>
                    setInvoiceDraft((prev) => ({
                      ...prev,
                      dueDate: e.target.value,
                    }))
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl border border-navy/15 text-sm text-navy focus:outline-none focus:border-gold"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-navy/70 mb-1">
                Note on Invoice (Optional)
              </label>
              <textarea
                rows={2}
                value={invoiceDraft.adminNote}
                onChange={(e) =>
                  setInvoiceDraft((prev) => ({
                    ...prev,
                    adminNote: e.target.value,
                  }))
                }
                className="w-full px-3.5 py-2.5 rounded-xl border border-navy/15 text-sm text-navy focus:outline-none focus:border-gold"
              />
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                disabled={sendingInvoice}
                onClick={() => setInvoiceDraft(null)}
                className="px-4 py-2.5 rounded-xl border border-navy/15 text-navy text-xs font-bold hover:border-gold"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={sendingInvoice}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-navy text-cream text-xs sm:text-sm font-bold hover:bg-navy-light transition-colors disabled:opacity-50"
              >
                <Send className="w-4 h-4 text-gold" />
                {sendingInvoice
                  ? "Sending Invoice..."
                  : `Approve & Push Invoice (${formatNaira(invoiceDraft.amountNgn)})`}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}