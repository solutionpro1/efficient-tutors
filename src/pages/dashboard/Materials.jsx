import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, Navigate } from "react-router-dom";
import {
  ArrowLeft,
  FolderOpen,
  FileText,
  PlayCircle,
  Link2,
  ClipboardList,
  BookOpen,
  Upload,
  Plus,
  Search,
  Trash2,
  Download,
  ExternalLink,
  Layers,
  User,
  X,
  Calendar,
} from "lucide-react";
import { supabase } from "../../lib/supabase";
import { useAuth } from "../../lib/AuthContext";
import { useToast } from "../../lib/ToastContext";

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

const MATERIAL_TYPES = [
  {
    key: "note",
    label: "Lecture Note",
    defaultSource: "file",
    icon: FileText,
    cls: "bg-navy/5 text-navy border-navy/15",
  },
  {
    key: "worksheet",
    label: "Worksheet",
    defaultSource: "file",
    icon: ClipboardList,
    cls: "bg-amber-50 text-amber-900 border-amber-200",
  },
  {
    key: "past_question",
    label: "Past Questions",
    defaultSource: "file",
    icon: BookOpen,
    cls: "bg-emerald-50 text-emerald-800 border-emerald-200",
  },
  {
    key: "replay",
    label: "Class Replay",
    defaultSource: "link",
    icon: PlayCircle,
    cls: "bg-rose-50 text-rose-800 border-rose-200",
  },
  {
    key: "link",
    label: "Resource Link",
    defaultSource: "link",
    icon: Link2,
    cls: "bg-sky-50 text-sky-900 border-sky-200",
  },
];

const MATERIAL_TYPE_MAP = Object.fromEntries(
  MATERIAL_TYPES.map((t) => [t.key, t])
);

const MAX_FILE_BYTES = 20 * 1024 * 1024; // 20 MB

function formatFileSize(bytes) {
  const n = Number(bytes || 0);
  if (!n) return "";
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
}

function sanitizeFileName(name = "file") {
  return String(name)
    .replace(/[^a-zA-Z0-9._-]+/g, "-")
    .replace(/-+/g, "-")
    .slice(0, 90);
}

