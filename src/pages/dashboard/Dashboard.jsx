import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  BookOpen,
  Video,
  FolderOpen,
  MessageSquare,
  ClipboardCheck,
  Shield,
  ArrowRight,
  Award,
  Sparkles,
  Calendar,
  Clock,
  Receipt,
  Lock,
  Check,
  CheckCircle2,
  GraduationCap,
  Users,
  Search,
  Layers,
  Radio,
  X,
  ExternalLink,
  Link2,
} from "lucide-react";
import { useAuth } from "../../lib/AuthContext";
import { useToast } from "../../lib/ToastContext";
import { supabase } from "../../lib/supabase";
import { SITE } from "../../data/siteContent";
import StudyPlanSetup from "./StudyPlanSetup";
import ReceiptModal from "../../components/ReceiptModal";
import UserAvatar from "../../components/UserAvatar";

const DAYS_FILTER = [
  "All",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
  "Dated",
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

function getSlotDurationMinutes(startTime = "", endTime = "", fallbackMins = 60) {
  if (startTime && endTime) {
    const [sh, sm] = startTime.slice(0, 5).split(":").map(Number);
    const [eh, em] = endTime.slice(0, 5).split(":").map(Number);
    const diff = eh * 60 + em - (sh * 60 + sm);
    if (diff >= 15 && diff <= 240) return diff;
  }
  const fb = Number(fallbackMins) || 60;
  return Math.min(240, Math.max(15, fb));
}

function formatLevelBadge(level, examFocus, track) {
  const parts = [];
  if (level) parts.push(level);
  if (examFocus) parts.push(examFocus);
  if (parts.length > 0) return parts.join(" • ");
  if (track === "international") return "International Track";
  if (track === "nigerian") return "Nigerian Track";
  return "";
}

function formatRelativeStart(isoStr = "") {
  if (!isoStr) return "";
  const target = new Date(isoStr);
  const diffMins = Math.round((target.getTime() - Date.now()) / 60000);

  if (diffMins <= 0) return "Starting now";
  if (diffMins < 60) {
    return `Starts in ${diffMins} ${diffMins === 1 ? "min" : "mins"}`;
  }
  if (diffMins < 24 * 60) {
    const hrs = Math.floor(diffMins / 60);
    const mins = diffMins % 60;
    return mins > 0 ? `Starts in ${hrs}h ${mins}m` : `Starts in ${hrs}h`;
  }
  return target.toLocaleString([], {
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function parseGoogleMeetLink(raw = "") {
  const trimmed = String(raw || "").trim();
  if (!trimmed) {
    return {
      ok: false,
      url: "",
      code: "",
      error: "Google Meet link is required.",
    };
  }

  const bareCodeMatch = trimmed.match(/^([a-z]{3}-[a-z]{4}-[a-z]{3})$/i);
  if (bareCodeMatch) {
    const code = bareCodeMatch[1].toLowerCase();
    return {
      ok: true,
      url: `https://meet.google.com/${code}`,
      code,
      error: "",
    };
  }

  const withProto = /^https?:\/\//i.test(trimmed)
    ? trimmed
    : `https://${trimmed}`;

  try {
    const parsed = new URL(withProto);
    if (!parsed.hostname.toLowerCase().endsWith("meet.google.com")) {
      return {
        ok: false,
        url: "",
        code: "",
        error:
          "Please enter a valid Google Meet URL (https://meet.google.com/xxx-xxxx-xxx).",
      };
    }

    const cleanPath = parsed.pathname.replace(/^\/+|\/+$/g, "");
    if (!cleanPath || cleanPath.toLowerCase() === "new") {
      return {
        ok: false,
        url: "",
        code: "",
        error:
          "Paste the actual room link (e.g. https://meet.google.com/abc-defg-hij), not meet.google.com/new.",
      };
    }

    if (cleanPath.toLowerCase().startsWith("lookup/")) {
      return {
        ok: false,
        url: "",
        code: "",
        error:
          "Workspace nickname links (/lookup/...) block external Gmail students. Use a standard meet.google.com/xxx-xxxx-xxx link.",
      };
    }

    const code = cleanPath.split("/")[0].toLowerCase();
    return {
      ok: true,
      url: `https://meet.google.com/${code}`,
      code,
      error: "",
    };
  } catch {
    return {
      ok: false,
      url: "",
      code: "",
      error:
        "Invalid link format. Paste a Google Meet link like https://meet.google.com/abc-defg-hij.",
    };
  }
}

const PLAN_BADGES = {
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
    label: "Under Review",
    cls: "bg-amber-50 text-amber-900 border-amber-200",
  },
  paused: {
    label: "Paused",
    cls: "bg-slate-100 text-slate-600 border-slate-200",
  },
};

const GROUP_STATUS_BADGES = {
  active: {
    label: "Active",
    cls: "bg-emerald-50 text-emerald-800 border-emerald-200",
  },
  pending_payment: {
    label: "Payment Pending",
    cls: "bg-amber-50 text-amber-900 border-amber-200",
  },
  paused: {
    label: "Paused",
    cls: "bg-slate-100 text-slate-600 border-slate-200",
  },
  cancelled: {
    label: "Cancelled",
    cls: "bg-rose-50 text-rose-700 border-rose-200",
  },
};

export default function Dashboard() {
  const { user, profile, loading: authLoading = false } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();

  // Student multi-track state
  const [stats, setStats] = useState({ attempts: 0, bestScore: null });
  const [studyPlans, setStudyPlans] = useState([]);
  const [groupEnrollments, setGroupEnrollments] = useState([]);
  const [assignedTutors, setAssignedTutors] = useState([]);
  const [invoices, setInvoices] = useState([]);
  const [activeReceipt, setActiveReceipt] = useState(null);
  const [skipSetup, setSkipSetup] = useState(false);
  const [inlineOneOnOne, setInlineOneOnOne] = useState(false);

  // Scoped live & upcoming sessions (auto-synced via Supabase Realtime)
  const [liveSessions, setLiveSessions] = useState([]);
  const knownLiveIdsRef = useRef(new Set());

  // Tutor / Admin active teaching state
  const [activeTeachingPlans, setActiveTeachingPlans] = useState([]);
  const [assignedGroupClasses, setAssignedGroupClasses] = useState([]);
  const [groupRosters, setGroupRosters] = useState([]);
  const [tutorDayFilter, setTutorDayFilter] = useState("All");
  const [tutorTrackFilter, setTutorTrackFilter] = useState("all"); // all | one_on_one | program | general_class
  const [tutorSearch, setTutorSearch] = useState("");
  const [rosterModalClass, setRosterModalClass] = useState(null);
  const [launchingSlotId, setLaunchingSlotId] = useState(null);

  // First-time Google Meet Link prompt when a timetable slot has no default link yet
  const [meetPromptModal, setMeetPromptModal] = useState(null); // { slot, url, saveAsDefault }

  const [dataLoaded, setDataLoaded] = useState(false);

  const role = profile?.role || "student";
  const isAdmin = ["admin", "super_admin"].includes(role);
  const isTutor = role === "tutor";
  const isStudent = !isAdmin && !isTutor;

  const firstName =
    profile?.full_name?.split(" ")[0] ||
    user?.email?.split("@")[0] ||
    "Scholar";
  const displayName =
    profile?.full_name || user?.email?.split("@")[0] || "Instructor";

  const loadDashboardData = useCallback(async () => {
    if (authLoading) return;
    if (!user) {
      setDataLoaded(true);
      return;
    }

    if (isStudent) {
      const [
        { data: attemptRows },
        { data: planRows, error: planErr },
        { data: groupEnrollRows, error: groupErr },
        { data: invRows, error: invErr },
        { data: liveRows, error: liveErr },
        { data: tutorRows, error: tutorErr },
      ] = await Promise.all([
        supabase
          .from("quiz_attempts")
          .select("score, total_questions")
          .eq("student_id", user.id),
        supabase
          .from("student_course_plans")
          .select(
            "id, subject_name, frequency_type, contacts_count, duration_minutes, status, hourly_rate_ngn, weeks_per_month, curriculum_track, class_level, exam_focus, course_appointments(id, frequency_type, day_of_week, appointment_date, start_time, end_time)"
          )
          .eq("student_id", user.id)
          .order("created_at", { ascending: true }),
        supabase
          .from("group_enrollments")
          .select("*, group_classes(*)")
          .eq("student_id", user.id)
          .neq("status", "cancelled")
          .order("enrolled_at", { ascending: false }),
        supabase
          .from("invoices")
          .select("*")
          .eq("student_id", user.id)
          .order("created_at", { ascending: false }),
        supabase
          .from("live_sessions")
          .select("*")
          .in("status", ["live", "scheduled"])
          .order("scheduled_at", { ascending: true }),
        supabase.rpc("get_my_assigned_tutors"),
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
      if (!groupErr) setGroupEnrollments(groupEnrollRows || []);
      if (!invErr) setInvoices(invRows || []);
      if (!tutorErr && Array.isArray(tutorRows)) setAssignedTutors(tutorRows);
      if (!liveErr) {
        const rows = liveRows || [];
        knownLiveIdsRef.current = new Set(
          rows.filter((s) => s.status === "live").map((s) => s.id)
        );
        setLiveSessions(rows);
      }
    } else if (isTutor) {
      // Strictly scoped to this tutor's assigned 1-on-1 plans & assigned group classes
      const [
        { data: assignedPlans, error: planErr },
        { data: tutorLinks, error: linkErr },
        { data: activeEnrollRows, error: enrollErr },
        { data: liveRows, error: liveErr },
      ] = await Promise.all([
        supabase
          .from("student_course_plans")
          .select(
            "id, student_id, student_name, subject_name, frequency_type, contacts_count, duration_minutes, status, curriculum_track, class_level, exam_focus, notes, default_meeting_url, course_appointments(id, frequency_type, day_of_week, appointment_date, start_time, end_time)"
          )
          .in("status", ["active", "confirmed"])
          .eq("assigned_tutor_id", user.id)
          .order("created_at", { ascending: false }),
        supabase
          .from("group_class_tutors")
          .select("class_id, group_classes(*)")
          .eq("tutor_id", user.id),
        supabase
          .from("group_enrollments")
          .select("*")
          .eq("status", "active")
          .order("enrolled_at", { ascending: false }),
        supabase
          .from("live_sessions")
          .select("*")
          .in("status", ["live", "scheduled"])
          .order("scheduled_at", { ascending: true }),
      ]);

      if (!planErr) setActiveTeachingPlans(assignedPlans || []);
      if (!linkErr) {
        const classesList = (tutorLinks || [])
          .map((row) => row.group_classes)
          .filter(Boolean);
        setAssignedGroupClasses(classesList);
      }
      if (!enrollErr) setGroupRosters(activeEnrollRows || []);
      if (!liveErr) {
        const rows = liveRows || [];
        knownLiveIdsRef.current = new Set(
          rows.filter((s) => s.status === "live").map((s) => s.id)
        );
        setLiveSessions(rows);
      }
    } else {
      // Admin / Super Admin overview across all active 1-on-1 and active group classes
      const [
        { data: activePlans, error: planErr },
        { data: activeClasses, error: classErr },
        { data: activeEnrollRows, error: enrollErr },
        { data: liveRows, error: liveErr },
      ] = await Promise.all([
        supabase
          .from("student_course_plans")
          .select(
            "id, student_id, student_name, subject_name, frequency_type, contacts_count, duration_minutes, status, curriculum_track, class_level, exam_focus, notes, default_meeting_url, course_appointments(id, frequency_type, day_of_week, appointment_date, start_time, end_time)"
          )
          .in("status", ["active", "confirmed"])
          .order("created_at", { ascending: false }),
        supabase
          .from("group_classes")
          .select("*")
          .eq("is_active", true)
          .order("created_at", { ascending: false }),
        supabase
          .from("group_enrollments")
          .select("*")
          .eq("status", "active")
          .order("enrolled_at", { ascending: false }),
        supabase
          .from("live_sessions")
          .select("*")
          .in("status", ["live", "scheduled"])
          .order("scheduled_at", { ascending: true }),
      ]);

      if (!planErr) setActiveTeachingPlans(activePlans || []);
      if (!classErr) setAssignedGroupClasses(activeClasses || []);
      if (!enrollErr) setGroupRosters(activeEnrollRows || []);
      if (!liveErr) {
        const rows = liveRows || [];
        knownLiveIdsRef.current = new Set(
          rows.filter((s) => s.status === "live").map((s) => s.id)
        );
        setLiveSessions(rows);
      }
    }

    setDataLoaded(true);
  }, [user, authLoading, isStudent, isTutor]);

  useEffect(() => {
    loadDashboardData();
  }, [loadDashboardData]);

  // Realtime sync for live_sessions so "Live Right Now" appears instantly without refreshing
  const refreshLiveSessions = useCallback(async () => {
    if (!user?.id) return;
    const { data, error } = await supabase
      .from("live_sessions")
      .select("*")
      .in("status", ["live", "scheduled"])
      .order("scheduled_at", { ascending: true });

    if (error || !Array.isArray(data)) return;

    const newlyLive = data.filter(
      (s) => s.status === "live" && !knownLiveIdsRef.current.has(s.id)
    );

    knownLiveIdsRef.current = new Set(
      data.filter((s) => s.status === "live").map((s) => s.id)
    );
    setLiveSessions(data);

    if (isStudent && newlyLive.length > 0) {
      const first = newlyLive[0];
      toast.success(
        `"${first.title}" just went LIVE on Google Meet! Tap Join Google Meet Now above.`,
        "Class Live Now",
        6500
      );
    }
  }, [user?.id, isStudent, toast]);

  useEffect(() => {
    if (!user?.id || authLoading) return;

    const rtChannel = supabase
      .channel(`dashboard-live-sessions-${user.id}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "live_sessions",
        },
        () => {
          refreshLiveSessions();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(rtChannel);
    };
  }, [user?.id, authLoading, refreshLiveSessions]);

  // Close open dashboard modals with Escape
  useEffect(() => {
    if (!meetPromptModal && !rosterModalClass) return;
    function onKeyDown(e) {
      if (e.key === "Escape") {
        if (!launchingSlotId) setMeetPromptModal(null);
        setRosterModalClass(null);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [meetPromptModal, rosterModalClass, launchingSlotId]);

  // Active live rooms mapped by plan_id / group_class_id for instant rejoin detection
  const activeLiveByPlanId = useMemo(() => {
    const map = {};
    liveSessions.forEach((s) => {
      if (s.status === "live" && s.plan_id) {
        map[s.plan_id] = s;
      }
    });
    return map;
  }, [liveSessions]);

  const activeLiveByClassId = useMemo(() => {
    const map = {};
    liveSessions.forEach((s) => {
      if (s.status === "live" && s.group_class_id) {
        map[s.group_class_id] = s;
      }
    });
    return map;
  }, [liveSessions]);

  // Live Now & Up Next sessions for banners
  const liveNowSessions = useMemo(() => {
    return liveSessions.filter((s) => s.status === "live");
  }, [liveSessions]);

  const nextScheduledSession = useMemo(() => {
    const cutoff = Date.now() - 2 * 60 * 60 * 1000;
    return (
      liveSessions.find(
        (s) =>
          s.status === "scheduled" &&
          new Date(s.scheduled_at).getTime() >= cutoff
      ) || null
    );
  }, [liveSessions]);

  // Group active enrollments by class_id for Tutor/Admin rosters
  const rosterByClassId = useMemo(() => {
    const map = {};
    groupRosters.forEach((enr) => {
      if (!map[enr.class_id]) map[enr.class_id] = [];
      map[enr.class_id].push(enr);
    });
    return map;
  }, [groupRosters]);

  // Merge assigned 1-on-1 appointments + assigned Program/General Class timetable slots
  const teachingSessions = useMemo(() => {
    const rows = [];

    activeTeachingPlans.forEach((plan) => {
      const studentName = plan.student_name || "Enrolled Student";
      const levelBadge = formatLevelBadge(
        plan.class_level,
        plan.exam_focus,
        plan.curriculum_track
      );
      (plan.course_appointments || []).forEach((appt) => {
        const durMins = getSlotDurationMinutes(
          appt.start_time,
          appt.end_time,
          plan.duration_minutes || 60
        );
        rows.push({
          id: `1on1-${appt.id}`,
          trackType: "one_on_one",
          title: plan.subject_name,
          subtitle: studentName,
          levelBadge,
          frequencyType: appt.frequency_type,
          dayOfWeek: appt.day_of_week,
          appointmentDate: appt.appointment_date,
          startTime: appt.start_time,
          endTime: appt.end_time,
          durationMinutes: durMins,
          durationLabel: formatDurationLabel(durMins),
          plan,
          groupClass: null,
          defaultMeetingUrl: plan.default_meeting_url || "",
          studentCount: 1,
          existingLive: activeLiveByPlanId[plan.id] || null,
        });
      });
    });

    assignedGroupClasses.forEach((cls) => {
      const enrolledStudents = rosterByClassId[cls.id] || [];
      const slots = Array.isArray(cls.schedule_slots) ? cls.schedule_slots : [];
      slots.forEach((slot, idx) => {
        const freq =
          slot.frequency_type || (slot.appointment_date ? "monthly" : "weekly");
        const durMins = getSlotDurationMinutes(
          slot.start_time,
          slot.end_time,
          60
        );
        rows.push({
          id: `group-${cls.id}-${idx}`,
          trackType:
            cls.class_type === "general_class" ? "general_class" : "program",
          title: cls.title,
          subtitle: `${enrolledStudents.length} active ${
            enrolledStudents.length === 1 ? "student" : "students"
          }`,
          levelBadge: (cls.target_levels || []).slice(0, 3).join(" • "),
          frequencyType: freq,
          dayOfWeek: slot.day_of_week,
          appointmentDate: slot.appointment_date,
          startTime: slot.start_time,
          endTime: slot.end_time,
          durationMinutes: durMins,
          durationLabel: formatDurationLabel(durMins),
          plan: null,
          groupClass: cls,
          defaultMeetingUrl: cls.default_meeting_url || "",
          studentCount: enrolledStudents.length,
          existingLive: activeLiveByClassId[cls.id] || null,
        });
      });
    });

    return rows.sort((a, b) =>
      String(a.startTime || "").localeCompare(String(b.startTime || ""))
    );
  }, [
    activeTeachingPlans,
    assignedGroupClasses,
    rosterByClassId,
    activeLiveByPlanId,
    activeLiveByClassId,
  ]);

  const filteredTeachingSessions = useMemo(() => {
    const term = tutorSearch.trim().toLowerCase();
    return teachingSessions.filter((s) => {
      const matchesTrack =
        tutorTrackFilter === "all" || s.trackType === tutorTrackFilter;
      const matchesDay =
        tutorDayFilter === "All" ||
        (tutorDayFilter === "Dated"
          ? s.frequencyType === "monthly"
          : s.dayOfWeek === tutorDayFilter);

      const matchesSearch =
        !term ||
        s.title.toLowerCase().includes(term) ||
        s.subtitle.toLowerCase().includes(term) ||
        s.levelBadge.toLowerCase().includes(term);

      return matchesTrack && matchesDay && matchesSearch;
    });
  }, [teachingSessions, tutorTrackFilter, tutorDayFilter, tutorSearch]);

  const tutorMetrics = useMemo(() => {
    const uniquePrivateStudents = new Set(
      activeTeachingPlans.map((p) => p.student_id)
    ).size;
    return {
      privateStudents: uniquePrivateStudents,
      groupClasses: assignedGroupClasses.length,
      slots: teachingSessions.length,
    };
  }, [activeTeachingPlans, assignedGroupClasses, teachingSessions]);

  // Shared helper: creates live_sessions row with Google Meet URL & launches Meet
  async function launchSlotWithGoogleMeet(slot, parsedMeet, saveAsDefault) {
    setLaunchingSlotId(slot.id);
    try {
      const nowIso = new Date().toISOString();

      let payload;
      if (slot.trackType === "one_on_one" && slot.plan) {
        payload = {
          tutor_id: user.id,
          tutor_name: displayName,
          session_type: "one_on_one",
          plan_id: slot.plan.id,
          student_id: slot.plan.student_id,
          student_name: slot.plan.student_name || "Student",
          subject_name: slot.plan.subject_name,
          class_title: `${slot.plan.subject_name} (1-on-1)`,
          group_class_id: null,
          title: `${slot.plan.subject_name} — ${
            slot.plan.student_name || "1-on-1 Session"
          }`,
          room_name: parsedMeet.code,
          meeting_url: parsedMeet.url,
          scheduled_at: nowIso,
          duration_minutes: slot.durationMinutes || 60,
          status: "live",
        };
      } else if (slot.groupClass) {
        const defaultSubject =
          slot.groupClass.subject_mode === "fixed"
            ? slot.groupClass.fixed_subjects?.[0] || null
            : slot.groupClass.required_subjects?.[0] || null;
        const dayTag =
          slot.frequencyType === "weekly" && slot.dayOfWeek
            ? `${slot.dayOfWeek} Live Session`
            : "Live Session";

        payload = {
          tutor_id: user.id,
          tutor_name: displayName,
          session_type:
            slot.groupClass.class_type === "general_class"
              ? "general_class"
              : "program",
          group_class_id: slot.groupClass.id,
          class_title: slot.groupClass.title,
          subject_name: defaultSubject,
          plan_id: null,
          student_id: null,
          student_name: null,
          title: `${slot.groupClass.title} — ${dayTag}`,
          room_name: parsedMeet.code,
          meeting_url: parsedMeet.url,
          scheduled_at: nowIso,
          duration_minutes: slot.durationMinutes || 60,
          status: "live",
        };
      } else {
        throw new Error("Could not resolve class details for this slot.");
      }

      const { data: created, error: insErr } = await supabase
        .from("live_sessions")
        .insert([payload])
        .select("*")
        .single();

      if (insErr) throw insErr;

      // Best-effort save as default link for future 1-click launches
      if (saveAsDefault) {
        if (slot.trackType === "one_on_one" && slot.plan) {
          const { error: defErr } = await supabase
            .from("student_course_plans")
            .update({ default_meeting_url: parsedMeet.url })
            .eq("id", slot.plan.id);
          if (!defErr) {
            setActiveTeachingPlans((prev) =>
              prev.map((p) =>
                p.id === slot.plan.id
                  ? { ...p, default_meeting_url: parsedMeet.url }
                  : p
              )
            );
          }
        } else if (slot.groupClass) {
          const { error: defErr } = await supabase
            .from("group_classes")
            .update({ default_meeting_url: parsedMeet.url })
            .eq("id", slot.groupClass.id);
          if (!defErr) {
            setAssignedGroupClasses((prev) =>
              prev.map((c) =>
                c.id === slot.groupClass.id
                  ? { ...c, default_meeting_url: parsedMeet.url }
                  : c
              )
            );
          }
        }
      }

      setMeetPromptModal(null);
      toast.success(
        `"${created.title}" is now LIVE on Google Meet!`,
        "Classroom Live"
      );
      window.open(created.meeting_url, "_blank", "noopener,noreferrer");
      navigate(`/dashboard/live?join=${created.id}`);
    } catch (err) {
      toast.error(
        err.message || "Could not launch live classroom.",
        "Launch Failed"
      );
    } finally {
      setLaunchingSlotId(null);
    }
  }

  // 1-Click Live Classroom Launcher for Tutors & Admins
  async function handleOneClickStartLive(slot) {
    if (slot.existingLive) {
      if (slot.existingLive.meeting_url) {
        window.open(
          slot.existingLive.meeting_url,
          "_blank",
          "noopener,noreferrer"
        );
      }
      toast.info(
        `Rejoining active classroom "${slot.existingLive.title}".`,
        "Opening Google Meet"
      );
      navigate(`/dashboard/live?join=${slot.existingLive.id}`);
      return;
    }

    // If a valid default Google Meet link is already saved, launch in 1 click!
    const savedCheck = parseGoogleMeetLink(slot.defaultMeetingUrl || "");
    if (savedCheck.ok) {
      await launchSlotWithGoogleMeet(slot, savedCheck, false);
      return;
    }

    // Otherwise prompt once to attach & remember the Google Meet link
    setMeetPromptModal({
      slot,
      url: "",
      saveAsDefault: true,
    });
  }

  async function handleSubmitMeetPrompt(e) {
    e.preventDefault();
    if (!meetPromptModal?.slot) return;

    const parsedMeet = parseGoogleMeetLink(meetPromptModal.url);
    if (!parsedMeet.ok) {
      toast.error(parsedMeet.error, "Invalid Google Meet Link");
      return;
    }

    await launchSlotWithGoogleMeet(
      meetPromptModal.slot,
      parsedMeet,
      meetPromptModal.saveAsDefault
    );
  }

  if (authLoading || !dataLoaded) {
    return (
      <div className="max-w-6xl mx-auto px-4 py-20 text-center text-sm text-navy/60">
        Loading your workspace...
      </div>
    );
  }

  // ==================== 1. FIRST-TIME STUDENT TRACK CHOOSER ====================
  const hasAnyEnrollment =
    studyPlans.length > 0 || groupEnrollments.length > 0;

  if (isStudent && !hasAnyEnrollment && !skipSetup) {
    if (inlineOneOnOne) {
      return (
        <div className="max-w-4xl mx-auto px-4 pt-6 pb-24 space-y-4">
          <div className="rounded-2xl bg-navy text-cream px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-md">
            <div>
              <p className="text-[11px] uppercase tracking-widest text-gold font-bold">
                1-on-1 Private Tutoring Setup
              </p>
              <p className="text-sm text-cream/90 mt-0.5">
                Choose your class level, subjects, sessions/week, and preferred
                session length.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setInlineOneOnOne(false)}
              className="text-xs font-bold text-gold hover:underline shrink-0 self-start sm:self-auto"
            >
              ← Choose another track
            </button>
          </div>
          <StudyPlanSetup onComplete={loadDashboardData} />
        </div>
      );
    }

    return (
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-10 pb-24 space-y-7">
        <div className="rounded-3xl bg-navy text-cream p-7 sm:p-9 shadow-lg flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <p className="text-xs uppercase tracking-widest text-gold font-bold">
              Welcome to {SITE.brandName}
            </p>
            <h1 className="text-2xl sm:text-3xl font-bold text-white">
              How would you like to learn, {firstName}?
            </h1>
            <p className="text-xs sm:text-sm text-cream/75 max-w-xl">
              Pick a starting track below—you can enroll in multiple tracks at
              once (for example, a JAMB Exam Program plus a 1-on-1 Mathematics
              tutor).
            </p>
          </div>
          <button
            type="button"
            onClick={() => setSkipSetup(true)}
            className="text-xs font-bold text-gold hover:underline shrink-0 self-start sm:self-auto"
          >
            Skip to dashboard →
          </button>
        </div>

        <div className="grid md:grid-cols-3 gap-5">
          {/* Track 1: Exam Programs */}
          <Link
            to="/dashboard/programs"
            className="group bg-white rounded-3xl border border-navy/10 p-6 shadow-sm hover:border-gold transition-all flex flex-col justify-between gap-5"
          >
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="w-12 h-12 rounded-2xl bg-navy text-gold flex items-center justify-center">
                  <GraduationCap className="w-6 h-6" />
                </div>
                <span className="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 text-[10px] font-bold uppercase">
                  Instant Pay
                </span>
              </div>
              <h2 className="text-xl font-bold text-navy group-hover:text-gold transition-colors">
                Exam Programs
              </h2>
              <p className="text-xs sm:text-sm text-ink/75 leading-relaxed">
                Join fixed-price group cohorts like our JAMB 4-Subject Bundle,
                WAEC Intensive, or IGCSE/SAT prep with a structured timetable.
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 text-sm font-bold text-navy group-hover:text-gold">
              Browse Programs <ArrowRight className="w-4 h-4" />
            </span>
          </Link>

          {/* Track 2: General Classes */}
          <Link
            to="/dashboard/programs"
            className="group bg-white rounded-3xl border border-navy/10 p-6 shadow-sm hover:border-gold transition-all flex flex-col justify-between gap-5"
          >
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="w-12 h-12 rounded-2xl bg-sky-100 text-sky-900 flex items-center justify-center">
                  <Layers className="w-6 h-6" />
                </div>
                <span className="px-2.5 py-1 rounded-full bg-sky-50 text-sky-800 border border-sky-200 text-[10px] font-bold uppercase">
                  Free &amp; Paid
                </span>
              </div>
              <h2 className="text-xl font-bold text-navy group-hover:text-gold transition-colors">
                General Classes
              </h2>
              <p className="text-xs sm:text-sm text-ink/75 leading-relaxed">
                Hop into open weekend drills, subject masterclasses, and group
                revision sessions set up by our instructors—activate instantly.
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 text-sm font-bold text-navy group-hover:text-gold">
              Explore General Classes <ArrowRight className="w-4 h-4" />
            </span>
          </Link>

          {/* Track 3: 1-on-1 Private Tutoring */}
          <button
            type="button"
            onClick={() => setInlineOneOnOne(true)}
            className="group text-left bg-white rounded-3xl border border-navy/10 p-6 shadow-sm hover:border-gold transition-all flex flex-col justify-between gap-5"
          >
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="w-12 h-12 rounded-2xl bg-gold/20 text-navy flex items-center justify-center">
                  <Calendar className="w-6 h-6" />
                </div>
                <span className="px-2.5 py-1 rounded-full bg-amber-50 text-amber-900 border border-amber-200 text-[10px] font-bold uppercase">
                  Custom Pace
                </span>
              </div>
              <h2 className="text-xl font-bold text-navy group-hover:text-gold transition-colors">
                1-on-1 Private Tutoring
              </h2>
              <p className="text-xs sm:text-sm text-ink/75 leading-relaxed">
                Pick your exact subjects, sessions per week, 1 hr–2 hr duration,
                and private appointment times with a dedicated tutor.
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 text-sm font-bold text-navy group-hover:text-gold">
              Build 1-on-1 Schedule <ArrowRight className="w-4 h-4" />
            </span>
          </button>
        </div>
      </div>
    );
  }

  // ==================== 2. TUTOR & ADMIN WORKSPACE ====================
  if (isTutor || isAdmin) {
    const workspaceCards = [
      {
        title: "Live Classrooms",
        description:
          "Launch or join scheduled 1-on-1 or group Google Meet classes and log attendance right inside the portal.",
        icon: Video,
        to: "/dashboard/live",
        cta: "Open Live Classes",
      },
      {
        title: "Study Materials",
        description:
          "Upload PDF lecture notes, worksheets, past questions, or class replay links for your students.",
        icon: FolderOpen,
        to: "/dashboard/materials",
        cta: "Share Materials",
      },
      {
        title: "Tutor Chat",
        description:
          "Respond to student questions, share revision tips, and follow up on homework.",
        icon: MessageSquare,
        to: "/dashboard/chat",
        cta: "Open Chat Channels",
      },
      {
        title: "CBT Mock Quizzes",
        description:
          "Create CSV-powered mock exams and track student performance on the live scoreboard.",
        icon: ClipboardCheck,
        to: "/dashboard/quizzes",
        cta: "Open CBT Center",
      },
    ];

    const activeRosterList = rosterModalClass
      ? rosterByClassId[rosterModalClass.id] || []
      : [];

    const ongoingStaffLive = liveNowSessions[0] || null;

    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 pb-24 space-y-8">
        {/* Clean Header */}
        <section className="rounded-3xl bg-navy text-cream p-6 sm:p-8 shadow-lg flex flex-col md:flex-row md:items-center justify-between gap-5">
          <div className="flex items-start gap-4">
            <Link
              to="/dashboard/profile"
              title="Edit Profile & Photo"
              className="shrink-0 mt-0.5 hover:opacity-90 transition-opacity"
            >
              <UserAvatar
                src={profile?.avatar_url}
                name={profile?.full_name}
                email={user?.email}
                size="lg"
                className="ring-2 ring-gold/50"
              />
            </Link>
            <div className="space-y-1.5">
              <span className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-gold text-navy text-[11px] font-bold uppercase tracking-wider">
                {isAdmin ? (
                  <>
                    <Shield className="w-3.5 h-3.5" />
                    {role === "super_admin" ? "Super Admin" : "Admin"} Overview
                  </>
                ) : (
                  <>
                    <GraduationCap className="w-3.5 h-3.5" /> Tutor Workspace
                  </>
                )}
              </span>
              <h1 className="text-2xl sm:text-3xl font-bold text-white">
                Welcome back, {firstName}
              </h1>
              <p className="text-xs sm:text-sm text-cream/75 max-w-xl">
                {isAdmin
                  ? "Jump into your Admin Control Center to manage subjects, programs, tutor assignments, and invoices—or launch any Google Meet classroom below in one tap."
                  : "Launch any assigned 1-on-1 or group Google Meet classroom in one tap, share study materials, and manage your timetable below."}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {isAdmin && (
              <Link
                to="/dashboard/admin"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gold text-navy text-xs sm:text-sm font-bold hover:opacity-95 transition-opacity"
              >
                <Shield className="w-4 h-4" /> Open Admin Control Center
              </Link>
            )}
            <Link
              to="/dashboard/materials"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/10 text-cream text-xs sm:text-sm font-bold hover:bg-white/20 transition-colors"
            >
              <FolderOpen className="w-4 h-4 text-gold" /> Materials
            </Link>
            <Link
              to="/dashboard/live"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/10 text-cream text-xs sm:text-sm font-bold hover:bg-white/20 transition-colors"
            >
              <Video className="w-4 h-4 text-gold" /> Live Classrooms
            </Link>
          </div>
        </section>

        {/* Active Live Room Alert for Staff */}
        {ongoingStaffLive && (
          <section className="rounded-2xl bg-emerald-50 border border-emerald-300 px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
            <div className="flex items-center gap-3 min-w-0">
              <span className="w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
                <Radio className="w-4 h-4 animate-pulse" />
              </span>
              <div className="min-w-0">
                <p className="text-[11px] uppercase tracking-wider font-extrabold text-emerald-800">
                  Google Meet Classroom Live
                  {liveNowSessions.length > 1
                    ? ` (+${liveNowSessions.length - 1} more)`
                    : ""}
                </p>
                <p className="text-sm font-bold text-navy truncate">
                  {ongoingStaffLive.title}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {ongoingStaffLive.meeting_url && (
                <a
                  href={ongoingStaffLive.meeting_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs sm:text-sm font-bold transition-colors"
                >
                  <ExternalLink className="w-4 h-4" /> Open Google Meet
                </a>
              )}
              <Link
                to={`/dashboard/live?join=${ongoingStaffLive.id}`}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-navy hover:bg-navy-light text-cream text-xs sm:text-sm font-bold transition-colors"
              >
                <Video className="w-4 h-4 text-gold" /> End / Log Controls
              </Link>
            </div>
          </section>
        )}

        {/* Teaching KPIs */}
        <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="p-5 rounded-2xl bg-white border border-navy/10 shadow-sm flex items-center justify-between">
            <div>
              <p className="text-[11px] uppercase tracking-wider font-bold text-navy/60">
                {isTutor ? "Assigned 1-on-1 Students" : "Active 1-on-1 Students"}
              </p>
              <p className="text-2xl font-bold text-navy mt-1">
                {tutorMetrics.privateStudents}
              </p>
            </div>
            <Users className="w-7 h-7 text-gold" />
          </div>

          <div className="p-5 rounded-2xl bg-white border border-navy/10 shadow-sm flex items-center justify-between">
            <div>
              <p className="text-[11px] uppercase tracking-wider font-bold text-navy/60">
                {isTutor
                  ? "Assigned Programs & Classes"
                  : "Active Programs & Classes"}
              </p>
              <p className="text-2xl font-bold text-navy mt-1">
                {tutorMetrics.groupClasses}
              </p>
            </div>
            <Layers className="w-7 h-7 text-gold" />
          </div>

          <div className="p-5 rounded-2xl bg-white border border-navy/10 shadow-sm flex items-center justify-between">
            <div>
              <p className="text-[11px] uppercase tracking-wider font-bold text-navy/60">
                Scheduled Timetable Slots
              </p>
              <p className="text-2xl font-bold text-navy mt-1">
                {tutorMetrics.slots}
              </p>
            </div>
            <Clock className="w-7 h-7 text-gold" />
          </div>
        </section>

        {/* Quick-Launch Tools */}
        <section className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {workspaceCards.map((card) => {
            const Icon = card.icon;
            return (
              <Link
                key={card.title}
                to={card.to}
                className="group p-6 rounded-3xl bg-white border border-navy/10 shadow-sm hover:border-gold transition-all flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <div className="w-11 h-11 rounded-2xl bg-navy text-gold flex items-center justify-center">
                    <Icon className="w-5 h-5" />
                  </div>
                  <h2 className="text-lg font-bold text-navy group-hover:text-gold transition-colors">
                    {card.title}
                  </h2>
                  <p className="text-xs sm:text-sm text-ink/70 leading-relaxed">
                    {card.description}
                  </p>
                </div>
                <span className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold text-navy group-hover:text-gold">
                  {card.cta} <ArrowRight className="w-4 h-4" />
                </span>
              </Link>
            );
          })}
        </section>

        {/* Unified Active Teaching Schedule with 1-Click Live Launch */}
        <section className="bg-white rounded-3xl border border-navy/10 shadow-sm p-6 sm:p-7 space-y-5">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div>
              <span className="text-xs uppercase tracking-widest text-gold font-bold">
                {isTutor ? "Your Assigned Timetable" : "Active Platform Timetable"}
              </span>
              <h2 className="text-xl font-bold text-navy mt-0.5">
                1-on-1 Appointments, Programs &amp; General Classes
              </h2>
              <p className="text-xs sm:text-sm text-ink/70">
                Tap <strong>Start Live Class</strong> on any card below to launch
                its scoped Google Meet classroom immediately.
              </p>
            </div>

            <div className="relative w-full lg:w-72">
              <Search className="w-4 h-4 text-navy/40 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={tutorSearch}
                onChange={(e) => setTutorSearch(e.target.value)}
                placeholder="Search student, class, subject..."
                className="w-full pl-10 pr-4 py-2 rounded-xl border border-navy/15 text-sm focus:outline-none focus:border-gold"
              />
            </div>
          </div>

          {/* Track & Day Filters */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex gap-1.5 overflow-x-auto pb-1">
              {[
                { key: "all", label: "All Tracks" },
                { key: "one_on_one", label: "1-on-1" },
                { key: "program", label: "Programs" },
                { key: "general_class", label: "General Classes" },
              ].map((t) => (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => setTutorTrackFilter(t.key)}
                  className={`shrink-0 px-3 py-1.5 rounded-xl text-xs font-bold transition-colors ${
                    tutorTrackFilter === t.key
                      ? "bg-gold text-navy"
                      : "bg-cream text-navy/75 border border-navy/10 hover:border-gold"
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <div className="flex gap-1.5 overflow-x-auto pb-1">
              {DAYS_FILTER.map((day) => (
                <button
                  key={day}
                  type="button"
                  onClick={() => setTutorDayFilter(day)}
                  className={`shrink-0 px-3 py-1.5 rounded-full text-xs font-bold transition-colors ${
                    tutorDayFilter === day
                      ? "bg-navy text-cream"
                      : "bg-cream text-navy/75 border border-navy/10 hover:border-gold"
                  }`}
                >
                  {day === "Dated" ? "Dates" : day}
                </button>
              ))}
            </div>
          </div>

          {filteredTeachingSessions.length === 0 ? (
            <div className="py-10 text-center text-sm text-ink/65 bg-cream/50 rounded-2xl border border-navy/10">
              {teachingSessions.length === 0
                ? isTutor
                  ? "You have no assigned 1-on-1 students or group classes yet. Admin will assign your schedule shortly."
                  : "No active student appointments or group classes scheduled yet."
                : "No scheduled sessions match your current filter."}
            </div>
          ) : (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredTeachingSessions.map((session) => {
                const trackStyle =
                  session.trackType === "program"
                    ? { label: "Program", cls: "bg-navy text-gold" }
                    : session.trackType === "general_class"
                    ? {
                        label: "General Class",
                        cls: "bg-sky-100 text-sky-900",
                      }
                    : { label: "1-on-1", cls: "bg-gold/25 text-navy" };

                const isLaunching = launchingSlotId === session.id;
                const hasLiveNow = Boolean(session.existingLive);
                const hasSavedMeet = Boolean(session.defaultMeetingUrl);

                return (
                  <div
                    key={session.id}
                    className={`p-4 rounded-2xl border space-y-3 flex flex-col justify-between transition-all ${
                      hasLiveNow
                        ? "bg-emerald-50/50 border-emerald-300"
                        : "bg-cream/60 border-navy/10"
                    }`}
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${trackStyle.cls}`}
                        >
                          {trackStyle.label}
                        </span>
                        <span className="px-2.5 py-0.5 rounded-full bg-navy text-gold font-mono text-[11px] font-bold shrink-0">
                          {format12Hour(session.startTime)}–
                          {format12Hour(session.endTime)}
                        </span>
                      </div>

                      <p className="font-bold text-navy text-sm pt-0.5">
                        {session.title}
                      </p>

                      <p className="text-xs font-semibold text-navy/80">
                        {session.subtitle}
                      </p>

                      <div className="flex flex-wrap items-center gap-1.5">
                        {session.levelBadge && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white border border-navy/10 text-[11px] font-bold text-navy/80">
                            <GraduationCap className="w-3 h-3 text-gold" />
                            {session.levelBadge}
                          </span>
                        )}
                        {hasSavedMeet && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-[10px] font-bold text-emerald-800">
                            <Link2 className="w-2.5 h-2.5" /> Meet Saved
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="space-y-2.5 pt-2 border-t border-navy/10">
                      <div className="flex items-center justify-between text-xs text-ink/70 gap-2">
                        <span className="inline-flex items-center gap-1 font-semibold text-navy">
                          <Calendar className="w-3.5 h-3.5 text-gold" />
                          {session.frequencyType === "weekly"
                            ? `Every ${session.dayOfWeek}`
                            : session.appointmentDate}
                        </span>

                        {session.groupClass ? (
                          <button
                            type="button"
                            onClick={() =>
                              setRosterModalClass(session.groupClass)
                            }
                            className="text-[11px] font-bold text-gold hover:underline"
                          >
                            Roster ({session.studentCount}) →
                          </button>
                        ) : (
                          <span className="text-[11px] font-semibold">
                            {session.durationLabel}
                          </span>
                        )}
                      </div>

                      <button
                        type="button"
                        disabled={Boolean(launchingSlotId)}
                        onClick={() => handleOneClickStartLive(session)}
                        className={`w-full inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl text-xs font-bold transition-colors disabled:opacity-50 ${
                          hasLiveNow
                            ? "bg-emerald-700 hover:bg-emerald-800 text-white"
                            : "bg-navy hover:bg-navy-light text-cream"
                        }`}
                      >
                        {hasLiveNow ? (
                          <>
                            <Radio className="w-3.5 h-3.5 animate-pulse" />
                            Rejoin Google Meet
                          </>
                        ) : (
                          <>
                            <Video className="w-3.5 h-3.5 text-gold" />
                            {isLaunching
                              ? "Launching Meet..."
                              : "Start Live Class Now"}
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* First-Time Google Meet Link Prompt Modal */}
        {meetPromptModal && (
          <div
            className="fixed inset-0 z-50 bg-navy/60 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={() => !launchingSlotId && setMeetPromptModal(null)}
          >
            <form
              onSubmit={handleSubmitMeetPrompt}
              onClick={(e) => e.stopPropagation()}
              className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-navy/10 space-y-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <span className="text-xs uppercase tracking-widest text-gold font-bold">
                    Google Meet Classroom
                  </span>
                  <h3 className="text-lg font-bold text-navy mt-0.5">
                    Attach Google Meet Link
                  </h3>
                  <p className="text-xs text-ink/70 mt-0.5">
                    {meetPromptModal.slot.title} •{" "}
                    {meetPromptModal.slot.subtitle}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setMeetPromptModal(null)}
                  className="text-navy/50 hover:text-navy"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-xs font-bold uppercase tracking-wider text-navy/70">
                    Google Meet URL or Code *
                  </label>
                  <a
                    href="https://meet.google.com/new"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-bold text-gold hover:underline"
                  >
                    <ExternalLink className="w-3 h-3" /> Create New Meet Link
                  </a>
                </div>

                <input
                  type="text"
                  required
                  autoFocus
                  placeholder="https://meet.google.com/abc-defg-hij"
                  value={meetPromptModal.url}
                  onChange={(e) =>
                    setMeetPromptModal((prev) =>
                      prev ? { ...prev, url: e.target.value } : null
                    )
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl border border-navy/15 font-mono text-sm text-navy focus:outline-none focus:border-gold"
                />
                <p className="text-[11px] text-ink/65">
                  Tip: Click <strong>Create New Meet Link</strong> above, copy
                  the <span className="font-mono">meet.google.com/xxx-xxxx-xxx</span>{" "}
                  URL, and paste it here.
                </p>
              </div>

              <label className="flex items-center gap-2 text-xs font-semibold text-navy cursor-pointer">
                <input
                  type="checkbox"
                  checked={meetPromptModal.saveAsDefault}
                  onChange={(e) =>
                    setMeetPromptModal((prev) =>
                      prev
                        ? { ...prev, saveAsDefault: e.target.checked }
                        : null
                    )
                  }
                  className="w-4 h-4 accent-navy rounded"
                />
                Remember this Meet link for 1-click launches next time
              </label>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-navy/10">
                <button
                  type="button"
                  disabled={Boolean(launchingSlotId)}
                  onClick={() => setMeetPromptModal(null)}
                  className="px-4 py-2 rounded-xl border border-navy/15 text-navy text-xs font-bold hover:border-gold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={Boolean(launchingSlotId)}
                  className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-navy text-cream text-xs font-bold hover:bg-navy-light disabled:opacity-50"
                >
                  <ExternalLink className="w-3.5 h-3.5 text-gold" />
                  {launchingSlotId
                    ? "Launching..."
                    : "Save & Launch Google Meet"}
                </button>
              </div>
            </form>
          </div>
        )}

        {/* Tutor / Admin Group Class Roster Modal */}
        {rosterModalClass && (
          <div
            className="fixed inset-0 z-50 bg-navy/60 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={() => setRosterModalClass(null)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="bg-white rounded-3xl max-w-xl w-full max-h-[85vh] overflow-y-auto p-6 sm:p-7 shadow-2xl border border-navy/10 space-y-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <span className="text-xs uppercase tracking-widest text-gold font-bold">
                    Enrolled Class Roster
                  </span>
                  <h3 className="text-xl font-bold text-navy mt-0.5">
                    {rosterModalClass.title}
                  </h3>
                  <p className="text-xs text-ink/70">
                    {activeRosterList.length} active{" "}
                    {activeRosterList.length === 1 ? "student" : "students"}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setRosterModalClass(null)}
                  className="text-navy/50 hover:text-navy"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {activeRosterList.length === 0 ? (
                <div className="py-8 text-center text-sm text-ink/65 bg-cream/50 rounded-2xl border border-navy/10">
                  No active students enrolled in this class yet.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {activeRosterList.map((enr) => (
                    <div
                      key={enr.id}
                      className="p-3.5 rounded-2xl bg-cream/60 border border-navy/10 space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className="font-bold text-navy text-sm">
                          {enr.student_name || "Student"}
                        </p>
                        {enr.class_level && (
                          <span className="px-2 py-0.5 rounded-full bg-white border border-navy/10 text-[11px] font-bold text-navy">
                            {enr.class_level}
                          </span>
                        )}
                      </div>
                      {(enr.selected_subjects || []).length > 0 && (
                        <p className="text-xs text-ink/75">
                          <strong>Subjects:</strong>{" "}
                          {enr.selected_subjects.join(", ")}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    );
  }

  // ==================== 3. STUDENT MULTI-TRACK DASHBOARD ====================
  const unpaidInvoices = invoices.filter((i) => i.status === "unpaid");
  const primaryUnpaidInvoice = unpaidInvoices[0] || null;
  const latestPaidInvoice = invoices.find((i) => i.status === "paid");

  const hasPaidInvoice = Boolean(latestPaidInvoice);
  const hasActiveOneOnOne = studyPlans.some((p) =>
    ["active", "confirmed"].includes(p.status)
  );
  const activeGroupEnrollments = groupEnrollments.filter(
    (g) => g.status === "active"
  );
  const hasActiveGroup = activeGroupEnrollments.length > 0;
  const isPortalUnlocked = hasPaidInvoice || hasActiveOneOnOne || hasActiveGroup;

  const activeLiveForStudent = liveNowSessions[0] || null;
  const upNextSession = !activeLiveForStudent ? nextScheduledSession : null;

  const studentLevelBadge = formatLevelBadge(
    studyPlans[0]?.class_level ||
      groupEnrollments[0]?.class_level ||
      profile?.class_level,
    studyPlans[0]?.exam_focus ||
      groupEnrollments[0]?.exam_focus ||
      profile?.exam_focus,
    studyPlans[0]?.curriculum_track ||
      groupEnrollments[0]?.curriculum_track ||
      profile?.curriculum_track
  );

  const stepSubmitted = hasAnyEnrollment;
  const stepApproved =
    Boolean(primaryUnpaidInvoice) ||
    isPortalUnlocked ||
    studyPlans.some((p) =>
      ["invoiced", "active", "confirmed"].includes(p.status)
    );
  const stepPaid = isPortalUnlocked;

  const lockedDestination = primaryUnpaidInvoice
    ? "/dashboard/invoices"
    : !hasAnyEnrollment
    ? "/dashboard/programs"
    : "/dashboard/invoices";

  const studentModules = [
    {
      title: "Live Classes",
      description:
        "Join your scheduled 1-on-1 or group Google Meet classroom and review session notes.",
      icon: Video,
      to: isPortalUnlocked
        ? activeLiveForStudent
          ? `/dashboard/live?join=${activeLiveForStudent.id}`
          : "/dashboard/live"
        : lockedDestination,
      cta: isPortalUnlocked
        ? activeLiveForStudent
          ? "Join Live Now"
          : "Enter Live Class"
        : "Unlock Portal",
      badge: isPortalUnlocked
        ? activeLiveForStudent
          ? "Live Now"
          : "Google Meet"
        : "Locked",
      highlight: Boolean(isPortalUnlocked && activeLiveForStudent),
      locked: !isPortalUnlocked,
    },
    {
      title: "Study Materials",
      description:
        "Download lecture notes, worksheets, past questions, and class replays.",
      icon: FolderOpen,
      to: isPortalUnlocked ? "/dashboard/materials" : lockedDestination,
      cta: isPortalUnlocked ? "Open Materials" : "Unlock Portal",
      badge: isPortalUnlocked ? "Notes & Replays" : "Locked",
      locked: !isPortalUnlocked,
    },
    {
      title: "CBT Practice Quizzes",
      description:
        "Sharpen your exam speed with timed WAEC, JAMB, IGCSE, and SAT mock tests.",
      icon: ClipboardCheck,
      to: isPortalUnlocked ? "/dashboard/quizzes" : lockedDestination,
      cta: isPortalUnlocked ? "Start Practice" : "Unlock Portal",
      badge: isPortalUnlocked ? "Timed CBT" : "Locked",
      locked: !isPortalUnlocked,
    },
    {
      title: "Tutor Chat",
      description:
        "Ask questions, share assignments, and get direct feedback from your tutor.",
      icon: MessageSquare,
      to: isPortalUnlocked ? "/dashboard/chat" : lockedDestination,
      cta: isPortalUnlocked ? "Open Chat" : "Unlock Portal",
      badge: isPortalUnlocked ? "Direct" : "Locked",
      locked: !isPortalUnlocked,
    },
    {
      title: "Invoices & Receipts",
      description:
        "Pay invoices securely with Paystack and download official PDF receipts anytime.",
      icon: Receipt,
      to: "/dashboard/invoices",
      cta: primaryUnpaidInvoice ? "Pay Pending Invoice" : "View Billing",
      badge: primaryUnpaidInvoice
        ? `Due: ${formatNaira(primaryUnpaidInvoice.amount_ngn)}`
        : hasPaidInvoice
        ? "Paid"
        : "Billing",
      highlight: Boolean(primaryUnpaidInvoice),
      locked: false,
    },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 pb-24 space-y-7">
      {/* Compact Welcome Header */}
      <section className="rounded-3xl bg-navy text-cream p-6 sm:p-8 shadow-lg flex flex-col md:flex-row md:items-center justify-between gap-5">
        <div className="flex items-start gap-4">
          <Link
            to="/dashboard/profile"
            title="Edit Profile & Photo"
            className="shrink-0 mt-0.5 hover:opacity-90 transition-opacity"
          >
            <UserAvatar
              src={profile?.avatar_url}
              name={profile?.full_name}
              email={user?.email}
              size="lg"
              className="ring-2 ring-gold/50"
            />
          </Link>
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-3 py-0.5 rounded-full bg-gold text-navy text-[11px] font-bold uppercase tracking-wider">
                Student Portal
              </span>
              {studentLevelBadge && (
                <span className="inline-flex items-center gap-1 px-3 py-0.5 rounded-full bg-white/10 text-cream text-[11px] font-semibold">
                  <GraduationCap className="w-3.5 h-3.5 text-gold" />
                  {studentLevelBadge}
                </span>
              )}
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold text-white">
              Welcome back, {firstName}
            </h1>
            <p className="text-xs sm:text-sm text-cream/75 max-w-xl">
              {isPortalUnlocked
                ? "Your learning portal is active. Manage your Programs, General Classes, 1-on-1 sessions, and study materials right here."
                : "Enroll in an Exam Program or General Class for instant access, or track your 1-on-1 approval below."}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {latestPaidInvoice && (
            <button
              type="button"
              onClick={() => setActiveReceipt(latestPaidInvoice)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gold text-navy text-xs sm:text-sm font-bold hover:opacity-95 transition-opacity"
            >
              <Receipt className="w-4 h-4" /> Official Receipt
            </button>
          )}
          <Link
            to="/dashboard/programs"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/10 text-cream text-xs sm:text-sm font-bold hover:bg-white/20 transition-colors"
          >
            <Layers className="w-4 h-4 text-gold" /> Programs &amp; Classes
          </Link>
          <Link
            to="/dashboard/study-plan"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/10 text-cream text-xs sm:text-sm font-bold hover:bg-white/20 transition-colors"
          >
            <Calendar className="w-4 h-4 text-gold" />
            {studyPlans.length > 0 ? "1-on-1 Plan" : "Book 1-on-1"}
          </Link>
        </div>
      </section>

      {/* REALTIME LIVE NOW / UP NEXT STUDENT CLASSROOM BANNER */}
      {isPortalUnlocked && activeLiveForStudent && (
        <section className="rounded-3xl bg-emerald-600 text-white p-5 sm:p-6 shadow-lg flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start sm:items-center gap-3.5 min-w-0">
            <div className="w-11 h-11 rounded-2xl bg-white/15 flex items-center justify-center shrink-0">
              <Radio className="w-6 h-6 text-white animate-pulse" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-2.5 py-0.5 rounded-full bg-white text-emerald-800 text-[10px] font-extrabold uppercase tracking-wider">
                  Live Right Now • Google Meet
                </span>
                {activeLiveForStudent.subject_name && (
                  <span className="text-xs text-emerald-100 font-semibold">
                    {activeLiveForStudent.subject_name}
                  </span>
                )}
              </div>
              <h2 className="text-lg sm:text-xl font-bold text-white mt-1 truncate">
                {activeLiveForStudent.title}
              </h2>
              <p className="text-xs text-emerald-100">
                {activeLiveForStudent.class_title || "Live Classroom"}
                {activeLiveForStudent.tutor_name
                  ? ` • Tutor: ${activeLiveForStudent.tutor_name}`
                  : ""}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {activeLiveForStudent.meeting_url ? (
              <a
                href={activeLiveForStudent.meeting_url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-white text-emerald-900 font-extrabold text-sm hover:bg-emerald-50 transition-colors shadow-sm"
              >
                <ExternalLink className="w-4 h-4 text-emerald-700" /> Join
                Google Meet Now
              </a>
            ) : (
              <Link
                to={`/dashboard/live?join=${activeLiveForStudent.id}`}
                className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-white text-emerald-900 font-extrabold text-sm hover:bg-emerald-50 transition-colors shadow-sm"
              >
                <Video className="w-4 h-4 text-emerald-700" /> Open Classroom
              </Link>
            )}
          </div>
        </section>
      )}

      {isPortalUnlocked && upNextSession && (
        <section className="rounded-3xl bg-white border-2 border-gold/60 p-5 sm:p-6 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start sm:items-center gap-3.5 min-w-0">
            <div className="w-11 h-11 rounded-2xl bg-navy text-gold flex items-center justify-center shrink-0">
              <Clock className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-2.5 py-0.5 rounded-full bg-gold/25 text-navy text-[10px] font-extrabold uppercase tracking-wider">
                  Up Next • {formatRelativeStart(upNextSession.scheduled_at)}
                </span>
                {upNextSession.subject_name && (
                  <span className="text-xs text-gold font-bold">
                    {upNextSession.subject_name}
                  </span>
                )}
              </div>
              <h2 className="text-base sm:text-lg font-bold text-navy mt-1 truncate">
                {upNextSession.title}
              </h2>
              <p className="text-xs text-ink/70">
                {upNextSession.class_title || "Scheduled Classroom"} •{" "}
                {new Date(upNextSession.scheduled_at).toLocaleString([], {
                  weekday: "short",
                  month: "short",
                  day: "numeric",
                  hour: "numeric",
                  minute: "2-digit",
                })}
              </p>
            </div>
          </div>

          <Link
            to={`/dashboard/live?join=${upNextSession.id}`}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-navy text-cream text-xs sm:text-sm font-bold hover:bg-navy-light transition-colors shrink-0"
          >
            <Video className="w-4 h-4 text-gold" /> View Meet Room
          </Link>
        </section>
      )}

      {/* Visual Enrollment Progress Tracker (When portal is still locked) */}
      {!isPortalUnlocked && (
        <section className="bg-white rounded-3xl border border-navy/10 shadow-sm p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <p className="text-[11px] uppercase tracking-widest text-gold font-bold">
                Enrollment Progress
              </p>
              <h2 className="text-base sm:text-lg font-bold text-navy">
                {primaryUnpaidInvoice
                  ? "Step 3: Pay Your Pending Invoice to Unlock Portal"
                  : stepSubmitted
                  ? "Step 2: 1-on-1 Under Review (Or Join a Program Instantly)"
                  : "Step 1: Choose a Program, General Class, or 1-on-1 Plan"}
              </h2>
            </div>

            {primaryUnpaidInvoice ? (
              <Link
                to="/dashboard/invoices"
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-navy text-cream text-xs sm:text-sm font-bold hover:bg-navy-light shrink-0"
              >
                Pay {formatNaira(primaryUnpaidInvoice.amount_ngn)}{" "}
                <ArrowRight className="w-4 h-4 text-gold" />
              </Link>
            ) : (
              <Link
                to="/dashboard/programs"
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-navy text-cream text-xs sm:text-sm font-bold hover:bg-navy-light shrink-0"
              >
                Browse Programs &amp; Classes{" "}
                <ArrowRight className="w-4 h-4 text-gold" />
              </Link>
            )}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {[
              { num: 1, label: "Pick Track", done: stepSubmitted },
              { num: 2, label: "Ready to Pay", done: stepApproved },
              { num: 3, label: "Complete Payment", done: stepPaid },
              { num: 4, label: "Portal Active", done: isPortalUnlocked },
            ].map((item) => (
              <div
                key={item.num}
                className={`p-3 rounded-2xl border flex items-center gap-2.5 ${
                  item.done
                    ? "bg-emerald-50/70 border-emerald-200 text-emerald-900"
                    : "bg-cream/50 border-navy/10 text-navy/65"
                }`}
              >
                <span
                  className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${
                    item.done
                      ? "bg-emerald-600 text-white"
                      : "bg-navy/10 text-navy/70"
                  }`}
                >
                  {item.done ? <Check className="w-3.5 h-3.5" /> : item.num}
                </span>
                <span className="text-xs font-bold leading-tight">
                  {item.label}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Pending Invoice Alert (for already-unlocked multi-track students adding another track) */}
      {isPortalUnlocked && primaryUnpaidInvoice && (
        <section className="rounded-2xl bg-amber-50 border border-amber-300 px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Receipt className="w-5 h-5 text-amber-800 shrink-0" />
            <p className="text-xs sm:text-sm text-amber-950">
              <strong>Pending Invoice:</strong>{" "}
              {primaryUnpaidInvoice.class_title ||
                primaryUnpaidInvoice.invoice_number}{" "}
              ({formatNaira(primaryUnpaidInvoice.amount_ngn)}) is awaiting
              payment.
              {unpaidInvoices.length > 1
                ? ` (+${unpaidInvoices.length - 1} more)`
                : ""}
            </p>
          </div>
          <Link
            to="/dashboard/invoices"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-navy text-cream text-xs font-bold hover:bg-navy-light shrink-0 self-start sm:self-auto"
          >
            Pay Now <ArrowRight className="w-3.5 h-3.5 text-gold" />
          </Link>
        </section>
      )}

      {/* Active Paid Status Bar */}
      {isPortalUnlocked && latestPaidInvoice && (
        <section className="rounded-2xl bg-emerald-50/80 border border-emerald-200 px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0" />
            <p className="text-xs sm:text-sm text-emerald-950">
              <strong>Enrollment Active:</strong> Latest receipt{" "}
              <span className="font-mono font-bold">
                {latestPaidInvoice.receipt_number ||
                  latestPaidInvoice.invoice_number}
              </span>{" "}
              confirmed ({formatNaira(latestPaidInvoice.amount_ngn)}).
            </p>
          </div>
          <button
            type="button"
            onClick={() => setActiveReceipt(latestPaidInvoice)}
            className="text-xs font-bold text-emerald-900 underline hover:text-navy shrink-0 self-start sm:self-auto"
          >
            View / Download PDF Receipt →
          </button>
        </section>
      )}

      {/* Compact Multi-Track Stats Strip */}
      <section className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
        <div className="p-4 sm:p-5 rounded-2xl bg-white border border-navy/10 shadow-sm flex items-center justify-between gap-2">
          <div>
            <p className="text-[10px] sm:text-xs uppercase tracking-wider font-bold text-navy/60">
              Programs &amp; Classes
            </p>
            <p className="text-xl sm:text-2xl font-bold text-navy mt-0.5">
              {activeGroupEnrollments.length}
            </p>
          </div>
          <Layers className="w-6 h-6 text-gold hidden sm:block" />
        </div>

        <div className="p-4 sm:p-5 rounded-2xl bg-white border border-navy/10 shadow-sm flex items-center justify-between gap-2">
          <div>
            <p className="text-[10px] sm:text-xs uppercase tracking-wider font-bold text-navy/60">
              1-on-1 Subjects
            </p>
            <p className="text-xl sm:text-2xl font-bold text-navy mt-0.5">
              {studyPlans.length}
            </p>
          </div>
          <BookOpen className="w-6 h-6 text-gold hidden sm:block" />
        </div>

        <div className="p-4 sm:p-5 rounded-2xl bg-white border border-navy/10 shadow-sm flex items-center justify-between gap-2">
          <div>
            <p className="text-[10px] sm:text-xs uppercase tracking-wider font-bold text-navy/60">
              CBT Taken
            </p>
            <p className="text-xl sm:text-2xl font-bold text-navy mt-0.5">
              {stats.attempts}
            </p>
          </div>
          <ClipboardCheck className="w-6 h-6 text-gold hidden sm:block" />
        </div>

        <div className="p-4 sm:p-5 rounded-2xl bg-white border border-navy/10 shadow-sm flex items-center justify-between gap-2">
          <div>
            <p className="text-[10px] sm:text-xs uppercase tracking-wider font-bold text-navy/60">
              Best Score
            </p>
            <p className="text-xl sm:text-2xl font-bold text-navy mt-0.5">
              {stats.bestScore !== null ? `${stats.bestScore}%` : "—"}
            </p>
          </div>
          <Award className="w-6 h-6 text-gold hidden sm:block" />
        </div>
      </section>

      {/* Assigned Tutors Card (Builds Student & Parent Trust) */}
      {isPortalUnlocked && assignedTutors.length > 0 && (
        <section className="rounded-3xl bg-white border border-navy/10 shadow-sm p-6 sm:p-7 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <span className="text-xs uppercase tracking-widest text-gold font-bold">
                Your Instructional Team
              </span>
              <h2 className="text-lg sm:text-xl font-bold text-navy mt-0.5">
                Meet Your Assigned{" "}
                {assignedTutors.length === 1 ? "Tutor" : "Tutors"}
              </h2>
            </div>

            <Link
              to="/dashboard/chat"
              className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold text-gold hover:underline self-start sm:self-auto"
            >
              Open Tutor Chat <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="grid md:grid-cols-2 gap-4">
            {assignedTutors.map((tutor) => (
              <div
                key={tutor.id}
                className="p-5 rounded-2xl bg-cream/60 border border-navy/10 flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <div className="flex items-start gap-3.5">
                    <UserAvatar
                      src={tutor.avatar_url}
                      name={tutor.full_name}
                      size="lg"
                      className="ring-2 ring-gold/40"
                    />
                    <div className="min-w-0">
                      <p className="font-bold text-navy text-base truncate">
                        {tutor.full_name || "Assigned Tutor"}
                      </p>
                      <p className="text-xs font-semibold text-gold mt-0.5">
                        {tutor.headline || "Efficient Tutors Certified Instructor"}
                      </p>
                      {Array.isArray(tutor.assigned_labels) &&
                        tutor.assigned_labels.length > 0 && (
                          <div className="flex flex-wrap gap-1.5 mt-2">
                            {tutor.assigned_labels.map((lbl) => (
                              <span
                                key={lbl}
                                className="px-2 py-0.5 rounded-full bg-navy text-gold text-[10px] font-bold"
                              >
                                {lbl}
                              </span>
                            ))}
                          </div>
                        )}
                    </div>
                  </div>

                  {tutor.bio && (
                    <p className="text-xs text-ink/75 leading-relaxed">
                      {tutor.bio}
                    </p>
                  )}

                  {Array.isArray(tutor.specialties) &&
                    tutor.specialties.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {tutor.specialties.slice(0, 5).map((spec) => (
                          <span
                            key={spec}
                            className="px-2.5 py-0.5 rounded-full bg-white border border-navy/10 text-[10px] font-bold text-navy/80"
                          >
                            {spec}
                          </span>
                        ))}
                      </div>
                    )}
                </div>

                <div className="flex items-center justify-end gap-2 pt-2 border-t border-navy/10">
                  <Link
                    to="/dashboard/chat"
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-navy text-cream text-xs font-bold hover:bg-navy-light transition-colors"
                  >
                    <MessageSquare className="w-3.5 h-3.5 text-gold" /> Message
                    Tutor
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* My Programs & General Classes */}
      <section className="rounded-3xl bg-white border border-navy/10 shadow-sm p-6 sm:p-7 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-lg sm:text-xl font-bold text-navy">
              My Exam Programs &amp; General Classes
            </h2>
            <p className="text-xs sm:text-sm text-ink/70">
              {groupEnrollments.length > 0
                ? "Your active and pending group programs and open classes."
                : "Join a JAMB/WAEC exam cohort or weekend general class anytime."}
            </p>
          </div>

          <Link
            to="/dashboard/programs"
            className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold text-gold hover:underline self-start sm:self-auto"
          >
            Browse Programs &amp; Classes <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        {groupEnrollments.length === 0 ? (
          <div className="py-7 px-4 text-center bg-cream/50 rounded-2xl border border-navy/10 space-y-3">
            <Layers className="w-8 h-8 text-gold mx-auto" />
            <p className="text-sm text-ink/75">
              You haven&apos;t joined an Exam Program or General Class yet.
            </p>
            <Link
              to="/dashboard/programs"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-navy text-cream text-xs font-bold hover:bg-navy-light"
            >
              Explore Open Programs &amp; Classes{" "}
              <ArrowRight className="w-4 h-4 text-gold" />
            </Link>
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {groupEnrollments.map((enr) => {
              const cls = enr.group_classes || {};
              const statusBadge =
                GROUP_STATUS_BADGES[enr.status] ||
                GROUP_STATUS_BADGES.pending_payment;
              const slots = Array.isArray(cls.schedule_slots)
                ? cls.schedule_slots
                : [];

              return (
                <div
                  key={enr.id}
                  className="p-4 rounded-2xl bg-cream/60 border border-navy/10 space-y-3 flex flex-col justify-between"
                >
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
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
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${statusBadge.cls}`}
                      >
                        {statusBadge.label}
                      </span>
                    </div>

                    <p className="font-bold text-navy text-sm">
                      {cls.title || "Group Class"}
                    </p>

                    {(enr.selected_subjects || []).length > 0 && (
                      <p className="text-xs text-ink/75">
                        <strong>Subjects:</strong>{" "}
                        {enr.selected_subjects.join(", ")}
                      </p>
                    )}

                    {slots.length > 0 && (
                      <div className="space-y-1 pt-1">
                        {slots.map((slot, idx) => (
                          <div
                            key={idx}
                            className="flex items-center justify-between text-xs bg-white px-2.5 py-1.5 rounded-lg border border-navy/10"
                          >
                            <span className="font-semibold text-navy">
                              {slot.frequency_type === "monthly" ||
                              slot.appointment_date
                                ? slot.appointment_date
                                : `Every ${slot.day_of_week}`}
                            </span>
                            <span className="inline-flex items-center gap-1 font-mono text-[11px] text-gold font-bold">
                              <Clock className="w-3 h-3" />
                              {format12Hour(slot.start_time)}–
                              {format12Hour(slot.end_time)}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {enr.status === "pending_payment" && (
                    <Link
                      to="/dashboard/invoices"
                      className="inline-flex items-center justify-center gap-1.5 w-full py-2 rounded-xl bg-navy text-cream text-xs font-bold hover:bg-navy-light"
                    >
                      Complete Payment{" "}
                      <ArrowRight className="w-3.5 h-3.5 text-gold" />
                    </Link>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* My 1-on-1 Private Schedule */}
      <section className="rounded-3xl bg-white border border-navy/10 shadow-sm p-6 sm:p-7 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-lg sm:text-xl font-bold text-navy">
              My 1-on-1 Private Appointments
            </h2>
            <p className="text-xs sm:text-sm text-ink/70">
              {studyPlans.length > 0
                ? "Your personalized 1-on-1 subjects and session slots."
                : "Want private 1-on-1 coaching? Build a custom schedule anytime."}
            </p>
          </div>

          <Link
            to="/dashboard/study-plan"
            className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold text-gold hover:underline self-start sm:self-auto"
          >
            {studyPlans.length > 0 ? "Manage 1-on-1 Plan" : "Set Up 1-on-1"}{" "}
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        {studyPlans.length === 0 ? (
          <div className="py-7 px-4 text-center bg-cream/50 rounded-2xl border border-navy/10 space-y-3">
            <Calendar className="w-8 h-8 text-gold mx-auto" />
            <p className="text-sm text-ink/75">
              No 1-on-1 private subjects scheduled yet.
            </p>
            <Link
              to="/dashboard/study-plan"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-navy text-cream text-xs font-bold hover:bg-navy-light"
            >
              Open 1-on-1 Schedule Builder{" "}
              <ArrowRight className="w-4 h-4 text-gold" />
            </Link>
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {studyPlans.map((plan) => {
              const badge = PLAN_BADGES[plan.status] || PLAN_BADGES.pending;
              return (
                <div
                  key={plan.id}
                  className="p-4 rounded-2xl bg-cream/60 border border-navy/10 space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-bold text-navy text-sm">
                        {plan.subject_name}
                      </p>
                      <p className="text-xs text-ink/70">
                        {plan.contacts_count}{" "}
                        {plan.contacts_count === 1 ? "session" : "sessions"} /{" "}
                        {plan.frequency_type === "weekly" ? "week" : "month"} •{" "}
                        {formatDurationLabel(plan.duration_minutes)}
                      </p>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${badge.cls}`}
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

      {/* Portal Learning Modules */}
      <section className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {studentModules.map((mod) => {
          const Icon = mod.icon;
          return (
            <Link
              key={mod.title}
              to={mod.to}
              className={`group p-5 rounded-3xl border transition-all flex flex-col justify-between gap-4 ${
                mod.locked
                  ? "bg-white/75 border-navy/10 opacity-80 hover:border-amber-300"
                  : mod.highlight
                  ? "bg-amber-50/70 border-gold/70 shadow-sm hover:shadow-md"
                  : "bg-white border-navy/10 shadow-sm hover:border-gold"
              }`}
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div
                    className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                      mod.locked
                        ? "bg-navy/10 text-navy/45"
                        : "bg-navy text-gold"
                    }`}
                  >
                    <Icon className="w-5 h-5" />
                  </div>
                  <span
                    className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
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

                <div>
                  <h3 className="text-base font-bold text-navy group-hover:text-gold transition-colors">
                    {mod.title}
                  </h3>
                  <p className="text-xs text-ink/70 mt-1 leading-relaxed">
                    {mod.description}
                  </p>
                </div>
              </div>

              <span className="inline-flex items-center gap-1 text-xs font-bold text-navy group-hover:text-gold">
                {mod.cta} <ArrowRight className="w-3.5 h-3.5" />
              </span>
            </Link>
          );
        })}
      </section>

      {/* Compact Support Strip */}
      <section className="p-5 rounded-2xl bg-white border border-navy/10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-gold/15 text-gold flex items-center justify-center shrink-0">
            <Sparkles className="w-4 h-4" />
          </div>
          <div>
            <p className="text-sm font-bold text-navy">
              Need instant study help?
            </p>
            <p className="text-xs text-ink/70">
              Use the Study Assistant button at the bottom-right corner anytime.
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

      {/* Official Receipt Popup Modal */}
      <ReceiptModal
        receipt={activeReceipt}
        onClose={() => setActiveReceipt(null)}
      />
    </div>
  );
}