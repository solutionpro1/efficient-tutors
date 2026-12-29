import { useCallback, useEffect, useMemo, useState } from "react";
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
  Bell,
  ClipboardList,
  Download,
  Activity,
} from "lucide-react";
import { useAuth } from "../../lib/AuthContext";
import { useToast } from "../../lib/ToastContext";
import { supabase } from "../../lib/supabase";
import { SITE } from "../../data/siteContent";
import LeadsManager from "../../components/LeadsManager";
import ReceiptModal from "../../components/ReceiptModal";
import GroupClassesManager from "../../components/GroupClassesManager";
import Student360Drawer from "../../components/Student360Drawer";
import UserAvatar from "../../components/UserAvatar";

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

function formatHoursDecimal(totalMinutes = 0) {
  const hrs = Number(totalMinutes || 0) / 60;
  return Number(hrs.toFixed(2));
}

function formatTimeAgo(isoStr = "") {
  if (!isoStr) return "";
  const date = new Date(isoStr);
  if (Number.isNaN(date.getTime())) return "";
  const diffMins = Math.floor((Date.now() - date.getTime()) / 60000);
  if (diffMins < 1) return "Just now";
  if (diffMins < 60) return `${diffMins}m ago`;
  const diffHrs = Math.floor(diffMins / 60);
  if (diffHrs < 24) return `${diffHrs}h ago`;
  const diffDays = Math.floor(diffHrs / 24);
  if (diffDays === 1) return "Yesterday";
  if (diffDays < 7) return `${diffDays}d ago`;
  return date.toLocaleDateString([], { month: "short", day: "numeric" });
}