function normalizeUrl(raw = "") {
  const trimmed = String(raw || "").trim();
  if (!trimmed) return "";
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

export default function Materials() {
  const { user, profile, loading: authLoading } = useAuth();
  const { toast, confirm } = useToast();

  const role = profile?.role || "student";
  const isAdmin = ["admin", "super_admin"].includes(role);
  const isTutor = role === "tutor";
  const isStaff = isAdmin || isTutor;

  const [loading, setLoading] = useState(true);
  const [materials, setMaterials] = useState([]);
  const [oneOnOnePlans, setOneOnOnePlans] = useState([]);
  const [groupClasses, setGroupClasses] = useState([]);
  const [subjectBank, setSubjectBank] = useState([]);

  // Staff uploader state
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const [openingId, setOpeningId] = useState(null);
  const [selectedFile, setSelectedFile] = useState(null);
  const fileInputRef = useRef(null);

  const [form, setForm] = useState({
    mode: "group", // group | one_on_one
    plan_id: "",
    group_class_id: "",
    subject_name: "",
    material_type: "note",
    source_mode: "file", // file | link
    title: "",
    description: "",
    external_url: "",
  });

  // Filters
  const [search, setSearch] = useState("");
  const [trackFilter, setTrackFilter] = useState("all");
  const [typeFilter, setTypeFilter] = useState("all");

  const fetchData = useCallback(async () => {
    if (!user || authLoading) return;
    setLoading(true);

    try {
      const queries = [
        supabase
          .from("study_materials")
          .select("*")
          .order("created_at", { ascending: false }),
      ];

      if (isStaff) {
        let plansQuery = supabase
          .from("student_course_plans")
          .select(
            "id, student_id, student_name, subject_name, class_level, status, assigned_tutor_id"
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
      const mRes = results[0];
      if (mRes.error) throw mRes.error;
      setMaterials(mRes.data || []);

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

          return {
            ...prev,
            mode: defaultMode,
            group_class_id: prev.group_class_id || loadedClasses[0]?.id || "",
            plan_id: prev.plan_id || loadedPlans[0]?.id || "",
          };
        });
      }
    } catch (err) {
      toast.error(
        err.message ||
          "Could not load study materials. Confirm the Phase 3 SQL migration was run.",
        "Load Failed"
      );
    } finally {
      setLoading(false);
    }
  }, [user, authLoading, isStaff, isTutor, toast]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const selectedGroupClass = useMemo(() => {
    return groupClasses.find((c) => c.id === form.group_class_id) || null;
  }, [groupClasses, form.group_class_id]);

  const selectedOneOnOnePlan = useMemo(() => {
    return oneOnOnePlans.find((p) => p.id === form.plan_id) || null;
  }, [oneOnOnePlans, form.plan_id]);

  // Subject dropdown options for the chosen group class
  const groupSubjectOptions = useMemo(() => {
    if (!selectedGroupClass) return subjectBank.map((s) => s.name);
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
      form.subject_name &&
      !groupSubjectOptions.includes(form.subject_name)
    ) {
      setForm((prev) => ({
        ...prev,
        subject_name: groupSubjectOptions[0] || "",
      }));
    }
  }, [form.mode, groupSubjectOptions, form.subject_name]);

  const filteredMaterials = useMemo(() => {
    const term = search.trim().toLowerCase();
    return materials.filter((item) => {
      const matchesTrack =
        trackFilter === "all" || item.scope_type === trackFilter;
      const matchesType =
        typeFilter === "all" || item.material_type === typeFilter;
      const matchesTerm =
        !term ||
        String(item.title || "").toLowerCase().includes(term) ||
        String(item.description || "").toLowerCase().includes(term) ||
        String(item.subject_name || "").toLowerCase().includes(term) ||
        String(item.class_title || "").toLowerCase().includes(term) ||
        String(item.student_name || "").toLowerCase().includes(term) ||
        String(item.file_name || "").toLowerCase().includes(term);

      return matchesTrack && matchesType && matchesTerm;
    });
  }, [materials, search, trackFilter, typeFilter]);

  if (authLoading) {
    return (
      <div className="py-24 text-center text-navy font-semibold">
        Loading study materials...
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace />;

  const uploaderName =
    profile?.full_name || user.email?.split("@")[0] || "Instructor";

  function handleSelectType(typeKey) {
    const meta = MATERIAL_TYPE_MAP[typeKey];
    setForm((prev) => ({
      ...prev,
      material_type: typeKey,
      source_mode: meta?.defaultSource || prev.source_mode,
    }));
  }

  function handleFileChange(e) {
    const file = e.target.files?.[0];
    if (!file) {
      setSelectedFile(null);
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      toast.error(
        "File is larger than 20 MB. Please compress it or share a Google Drive / YouTube link instead.",
        "File Too Large"
      );
      if (fileInputRef.current) fileInputRef.current.value = "";
      setSelectedFile(null);
      return;
    }
    setSelectedFile(file);
    setForm((prev) => ({
      ...prev,
      title: prev.title || file.name.replace(/\.[^.]+$/, ""),
    }));
  }

  async function handlePublishMaterial(e) {
    e.preventDefault();

    const isPrivate = form.mode === "one_on_one";
    if (isPrivate && !selectedOneOnOnePlan) {
      toast.error(
        "Select an assigned 1-on-1 student plan first.",
        "Missing Student"
      );
      return;
    }
    if (!isPrivate && !selectedGroupClass) {
      toast.error(
        "Select an Exam Program or General Class first.",
        "Missing Class"
      );
      return;
    }

    const cleanTitle = form.title.trim();
    if (!cleanTitle) {
      toast.error("Please enter a title for this material.", "Missing Title");
      return;
    }

    if (form.source_mode === "file" && !selectedFile) {
      toast.error(
        "Choose a PDF, document, slide deck, or image to upload.",
        "No File Selected"
      );
      return;
    }

    const cleanLink =
      form.source_mode === "link" ? normalizeUrl(form.external_url) : "";
    if (form.source_mode === "link" && !cleanLink) {
      toast.error(
        "Paste a valid replay or resource link (YouTube, Google Drive, Loom, etc.).",
        "Missing Link"
      );
      return;
    }

    setSaving(true);
    let uploadedPath = null;

    try {
      let fileName = null;
      let fileSize = null;

      if (form.source_mode === "file" && selectedFile) {
        const folderPrefix = isPrivate
          ? `one_on_one/${selectedOneOnOnePlan.id}`
          : `group/${selectedGroupClass.id}`;
        const safeName = sanitizeFileName(selectedFile.name);
        uploadedPath = `${folderPrefix}/${Date.now()}-${safeName}`;

        const { error: uploadErr } = await supabase.storage
          .from("study-materials")
          .upload(uploadedPath, selectedFile, {
            cacheControl: "3600",
            upsert: false,
            contentType: selectedFile.type || "application/octet-stream",
          });

        if (uploadErr) throw uploadErr;

        fileName = selectedFile.name;
        fileSize = selectedFile.size;
      }

      const payload = isPrivate
        ? {
            title: cleanTitle,
            description: form.description.trim() || null,
            material_type: form.material_type,
            scope_type: "one_on_one",
            subject_name: selectedOneOnOnePlan.subject_name,
            plan_id: selectedOneOnOnePlan.id,
            student_id: selectedOneOnOnePlan.student_id,
            student_name: selectedOneOnOnePlan.student_name || "Student",
            group_class_id: null,
            class_title: `${selectedOneOnOnePlan.subject_name} (1-on-1)`,
            file_path: uploadedPath,
            file_name: fileName,
            file_size_bytes: fileSize,
            external_url: cleanLink || null,
            uploaded_by: user.id,
            uploader_name: uploaderName,
          }
        : {
            title: cleanTitle,
            description: form.description.trim() || null,
            material_type: form.material_type,
            scope_type:
              selectedGroupClass.class_type === "general_class"
                ? "general_class"
                : "program",
            subject_name: form.subject_name || null,
            plan_id: null,
            student_id: null,
            student_name: null,
            group_class_id: selectedGroupClass.id,
            class_title: selectedGroupClass.title,
            file_path: uploadedPath,
            file_name: fileName,
            file_size_bytes: fileSize,
            external_url: cleanLink || null,
            uploaded_by: user.id,
            uploader_name: uploaderName,
          };

      const { data: created, error: insErr } = await supabase
        .from("study_materials")
        .insert([payload])
        .select("*")
        .single();

      if (insErr) {
        if (uploadedPath) {
          await supabase.storage
            .from("study-materials")
            .remove([uploadedPath]);
        }
        throw insErr;
      }

      setMaterials((prev) => [created, ...prev]);
      setSelectedFile(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
      setForm((prev) => ({
        ...prev,
        title: "",
        description: "",
        external_url: "",
      }));
      setShowForm(false);

      toast.success(
        `Shared "${created.title}" with ${
          isPrivate
            ? created.student_name || "your 1-on-1 student"
            : created.class_title
        }.`,
        "Material Published"
      );
    } catch (err) {
      toast.error(
        err.message || "Could not publish study material.",
        "Upload Failed"
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleOpenMaterial(item) {
    if (item.external_url) {
      window.open(item.external_url, "_blank", "noopener,noreferrer");
      return;
    }

    if (!item.file_path) {
      toast.warning("No file or link is attached to this item.", "Unavailable");
      return;
    }

    setOpeningId(item.id);
    try {
      const { data, error } = await supabase.storage
        .from("study-materials")
        .createSignedUrl(item.file_path, 3600);

      if (error || !data?.signedUrl) {
        throw error || new Error("Could not generate secure download link.");
      }

      window.open(data.signedUrl, "_blank", "noopener,noreferrer");
    } catch (err) {
      toast.error(
        err.message || "Could not open file. Please try again.",
        "Download Failed"
      );
    } finally {
      setOpeningId(null);
    }
  }

  async function handleDeleteMaterial(item) {
    const ok = await confirm({
      title: `Delete "${item.title}"?`,
      message:
        "This permanently removes this study material and deletes any attached file from storage.",
      confirmText: "Delete Material",
      tone: "danger",
    });
    if (!ok) return;

    setBusyId(item.id);
    try {
      if (item.file_path) {
        await supabase.storage
          .from("study-materials")
          .remove([item.file_path]);
      }

      const { error } = await supabase
        .from("study_materials")
        .delete()
        .eq("id", item.id);
      if (error) throw error;

      setMaterials((prev) => prev.filter((m) => m.id !== item.id));
      toast.success(`Deleted "${item.title}".`, "Material Removed");
    } catch (err) {
      toast.error(
        err.message || "Could not delete study material.",
        "Delete Failed"
      );
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-7">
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
            Study Materials &amp; Class Replays
          </h1>
          <p className="text-xs sm:text-sm text-ink/70 mt-1 max-w-2xl">
            {isStaff
              ? "Upload PDF lecture notes, worksheets, past-question packs, or recorded class links scoped strictly to your assigned 1-on-1 students and cohorts."
              : "Download lecture notes, worksheets, past questions, and class replays shared specifically for your active classes."}
          </p>
        </div>

        {isStaff && (
          <button
            type="button"
            onClick={() => setShowForm((v) => !v)}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-navy text-cream text-sm font-bold hover:bg-navy-light transition-colors self-start md:self-auto shrink-0"
          >
            <Plus className="w-4 h-4 text-gold" />
            {showForm ? "Close Uploader" : "Share Material / Replay"}
          </button>
        )}
      </div>

      {/* Staff Upload / Share Form */}
      {isStaff && showForm && (
        <form
          onSubmit={handlePublishMaterial}
          className="bg-white p-6 sm:p-7 rounded-3xl border border-navy/15 shadow-sm space-y-5"
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <span className="text-xs uppercase tracking-widest text-gold font-bold">
                Scoped Resource Uploader
              </span>
              <h2 className="text-xl font-bold text-navy mt-0.5">
                Share Notes, Worksheets, or Class Replays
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
                  Shared only with active students in that cohort (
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
                  Private to that student only ({oneOnOnePlans.length} active
                  plans)
                </p>
              </div>
            </button>
          </div>

          {/* Target Selection */}
          {form.mode === "group" ? (
            groupClasses.length === 0 ? (
              <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs sm:text-sm">
                {isTutor
                  ? "You are not assigned to any active Programs or General Classes yet."
                  : "No active Programs or General Classes exist yet."}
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
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, plan_id: e.target.value }))
                }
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

          {/* Material Type Pills */}
          <div className="space-y-2">
            <label className="block text-xs font-bold uppercase tracking-wider text-navy/70">
              Material Category
            </label>
            <div className="flex flex-wrap gap-2">
              {MATERIAL_TYPES.map((t) => {
                const Icon = t.icon;
                const active = form.material_type === t.key;
                return (
                  <button
                    key={t.key}
                    type="button"
                    onClick={() => handleSelectType(t.key)}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold border transition-colors ${
                      active
                        ? "bg-navy text-cream border-navy"
                        : "bg-cream/60 text-navy border-navy/15 hover:border-gold"
                    }`}
                  >
                    <Icon
                      className={`w-3.5 h-3.5 ${
                        active ? "text-gold" : "text-navy/60"
                      }`}
                    />
                    {t.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Title & Description */}
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-navy/70 mb-1">
                Material Title *
              </label>
              <input
                type="text"
                required
                placeholder="e.g. Week 3 Algebra Slides or JAMB 2024 Physics Solutions"
                value={form.title}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, title: e.target.value }))
                }
                className="w-full px-3.5 py-2.5 rounded-xl border border-navy/15 text-sm text-navy focus:outline-none focus:border-gold"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-navy/70 mb-1">
                Short Note / Instructions (Optional)
              </label>
              <input
                type="text"
                placeholder="e.g. Solve questions 1–10 before Friday's class"
                value={form.description}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, description: e.target.value }))
                }
                className="w-full px-3.5 py-2.5 rounded-xl border border-navy/15 text-sm text-navy focus:outline-none focus:border-gold"
              />
            </div>
          </div>

          {/* File Upload OR External Link Toggle */}
          <div className="p-4 rounded-2xl bg-cream/70 border border-navy/10 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="text-xs font-bold uppercase tracking-wider text-navy">
                Attachment Source
              </label>
              <div className="inline-flex p-1 rounded-xl bg-white border border-navy/10">
                <button
                  type="button"
                  onClick={() =>
                    setForm((prev) => ({ ...prev, source_mode: "file" }))
                  }
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                    form.source_mode === "file"
                      ? "bg-navy text-cream"
                      : "text-navy/70 hover:text-navy"
                  }`}
                >
                  <Upload className="w-3.5 h-3.5 text-gold" /> Upload File
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setForm((prev) => ({ ...prev, source_mode: "link" }))
                  }
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                    form.source_mode === "link"
                      ? "bg-navy text-cream"
                      : "text-navy/70 hover:text-navy"
                  }`}
                >
                  <Link2 className="w-3.5 h-3.5 text-gold" /> Replay / External
                  Link
                </button>
              </div>
            </div>

            {form.source_mode === "file" ? (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl bg-white border border-dashed border-navy/25">
                <div className="min-w-0">
                  <p className="text-xs sm:text-sm font-bold text-navy truncate">
                    {selectedFile
                      ? selectedFile.name
                      : "Choose PDF, Word, PowerPoint, or Image (Max 20 MB)"}
                  </p>
                  <p className="text-[11px] text-ink/60 mt-0.5">
                    {selectedFile
                      ? formatFileSize(selectedFile.size)
                      : "Stored privately — only students in this class can download it."}
                  </p>
                </div>

                <label className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-navy text-cream text-xs font-bold hover:bg-navy-light cursor-pointer shrink-0">
                  <Upload className="w-3.5 h-3.5 text-gold" />
                  {selectedFile ? "Change File" : "Browse File"}
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.csv,.txt,.png,.jpg,.jpeg,.webp"
                    onChange={handleFileChange}
                    className="hidden"
                  />
                </label>
              </div>
            ) : (
              <div>
                <input
                  type="text"
                  required={form.source_mode === "link"}
                  placeholder="https://youtu.be/... or https://drive.google.com/..."
                  value={form.external_url}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      external_url: e.target.value,
                    }))
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl border border-navy/15 bg-white text-sm text-navy focus:outline-none focus:border-gold"
                />
                <p className="text-[11px] text-ink/60 mt-1">
                  Great for unlisted YouTube class recordings, Loom
                  walkthroughs, or shared Google Drive folders.
                </p>
              </div>
            )}
          </div>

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
              <Upload className="w-4 h-4 text-gold" />
              {saving ? "Publishing..." : "Publish Material"}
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

      {/* Filters */}
      {materials.length > 0 && (
        <div className="space-y-3">
          <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-navy/40 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search notes, subjects, classes, replays..."
                className="w-full pl-10 pr-4 py-2 rounded-xl border border-navy/15 bg-white text-sm focus:outline-none focus:border-gold"
              />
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

          <div className="flex gap-1.5 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => setTypeFilter("all")}
              className={`shrink-0 px-3.5 py-1.5 rounded-xl text-xs font-bold transition-colors ${
                typeFilter === "all"
                  ? "bg-navy text-cream"
                  : "bg-white text-navy border border-navy/15 hover:border-gold"
              }`}
            >
              All ({materials.length})
            </button>
            {MATERIAL_TYPES.map((t) => (
              <button
                key={t.key}
                type="button"
                onClick={() => setTypeFilter(t.key)}
                className={`shrink-0 px-3.5 py-1.5 rounded-xl text-xs font-bold transition-colors ${
                  typeFilter === t.key
                    ? "bg-navy text-cream"
                    : "bg-white text-navy border border-navy/15 hover:border-gold"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Materials Shelf */}
      {loading ? (
        <div className="py-12 text-center text-sm text-navy/60">
          Loading study materials...
        </div>
      ) : filteredMaterials.length === 0 ? (
        <div className="p-12 rounded-3xl bg-white border border-navy/10 text-center space-y-2.5">
          <FolderOpen className="w-10 h-10 text-gold mx-auto" />
          <h2 className="text-xl font-bold text-navy">
            {materials.length === 0
              ? "No Study Materials Shared Yet"
              : "No materials match your current filter"}
          </h2>
          <p className="text-sm text-ink/70 max-w-md mx-auto">
            {materials.length === 0
              ? isStaff
                ? "Click 'Share Material / Replay' above to upload lecture notes, worksheets, or recorded class links for your students."
                : "Lecture notes, worksheets, past questions, and class replays from your tutor will appear here automatically."
              : "Try clearing your search or switching category filters."}
          </p>
        </div>
      ) : (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredMaterials.map((item) => {
            const track =
              TRACK_BADGES[item.scope_type] || TRACK_BADGES.program;
            const typeMeta =
              MATERIAL_TYPE_MAP[item.material_type] || MATERIAL_TYPE_MAP.note;
            const TypeIcon = typeMeta.icon;
            const isFile = Boolean(item.file_path);
            const canDelete = isAdmin || item.uploaded_by === user.id;

            return (
              <div
                key={item.id}
                className="p-6 rounded-3xl bg-white border border-navy/10 shadow-sm hover:border-gold/60 transition-all flex flex-col justify-between space-y-5"
              >
                <div className="space-y-3">
                  {/* Top Badges */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase border ${track.cls}`}
                    >
                      {track.label}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${typeMeta.cls}`}
                    >
                      <TypeIcon className="w-3 h-3" />
                      {typeMeta.label}
                    </span>
                  </div>

                  <div>
                    <h3 className="text-lg font-bold text-navy leading-snug">
                      {item.title}
                    </h3>
                    <p className="text-xs font-semibold text-gold mt-0.5">
                      {item.class_title || "Class Resource"}
                      {item.subject_name &&
                      item.class_title !== `${item.subject_name} (1-on-1)`
                        ? ` • ${item.subject_name}`
                        : ""}
                    </p>
                  </div>

                  {item.description && (
                    <p className="text-xs sm:text-sm text-ink/75 leading-relaxed">
                      {item.description}
                    </p>
                  )}

                  <div className="space-y-1 text-xs text-ink/65 pt-1">
                    {isStaff &&
                      item.scope_type === "one_on_one" &&
                      item.student_name && (
                        <p className="inline-flex items-center gap-1.5 mr-3 font-semibold text-navy/80">
                          <User className="w-3.5 h-3.5 text-gold shrink-0" />
                          Student: {item.student_name}
                        </p>
                      )}

                    {isFile && item.file_name && (
                      <p className="truncate font-mono text-[11px] text-navy/70">
                        {item.file_name}
                        {item.file_size_bytes
                          ? ` (${formatFileSize(item.file_size_bytes)})`
                          : ""}
                      </p>
                    )}

                    <p className="flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5 text-gold shrink-0" />
                      <span>
                        {new Date(item.created_at).toLocaleDateString()}
                        {item.uploader_name
                          ? ` • By ${item.uploader_name}`
                          : ""}
                      </span>
                    </p>
                  </div>
                </div>

                {/* Action Footer */}
                <div className="pt-3 border-t border-navy/10 flex items-center gap-2">
                  <button
                    type="button"
                    disabled={openingId === item.id}
                    onClick={() => handleOpenMaterial(item)}
                    className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-navy text-cream text-xs sm:text-sm font-bold hover:bg-navy-light transition-colors disabled:opacity-50"
                  >
                    {isFile ? (
                      <>
                        <Download className="w-4 h-4 text-gold" />
                        {openingId === item.id
                          ? "Opening..."
                          : "Open / Download"}
                      </>
                    ) : item.material_type === "replay" ? (
                      <>
                        <PlayCircle className="w-4 h-4 text-gold" /> Watch
                        Replay
                      </>
                    ) : (
                      <>
                        <ExternalLink className="w-4 h-4 text-gold" /> Open
                        Resource
                      </>
                    )}
                  </button>

                  {isStaff && canDelete && (
                    <button
                      type="button"
                      disabled={busyId === item.id}
                      onClick={() => handleDeleteMaterial(item)}
                      className="p-2.5 rounded-xl border border-rose-200 text-rose-600 hover:bg-rose-50 disabled:opacity-50"
                      title="Delete material"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}