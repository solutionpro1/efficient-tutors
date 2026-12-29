import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, Navigate, useSearchParams } from "react-router-dom";
import {
  ArrowLeft,
  Video,
  Plus,
  Calendar,
  Clock,
  Radio,
  X,
  User,
  Users,
  Layers,
  BookOpen,
  Search,
  Trash2,
  ExternalLink,
  CheckCircle2,
  ClipboardList,
  Check,
  Pencil,
  Copy,
  Link2,
  ShieldCheck,
} from "lucide-react";
import { supabase } from "../../lib/supabase";
import { useAuth } from "../../lib/AuthContext";
import { useToast } from "../../lib/ToastContext";
import { CardGridSkeleton } from "../../components/PortalSkeleton";

const TRACK_BADGES = {
  one_on_one: {
    label: "1-on-1 Private",
    cls: "bg-gold/25 text-navy border-gold/40",
  },
  program: {
    label: "Exam Program",
    cls: "bg-navy text-gold border-navy",
  },
  general_class: {
    label: "General Class",
    cls: "bg-sky-100 text-sky-900 border-sky-200",
  },
};

const DURATION_OPTIONS = [
  { value: 30, label: "30 mins" },
  { value: 45, label: "45 mins" },
  { value: 60, label: "1 hr" },
  { value: 90, label: "1 hr 30 mins" },
  { value: 120, label: "2 hrs" },
];

function formatDurationLabel(mins = 60) {
  const m = Number(mins) || 60;
  if (m === 60) return "1 hr";
  if (m === 90) return "1 hr 30 mins";
  if (m === 120) return "2 hrs";
  if (m % 60 === 0) return `${m / 60} hrs`;
  return `${m} mins`;
}

function getDefaultDateTimeLocal() {
  const d = new Date(Date.now() + 15 * 60 * 1000);
  const offset = d.getTimezoneOffset();
  const local = new Date(d.getTime() - offset * 60 * 1000);
  return local.toISOString().slice(0, 16);
}

/**
 * Validates and normalizes a Google Meet URL or room code (e.g. abc-defg-hij).
 * Returns { ok, url, code, error }
 */
function parseGoogleMeetLink(raw = "") {
  const trimmed = String(raw || "").trim();
  if (!trimmed) {
    return { ok: false, url: "", code: "", error: "Google Meet link is required." };
  }

  // Allow pasting bare room code like "abc-defg-hij"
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
        error: "Please enter a valid Google Meet URL (https://meet.google.com/xxx-xxxx-xxx).",
      };
    }

    const cleanPath = parsed.pathname.replace(/^\/+|\/+$/g, "");
    if (!cleanPath || cleanPath.toLowerCase() === "new") {
      return {
        ok: false,
        url: "",
        code: "",
        error:
          "Please paste the actual room link (e.g. https://meet.google.com/abc-defg-hij), not meet.google.com/new.",
      };
    }

    if (cleanPath.toLowerCase().startsWith("lookup/")) {
      return {
        ok: false,
        url: "",
        code: "",
        error:
          "Workspace nickname links (/lookup/...) block external Gmail students. Use a standard meet.google.com/xxx-xxxx-xxx link instead.",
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
      error: "Invalid link format. Paste a Google Meet link like https://meet.google.com/abc-defg-hij.",
    };
  }
}