function csvEscape(val = "") {
  const str = String(val ?? "");
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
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

export default function SuperAdmin() {
  const { user, profile, loading: authLoading } = useAuth();
  const { toast, confirm } = useToast();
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
  const [recentLeads, setRecentLeads] = useState([]);
  const [endedSessions, setEndedSessions] = useState([]);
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
  const [logsError, setLogsError] = useState("");

  const [loading, setLoading] = useState(true);
  const [subjectSearch, setSubjectSearch] = useState("");
  const [subjectCategoryFilter, setSubjectCategoryFilter] = useState("All");
  const [planSearch, setPlanSearch] = useState("");
  const [planStatusFilter, setPlanStatusFilter] = useState("all");
  const [invoiceSearch, setInvoiceSearch] = useState("");
  const [invoiceStatusFilter, setInvoiceStatusFilter] = useState("all");
  const [userSearch, setUserSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");

  // Teaching Logs & Payouts filters
  const [logSearch, setLogSearch] = useState("");
  const [logTutorFilter, setLogTutorFilter] = useState("all");
  const [logTrackFilter, setLogTrackFilter] = useState("all");
  const [logDatePreset, setLogDatePreset] = useState("all"); // all | this_month | last_30 | custom
  const [logFromDate, setLogFromDate] = useState("");
  const [logToDate, setLogToDate] = useState("");

  const [updatingId, setUpdatingId] = useState(null);
  const [deletingUserId, setDeletingUserId] = useState(null);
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

  // Student 360° Slide-Over Drawer
  const [selectedStudentId, setSelectedStudentId] = useState(null);

  const handleChildFeedback = useCallback(
    (fb) => {
      if (!fb?.text) return;
      if (fb.type === "error") {
        toast.error(fb.text, fb.title || "Action Failed");
      } else if (fb.type === "warning") {
        toast.warning(fb.text, fb.title || "Heads Up");
      } else if (fb.type === "info") {
        toast.info(fb.text, fb.title || "Notice");
      } else {
        toast.success(fb.text, fb.title || "Confirmed");
      }
    },
    [toast]
  );

  async function loadAdminData() {
    setLoading(true);
    setSubjectsError("");
    setClassesError("");
    setPlansError("");
    setBillingError("");
    setLogsError("");

    try {
      const [
        { data: profileRows, error: profilesErr },
        { count: leadsCount },
        { data: leadRows },
        { data: subjectRows, error: subjectQueryErr },
        { data: classRows, error: classQueryErr },
        { data: classTutorRows, error: classTutorErr },
        { data: groupEnrollRows, error: groupEnrollErr },
        { data: planRows, error: planQueryErr },
        { data: settingsRow, error: settingsErr },
        { data: invoiceRows, error: invQueryErr },
        { data: logRows, error: logQueryErr },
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
          .from("inquiries")
          .select("*")
          .order("created_at", { ascending: false })
          .limit(8),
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
        supabase
          .from("live_sessions")
          .select("*")
          .eq("status", "ended")
          .order("ended_at", { ascending: false })
          .limit(300),
      ]);

      if (profilesErr) throw profilesErr;

      setUsers(profileRows || []);
      setNewLeadsCount(leadsCount || 0);
      setRecentLeads(Array.isArray(leadRows) ? leadRows : []);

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

      if (logQueryErr) {
        setLogsError(
          logQueryErr.message ||
            "Could not load completed live session logs. Confirm Phase 2 SQL was run."
        );
        setEndedSessions([]);
      } else {
        setEndedSessions(logRows || []);
      }
    } catch (err) {
      toast.error(
        err.message || "Could not load admin data from Supabase.",
        "Load Failed"
      );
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

  const groupClassesById = useMemo(() => {
    const map = {};
    groupClasses.forEach((c) => {
      map[c.id] = c;
    });
    return map;
  }, [groupClasses]);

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

  // Student 360° drawer datasets
  const selectedStudent = useMemo(() => {
    if (!selectedStudentId) return null;
    return profilesById[selectedStudentId] || null;
  }, [selectedStudentId, profilesById]);

  const selectedStudentPlans = useMemo(() => {
    if (!selectedStudentId) return [];
    return studyPlans.filter((p) => p.student_id === selectedStudentId);
  }, [selectedStudentId, studyPlans]);

  const selectedStudentEnrollments = useMemo(() => {
    if (!selectedStudentId) return [];
    return groupEnrollments.filter((e) => e.student_id === selectedStudentId);
  }, [selectedStudentId, groupEnrollments]);

  const selectedStudentInvoices = useMemo(() => {
    if (!selectedStudentId) return [];
    return invoices.filter((i) => i.student_id === selectedStudentId);
  }, [selectedStudentId, invoices]);

  function openStudent360(studentId) {
    if (!studentId || !profilesById[studentId]) {
      toast.info(
        "Full profile record was not found for this account.",
        "Profile Unavailable"
      );
      return;
    }
    setSelectedStudentId(studentId);
  }

  function handleStudentProfileUpdated(studentId, patch) {
    setUsers((prev) =>
      prev.map((u) => (u.id === studentId ? { ...u, ...patch } : u))
    );
  }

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

  // Unified Admin Activity & Notification Feed
  const activityFeed = useMemo(() => {
    const events = [];

    invoices.slice(0, 12).forEach((inv) => {
      if (inv.status === "paid") {
        events.push({
          id: `paid-${inv.id}`,
          kind: "payment",
          title: `Payment received: ${formatNaira(inv.amount_ngn)}`,
          detail: `${inv.student_name || "Student"} • ${
            inv.class_title || inv.receipt_number || inv.invoice_number
          }`,
          timestamp: inv.paid_at || inv.updated_at || inv.created_at,
          badge: "Paid",
          badgeCls: "bg-emerald-50 text-emerald-800 border-emerald-200",
          icon: Banknote,
          iconCls: "bg-emerald-100 text-emerald-700",
          onClick: () => setActiveReceipt(inv),
          actionLabel: "Receipt",
        });
      }
    });

    groupEnrollments.slice(0, 10).forEach((enr) => {
      const cls = groupClassesById[enr.class_id];
      events.push({
        id: `enroll-${enr.id}`,
        kind: "enrollment",
        title: `${enr.student_name || "Student"} enrolled in ${
          cls?.title || "Group Class"
        }`,
        detail: `${
          enr.status === "active" ? "Active enrollment" : "Awaiting checkout"
        }${
          (enr.selected_subjects || []).length > 0
            ? ` • ${enr.selected_subjects.join(", ")}`
            : ""
        }`,
        timestamp: enr.enrolled_at || enr.created_at,
        badge: enr.status === "active" ? "Enrolled" : "Unpaid",
        badgeCls:
          enr.status === "active"
            ? "bg-sky-50 text-sky-900 border-sky-200"
            : "bg-amber-50 text-amber-900 border-amber-200",
        icon: Layers,
        iconCls: "bg-sky-100 text-sky-800",
        onClick: () => openStudent360(enr.student_id),
        actionLabel: "360°",
      });
    });

    groupedStudentPlans
      .filter((g) => g.hasPending)
      .slice(0, 8)
      .forEach((g) => {
        const latestPlan = g.plans[0];
        events.push({
          id: `req-${g.student_id}`,
          kind: "request",
          title: `1-on-1 request from ${g.studentName}`,
          detail: `${g.plans.length} ${
            g.plans.length === 1 ? "subject" : "subjects"
          } • Est. ${formatNaira(g.estAmountNgn)}/mo`,
          timestamp: latestPlan?.updated_at || latestPlan?.created_at,
          badge: "Action Needed",
          badgeCls: "bg-amber-50 text-amber-900 border-amber-200",
          icon: Calendar,
          iconCls: "bg-amber-100 text-amber-800",
          onClick: () => {
            setActiveSection("schedules");
            setOneOnOneSubTab("schedules");
          },
          actionLabel: "Review",
        });
      });

    recentLeads.slice(0, 6).forEach((lead) => {
      const leadName = lead.full_name || lead.name || lead.email || "Visitor";
      const leadSubject =
        lead.subject || lead.inquiry_type || lead.topic || "Contact inquiry";
      events.push({
        id: `lead-${lead.id}`,
        kind: "lead",
        title: `New lead: ${leadName}`,
        detail: `${leadSubject}${lead.email ? ` • ${lead.email}` : ""}`,
        timestamp: lead.created_at,
        badge: lead.status === "new" ? "New Lead" : "Lead",
        badgeCls:
          lead.status === "new"
            ? "bg-gold/25 text-navy border-gold/40"
            : "bg-slate-100 text-slate-600 border-slate-200",
        icon: Inbox,
        iconCls: "bg-gold/20 text-navy",
        onClick: () => setActiveSection("leads"),
        actionLabel: "Open",
      });
    });

    endedSessions.slice(0, 6).forEach((sess) => {
      const attendees = Array.isArray(sess.attendees) ? sess.attendees : [];
      const presentCount = attendees.filter((a) => a.present).length;
      const mins =
        Number(sess.actual_duration_minutes) ||
        Number(sess.duration_minutes) ||
        60;
      events.push({
        id: `log-${sess.id}`,
        kind: "session_log",
        title: `${sess.tutor_name || "Tutor"} logged "${sess.title}"`,
        detail: `${formatDurationLabel(mins)}${
          attendees.length > 0
            ? ` • ${presentCount}/${attendees.length} present`
            : ""
        }`,
        timestamp: sess.ended_at || sess.scheduled_at,
        badge: "Logged",
        badgeCls: "bg-navy/5 text-navy border-navy/15",
        icon: ClipboardList,
        iconCls: "bg-navy/10 text-navy",
        onClick: () => setActiveSection("logs"),
        actionLabel: "Log",
      });
    });

    return events
      .filter((e) => e.timestamp)
      .sort(
        (a, b) =>
          new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
      )
      .slice(0, 10);
  }, [
    invoices,
    groupEnrollments,
    groupClassesById,
    groupedStudentPlans,
    recentLeads,
    endedSessions,
  ]);

  // Teaching Logs filtering & per-tutor payout summaries
  const dateFilteredLogs = useMemo(() => {
    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
    const thirtyDaysAgo = Date.now() - 30 * 24 * 60 * 60 * 1000;
    const customFrom = logFromDate
      ? new Date(`${logFromDate}T00:00:00`).getTime()
      : null;
    const customTo = logToDate
      ? new Date(`${logToDate}T23:59:59`).getTime()
      : null;
    const term = logSearch.trim().toLowerCase();

    return endedSessions.filter((sess) => {
      const refTime = new Date(sess.ended_at || sess.scheduled_at).getTime();

      if (logDatePreset === "this_month" && refTime < monthStart) return false;
      if (logDatePreset === "last_30" && refTime < thirtyDaysAgo) return false;
      if (logDatePreset === "custom") {
        if (customFrom !== null && refTime < customFrom) return false;
        if (customTo !== null && refTime > customTo) return false;
      }

      if (logTrackFilter !== "all" && sess.session_type !== logTrackFilter) {
        return false;
      }

      if (term) {
        const tutorLabel =
          sess.tutor_name ||
          profilesById[sess.tutor_id]?.full_name ||
          profilesById[sess.tutor_id]?.email ||
          "";
        const haystack = [
          tutorLabel,
          sess.title,
          sess.subject_name,
          sess.class_title,
          sess.student_name,
          sess.topic_summary,
          sess.homework_note,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(term)) return false;
      }

      return true;
    });
  }, [
    endedSessions,
    logDatePreset,
    logFromDate,
    logToDate,
    logTrackFilter,
    logSearch,
    profilesById,
  ]);

  const tutorPayoutSummary = useMemo(() => {
    const map = {};
    dateFilteredLogs.forEach((sess) => {
      const tid = sess.tutor_id || "unknown";
      const tProfile = profilesById[tid];
      const name =
        sess.tutor_name ||
        tProfile?.full_name ||
        tProfile?.email ||
        "Instructor";
      const mins =
        Number(sess.actual_duration_minutes) ||
        Number(sess.duration_minutes) ||
        60;

      if (!map[tid]) {
        map[tid] = {
          tutorId: tid,
          name,
          email: tProfile?.email || "",
          totalSessions: 0,
          oneOnOneCount: 0,
          groupCount: 0,
          totalMinutes: 0,
        };
      }

      map[tid].totalSessions += 1;
      map[tid].totalMinutes += mins;
      if (sess.session_type === "one_on_one") map[tid].oneOnOneCount += 1;
      else map[tid].groupCount += 1;
    });

    return Object.values(map).sort((a, b) => b.totalMinutes - a.totalMinutes);
  }, [dateFilteredLogs, profilesById]);

  const filteredTeachingLogs = useMemo(() => {
    if (logTutorFilter === "all") return dateFilteredLogs;
    return dateFilteredLogs.filter(
      (s) => (s.tutor_id || "unknown") === logTutorFilter
    );
  }, [dateFilteredLogs, logTutorFilter]);

  const logTotals = useMemo(() => {
    const totalMinutes = filteredTeachingLogs.reduce(
      (sum, s) =>
        sum +
        (Number(s.actual_duration_minutes) || Number(s.duration_minutes) || 60),
      0
    );
    const totalAttendees = filteredTeachingLogs.reduce((sum, s) => {
      const arr = Array.isArray(s.attendees) ? s.attendees : [];
      return sum + arr.length;
    }, 0);
    const presentAttendees = filteredTeachingLogs.reduce((sum, s) => {
      const arr = Array.isArray(s.attendees) ? s.attendees : [];
      return sum + arr.filter((a) => a.present).length;
    }, 0);

    return {
      sessions: filteredTeachingLogs.length,
      hours: formatHoursDecimal(totalMinutes),
      attendanceRate:
        totalAttendees > 0
          ? Math.round((presentAttendees / totalAttendees) * 100)
          : null,
    };
  }, [filteredTeachingLogs]);

  function handleExportTeachingLogsCsv() {
    if (filteredTeachingLogs.length === 0) {
      toast.warning("No completed session logs to export.", "Nothing to Export");
      return;
    }

    const header =
      "Ended Date,Host Tutor,Tutor Email,Track,Session Title,Class / Subject,Student,Duration (mins),Delivered Hours,Present Count,Total Roster,Topic Covered,Homework / Note";
    const lines = filteredTeachingLogs.map((s) => {
      const tProfile = profilesById[s.tutor_id];
      const tutorName =
        s.tutor_name || tProfile?.full_name || tProfile?.email || "Instructor";
      const mins =
        Number(s.actual_duration_minutes) || Number(s.duration_minutes) || 60;
      const attendees = Array.isArray(s.attendees) ? s.attendees : [];
      const presentCount = attendees.filter((a) => a.present).length;
      const trackLabel = TRACK_BADGES[s.session_type]?.label || s.session_type;

      return [
        s.ended_at
          ? new Date(s.ended_at).toLocaleString()
          : new Date(s.scheduled_at).toLocaleString(),
        tutorName,
        tProfile?.email || "",
        trackLabel,
        s.title || "",
        [s.class_title, s.subject_name].filter(Boolean).join(" - "),
        s.student_name || "Cohort",
        mins,
        formatHoursDecimal(mins),
        presentCount,
        attendees.length,
        s.topic_summary || "",
        s.homework_note || "",
      ]
        .map(csvEscape)
        .join(",");
    });

    const csv = [header, ...lines].join("\r\n");
    const blob = new Blob(["\uFEFF" + csv], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `tutor-teaching-logs-${new Date()
      .toISOString()
      .slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    toast.success(
      `Exported ${filteredTeachingLogs.length} delivered session logs to CSV.`,
      "Payroll CSV Ready"
    );
  }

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
        String(u.class_level || "").toLowerCase().includes(term) ||
        String(u.parent_name || "").toLowerCase().includes(term);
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
      loggedSessions: endedSessions.length,
      actionAlerts: pendingStudents + newLeadsCount + unpaidInvoices,
    };
  }, [
    groupedStudentPlans,
    subjects,
    groupClasses,
    groupEnrollments,
    invoices,
    users,
    newLeadsCount,
    endedSessions,
  ]);

  // --- GENERAL LMS SUBJECT BANK CRUD HANDLERS ---
  async function handleSaveSubject(e) {
    e.preventDefault();
    if (!subjectModal) return;

    const cleanName = subjectModal.name.trim();
    if (!cleanName) {
      toast.error("Subject name is required.", "Missing Field");
      return;
    }

    setSavingSubject(true);

    try {
      const nowIso = new Date().toISOString();

      if (subjectModal.id) {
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
        toast.success(
          `Updated "${cleanName}" in the Subject Bank.`,
          "Subject Updated"
        );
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
        toast.success(
          `Added "${cleanName}" to the Subject Bank. Ready for 1-on-1 & Program dropdowns.`,
          "Subject Added"
        );
      }

      setSubjectModal(null);
      await loadAdminData();
    } catch (err) {
      toast.error(err.message || "Could not save subject.", "Save Failed");
    } finally {
      setSavingSubject(false);
    }
  }

  async function handleToggleSubjectActive(subj) {
    setTogglingSubjectId(subj.id);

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
      toast.success(
        nextActive
          ? `"${subj.name}" is now active across the LMS.`
          : `"${subj.name}" is now hidden across the LMS.`,
        nextActive ? "Subject Active" : "Subject Hidden"
      );
    } catch (err) {
      toast.error(
        err.message || "Could not update subject status.",
        "Update Failed"
      );
    } finally {
      setTogglingSubjectId(null);
    }
  }

  async function handleDeleteSubject(subj) {
    const confirmed = await confirm({
      title: `Delete "${subj.name}"?`,
      message:
        "This permanently removes the subject from the System Subject Bank. Tip: Use Hide instead if you want to preserve historical records.",
      confirmText: "Delete Subject",
      tone: "danger",
    });
    if (!confirmed) return;

    setTogglingSubjectId(subj.id);

    try {
      const { error } = await supabase
        .from("subjects")
        .delete()
        .eq("id", subj.id);
      if (error) throw error;

      setSubjects((prev) => prev.filter((s) => s.id !== subj.id));
      toast.success(`Deleted "${subj.name}" from Subject Bank.`, "Deleted");
    } catch (err) {
      toast.error(err.message || "Could not delete subject.", "Delete Failed");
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
      toast.error(
        "Please select a subject from the Subject Bank dropdown.",
        "Missing Subject"
      );
      return;
    }

    setSavingOneOnOne(true);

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

      const wasEdit = oneOnOneModal.isEdit;
      setOneOnOneModal(null);
      await loadAdminData();
      toast.success(
        wasEdit
          ? `Updated 1-on-1 rate for "${label}" (${formatNaira(rate)}/hr).`
          : `Enabled "${label}" for 1-on-1 Tutoring at ${formatNaira(rate)}/hr.`,
        wasEdit ? "Rate Updated" : "1-on-1 Subject Enabled"
      );
    } catch (err) {
      toast.error(
        err.message || "Could not save 1-on-1 subject pricing.",
        "Save Failed"
      );
    } finally {
      setSavingOneOnOne(false);
    }
  }

  async function handleRemoveFromOneOnOne(subj) {
    setTogglingSubjectId(`1on1:${subj.id}`);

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
      toast.success(
        `Removed "${subj.name}" from 1-on-1 registration (still kept in Subject Bank).`,
        "Removed from 1-on-1"
      );
    } catch (err) {
      toast.error(
        err.message || "Could not update 1-on-1 subject.",
        "Update Failed"
      );
    } finally {
      setTogglingSubjectId(null);
    }
  }

  // --- DEFAULT INVOICE NOTE ---
  async function handleSaveDefaultNote(e) {
    e.preventDefault();
    setSavingNote(true);

    try {
      const { error } = await supabase.from("billing_settings").upsert({
        id: 1,
        hourly_rate_ngn: Number(billingSettings.hourly_rate_ngn) || 5000,
        weeks_per_month: Number(billingSettings.weeks_per_month) || 4,
        default_note: billingSettings.default_note.trim(),
        updated_at: new Date().toISOString(),
      });
      if (error) throw error;
      toast.success("Default invoice note saved.", "Settings Saved");
    } catch (err) {
      toast.error(
        err.message || "Could not save default invoice note.",
        "Save Failed"
      );
    } finally {
      setSavingNote(false);
    }
  }

  // --- 1-ON-1 TUTOR ASSIGNMENT ---
  async function handleAssignTutor(plan, tutorId, studentLabel) {
    setUpdatingPlanKey(`tutor:${plan.id}`);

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

      toast.success(
        nextTutorId
          ? `${studentLabel}'s ${plan.subject_name} assigned to ${tutorName}.`
          : `Unassigned tutor from ${studentLabel}'s ${plan.subject_name}.`,
        nextTutorId ? "Tutor Assigned" : "Tutor Unassigned"
      );
    } catch (err) {
      toast.error(err.message || "Could not assign tutor.", "Assignment Failed");
    } finally {
      setUpdatingPlanKey(null);
    }
  }

  async function handleAssignAllSubjectsToTutor(group, tutorId) {
    if (!tutorId) return;
    setUpdatingPlanKey(`groupTutor:${group.student_id}`);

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

      toast.success(
        `All of ${group.studentName}'s 1-on-1 subjects assigned to ${tutorName}.`,
        "Tutor Assigned"
      );
    } catch (err) {
      toast.error(
        err.message || "Could not assign tutor to all subjects.",
        "Assignment Failed"
      );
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
      const recipientName = invoiceDraft.studentName;

      setInvoiceDraft(null);
      await loadAdminData();

      toast.success(
        mailResult.emailSent
          ? `Approved schedule & emailed Invoice ${invoiceNumber} (${formatNaira(
              finalAmount
            )}) to ${recipientName}.`
          : `Approved schedule & pushed Invoice ${invoiceNumber} (${formatNaira(
              finalAmount
            )}) to ${recipientName}'s dashboard.${
              mailResult.reason ? ` (${mailResult.reason})` : ""
            }`,
        "Invoice Issued",
        5000
      );
    } catch (err) {
      toast.error(
        err.message || "Could not create and send invoice.",
        "Invoice Failed"
      );
    } finally {
      setSendingInvoice(false);
    }
  }

  async function handleManualMarkPaid(inv) {
    setUpdatingInvoiceId(inv.id);

    try {
      const nowIso = new Date().toISOString();
      const receiptNumber =
        inv.receipt_number || `RCP-${inv.invoice_number.replace(/^INV-/, "")}`;
      const manualRef =
        inv.paystack_reference ||
        `MANUAL-${Date.now()}-${inv.id
          .replace(/-/g, "")
          .slice(0, 6)
          .toUpperCase()}`;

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
      toast.success(
        `Marked ${inv.invoice_number} as PAID (${receiptNumber}) and activated ${
          inv.student_name || "student"
        }'s enrollment.`,
        "Payment Confirmed",
        5000
      );
    } catch (err) {
      toast.error(
        err.message || "Could not mark invoice as paid.",
        "Update Failed"
      );
    } finally {
      setUpdatingInvoiceId(null);
    }
  }

  async function handleCancelInvoice(inv) {
    const confirmed = await confirm({
      title: `Cancel Invoice ${inv.invoice_number}?`,
      message: `Cancel this unpaid invoice of ${formatNaira(
        inv.amount_ngn
      )} for ${
        inv.student_name || "this student"
      }? They will no longer be able to pay it.`,
      confirmText: "Cancel Invoice",
      tone: "danger",
    });
    if (!confirmed) return;

    setUpdatingInvoiceId(inv.id);

    try {
      const { error } = await supabase
        .from("invoices")
        .update({ status: "cancelled", updated_at: new Date().toISOString() })
        .eq("id", inv.id);
      if (error) throw error;

      await loadAdminData();
      toast.success(`Cancelled invoice ${inv.invoice_number}.`, "Cancelled");
    } catch (err) {
      toast.error(err.message || "Could not cancel invoice.", "Cancel Failed");
    } finally {
      setUpdatingInvoiceId(null);
    }
  }

  async function handleResendInvoiceEmail(inv) {
    setUpdatingInvoiceId(inv.id);

    const res = await triggerInvoiceEmail(inv.id);
    setUpdatingInvoiceId(null);

    if (res.emailSent) {
      toast.success(
        `Resent Invoice ${inv.invoice_number} to ${inv.student_email}.`,
        "Email Sent"
      );
    } else {
      toast.error(
        res.reason || "Could not resend invoice email.",
        "Email Failed"
      );
    }
  }

  async function handlePlanStatusChange(plan, nextStatus, studentLabel) {
    setUpdatingPlanKey(plan.id);

    try {
      const { error } = await supabase
        .from("student_course_plans")
        .update({ status: nextStatus, updated_at: new Date().toISOString() })
        .eq("id", plan.id);
      if (error) throw error;

      setStudyPlans((prev) =>
        prev.map((p) => (p.id === plan.id ? { ...p, status: nextStatus } : p))
      );
      toast.success(
        `${studentLabel}'s ${plan.subject_name} schedule marked as ${nextStatus}.`,
        "Status Updated"
      );
    } catch (err) {
      toast.error(
        err.message || "Could not update schedule status.",
        "Update Failed"
      );
    } finally {
      setUpdatingPlanKey(null);
    }
  }

  async function handleRoleChange(targetUser, nextRole) {
    if (targetUser.id === user?.id) {
      toast.warning(
        "You cannot change your own role from this panel.",
        "Action Blocked"
      );
      return;
    }

    if (nextRole === "super_admin" && !isSuperAdmin) {
      toast.warning(
        "Only a Super Admin can assign the Super Admin role.",
        "Permission Required"
      );
      return;
    }

    setUpdatingId(targetUser.id);

    try {
      const { error } = await supabase
        .from("profiles")
        .update({ role: nextRole })
        .eq("id", targetUser.id);
      if (error) throw error;

      setUsers((prev) =>
        prev.map((u) => (u.id === targetUser.id ? { ...u, role: nextRole } : u))
      );
      toast.success(
        `Updated ${
          targetUser.full_name || targetUser.email || "user"
        } to ${nextRole.replace("_", " ")}.`,
        "Role Updated"
      );
    } catch (err) {
      toast.error(
        err.message ||
          "Failed to update role. Check Supabase RLS policies on profiles.",
        "Update Failed"
      );
    } finally {
      setUpdatingId(null);
    }
  }

  async function handleDeleteUser(targetUser) {
    if (targetUser.id === user?.id) {
      toast.warning(
        "You cannot delete your own logged-in account.",
        "Action Blocked"
      );
      return;
    }

    if (targetUser.role === "super_admin" && !isSuperAdmin) {
      toast.warning(
        "Only a Super Admin can delete another Super Admin.",
        "Permission Required"
      );
      return;
    }

    const label = targetUser.full_name || targetUser.email || "this user";
    const ok = await confirm({
      title: `Permanently delete ${label}?`,
      message:
        "This permanently removes their login account, profile, enrollments, and linked records. This action cannot be undone.",
      confirmText: "Delete User",
      tone: "danger",
    });
    if (!ok) return;

    setDeletingUserId(targetUser.id);

    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session?.access_token) {
        throw new Error("Your admin session expired. Please sign in again.");
      }

      const res = await fetch("/api/admin/delete-user", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({ userId: targetUser.id }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || "Could not delete user.");
      }

      if (selectedStudentId === targetUser.id) {
        setSelectedStudentId(null);
      }
      setUsers((prev) => prev.filter((u) => u.id !== targetUser.id));
      await loadAdminData();

      toast.success(`${label} has been permanently deleted.`, "User Deleted");
    } catch (err) {
      toast.error(err.message || "Could not delete user.", "Delete Failed");
    } finally {
      setDeletingUserId(null);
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
    {
      key: "overview",
      label: "Overview",
      icon: LayoutDashboard,
      badge: kpis.actionAlerts > 0 ? kpis.actionAlerts : null,
      highlight: kpis.actionAlerts > 0,
    },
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
      key: "logs",
      label: "Teaching Logs",
      icon: ClipboardList,
      badge: kpis.loggedSessions > 0 ? kpis.loggedSessions : null,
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
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 pb-28">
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
                className={`w-3.5 h-3.5 text-gold ${
                  loading ? "animate-spin" : ""
                }`}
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
                  className={`w-4 h-4 text-gold ${
                    loading ? "animate-spin" : ""
                  }`}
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
                      className={`ml-0.5 px-1.5 py-0.5 rounded-full text-[10px] leading-none ${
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
                    Monitor live enrollments, payments, teaching logs, and open
                    any Student 360° profile directly from one hub.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setActiveSection("logs")}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-white/10 text-cream text-xs sm:text-sm font-bold hover:bg-white/20"
                  >
                    <ClipboardList className="w-4 h-4 text-gold" /> Teaching
                    Logs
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

              {/* LIVE ACTIVITY & NOTIFICATION FEED */}
              <section className="bg-white rounded-3xl border border-navy/10 p-6 shadow-sm space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-navy text-gold flex items-center justify-center shrink-0">
                      <Bell className="w-4 h-4" />
                    </div>
                    <div>
                      <h3 className="text-base font-bold text-navy">
                        Live Activity &amp; Notification Feed
                      </h3>
                      <p className="text-xs text-ink/65">
                        Recent payments, enrollments, 1-on-1 requests, contact
                        leads, and logged classes
                      </p>
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-cream border border-navy/10 text-xs font-bold text-navy">
                    <Activity className="w-3.5 h-3.5 text-gold" />
                    {activityFeed.length} Recent
                  </span>
                </div>

                {activityFeed.length === 0 ? (
                  <div className="py-8 text-center text-xs text-ink/60 bg-cream/60 rounded-2xl border border-navy/5">
                    No activity recorded yet. New enrollments, payments, leads,
                    and teaching logs will appear here automatically.
                  </div>
                ) : (
                  <div className="divide-y divide-navy/5">
                    {activityFeed.map((item) => {
                      const ItemIcon = item.icon;
                      return (
                        <div
                          key={item.id}
                          className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                        >
                          <div className="flex items-start gap-3 min-w-0">
                            <span
                              className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${item.iconCls}`}
                            >
                              <ItemIcon className="w-4 h-4" />
                            </span>
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <p className="text-sm font-bold text-navy truncate">
                                  {item.title}
                                </p>
                                <span
                                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${item.badgeCls}`}
                                >
                                  {item.badge}
                                </span>
                              </div>
                              <p className="text-xs text-ink/65 truncate">
                                {item.detail}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-3 pl-11 sm:pl-0 shrink-0">
                            <span className="text-[11px] text-ink/55 whitespace-nowrap">
                              {formatTimeAgo(item.timestamp)}
                            </span>
                            <button
                              type="button"
                              onClick={item.onClick}
                              className="px-3 py-1 rounded-lg bg-cream border border-navy/15 text-navy text-xs font-bold hover:border-gold transition-colors"
                            >
                              {item.actionLabel}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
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
                            <button
                              type="button"
                              onClick={() => openStudent360(g.student_id)}
                              className="font-bold text-navy text-sm hover:text-gold hover:underline text-left"
                            >
                              {g.studentName}
                            </button>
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
                                <button
                                  type="button"
                                  onClick={() => openStudent360(inv.student_id)}
                                  className="font-bold text-navy text-sm truncate hover:text-gold hover:underline"
                                >
                                  {inv.student_name || "Student"}
                                </button>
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
              onFeedback={handleChildFeedback}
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
                                <button
                                  type="button"
                                  onClick={() => openStudent360(group.student_id)}
                                  className="text-lg font-bold text-navy hover:text-gold hover:underline text-left"
                                >
                                  {group.studentName}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => openStudent360(group.student_id)}
                                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white border border-navy/15 text-[10px] font-bold text-navy hover:border-gold"
                                >
                                  <Eye className="w-3 h-3 text-gold" /> 360°
                                </button>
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

          {/* ================= 5. TEACHING LOGS & TUTOR PAYOUTS ================= */}
          {activeSection === "logs" && (
            <section className="bg-white rounded-3xl border border-navy/10 p-6 sm:p-8 shadow-sm space-y-6">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div>
                  <span className="text-xs uppercase tracking-widest text-gold font-bold">
                    Attendance &amp; Payroll Verification
                  </span>
                  <h2 className="text-2xl font-bold text-navy mt-0.5">
                    Teaching Logs &amp; Tutor Hours
                  </h2>
                  <p className="text-xs sm:text-sm text-ink/70 mt-0.5">
                    Powered automatically by tutors&apos; End-Class attendance
                    and summary logs. Verify delivered hours before monthly
                    payouts.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={handleExportTeachingLogsCsv}
                  disabled={filteredTeachingLogs.length === 0}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-navy text-cream text-xs sm:text-sm font-bold hover:bg-navy-light disabled:opacity-45 self-start lg:self-auto shrink-0"
                >
                  <Download className="w-4 h-4 text-gold" /> Export Payroll CSV
                </button>
              </div>

              {logsError && (
                <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-sm flex items-start gap-2.5">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{logsError}</span>
                </div>
              )}

              {/* Summary KPIs */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="p-4 rounded-2xl bg-cream/70 border border-navy/10 flex items-center justify-between">
                  <div>
                    <p className="text-[11px] uppercase tracking-wider font-bold text-navy/60">
                      Completed Sessions
                    </p>
                    <p className="text-2xl font-bold text-navy mt-0.5">
                      {logTotals.sessions}
                    </p>
                  </div>
                  <ClipboardList className="w-6 h-6 text-gold" />
                </div>

                <div className="p-4 rounded-2xl bg-cream/70 border border-navy/10 flex items-center justify-between">
                  <div>
                    <p className="text-[11px] uppercase tracking-wider font-bold text-navy/60">
                      Delivered Hours
                    </p>
                    <p className="text-2xl font-bold text-navy mt-0.5">
                      {logTotals.hours} hrs
                    </p>
                  </div>
                  <Clock className="w-6 h-6 text-gold" />
                </div>

                <div className="p-4 rounded-2xl bg-cream/70 border border-navy/10 flex items-center justify-between">
                  <div>
                    <p className="text-[11px] uppercase tracking-wider font-bold text-navy/60">
                      Avg Attendance
                    </p>
                    <p className="text-2xl font-bold text-emerald-700 mt-0.5">
                      {logTotals.attendanceRate !== null
                        ? `${logTotals.attendanceRate}%`
                        : "—"}
                    </p>
                  </div>
                  <CheckCircle2 className="w-6 h-6 text-emerald-600" />
                </div>
              </div>

              {/* Date Range, Track & Search Filters */}
              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-2">
                  {[
                    { key: "all", label: "All Time" },
                    { key: "this_month", label: "This Month" },
                    { key: "last_30", label: "Last 30 Days" },
                    { key: "custom", label: "Custom Range" },
                  ].map((preset) => (
                    <button
                      key={preset.key}
                      type="button"
                      onClick={() => setLogDatePreset(preset.key)}
                      className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-colors ${
                        logDatePreset === preset.key
                          ? "bg-navy text-cream"
                          : "bg-cream text-navy border border-navy/10 hover:border-gold"
                      }`}
                    >
                      {preset.label}
                    </button>
                  ))}
                  {logTutorFilter !== "all" && (
                    <button
                      type="button"
                      onClick={() => setLogTutorFilter("all")}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-gold/25 text-navy text-xs font-bold"
                    >
                      Clear tutor filter <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                {logDatePreset === "custom" && (
                  <div className="flex flex-wrap items-center gap-3 p-3.5 rounded-2xl bg-cream/60 border border-navy/10">
                    <label className="text-xs font-bold text-navy flex items-center gap-2">
                      From
                      <input
                        type="date"
                        value={logFromDate}
                        onChange={(e) => setLogFromDate(e.target.value)}
                        className="px-3 py-1.5 rounded-xl border border-navy/15 bg-white text-xs"
                      />
                    </label>
                    <label className="text-xs font-bold text-navy flex items-center gap-2">
                      To
                      <input
                        type="date"
                        value={logToDate}
                        onChange={(e) => setLogToDate(e.target.value)}
                        className="px-3 py-1.5 rounded-xl border border-navy/15 bg-white text-xs"
                      />
                    </label>
                  </div>
                )}

                <div className="flex flex-col sm:flex-row gap-3">
                  <div className="relative flex-1 max-w-md">
                    <Search className="w-4 h-4 text-navy/40 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={logSearch}
                      onChange={(e) => setLogSearch(e.target.value)}
                      placeholder="Search tutor, topic, student, class..."
                      className="w-full pl-10 pr-4 py-2 rounded-xl border border-navy/15 text-sm focus:outline-none focus:border-gold"
                    />
                  </div>
                  <select
                    value={logTrackFilter}
                    onChange={(e) => setLogTrackFilter(e.target.value)}
                    className="px-3.5 py-2 rounded-xl border border-navy/15 bg-white text-sm font-semibold text-navy focus:outline-none focus:border-gold"
                  >
                    <option value="all">All Tracks</option>
                    <option value="one_on_one">1-on-1 Private</option>
                    <option value="program">Exam Programs</option>
                    <option value="general_class">General Classes</option>
                  </select>
                </div>
              </div>

              {/* Per-Tutor Hours Breakdown Cards */}
              {tutorPayoutSummary.length > 0 && (
                <div className="space-y-2.5">
                  <p className="text-[11px] uppercase tracking-wider font-bold text-navy/60">
                    Delivered Hours by Tutor (Click to filter table)
                  </p>
                  <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {tutorPayoutSummary.map((row) => {
                      const active = logTutorFilter === row.tutorId;
                      return (
                        <button
                          key={row.tutorId}
                          type="button"
                          onClick={() =>
                            setLogTutorFilter(active ? "all" : row.tutorId)
                          }
                          className={`text-left p-4 rounded-2xl border transition-all flex items-center justify-between gap-3 ${
                            active
                              ? "bg-navy text-cream border-navy shadow-sm"
                              : "bg-cream/50 text-navy border-navy/10 hover:border-gold"
                          }`}
                        >
                          <div className="min-w-0">
                            <p className="font-bold text-sm truncate">
                              {row.name}
                            </p>
                            <p
                              className={`text-[11px] mt-0.5 ${
                                active ? "text-cream/75" : "text-ink/65"
                              }`}
                            >
                              {row.oneOnOneCount} 1-on-1 • {row.groupCount}{" "}
                              group
                            </p>
                          </div>
                          <div className="text-right shrink-0">
                            <p
                              className={`text-lg font-bold ${
                                active ? "text-gold" : "text-navy"
                              }`}
                            >
                              {formatHoursDecimal(row.totalMinutes)} hrs
                            </p>
                            <p
                              className={`text-[10px] font-semibold ${
                                active ? "text-cream/70" : "text-ink/60"
                              }`}
                            >
                              {row.totalSessions}{" "}
                              {row.totalSessions === 1 ? "session" : "sessions"}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Sessions Log Table */}
              {loading ? (
                <div className="py-10 text-center text-sm text-navy/60">
                  Loading completed session logs...
                </div>
              ) : filteredTeachingLogs.length === 0 ? (
                <div className="py-12 text-center bg-cream/50 rounded-2xl border border-navy/10 space-y-2">
                  <ClipboardList className="w-9 h-9 text-gold mx-auto" />
                  <p className="text-sm font-bold text-navy">
                    {endedSessions.length === 0
                      ? "No completed class logs yet"
                      : "No logs match your current filters"}
                  </p>
                  <p className="text-xs text-ink/70 max-w-md mx-auto">
                    Logs populate automatically whenever tutors click{" "}
                    <strong>End &amp; Log Class</strong> in Live Classrooms.
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr className="border-b border-navy/10 text-xs uppercase tracking-wider text-navy/60">
                        <th className="py-3 pr-4">Date &amp; Tutor</th>
                        <th className="py-3 pr-4">Class / Track</th>
                        <th className="py-3 pr-4">Duration</th>
                        <th className="py-3 pr-4">Attendance</th>
                        <th className="py-3">Summary &amp; Next Steps</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-navy/5">
                      {filteredTeachingLogs.map((sess) => {
                        const tProfile = profilesById[sess.tutor_id];
                        const tutorName =
                          sess.tutor_name ||
                          tProfile?.full_name ||
                          tProfile?.email ||
                          "Instructor";
                        const track =
                          TRACK_BADGES[sess.session_type] ||
                          TRACK_BADGES.program;
                        const mins =
                          Number(sess.actual_duration_minutes) ||
                          Number(sess.duration_minutes) ||
                          60;
                        const attendees = Array.isArray(sess.attendees)
                          ? sess.attendees
                          : [];
                        const presentCount = attendees.filter(
                          (a) => a.present
                        ).length;

                        return (
                          <tr
                            key={sess.id}
                            className="hover:bg-cream/40 align-top"
                          >
                            <td className="py-3.5 pr-4 whitespace-nowrap">
                              <p className="font-bold text-navy text-xs sm:text-sm">
                                {tutorName}
                              </p>
                              <p className="text-[11px] text-ink/60">
                                {new Date(
                                  sess.ended_at || sess.scheduled_at
                                ).toLocaleString([], {
                                  month: "short",
                                  day: "numeric",
                                  hour: "numeric",
                                  minute: "2-digit",
                                })}
                              </p>
                            </td>

                            <td className="py-3.5 pr-4">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span
                                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${track.cls}`}
                                >
                                  {track.label}
                                </span>
                                {sess.subject_name && (
                                  <span className="text-[11px] font-semibold text-gold">
                                    {sess.subject_name}
                                  </span>
                                )}
                              </div>
                              <p className="font-semibold text-navy text-xs sm:text-sm mt-1">
                                {sess.title}
                              </p>
                              {sess.session_type === "one_on_one" &&
                                sess.student_id && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      openStudent360(sess.student_id)
                                    }
                                    className="text-[11px] text-navy/75 hover:text-gold hover:underline"
                                  >
                                    Student: {sess.student_name || "View 360°"}
                                  </button>
                                )}
                            </td>

                            <td className="py-3.5 pr-4 whitespace-nowrap">
                              <span className="font-bold text-navy">
                                {formatDurationLabel(mins)}
                              </span>
                            </td>

                            <td className="py-3.5 pr-4 whitespace-nowrap">
                              {attendees.length > 0 ? (
                                <span
                                  className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-bold border ${
                                    presentCount === attendees.length
                                      ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                                      : presentCount === 0
                                      ? "bg-rose-50 text-rose-700 border-rose-200"
                                      : "bg-amber-50 text-amber-900 border-amber-200"
                                  }`}
                                >
                                  {presentCount}/{attendees.length} Present
                                </span>
                              ) : (
                                <span className="text-xs text-ink/50">—</span>
                              )}
                            </td>

                            <td className="py-3.5 text-xs text-ink/75 max-w-xs">
                              {sess.topic_summary ? (
                                <p className="text-navy font-medium">
                                  {sess.topic_summary}
                                </p>
                              ) : (
                                <p className="text-ink/50 italic">
                                  No topic summary logged
                                </p>
                              )}
                              {sess.homework_note && (
                                <p className="text-[11px] text-ink/65 mt-0.5">
                                  <strong>Next:</strong> {sess.homework_note}
                                </p>
                              )}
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

          {/* ================= 6. INVOICES & RECEIPTS SECTION ================= */}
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
                              <button
                                type="button"
                                onClick={() => openStudent360(inv.student_id)}
                                className="font-bold text-navy hover:text-gold hover:underline text-left"
                              >
                                {inv.student_name || "Student"}
                              </button>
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

          {/* ================= 7. CONTACT LEADS SECTION ================= */}
          {activeSection === "leads" && <LeadsManager />}

          {/* ================= 8. USERS & ROLES SECTION ================= */}
          {activeSection === "users" && (
            <section className="bg-white rounded-3xl border border-navy/10 p-6 sm:p-8 shadow-sm space-y-6">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div>
                  <span className="text-xs uppercase tracking-widest text-gold font-bold">
                    Access Control &amp; Profiles
                  </span>
                  <h2 className="text-2xl font-bold text-navy mt-0.5">
                    Users &amp; Role Management
                  </h2>
                  <p className="text-xs sm:text-sm text-ink/70 mt-0.5">
                    Click any student&apos;s name (or <strong>360°</strong>) to
                    open their full profile, enrollments, billing, CBT average,
                    and Parent/Guardian contact.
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
                <>
                  {/* Mobile Stacked Cards (No Horizontal Scroll) */}
                  <div className="md:hidden space-y-3">
                    {filteredUsers.map((account) => {
                      const isSelf = account.id === user?.id;
                      const roleKey = account.role || "student";
                      const isStudentAccount = roleKey === "student";
                      const canDeleteAccount =
                        !isSelf && (roleKey !== "super_admin" || isSuperAdmin);
                      const isRowBusy =
                        updatingId === account.id ||
                        deletingUserId === account.id;
                      const levelText = formatStudentLevel(
                        account.class_level,
                        account.exam_focus,
                        account.curriculum_track
                      );
                      const hasGuardian = Boolean(
                        account.parent_name ||
                          account.parent_email ||
                          account.parent_phone
                      );

                      return (
                        <div
                          key={account.id}
                          className="p-4 rounded-2xl bg-cream/60 border border-navy/10 space-y-3"
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex items-center gap-3 min-w-0">
                              <UserAvatar
                                src={account.avatar_url}
                                name={account.full_name}
                                email={account.email}
                                size="md"
                              />
                              <div className="min-w-0">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setSelectedStudentId(account.id)
                                  }
                                  className="font-bold text-navy text-sm hover:text-gold hover:underline text-left block truncate max-w-[180px]"
                                >
                                  {account.full_name || "Unnamed User"}
                                  {isSelf && (
                                    <span className="ml-1.5 text-[11px] font-semibold text-gold no-underline">
                                      (You)
                                    </span>
                                  )}
                                </button>
                                <p className="text-xs text-ink/65 truncate max-w-[190px]">
                                  {account.email ||
                                    `ID: ${account.id.slice(0, 8)}...`}
                                </p>
                              </div>
                            </div>

                            <span
                              className={`shrink-0 px-2.5 py-0.5 rounded-full text-[11px] font-bold border capitalize ${
                                ROLE_BADGES[roleKey] || ROLE_BADGES.student
                              }`}
                            >
                              {roleKey.replace("_", " ")}
                            </span>
                          </div>

                          {(levelText || hasGuardian || account.created_at) && (
                            <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-navy/80">
                              {levelText && (
                                <span className="px-2 py-0.5 rounded-full bg-white border border-navy/10 font-semibold">
                                  {levelText}
                                </span>
                              )}
                              {hasGuardian && (
                                <span className="px-2 py-0.5 rounded-full bg-white border border-navy/10 font-semibold">
                                  Guardian:{" "}
                                  {account.parent_name ||
                                    account.parent_email ||
                                    account.parent_phone}
                                </span>
                              )}
                              {account.created_at && (
                                <span className="text-ink/55 ml-auto">
                                  Joined{" "}
                                  {new Date(
                                    account.created_at
                                  ).toLocaleDateString()}
                                </span>
                              )}
                            </div>
                          )}

                          <div className="flex items-center gap-2 pt-2 border-t border-navy/10">
                            {isStudentAccount && (
                              <button
                                type="button"
                                onClick={() => setSelectedStudentId(account.id)}
                                className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-white border border-navy/15 text-navy text-xs font-bold hover:border-gold shrink-0"
                              >
                                <Eye className="w-3.5 h-3.5 text-gold" /> 360°
                              </button>
                            )}

                            <select
                              disabled={isSelf || isRowBusy}
                              value={roleKey}
                              onChange={(e) =>
                                handleRoleChange(account, e.target.value)
                              }
                              className="flex-1 px-3 py-2 rounded-xl border border-navy/15 bg-white text-xs font-bold text-navy focus:outline-none focus:border-gold disabled:opacity-45"
                            >
                              <option value="student">Student</option>
                              <option value="tutor">Tutor</option>
                              <option value="admin">Admin</option>
                              {isSuperAdmin && (
                                <option value="super_admin">Super Admin</option>
                              )}
                            </select>

                            {canDeleteAccount && (
                              <button
                                type="button"
                                disabled={isRowBusy}
                                onClick={() => handleDeleteUser(account)}
                                className="p-2 rounded-xl bg-white border border-rose-200 text-rose-700 hover:bg-rose-50 disabled:opacity-45 shrink-0"
                                title={`Delete ${
                                  account.full_name || account.email || "user"
                                }`}
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Desktop Table */}
                  <div className="hidden md:block overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead>
                        <tr className="border-b border-navy/10 text-xs uppercase tracking-wider text-navy/60">
                          <th className="py-3 pr-4">User</th>
                          <th className="py-3 pr-4">Class / Guardian</th>
                          <th className="py-3 pr-4">Role</th>
                          <th className="py-3 pr-4">Joined</th>
                          <th className="py-3 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-navy/5">
                        {filteredUsers.map((account) => {
                          const isSelf = account.id === user?.id;
                          const roleKey = account.role || "student";
                          const isStudentAccount = roleKey === "student";
                          const canDeleteAccount =
                            !isSelf &&
                            (roleKey !== "super_admin" || isSuperAdmin);
                          const isRowBusy =
                            updatingId === account.id ||
                            deletingUserId === account.id;
                          const levelText = formatStudentLevel(
                            account.class_level,
                            account.exam_focus,
                            account.curriculum_track
                          );
                          const hasGuardian = Boolean(
                            account.parent_name ||
                              account.parent_email ||
                              account.parent_phone
                          );

                          return (
                            <tr key={account.id} className="hover:bg-cream/40">
                              <td className="py-3.5 pr-4">
                                <div className="flex items-center gap-3">
                                  <UserAvatar
                                    src={account.avatar_url}
                                    name={account.full_name}
                                    email={account.email}
                                    size="md"
                                  />
                                  <div className="min-w-0">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setSelectedStudentId(account.id)
                                      }
                                      className="font-bold text-navy hover:text-gold hover:underline text-left"
                                    >
                                      {account.full_name || "Unnamed User"}
                                      {isSelf && (
                                        <span className="ml-2 text-[11px] font-semibold text-gold no-underline">
                                          (You)
                                        </span>
                                      )}
                                    </button>
                                    <p className="text-xs text-ink/65">
                                      {account.email ||
                                        `ID: ${account.id.slice(0, 8)}...`}
                                    </p>
                                  </div>
                                </div>
                              </td>

                              <td className="py-3.5 pr-4 text-xs text-navy/80">
                                <p>{levelText || "—"}</p>
                                {hasGuardian && (
                                  <span className="inline-block mt-0.5 px-2 py-0.5 rounded-full bg-cream border border-navy/10 text-[10px] font-semibold text-navy">
                                    Guardian:{" "}
                                    {account.parent_name ||
                                      account.parent_email ||
                                      account.parent_phone}
                                  </span>
                                )}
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
                                <div className="inline-flex items-center justify-end gap-2">
                                  {isStudentAccount && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setSelectedStudentId(account.id)
                                      }
                                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-cream border border-navy/15 text-navy text-xs font-bold hover:border-gold"
                                      title="Open Student 360° profile"
                                    >
                                      <Eye className="w-3.5 h-3.5 text-gold" />{" "}
                                      360°
                                    </button>
                                  )}
                                  <select
                                    disabled={isSelf || isRowBusy}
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
                                  {canDeleteAccount && (
                                    <button
                                      type="button"
                                      disabled={isRowBusy}
                                      onClick={() => handleDeleteUser(account)}
                                      className="p-1.5 rounded-lg border border-rose-200 text-rose-700 hover:bg-rose-50 disabled:opacity-45 transition-colors"
                                      title={`Delete ${
                                        account.full_name ||
                                        account.email ||
                                        "user"
                                      }`}
                                    >
                                      <Trash2 className="w-4 h-4" />
                                    </button>
                                  )}
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </section>
          )}
        </main>
      </div>

      {/* ================= MODALS & DRAWERS ================= */}

      {/* Student 360° Slide-Over Drawer */}
      <Student360Drawer
        student={selectedStudent}
        plans={selectedStudentPlans}
        groupEnrollments={selectedStudentEnrollments}
        groupClassesById={groupClassesById}
        invoices={selectedStudentInvoices}
        profilesById={profilesById}
        onClose={() => setSelectedStudentId(null)}
        onOpenReceipt={(inv) => setActiveReceipt(inv)}
        onStudentUpdated={handleStudentProfileUpdated}
      />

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
                  : `Approve & Push Invoice (${formatNaira(
                      invoiceDraft.amountNgn
                    )})`}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}