export default function LiveClasses() {
  const { user, profile, loading: authLoading } = useAuth();
  const { toast, confirm } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const role = profile?.role || "student";
  const isAdmin = ["admin", "super_admin"].includes(role);
  const isTutor = role === "tutor";
  const isStaff = isAdmin || isTutor;

  const [loading, setLoading] = useState(true);
  const [sessions, setSessions] = useState([]);
  const [oneOnOnePlans, setOneOnOnePlans] = useState([]);
  const [groupClasses, setGroupClasses] = useState([]);
  const [subjectBank, setSubjectBank] = useState([]);

  const [activeRoom, setActiveRoom] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState(null);

  // Quick Edit / Attach Google Meet Link modal
  const [linkModal, setLinkModal] = useState(null); // { session, url }
  const [savingLink, setSavingLink] = useState(false);

  // End-Class 10-Second Attendance & Summary Modal state
  const [endModal, setEndModal] = useState(null);
  const [loadingRoster, setLoadingRoster] = useState(false);
  const [savingEndLog, setSavingEndLog] = useState(false);

  // Lobby filters
  const [search, setSearch] = useState("");
  const [trackFilter, setTrackFilter] = useState("all"); // all | one_on_one | program | general_class
  const [statusFilter, setStatusFilter] = useState("upcoming"); // upcoming | ended | all

  const [form, setForm] = useState({
    mode: "group", // group | one_on_one
    plan_id: "",
    group_class_id: "",
    subject_name: "",
    title: "",
    meeting_url: "",
    save_as_default_link: true,
    scheduled_at: getDefaultDateTimeLocal(),
    duration_minutes: 60,
    start_immediately: false,
  });

  const fetchData = useCallback(async () => {
    if (!user || authLoading) return;
    setLoading(true);

    try {
      const queries = [
        supabase
          .from("live_sessions")
          .select("*")
          .order("scheduled_at", { ascending: true }),
      ];

      if (isStaff) {
        let plansQuery = supabase
          .from("student_course_plans")
          .select(
            "id, student_id, student_name, subject_name, class_level, duration_minutes, status, assigned_tutor_id, default_meeting_url"
          )
          .in("status", ["active", "confirmed"])
          .order("student_name", { ascending: true });

        if (isTutor) {
          plansQuery = plansQuery.eq("assigned_tutor_id", user.id);
        }

        const classesQuery = isTutor
          ? supabase
              .from("group_class_tutors")
              .select("class_id, group_classes(*)")
              .eq("tutor_id", user.id)
          : supabase
              .from("group_classes")
              .select("*")
              .eq("is_active", true)
              .order("title", { ascending: true });

        const subjectsQuery = supabase
          .from("subjects")
          .select("id, name, category")
          .eq("is_active", true)
          .order("name", { ascending: true });

        queries.push(plansQuery, classesQuery, subjectsQuery);
      }

      const results = await Promise.all(queries);
      const sRes = results[0];
      if (sRes.error) throw sRes.error;
      setSessions(sRes.data || []);

      if (isStaff) {
        const pRes = results[1];
        const cRes = results[2];
        const subjRes = results[3];

        const loadedPlans = pRes.error ? [] : pRes.data || [];
        const loadedClasses = cRes.error
          ? []
          : isTutor
          ? (cRes.data || [])
              .map((row) => row.group_classes)
              .filter((c) => c && c.is_active)
          : cRes.data || [];
        const loadedSubjects = subjRes.error ? [] : subjRes.data || [];

        setOneOnOnePlans(loadedPlans);
        setGroupClasses(loadedClasses);
        setSubjectBank(loadedSubjects);

        setForm((prev) => {
          const defaultMode =
            prev.mode === "one_on_one" && loadedPlans.length > 0
              ? "one_on_one"
              : loadedClasses.length > 0
              ? "group"
              : loadedPlans.length > 0
              ? "one_on_one"
              : "group";

          const firstClass = loadedClasses[0] || null;
          const firstPlan = loadedPlans[0] || null;

          return {
            ...prev,
            mode: defaultMode,
            group_class_id: prev.group_class_id || firstClass?.id || "",
            plan_id: prev.plan_id || firstPlan?.id || "",
            duration_minutes:
              defaultMode === "one_on_one" && firstPlan?.duration_minutes
                ? Number(firstPlan.duration_minutes)
                : prev.duration_minutes || 60,
          };
        });
      }
    } catch (err) {
      toast.error(
        err.message || "Could not load live classrooms.",
        "Load Failed"
      );
    } finally {
      setLoading(false);
    }
  }, [user, authLoading, isStaff, isTutor, toast]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Close open modals with Escape
  useEffect(() => {
    if (!linkModal && !endModal) return;
    function onKeyDown(e) {
      if (e.key === "Escape") {
        if (!savingLink) setLinkModal(null);
        if (!savingEndLog) setEndModal(null);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [linkModal, endModal, savingLink, savingEndLog]);

  // Auto-select classroom command bar when deep-linked from Dashboard (?join=<sessionId>)
  useEffect(() => {
    const joinId = searchParams.get("join");
    if (!joinId || loading || sessions.length === 0) return;

    const target = sessions.find((s) => s.id === joinId);
    if (target && target.status !== "ended") {
      setActiveRoom(target);
    }
    setSearchParams({}, { replace: true });
  }, [searchParams, setSearchParams, loading, sessions]);

  const selectedGroupClass = useMemo(() => {
    return groupClasses.find((c) => c.id === form.group_class_id) || null;
  }, [groupClasses, form.group_class_id]);

  const selectedOneOnOnePlan = useMemo(() => {
    return oneOnOnePlans.find((p) => p.id === form.plan_id) || null;
  }, [oneOnOnePlans, form.plan_id]);

  // Find saved default Google Meet link (or most recently used link for that class/plan)
  const suggestedMeetUrl = useMemo(() => {
    if (form.mode === "one_on_one") {
      if (selectedOneOnOnePlan?.default_meeting_url) {
        return selectedOneOnOnePlan.default_meeting_url;
      }
      const recent = [...sessions]
        .reverse()
        .find((s) => s.plan_id === form.plan_id && s.meeting_url);
      return recent?.meeting_url || "";
    }

    if (selectedGroupClass?.default_meeting_url) {
      return selectedGroupClass.default_meeting_url;
    }
    const recent = [...sessions]
      .reverse()
      .find((s) => s.group_class_id === form.group_class_id && s.meeting_url);
    return recent?.meeting_url || "";
  }, [
    form.mode,
    form.plan_id,
    form.group_class_id,
    selectedOneOnOnePlan,
    selectedGroupClass,
    sessions,
  ]);

  // Auto-fill meeting URL whenever the selected target changes while the scheduler is open
  useEffect(() => {
    if (!showForm) return;
    setForm((prev) => ({
      ...prev,
      meeting_url: suggestedMeetUrl,
    }));
  }, [showForm, form.mode, form.group_class_id, form.plan_id, suggestedMeetUrl]);

  // Subject dropdown options for the chosen Program / General Class
  const groupSubjectOptions = useMemo(() => {
    if (!selectedGroupClass) {
      return subjectBank.map((s) => s.name);
    }

    if (selectedGroupClass.subject_mode === "fixed") {
      const fixed = (selectedGroupClass.fixed_subjects || []).filter(Boolean);
      if (fixed.length > 0) return fixed;
    } else {
      const scoped = [
        ...(selectedGroupClass.required_subjects || []),
        ...(selectedGroupClass.allowed_subjects || []),
      ].filter(Boolean);
      if (scoped.length > 0) return Array.from(new Set(scoped));
    }

    return subjectBank.map((s) => s.name);
  }, [selectedGroupClass, subjectBank]);

  useEffect(() => {
    if (form.mode !== "group") return;
    if (
      groupSubjectOptions.length > 0 &&
      !groupSubjectOptions.includes(form.subject_name)
    ) {
      setForm((prev) => ({
        ...prev,
        subject_name: groupSubjectOptions[0] || "",
      }));
    }
  }, [form.mode, groupSubjectOptions, form.subject_name]);

  // Sort: live first, then scheduled (soonest first), then ended (newest first)
  const filteredSessions = useMemo(() => {
    const term = search.trim().toLowerCase();
    const list = sessions.filter((s) => {
      const matchesStatus =
        statusFilter === "all" ||
        (statusFilter === "upcoming"
          ? s.status === "live" || s.status === "scheduled"
          : s.status === "ended");

      const matchesTrack =
        trackFilter === "all" || s.session_type === trackFilter;

      const matchesTerm =
        !term ||
        String(s.title || "").toLowerCase().includes(term) ||
        String(s.subject_name || "").toLowerCase().includes(term) ||
        String(s.class_title || "").toLowerCase().includes(term) ||
        String(s.student_name || "").toLowerCase().includes(term) ||
        String(s.topic_summary || "").toLowerCase().includes(term);

      return matchesStatus && matchesTrack && matchesTerm;
    });

    const rank = { live: 0, scheduled: 1, ended: 2 };
    return list.sort((a, b) => {
      const rDiff = (rank[a.status] ?? 1) - (rank[b.status] ?? 1);
      if (rDiff !== 0) return rDiff;
      const tA = new Date(a.ended_at || a.scheduled_at).getTime();
      const tB = new Date(b.ended_at || b.scheduled_at).getTime();
      return a.status === "ended" ? tB - tA : tA - tB;
    });
  }, [sessions, search, trackFilter, statusFilter]);

  if (authLoading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <CardGridSkeleton count={3} />
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace />;

  const displayName =
    profile?.full_name || user.email?.split("@")[0] || "Participant";

  function openScheduleForm() {
    setForm((prev) => ({
      ...prev,
      title: "",
      scheduled_at: getDefaultDateTimeLocal(),
      start_immediately: false,
      save_as_default_link: true,
    }));
    setShowForm(true);
  }

  function launchGoogleMeetTab(session) {
    if (!session?.meeting_url) {
      if (isStaff && (isAdmin || session?.tutor_id === user.id)) {
        setLinkModal({ session, url: "" });
        toast.info(
          "Attach a Google Meet link to launch this classroom.",
          "Meet Link Needed"
        );
      } else {
        toast.warning(
          "Your tutor hasn't attached the Google Meet link yet. Please check again shortly.",
          "Link Pending"
        );
      }
      return;
    }

    setActiveRoom(session);
    window.open(session.meeting_url, "_blank", "noopener,noreferrer");
  }

  async function handleCopyLink(url) {
    if (!url) return;
    try {
      await navigator.clipboard.writeText(url);
      toast.success("Google Meet link copied to clipboard.", "Link Copied");
    } catch {
      toast.info(url, "Google Meet Link");
    }
  }

  async function handleSchedule(e) {
    e.preventDefault();

    const isPrivate = form.mode === "one_on_one";

    if (isPrivate && !selectedOneOnOnePlan) {
      toast.error(
        "Select an assigned 1-on-1 student plan before scheduling.",
        "Missing Student"
      );
      return;
    }

    if (!isPrivate && !selectedGroupClass) {
      toast.error(
        "Select an Exam Program or General Class before scheduling.",
        "Missing Class"
      );
      return;
    }

    const cleanTitle = form.title.trim();
    if (!cleanTitle) {
      toast.error("Session title is required.", "Missing Title");
      return;
    }

    const parsedMeet = parseGoogleMeetLink(form.meeting_url);
    if (!parsedMeet.ok) {
      toast.error(parsedMeet.error, "Invalid Google Meet Link");
      return;
    }

    setSaving(true);

    try {
      const scheduledIso = form.start_immediately
        ? new Date().toISOString()
        : new Date(form.scheduled_at).toISOString();

      const payload = isPrivate
        ? {
            tutor_id: user.id,
            tutor_name: displayName,
            session_type: "one_on_one",
            plan_id: selectedOneOnOnePlan.id,
            student_id: selectedOneOnOnePlan.student_id,
            student_name: selectedOneOnOnePlan.student_name || "Student",
            subject_name: selectedOneOnOnePlan.subject_name,
            class_title: `${selectedOneOnOnePlan.subject_name} (1-on-1)`,
            group_class_id: null,
            title: cleanTitle,
            room_name: parsedMeet.code,
            meeting_url: parsedMeet.url,
            scheduled_at: scheduledIso,
            duration_minutes:
              Number(form.duration_minutes) ||
              Number(selectedOneOnOnePlan.duration_minutes) ||
              60,
            status: form.start_immediately ? "live" : "scheduled",
          }
        : {
            tutor_id: user.id,
            tutor_name: displayName,
            session_type:
              selectedGroupClass.class_type === "general_class"
                ? "general_class"
                : "program",
            group_class_id: selectedGroupClass.id,
            class_title: selectedGroupClass.title,
            subject_name: form.subject_name || null,
            plan_id: null,
            student_id: null,
            student_name: null,
            title: cleanTitle,
            room_name: parsedMeet.code,
            meeting_url: parsedMeet.url,
            scheduled_at: scheduledIso,
            duration_minutes: Number(form.duration_minutes) || 60,
            status: form.start_immediately ? "live" : "scheduled",
          };

      const { data: created, error: insErr } = await supabase
        .from("live_sessions")
        .insert([payload])
        .select("*")
        .single();

      if (insErr) throw insErr;

      // Best-effort save as reusable default link on the parent plan/class
      if (form.save_as_default_link) {
        if (
          isPrivate &&
          selectedOneOnOnePlan.default_meeting_url !== parsedMeet.url
        ) {
          const { error: defErr } = await supabase
            .from("student_course_plans")
            .update({ default_meeting_url: parsedMeet.url })
            .eq("id", selectedOneOnOnePlan.id);
          if (!defErr) {
            setOneOnOnePlans((prev) =>
              prev.map((p) =>
                p.id === selectedOneOnOnePlan.id
                  ? { ...p, default_meeting_url: parsedMeet.url }
                  : p
              )
            );
          }
        } else if (
          !isPrivate &&
          selectedGroupClass.default_meeting_url !== parsedMeet.url
        ) {
          const { error: defErr } = await supabase
            .from("group_classes")
            .update({ default_meeting_url: parsedMeet.url })
            .eq("id", selectedGroupClass.id);
          if (!defErr) {
            setGroupClasses((prev) =>
              prev.map((c) =>
                c.id === selectedGroupClass.id
                  ? { ...c, default_meeting_url: parsedMeet.url }
                  : c
              )
            );
          }
        }
      }

      setSessions((prev) => [created, ...prev]);
      setShowForm(false);

      toast.success(
        form.start_immediately
          ? `"${created.title}" is now LIVE on Google Meet! Enrolled students can join immediately.`
          : `Scheduled "${created.title}" with Google Meet.`,
        form.start_immediately ? "Classroom Live" : "Session Scheduled"
      );

      if (form.start_immediately) {
        setActiveRoom(created);
        window.open(created.meeting_url, "_blank", "noopener,noreferrer");
      }
    } catch (err) {
      toast.error(
        err.message || "Could not schedule live class.",
        "Schedule Failed"
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleGoLive(session) {
    if (!session.meeting_url) {
      setLinkModal({ session, url: "" });
      toast.info(
        "Paste your Google Meet link first to go live.",
        "Meet Link Required"
      );
      return;
    }

    setBusyId(session.id);
    try {
      const { error: err } = await supabase
        .from("live_sessions")
        .update({ status: "live" })
        .eq("id", session.id);

      if (err) throw err;

      const updated = { ...session, status: "live" };
      setSessions((prev) =>
        prev.map((s) => (s.id === session.id ? updated : s))
      );
      setActiveRoom(updated);
      toast.success(
        `"${session.title}" is now LIVE on Google Meet.`,
        "Classroom Live"
      );
      window.open(updated.meeting_url, "_blank", "noopener,noreferrer");
    } catch (err) {
      toast.error(
        err.message || "Could not start live class.",
        "Launch Failed"
      );
    } finally {
      setBusyId(null);
    }
  }

  async function handleSaveLinkModal(e) {
    e.preventDefault();
    if (!linkModal?.session) return;

    const parsedMeet = parseGoogleMeetLink(linkModal.url);
    if (!parsedMeet.ok) {
      toast.error(parsedMeet.error, "Invalid Google Meet Link");
      return;
    }

    setSavingLink(true);
    try {
      const target = linkModal.session;
      const { error: err } = await supabase
        .from("live_sessions")
        .update({
          meeting_url: parsedMeet.url,
          room_name: parsedMeet.code,
        })
        .eq("id", target.id);

      if (err) throw err;

      const updated = {
        ...target,
        meeting_url: parsedMeet.url,
        room_name: parsedMeet.code,
      };
      setSessions((prev) =>
        prev.map((s) => (s.id === target.id ? updated : s))
      );
      if (activeRoom?.id === target.id) {
        setActiveRoom(updated);
      }

      setLinkModal(null);
      toast.success("Google Meet link updated.", "Link Saved");
    } catch (err) {
      toast.error(err.message || "Could not save Meet link.", "Save Failed");
    } finally {
      setSavingLink(false);
    }
  }

  // Open 10-Second End-Class Attendance & Summary Modal
  async function openEndClassModal(session) {
    const existingAttendees = Array.isArray(session.attendees)
      ? session.attendees
      : [];

    setEndModal({
      session,
      isEdit: session.status === "ended",
      topic_summary: session.topic_summary || "",
      homework_note: session.homework_note || "",
      actual_duration_minutes:
        Number(session.actual_duration_minutes) ||
        Number(session.duration_minutes) ||
        60,
      attendees: existingAttendees,
    });

    if (existingAttendees.length > 0) return;

    if (session.session_type === "one_on_one") {
      if (session.student_id) {
        setEndModal((prev) =>
          prev
            ? {
                ...prev,
                attendees: [
                  {
                    student_id: session.student_id,
                    student_name: session.student_name || "Student",
                    present: true,
                  },
                ],
              }
            : null
        );
      }
      return;
    }

    if (session.group_class_id) {
      setLoadingRoster(true);
      const { data: rosterRows, error: rErr } = await supabase
        .from("group_enrollments")
        .select("student_id, student_name, student_email")
        .eq("class_id", session.group_class_id)
        .eq("status", "active")
        .order("student_name", { ascending: true });

      setLoadingRoster(false);
      if (!rErr && Array.isArray(rosterRows)) {
        const list = rosterRows.map((r) => ({
          student_id: r.student_id,
          student_name: r.student_name || r.student_email || "Student",
          present: true,
        }));
        setEndModal((prev) => (prev ? { ...prev, attendees: list } : null));
      }
    }
  }

  function toggleAttendee(studentId) {
    setEndModal((prev) => {
      if (!prev) return null;
      return {
        ...prev,
        attendees: (prev.attendees || []).map((a) =>
          a.student_id === studentId ? { ...a, present: !a.present } : a
        ),
      };
    });
  }

  function setAllAttendees(presentBool) {
    setEndModal((prev) => {
      if (!prev) return null;
      return {
        ...prev,
        attendees: (prev.attendees || []).map((a) => ({
          ...a,
          present: presentBool,
        })),
      };
    });
  }

  async function handleSaveEndClass(e) {
    e.preventDefault();
    if (!endModal?.session) return;

    setSavingEndLog(true);
    try {
      const target = endModal.session;
      const nowIso = target.ended_at || new Date().toISOString();
      const updatePayload = {
        status: "ended",
        ended_at: nowIso,
        tutor_name: target.tutor_name || displayName,
        actual_duration_minutes:
          Number(endModal.actual_duration_minutes) ||
          Number(target.duration_minutes) ||
          60,
        topic_summary: endModal.topic_summary.trim() || null,
        homework_note: endModal.homework_note.trim() || null,
        attendees: endModal.attendees || [],
      };

      const { error: err } = await supabase
        .from("live_sessions")
        .update(updatePayload)
        .eq("id", target.id);

      if (err) throw err;

      const updated = { ...target, ...updatePayload };
      setSessions((prev) =>
        prev.map((s) => (s.id === target.id ? updated : s))
      );

      if (activeRoom?.id === target.id) {
        setActiveRoom(null);
      }

      const presentCount = (endModal.attendees || []).filter(
        (a) => a.present
      ).length;
      const totalCount = (endModal.attendees || []).length;
      const wasEdit = endModal.isEdit;

      setEndModal(null);
      toast.success(
        totalCount > 0
          ? `Saved summary & attendance (${presentCount}/${totalCount} present) for "${target.title}".`
          : `Saved session summary for "${target.title}".`,
        wasEdit ? "Session Log Updated" : "Class Ended & Logged"
      );
    } catch (err) {
      toast.error(
        err.message || "Could not save attendance and session summary.",
        "Save Failed"
      );
    } finally {
      setSavingEndLog(false);
    }
  }

  async function handleDeleteSession(session) {
    const ok = await confirm({
      title: `Delete "${session.title}"?`,
      message:
        "This permanently removes this live classroom and any attendance log attached to it.",
      confirmText: "Delete Session",
      tone: "danger",
    });
    if (!ok) return;

    setBusyId(session.id);
    try {
      const { error: err } = await supabase
        .from("live_sessions")
        .delete()
        .eq("id", session.id);
      if (err) throw err;

      setSessions((prev) => prev.filter((s) => s.id !== session.id));
      if (activeRoom?.id === session.id) setActiveRoom(null);
      toast.success(`Deleted "${session.title}".`, "Session Deleted");
    } catch (err) {
      toast.error(err.message || "Could not delete session.", "Delete Failed");
    } finally {
      setBusyId(null);
    }
  }

  const liveCount = sessions.filter((s) => s.status === "live").length;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 pb-24 space-y-7">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <Link
            to="/dashboard"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-gold hover:underline mb-1"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Back to Dashboard
          </Link>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl sm:text-3xl font-bold text-navy">
              Live Online Classrooms
            </h1>
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-navy/5 border border-navy/10 text-navy text-[11px] font-bold">
              <Video className="w-3.5 h-3.5 text-gold" /> Google Meet
            </span>
            {liveCount > 0 && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 text-xs font-bold">
                <Radio className="w-3.5 h-3.5 animate-pulse" /> {liveCount} Live
                Now
              </span>
            )}
          </div>
          <p className="text-xs sm:text-sm text-ink/70 mt-1">
            {isStaff
              ? "Schedule, launch Google Meet rooms, and log attendance for your assigned 1-on-1 students, Exam Programs, and General Classes."
              : "Join your live Google Meet classrooms and review past session summaries for your active 1-on-1 plans and cohorts."}
          </p>
        </div>

        {isStaff && (
          <button
            type="button"
            onClick={() => (showForm ? setShowForm(false) : openScheduleForm())}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-navy text-cream text-sm font-bold hover:bg-navy-light transition-colors self-start md:self-auto shrink-0"
          >
            <Plus className="w-4 h-4 text-gold" />
            {showForm ? "Close Scheduler" : "Schedule Live Class"}
          </button>
        )}
      </div>

      {/* Active Google Meet Classroom Command Card */}
      {activeRoom && (
        <div className="bg-navy text-cream rounded-3xl overflow-hidden border border-gold/40 shadow-2xl p-6 sm:p-7 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-start gap-3 min-w-0">
              <div className="w-11 h-11 rounded-2xl bg-emerald-500/20 border border-emerald-400/40 flex items-center justify-center shrink-0">
                <Radio className="w-5 h-5 text-emerald-400 animate-pulse" />
              </div>
              <div className="min-w-0">
                <span className="text-[11px] uppercase tracking-widest text-gold font-bold">
                  Active Google Meet Session
                </span>
                <h2 className="text-xl sm:text-2xl font-bold text-white leading-snug">
                  {activeRoom.title}
                </h2>
                <p className="text-xs sm:text-sm text-cream/75 mt-0.5">
                  {activeRoom.class_title || "Live Classroom"}
                  {activeRoom.subject_name
                    ? ` • ${activeRoom.subject_name}`
                    : ""}
                  {activeRoom.session_type === "one_on_one" &&
                  activeRoom.student_name
                    ? ` • ${activeRoom.student_name}`
                    : ""}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setActiveRoom(null)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-cream text-xs font-bold shrink-0"
            >
              <X className="w-4 h-4" /> Dismiss Panel
            </button>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-2xl bg-white/5 border border-white/10">
            <div className="min-w-0">
              <p className="text-[11px] uppercase tracking-wider text-gold font-bold">
                Google Meet Room URL
              </p>
              <p className="text-xs sm:text-sm font-mono text-cream/90 truncate mt-0.5">
                {activeRoom.meeting_url || "No Google Meet link attached yet"}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {activeRoom.meeting_url ? (
                <>
                  <a
                    href={activeRoom.meeting_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white text-xs sm:text-sm font-bold transition-colors"
                  >
                    <ExternalLink className="w-4 h-4" /> Launch Google Meet
                  </a>
                  <button
                    type="button"
                    onClick={() => handleCopyLink(activeRoom.meeting_url)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-cream text-xs font-bold"
                  >
                    <Copy className="w-3.5 h-3.5 text-gold" /> Copy Link
                  </button>
                </>
              ) : (
                isStaff &&
                (isAdmin || activeRoom.tutor_id === user.id) && (
                  <button
                    type="button"
                    onClick={() =>
                      setLinkModal({ session: activeRoom, url: "" })
                    }
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-gold text-navy text-xs font-bold"
                  >
                    <Link2 className="w-4 h-4" /> Attach Meet Link
                  </button>
                )
              )}

              {isStaff &&
                (isAdmin || activeRoom.tutor_id === user.id) &&
                activeRoom.status !== "ended" && (
                  <button
                    type="button"
                    onClick={() => openEndClassModal(activeRoom)}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-gold text-navy hover:opacity-95 text-xs sm:text-sm font-bold"
                  >
                    <ClipboardList className="w-4 h-4" /> End &amp; Log Class
                  </button>
                )}
            </div>
          </div>

          {isStaff && (
            <p className="text-[11px] sm:text-xs text-cream/70 flex items-start gap-2">
              <ShieldCheck className="w-4 h-4 text-gold shrink-0 mt-0.5" />
              <span>
                Keep this tab open during class. Inside Google Meet, turn off{" "}
                <strong className="text-white">Quick Access</strong> under Host
                Controls and choose{" "}
                <strong className="text-white">End call for everyone</strong>{" "}
                when finished—then click{" "}
                <strong className="text-gold">End &amp; Log Class</strong> right
                here to record attendance and payroll hours.
              </span>
            </p>
          )}
        </div>
      )}

      {/* Tutor / Admin: Scoped 3-Tier Live Session Scheduler */}
      {isStaff && showForm && (
        <form
          onSubmit={handleSchedule}
          className="bg-white p-6 sm:p-7 rounded-3xl border border-navy/15 shadow-sm space-y-5"
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <span className="text-xs uppercase tracking-widest text-gold font-bold">
                Google Meet Classroom Scheduler
              </span>
              <h2 className="text-xl font-bold text-navy mt-0.5">
                Schedule or Launch a Live Session
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="text-navy/50 hover:text-navy"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Track Switcher */}
          <div className="grid sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setForm((prev) => ({ ...prev, mode: "group" }))}
              className={`p-4 rounded-2xl border-2 text-left transition-all flex items-start gap-3 ${
                form.mode === "group"
                  ? "bg-navy text-cream border-navy"
                  : "bg-cream/50 text-navy border-navy/10 hover:border-gold"
              }`}
            >
              <Layers
                className={`w-5 h-5 shrink-0 mt-0.5 ${
                  form.mode === "group" ? "text-gold" : "text-navy/60"
                }`}
              />
              <div>
                <p className="text-sm font-bold">
                  Exam Program / General Class
                </p>
                <p
                  className={`text-xs mt-0.5 ${
                    form.mode === "group" ? "text-cream/75" : "text-ink/65"
                  }`}
                >
                  Visible only to active students enrolled in that cohort (
                  {groupClasses.length} available)
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() =>
                setForm((prev) => ({ ...prev, mode: "one_on_one" }))
              }
              className={`p-4 rounded-2xl border-2 text-left transition-all flex items-start gap-3 ${
                form.mode === "one_on_one"
                  ? "bg-navy text-cream border-navy"
                  : "bg-cream/50 text-navy border-navy/10 hover:border-gold"
              }`}
            >
              <User
                className={`w-5 h-5 shrink-0 mt-0.5 ${
                  form.mode === "one_on_one" ? "text-gold" : "text-navy/60"
                }`}
              />
              <div>
                <p className="text-sm font-bold">1-on-1 Private Student</p>
                <p
                  className={`text-xs mt-0.5 ${
                    form.mode === "one_on_one" ? "text-cream/75" : "text-ink/65"
                  }`}
                >
                  Private room visible only to that student (
                  {oneOnOnePlans.length} active plans)
                </p>
              </div>
            </button>
          </div>

          {/* Target Picker */}
          {form.mode === "group" ? (
            groupClasses.length === 0 ? (
              <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs sm:text-sm">
                {isTutor
                  ? "You are not assigned to any active Programs or General Classes yet. Ask Admin to assign you."
                  : "No active Programs or General Classes exist yet. Create one under Admin Control Center - Programs & Classes."}
              </div>
            ) : (
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-navy/70 mb-1">
                    Program / General Class *
                  </label>
                  <select
                    required
                    value={form.group_class_id}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        group_class_id: e.target.value,
                      }))
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl border border-navy/15 bg-white text-sm font-semibold text-navy focus:outline-none focus:border-gold"
                  >
                    <option value="">Select class...</option>
                    {groupClasses.map((cls) => (
                      <option key={cls.id} value={cls.id}>
                        [
                        {cls.class_type === "general_class"
                          ? "General"
                          : "Program"}
                        ] {cls.title}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-navy/70 mb-1">
                    Subject (From Subject Bank)
                  </label>
                  <select
                    value={form.subject_name}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        subject_name: e.target.value,
                      }))
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl border border-navy/15 bg-white text-sm font-semibold text-navy focus:outline-none focus:border-gold"
                  >
                    <option value="">General / All Subjects</option>
                    {groupSubjectOptions.map((name) => (
                      <option key={name} value={name}>
                        {name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )
          ) : oneOnOnePlans.length === 0 ? (
            <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs sm:text-sm">
              {isTutor
                ? "No active paid 1-on-1 students are assigned to you yet."
                : "No active paid 1-on-1 student plans exist yet."}
            </div>
          ) : (
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-navy/70 mb-1">
                Select Active 1-on-1 Student &amp; Subject *
              </label>
              <select
                required
                value={form.plan_id}
                onChange={(e) => {
                  const chosen = oneOnOnePlans.find(
                    (p) => p.id === e.target.value
                  );
                  setForm((prev) => ({
                    ...prev,
                    plan_id: e.target.value,
                    duration_minutes: Number(chosen?.duration_minutes) || 60,
                  }));
                }}
                className="w-full px-3.5 py-2.5 rounded-xl border border-navy/15 bg-white text-sm font-semibold text-navy focus:outline-none focus:border-gold"
              >
                <option value="">Select student plan...</option>
                {oneOnOnePlans.map((plan) => (
                  <option key={plan.id} value={plan.id}>
                    {plan.student_name || "Student"} — {plan.subject_name}
                    {plan.class_level ? ` (${plan.class_level})` : ""}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Google Meet Room Link Box */}
          <div className="p-4 rounded-2xl bg-cream/70 border border-navy/10 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="text-xs font-bold uppercase tracking-wider text-navy flex items-center gap-1.5">
                <Link2 className="w-3.5 h-3.5 text-gold" /> Google Meet Room
                Link *
              </label>
              <a
                href="https://meet.google.com/new"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-navy text-cream text-[11px] font-bold hover:bg-navy-light transition-colors"
              >
                <ExternalLink className="w-3 h-3 text-gold" /> Create New Meet
                Link
              </a>
            </div>

            <input
              type="text"
              required
              placeholder="https://meet.google.com/abc-defg-hij (or paste code abc-defg-hij)"
              value={form.meeting_url}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, meeting_url: e.target.value }))
              }
              className="w-full px-3.5 py-2.5 rounded-xl border border-navy/15 bg-white text-sm font-mono text-navy focus:outline-none focus:border-gold"
            />

            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-ink/65">
              <span>
                {suggestedMeetUrl
                  ? "Auto-filled from your saved classroom Meet link. You can keep it or paste a new one."
                  : "Click 'Create New Meet Link', copy the meet.google.com/xxx-xxxx-xxx URL, and paste it here."}
              </span>
              <label className="inline-flex items-center gap-1.5 font-semibold text-navy cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.save_as_default_link}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      save_as_default_link: e.target.checked,
                    }))
                  }
                  className="w-3.5 h-3.5 accent-navy rounded"
                />
                Remember for future classes
              </label>
            </div>
          </div>

          {/* Session Details */}
          <div className="grid sm:grid-cols-3 gap-4">
            <div className="sm:col-span-1">
              <label className="block text-xs font-bold uppercase tracking-wider text-navy/70 mb-1">
                Session Topic / Title *
              </label>
              <input
                type="text"
                required
                placeholder="e.g. Quadratic Equations Drill"
                value={form.title}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, title: e.target.value }))
                }
                className="w-full px-3.5 py-2.5 rounded-xl border border-navy/15 text-sm text-navy focus:outline-none focus:border-gold"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-navy/70 mb-1">
                Date &amp; Start Time *
              </label>
              <input
                type="datetime-local"
                required={!form.start_immediately}
                disabled={form.start_immediately}
                value={form.scheduled_at}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, scheduled_at: e.target.value }))
                }
                className="w-full px-3.5 py-2.5 rounded-xl border border-navy/15 text-sm text-navy focus:outline-none focus:border-gold disabled:bg-slate-100 disabled:text-slate-400"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-navy/70 mb-1">
                Duration
              </label>
              <select
                value={form.duration_minutes}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    duration_minutes: Number(e.target.value),
                  }))
                }
                className="w-full px-3.5 py-2.5 rounded-xl border border-navy/15 bg-white text-sm font-semibold text-navy focus:outline-none focus:border-gold"
              >
                {DURATION_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <label className="flex items-center gap-2.5 text-sm font-semibold text-navy cursor-pointer">
            <input
              type="checkbox"
              checked={form.start_immediately}
              onChange={(e) =>
                setForm((prev) => ({
                  ...prev,
                  start_immediately: e.target.checked,
                }))
              }
              className="w-4 h-4 accent-navy rounded"
            />
            Start LIVE immediately and open Google Meet right now
          </label>

          <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-navy/10">
            <button
              type="submit"
              disabled={
                saving ||
                (form.mode === "group" && groupClasses.length === 0) ||
                (form.mode === "one_on_one" && oneOnOnePlans.length === 0)
              }
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-navy text-cream font-bold text-sm hover:bg-navy-light disabled:opacity-45"
            >
              <Video className="w-4 h-4 text-gold" />
              {saving
                ? "Saving..."
                : form.start_immediately
                ? "Launch Google Meet Now"
                : "Schedule Live Session"}
            </button>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="px-4 py-2.5 text-sm font-semibold text-ink/70 hover:text-navy"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {/* Filter Bar */}
      {sessions.length > 0 && (
        <div className="flex flex-col lg:flex-row gap-3 lg:items-center justify-between">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-navy/40 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search topic, subject, class, student..."
              className="w-full pl-10 pr-4 py-2 rounded-xl border border-navy/15 bg-white text-sm focus:outline-none focus:border-gold"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex gap-1 bg-white p-1 rounded-xl border border-navy/10">
              {[
                { key: "upcoming", label: "Active & Upcoming" },
                { key: "ended", label: "Ended & Logs" },
                { key: "all", label: "All" },
              ].map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setStatusFilter(tab.key)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                    statusFilter === tab.key
                      ? "bg-navy text-cream"
                      : "text-navy/70 hover:text-navy"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <select
              value={trackFilter}
              onChange={(e) => setTrackFilter(e.target.value)}
              className="px-3.5 py-2 rounded-xl border border-navy/15 bg-white text-xs font-bold text-navy focus:outline-none focus:border-gold"
            >
              <option value="all">All Tracks</option>
              <option value="one_on_one">1-on-1 Private</option>
              <option value="program">Exam Programs</option>
              <option value="general_class">General Classes</option>
            </select>
          </div>
        </div>
      )}

      {/* Sessions Grid */}
      {loading ? (
        <CardGridSkeleton count={3} />
      ) : filteredSessions.length === 0 ? (
        <div className="p-12 rounded-3xl bg-white border border-navy/10 text-center space-y-2.5">
          <Video className="w-10 h-10 text-gold mx-auto" />
          <h2 className="text-xl font-bold text-navy">
            {sessions.length === 0
              ? "No Live Classes Scheduled Yet"
              : "No classrooms match your current filter"}
          </h2>
          <p className="text-sm text-ink/70 max-w-md mx-auto">
            {sessions.length === 0
              ? isStaff
                ? "Click 'Schedule Live Class' above to launch a private 1-on-1 session or a group cohort classroom on Google Meet."
                : "Your tutor will schedule your 1-on-1 or group live classes here. Check back before your next appointment slot."
              : "Try switching between Active & Upcoming, Ended & Logs, or All tracks."}
          </p>
        </div>
      ) : (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredSessions.map((session) => {
            const track =
              TRACK_BADGES[session.session_type] || TRACK_BADGES.program;
            const isLive = session.status === "live";
            const isEnded = session.status === "ended";
            const canManage = isAdmin || session.tutor_id === user.id;

            const attendees = Array.isArray(session.attendees)
              ? session.attendees
              : [];
            const presentCount = attendees.filter((a) => a.present).length;
            const myAttendance = !isStaff
              ? attendees.find((a) => a.student_id === user.id)
              : null;

            return (
              <div
                key={session.id}
                className={`p-6 rounded-3xl bg-white border shadow-sm flex flex-col justify-between space-y-5 transition-all ${
                  isLive
                    ? "border-emerald-400 ring-1 ring-emerald-200"
                    : "border-navy/10"
                }`}
              >
                <div className="space-y-3">
                  {/* Track & Status Badges */}
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase border ${track.cls}`}
                    >
                      {track.label}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase ${
                        isLive
                          ? "bg-emerald-100 text-emerald-800"
                          : isEnded
                          ? "bg-slate-100 text-slate-600"
                          : "bg-amber-100 text-amber-900"
                      }`}
                    >
                      {isLive && <Radio className="w-3 h-3 animate-pulse" />}
                      {session.status}
                    </span>
                  </div>

                  <div>
                    <h3 className="text-lg font-bold text-navy leading-snug">
                      {session.title}
                    </h3>
                    <p className="text-xs font-semibold text-gold mt-0.5">
                      {session.class_title || "Live Classroom"}
                    </p>
                  </div>

                  <div className="space-y-1.5 text-xs text-ink/75">
                    {session.subject_name && (
                      <p className="inline-flex items-center gap-1.5 mr-3">
                        <BookOpen className="w-3.5 h-3.5 text-gold shrink-0" />
                        <span>{session.subject_name}</span>
                      </p>
                    )}

                    {session.session_type === "one_on_one" &&
                      session.student_name && (
                        <p className="inline-flex items-center gap-1.5">
                          <User className="w-3.5 h-3.5 text-gold shrink-0" />
                          <span>Student: {session.student_name}</span>
                        </p>
                      )}

                    <p className="flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5 text-gold shrink-0" />
                      <span>
                        {new Date(session.scheduled_at).toLocaleString()}
                      </span>
                    </p>

                    <p className="flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-gold shrink-0" />
                      <span>
                        {formatDurationLabel(
                          isEnded
                            ? session.actual_duration_minutes ||
                                session.duration_minutes
                            : session.duration_minutes
                        )}
                        {session.tutor_name
                          ? ` • Host: ${session.tutor_name}`
                          : ""}
                      </span>
                    </p>

                    {!isEnded && (
                      <p className="flex items-center gap-1.5 pt-0.5">
                        <Link2 className="w-3.5 h-3.5 text-gold shrink-0" />
                        {session.meeting_url ? (
                          <span className="font-mono text-[11px] text-navy/80 truncate">
                            {session.meeting_url.replace(/^https?:\/\//, "")}
                          </span>
                        ) : (
                          <span className="text-amber-700 font-semibold">
                            Google Meet link not attached yet
                          </span>
                        )}
                      </p>
                    )}
                  </div>

                  {/* Ended Session Summary & Attendance Recap */}
                  {isEnded &&
                    (session.topic_summary ||
                      session.homework_note ||
                      attendees.length > 0) && (
                      <div className="p-3.5 rounded-2xl bg-cream/75 border border-navy/10 space-y-2 text-xs">
                        {isStaff && attendees.length > 0 && (
                          <div className="flex items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-1 font-bold text-navy">
                              <Users className="w-3.5 h-3.5 text-gold" />
                              Attendance
                            </span>
                            <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                              {presentCount}/{attendees.length} Present
                            </span>
                          </div>
                        )}

                        {!isStaff && myAttendance && (
                          <span
                            className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                              myAttendance.present
                                ? "bg-emerald-100 text-emerald-800"
                                : "bg-rose-100 text-rose-700"
                            }`}
                          >
                            <CheckCircle2 className="w-3 h-3" />
                            {myAttendance.present
                              ? "Marked Present"
                              : "Marked Absent"}
                          </span>
                        )}

                        {session.topic_summary && (
                          <p className="text-navy/85 leading-relaxed">
                            <strong className="text-navy">Covered:</strong>{" "}
                            {session.topic_summary}
                          </p>
                        )}

                        {session.homework_note && (
                          <p className="text-ink/75 leading-relaxed">
                            <strong className="text-navy">Next / Task:</strong>{" "}
                            {session.homework_note}
                          </p>
                        )}
                      </div>
                    )}
                </div>

                {/* Action Footer */}
                <div className="space-y-2.5 pt-3 border-t border-navy/10">
                  {!isEnded && (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => launchGoogleMeetTab(session)}
                        className={`flex-1 py-2.5 px-3 rounded-xl text-sm font-bold transition-colors flex items-center justify-center gap-2 ${
                          isLive
                            ? "bg-emerald-700 hover:bg-emerald-800 text-white"
                            : "bg-navy hover:bg-navy-light text-cream"
                        }`}
                      >
                        <ExternalLink className="w-4 h-4 text-gold" />
                        {isLive ? "Join Google Meet Now" : "Open Google Meet"}
                      </button>

                      {session.meeting_url && (
                        <button
                          type="button"
                          onClick={() => handleCopyLink(session.meeting_url)}
                          className="p-2.5 rounded-xl border border-navy/15 text-navy hover:border-gold transition-colors"
                          title="Copy Google Meet link"
                        >
                          <Copy className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  )}

                  {isStaff && canManage && (
                    <div className="flex items-center justify-between gap-2 text-xs">
                      {!isLive && !isEnded && (
                        <button
                          type="button"
                          disabled={busyId === session.id}
                          onClick={() => handleGoLive(session)}
                          className="flex-1 py-1.5 rounded-lg bg-emerald-50 text-emerald-700 font-bold hover:bg-emerald-100 disabled:opacity-50"
                        >
                          Go Live &amp; Open
                        </button>
                      )}
                      {!isEnded && (
                        <button
                          type="button"
                          onClick={() =>
                            setLinkModal({
                              session,
                              url: session.meeting_url || "",
                            })
                          }
                          className="px-2.5 py-1.5 rounded-lg border border-navy/15 text-navy font-bold hover:border-gold"
                          title="Attach or change Google Meet link"
                        >
                          <Link2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                      {!isEnded ? (
                        <button
                          type="button"
                          disabled={busyId === session.id}
                          onClick={() => openEndClassModal(session)}
                          className="flex-1 inline-flex items-center justify-center gap-1 py-1.5 rounded-lg bg-slate-100 text-navy font-bold hover:bg-slate-200 disabled:opacity-50"
                        >
                          <ClipboardList className="w-3.5 h-3.5 text-gold" />
                          End &amp; Log
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => openEndClassModal(session)}
                          className="flex-1 inline-flex items-center justify-center gap-1 py-1.5 rounded-lg bg-cream border border-navy/15 text-navy font-bold hover:border-gold"
                        >
                          <Pencil className="w-3.5 h-3.5 text-gold" /> Edit Log
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={busyId === session.id}
                        onClick={() => handleDeleteSession(session)}
                        className="p-1.5 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50 disabled:opacity-50"
                        title="Delete session"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ================= QUICK EDIT GOOGLE MEET LINK MODAL ================= */}
      {linkModal && (
        <div
          className="fixed inset-0 z-50 bg-navy/60 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => !savingLink && setLinkModal(null)}
        >
          <form
            onSubmit={handleSaveLinkModal}
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-navy/10 space-y-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="text-xs uppercase tracking-widest text-gold font-bold">
                  Google Meet Link
                </span>
                <h3 className="text-lg font-bold text-navy mt-0.5">
                  Attach or Update Meet Room
                </h3>
                <p className="text-xs text-ink/70 mt-0.5">
                  {linkModal.session.title}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setLinkModal(null)}
                className="text-navy/50 hover:text-navy"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold uppercase tracking-wider text-navy/70">
                  Meet URL or Code
                </label>
                <a
                  href="https://meet.google.com/new"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-bold text-gold hover:underline"
                >
                  <ExternalLink className="w-3 h-3" /> Open meet.new
                </a>
              </div>
              <input
                type="text"
                required
                autoFocus
                placeholder="https://meet.google.com/abc-defg-hij"
                value={linkModal.url}
                onChange={(e) =>
                  setLinkModal((prev) =>
                    prev ? { ...prev, url: e.target.value } : null
                  )
                }
                className="w-full px-3.5 py-2.5 rounded-xl border border-navy/15 font-mono text-sm text-navy focus:outline-none focus:border-gold"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-navy/10">
              <button
                type="button"
                disabled={savingLink}
                onClick={() => setLinkModal(null)}
                className="px-4 py-2 rounded-xl border border-navy/15 text-navy text-xs font-bold hover:border-gold"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingLink}
                className="px-5 py-2 rounded-xl bg-navy text-cream text-xs font-bold hover:bg-navy-light disabled:opacity-50"
              >
                {savingLink ? "Saving..." : "Save Meet Link"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ================= 10-SECOND END-CLASS ATTENDANCE & SUMMARY MODAL ================= */}
      {endModal && (
        <div
          className="fixed inset-0 z-50 bg-navy/60 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => !savingEndLog && setEndModal(null)}
        >
          <form
            onSubmit={handleSaveEndClass}
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-3xl max-w-lg w-full max-h-[90vh] overflow-y-auto p-6 sm:p-7 shadow-2xl border border-navy/10 space-y-5"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="text-xs uppercase tracking-widest text-gold font-bold">
                  10-Second Session Log
                </span>
                <h3 className="text-xl font-bold text-navy mt-1">
                  {endModal.isEdit
                    ? "Edit Attendance & Summary"
                    : "End Class & Log Attendance"}
                </h3>
                <p className="text-xs text-ink/70 mt-0.5">
                  {endModal.session.title} •{" "}
                  {endModal.session.class_title || "Live Session"}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEndModal(null)}
                className="text-navy/50 hover:text-navy"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Attendance Checklist */}
            <div className="p-4 rounded-2xl bg-cream/70 border border-navy/10 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-bold uppercase tracking-wider text-navy">
                  Attendance (
                  {endModal.attendees.filter((a) => a.present).length}/
                  {endModal.attendees.length})
                </p>
                {endModal.attendees.length > 1 && (
                  <div className="flex items-center gap-2 text-[11px] font-bold">
                    <button
                      type="button"
                      onClick={() => setAllAttendees(true)}
                      className="text-emerald-700 hover:underline"
                    >
                      All Present
                    </button>
                    <span className="text-navy/30">•</span>
                    <button
                      type="button"
                      onClick={() => setAllAttendees(false)}
                      className="text-rose-700 hover:underline"
                    >
                      Clear
                    </button>
                  </div>
                )}
              </div>

              {loadingRoster ? (
                <p className="text-xs text-navy/60 py-2">
                  Loading enrolled students...
                </p>
              ) : endModal.attendees.length === 0 ? (
                <p className="text-xs text-ink/65">
                  No enrolled students found on this roster yet — you can still
                  save your session summary below.
                </p>
              ) : (
                <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                  {endModal.attendees.map((att) => (
                    <button
                      key={att.student_id}
                      type="button"
                      onClick={() => toggleAttendee(att.student_id)}
                      className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl border text-xs font-bold transition-all ${
                        att.present
                          ? "bg-emerald-50 border-emerald-300 text-emerald-900"
                          : "bg-white border-navy/15 text-navy/60"
                      }`}
                    >
                      <span>{att.student_name}</span>
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] ${
                          att.present
                            ? "bg-emerald-600 text-white"
                            : "bg-slate-100 text-slate-500"
                        }`}
                      >
                        {att.present && <Check className="w-3 h-3" />}
                        {att.present ? "Present" : "Absent"}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Duration Delivered */}
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-navy/70 mb-1">
                Actual Duration Delivered
              </label>
              <select
                value={endModal.actual_duration_minutes}
                onChange={(e) =>
                  setEndModal((prev) => ({
                    ...prev,
                    actual_duration_minutes: Number(e.target.value),
                  }))
                }
                className="w-full px-3.5 py-2.5 rounded-xl border border-navy/15 bg-white text-sm font-semibold text-navy focus:outline-none focus:border-gold"
              >
                {DURATION_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            {/* Topic Covered */}
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-navy/70 mb-1">
                Topic Covered (1-Line Summary)
              </label>
              <input
                type="text"
                placeholder="e.g. Completed Quadratic Formula & 5 WAEC past questions"
                value={endModal.topic_summary}
                onChange={(e) =>
                  setEndModal((prev) => ({
                    ...prev,
                    topic_summary: e.target.value,
                  }))
                }
                className="w-full px-3.5 py-2.5 rounded-xl border border-navy/15 text-sm text-navy focus:outline-none focus:border-gold"
              />
            </div>

            {/* Optional Homework / Next Steps */}
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-navy/70 mb-1">
                Homework / Next Class Note (Optional)
              </label>
              <textarea
                rows={2}
                placeholder="e.g. Attempt CBT Mock Quiz 2 before Friday's session."
                value={endModal.homework_note}
                onChange={(e) =>
                  setEndModal((prev) => ({
                    ...prev,
                    homework_note: e.target.value,
                  }))
                }
                className="w-full px-3.5 py-2.5 rounded-xl border border-navy/15 text-sm text-navy focus:outline-none focus:border-gold"
              />
            </div>

            <div className="flex items-center justify-end gap-3 pt-2 border-t border-navy/10">
              <button
                type="button"
                disabled={savingEndLog}
                onClick={() => setEndModal(null)}
                className="px-4 py-2.5 rounded-xl border border-navy/15 text-navy text-xs font-bold hover:border-gold"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingEndLog}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-navy text-cream text-xs sm:text-sm font-bold hover:bg-navy-light disabled:opacity-50"
              >
                <CheckCircle2 className="w-4 h-4 text-gold" />
                {savingEndLog
                  ? "Saving..."
                  : endModal.isEdit
                  ? "Save Log Changes"
                  : "End Class & Save Log"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}