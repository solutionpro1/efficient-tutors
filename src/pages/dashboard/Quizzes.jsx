import { useState, useEffect, useMemo, useRef, useCallback } from "react";
import { Link } from "react-router-dom";
import {
  Clock,
  CheckCircle2,
  XCircle,
  Award,
  Play,
  RotateCcw,
  Plus,
  ArrowLeft,
  BookOpen,
  Sparkles,
  Trash2,
  Download,
  Upload,
  FileSpreadsheet,
  Search,
  BarChart3,
  Users,
  TrendingUp,
  Flag,
  Calculator,
  Image as ImageIcon,
  X,
  Pencil,
  Copy,
  ChevronUp,
  ChevronDown,
  Shuffle,
  ZoomIn,
  FileText,
  Sigma,
  AlertTriangle,
  Database,
  Keyboard,
} from "lucide-react";
import { supabase } from "../../lib/supabase";
import { useAuth } from "../../lib/AuthContext";
import { useToast } from "../../lib/ToastContext";
import RichMathText from "../../components/RichMathText";
import MathToolbarInput from "../../components/MathToolbarInput";

const OPTION_LETTERS = ["A", "B", "C", "D", "E"];

const EXAM_TYPES = [
  "UTME (JAMB)",
  "WAEC / SSCE",
  "NECO",
  "BECE",
  "IGCSE",
  "SAT",
  "A-Levels",
  "General Practice",
];

const ALOC_SUBJECTS = [
  { value: "english", label: "English Language" },
  { value: "mathematics", label: "Mathematics" },
  { value: "physics", label: "Physics" },
  { value: "chemistry", label: "Chemistry" },
  { value: "biology", label: "Biology" },
  { value: "economics", label: "Economics" },
  { value: "government", label: "Government" },
  { value: "commerce", label: "Commerce" },
  { value: "accounting", label: "Accounting" },
  { value: "englishlit", label: "Literature in English" },
  { value: "geography", label: "Geography" },
  { value: "crk", label: "CRK / CRS" },
  { value: "irk", label: "IRK / IRS" },
  { value: "civiledu", label: "Civic Education" },
  { value: "history", label: "History" },
  { value: "currentaffairs", label: "Current Affairs" },
];

const CSV_TEMPLATE_CONTENT = [
  "question_text,option_a,option_b,option_c,option_d,option_e,correct_option,explanation,image_url,section_passage",
  '"Solve for $x$: $\\frac{2x + 6}{2} = 7$",2,4,6,8,"",B,"Multiply both sides by 2 to get $2x + 6 = 14$, so $2x = 8$ and $x = 4$.","",""',
  '"Simplify $\\sqrt{75} + \\sqrt{12}$","$5\\sqrt{3}$","$7\\sqrt{3}$","$9\\sqrt{3}$","$\\sqrt{87}$","$6\\sqrt{3}$",B,"$\\sqrt{75} = 5\\sqrt{3}$ and $\\sqrt{12} = 2\\sqrt{3}$, so their sum is $7\\sqrt{3}$.","",""',
].join("\r\n");

const MAX_DIAGRAM_BYTES = 5 * 1024 * 1024;

function formatTimer(totalSeconds) {
  const safe = Math.max(0, Number(totalSeconds) || 0);
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

function createBlankQuestion() {
  return {
    question_text: "",
    section_passage: "",
    image_url: "",
    options: ["", "", "", "", ""], // A, B, C, D required; E optional
    correct_index: 0,
    explanation: "",
  };
}

function normalizeHeader(header = "") {
  return String(header)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_|_$/g, "");
}

function parseCsvRows(text) {
  const clean = String(text || "").replace(/^\uFEFF/, "");
  const rows = [];
  let row = [];
  let field = "";
  let inQuotes = false;

  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    const next = clean[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        field += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(field.trim());
      field = "";
    } else if (ch === "\r" && next === "\n") {
      row.push(field.trim());
      if (row.some((cell) => cell !== "")) rows.push(row);
      row = [];
      field = "";
      i += 1;
    } else if (ch === "\n" || ch === "\r") {
      row.push(field.trim());
      if (row.some((cell) => cell !== "")) rows.push(row);
      row = [];
      field = "";
    } else {
      field += ch;
    }
  }

  row.push(field.trim());
  if (row.some((cell) => cell !== "")) rows.push(row);
  return rows;
}

function parseCorrectOption(rawValue, options = []) {
  const val = String(rawValue || "").trim().toUpperCase();
  if (val === "A" || val === "OPTION A" || val === "1") return 0;
  if (val === "B" || val === "OPTION B" || val === "2") return 1;
  if (val === "C" || val === "OPTION C" || val === "3") return 2;
  if (val === "D" || val === "OPTION D" || val === "4") return 3;
  if (val === "E" || val === "OPTION E" || val === "5") {
    return options[4] ? 4 : null;
  }
  if (val === "0") return 0;

  const matchedIdx = options.findIndex(
    (opt) => opt && String(opt).trim().toUpperCase() === val
  );
  return matchedIdx >= 0 ? matchedIdx : null;
}

function csvEscape(val = "") {
  const str = String(val ?? "");
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function shuffleArray(list = []) {
  const arr = [...list];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * Compresses an uploaded diagram proportionally (max 1200px) so graphs,
 * geometry labels, and circuit diagrams stay crisp while loading fast on mobile.
 */
async function compressDiagramImage(file) {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Could not read diagram image."));
      el.src = objectUrl;
    });

    const maxDim = 1200;
    const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
    const width = Math.max(1, Math.round(img.width * scale));
    const height = Math.max(1, Math.round(img.height * scale));

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, width, height);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(img, 0, 0, width, height);

    const result = await new Promise((resolve) => {
      canvas.toBlob(
        (b) => {
          if (b) {
            resolve({ blob: b, ext: "webp", mime: "image/webp" });
          } else {
            canvas.toBlob(
              (jb) => resolve({ blob: jb, ext: "jpg", mime: "image/jpeg" }),
              "image/jpeg",
              0.88
            );
          }
        },
        "image/webp",
        0.86
      );
    });

    if (!result?.blob) throw new Error("Failed to compress diagram.");
    return result;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

function getExamStorageKey(userId, quizId) {
  return `et_cbt_session_${userId || "guest"}_${quizId}`;
}

/**
 * JAMB-style safe built-in CBT Calculator (no eval)
 */
function CbtCalculator({ onClose }) {
  const [display, setDisplay] = useState("0");
  const [stored, setStored] = useState(null);
  const [operator, setOperator] = useState(null);
  const [resetNext, setResetNext] = useState(false);

  function inputDigit(d) {
    if (resetNext || display === "0" || display === "Error") {
      setDisplay(d);
      setResetNext(false);
    } else if (display.length < 14) {
      setDisplay(display + d);
    }
  }

  function inputDot() {
    if (resetNext || display === "Error") {
      setDisplay("0.");
      setResetNext(false);
    } else if (!display.includes(".")) {
      setDisplay(display + ".");
    }
  }

  function compute(a, b, op) {
    if (op === "+") return a + b;
    if (op === "-") return a - b;
    if (op === "×") return a * b;
    if (op === "÷") return b === 0 ? NaN : a / b;
    return b;
  }

  function formatNum(n) {
    if (!Number.isFinite(n)) return "Error";
    return String(Number(n.toPrecision(10)));
  }

  function handleOp(nextOp) {
    const current = parseFloat(display);
    if (Number.isNaN(current)) return;

    if (stored === null) {
      setStored(current);
    } else if (operator && !resetNext) {
      const res = compute(stored, current, operator);
      setDisplay(formatNum(res));
      setStored(Number.isFinite(res) ? res : null);
    }
    setOperator(nextOp);
    setResetNext(true);
  }

  function handleEquals() {
    if (operator === null || stored === null) return;
    const current = parseFloat(display);
    const res = compute(stored, current, operator);
    setDisplay(formatNum(res));
    setStored(null);
    setOperator(null);
    setResetNext(true);
  }

  function handleUnary(type) {
    const current = parseFloat(display);
    if (Number.isNaN(current)) return;
    if (type === "sqrt") {
      setDisplay(current < 0 ? "Error" : formatNum(Math.sqrt(current)));
    } else if (type === "sq") {
      setDisplay(formatNum(current * current));
    } else if (type === "pct") {
      setDisplay(formatNum(current / 100));
    } else if (type === "sign") {
      setDisplay(formatNum(-current));
    }
    setResetNext(true);
  }

  function clearAll() {
    setDisplay("0");
    setStored(null);
    setOperator(null);
    setResetNext(false);
  }

  function backspace() {
    if (resetNext || display === "Error") {
      setDisplay("0");
      setResetNext(false);
      return;
    }
    setDisplay(display.length > 1 ? display.slice(0, -1) : "0");
  }

  const btnBase =
    "h-10 rounded-xl font-bold text-sm transition-colors flex items-center justify-center";

  return (
    <div className="fixed bottom-20 right-4 sm:right-6 z-50 w-72 bg-navy text-cream rounded-3xl shadow-2xl border border-gold/40 p-4 space-y-3">
      <div className="flex items-center justify-between">
        <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-gold">
          <Calculator className="w-3.5 h-3.5" /> CBT Calculator
        </span>
        <button
          type="button"
          onClick={onClose}
          className="p-1 rounded-lg hover:bg-white/10 text-cream/80"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="bg-white/10 rounded-2xl px-3.5 py-2.5 text-right border border-white/10">
        <p className="text-[10px] font-mono text-gold/80 min-h-[14px]">
          {stored !== null && operator ? `${stored} ${operator}` : ""}
        </p>
        <p className="text-xl font-mono font-bold text-white truncate">
          {display}
        </p>
      </div>

      <div className="grid grid-cols-4 gap-1.5">
        <button
          type="button"
          onClick={clearAll}
          className={`${btnBase} bg-rose-500/80 hover:bg-rose-500 text-white`}
        >
          C
        </button>
        <button
          type="button"
          onClick={backspace}
          className={`${btnBase} bg-white/10 hover:bg-white/20`}
        >
          ⌫
        </button>
        <button
          type="button"
          onClick={() => handleUnary("sqrt")}
          className={`${btnBase} bg-white/10 hover:bg-white/20 text-gold`}
        >
          √x
        </button>
        <button
          type="button"
          onClick={() => handleOp("÷")}
          className={`${btnBase} bg-gold/25 hover:bg-gold/40 text-gold`}
        >
          ÷
        </button>

        {["7", "8", "9"].map((d) => (
          <button
            key={d}
            type="button"
            onClick={() => inputDigit(d)}
            className={`${btnBase} bg-white/10 hover:bg-white/20`}
          >
            {d}
          </button>
        ))}
        <button
          type="button"
          onClick={() => handleOp("×")}
          className={`${btnBase} bg-gold/25 hover:bg-gold/40 text-gold`}
        >
          ×
        </button>

        {["4", "5", "6"].map((d) => (
          <button
            key={d}
            type="button"
            onClick={() => inputDigit(d)}
            className={`${btnBase} bg-white/10 hover:bg-white/20`}
          >
            {d}
          </button>
        ))}
        <button
          type="button"
          onClick={() => handleOp("-")}
          className={`${btnBase} bg-gold/25 hover:bg-gold/40 text-gold`}
        >
          −
        </button>

        {["1", "2", "3"].map((d) => (
          <button
            key={d}
            type="button"
            onClick={() => inputDigit(d)}
            className={`${btnBase} bg-white/10 hover:bg-white/20`}
          >
            {d}
          </button>
        ))}
        <button
          type="button"
          onClick={() => handleOp("+")}
          className={`${btnBase} bg-gold/25 hover:bg-gold/40 text-gold`}
        >
          +
        </button>

        <button
          type="button"
          onClick={() => handleUnary("sq")}
          className={`${btnBase} bg-white/10 hover:bg-white/20 text-xs text-gold`}
        >
          x²
        </button>
        <button
          type="button"
          onClick={() => inputDigit("0")}
          className={`${btnBase} bg-white/10 hover:bg-white/20`}
        >
          0
        </button>
        <button
          type="button"
          onClick={inputDot}
          className={`${btnBase} bg-white/10 hover:bg-white/20`}
        >
          .
        </button>
        <button
          type="button"
          onClick={handleEquals}
          className={`${btnBase} bg-gold text-navy hover:bg-gold-light`}
        >
          =
        </button>
      </div>
    </div>
  );
}

export default function Quizzes() {
  const { user, profile } = useAuth();
  const { toast, confirm } = useToast();
  const isStaff = ["tutor", "admin", "super_admin"].includes(profile?.role);
  const isAdmin = ["admin", "super_admin"].includes(profile?.role);

  const [quizzes, setQuizzes] = useState([]);
  const [attempts, setAttempts] = useState([]);
  const [subjectBank, setSubjectBank] = useState([]);
  const [loading, setLoading] = useState(true);
  const [deletingQuizId, setDeletingQuizId] = useState(null);

  // Staff lobby tab: quizzes | scoreboard
  const [staffTab, setStaffTab] = useState("quizzes");

  // Lobby filter state
  const [searchTerm, setSearchTerm] = useState("");
  const [subjectFilter, setSubjectFilter] = useState("All");

  // Scoreboard filter state
  const [boardQuizFilter, setBoardQuizFilter] = useState("all");
  const [boardSubjectFilter, setBoardSubjectFilter] = useState("All");
  const [boardTierFilter, setBoardTierFilter] = useState("all");
  const [boardSearch, setBoardSearch] = useState("");

  // Active CBT session state
  const [activeQuiz, setActiveQuiz] = useState(null);
  const [questions, setQuestions] = useState([]);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState({}); // { [questionId]: originalOptionIndex }
  const [flagged, setFlagged] = useState({}); // { [questionId]: true }
  const [timeLeft, setTimeLeft] = useState(0);
  const [startedAtMs, setStartedAtMs] = useState(null);
  const [tabSwitches, setTabSwitches] = useState(0);
  const [showCalculator, setShowCalculator] = useState(false);
  const [confirmSubmitOpen, setConfirmSubmitOpen] = useState(false);
  const [zoomImageUrl, setZoomImageUrl] = useState(null);
  const [reviewFilter, setReviewFilter] = useState("all"); // all | missed | correct
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState(null);
  const hasAutoSubmitted = useRef(false);

  // Tutor / Admin quiz builder state (supports both Create & Edit)
  const [showBuilder, setShowBuilder] = useState(false);
  const [editingQuizId, setEditingQuizId] = useState(null);
  const [loadingEditQuiz, setLoadingEditQuiz] = useState(null);
  const [savingQuiz, setSavingQuiz] = useState(false);
  const [uploadingImageIdx, setUploadingImageIdx] = useState(null);
  const [richOptionIndices, setRichOptionIndices] = useState({});
  const [passageOpenIndices, setPassageOpenIndices] = useState({});
  const fileInputRef = useRef(null);

  // Past-Questions API Importer state
  const [showPastImport, setShowPastImport] = useState(false);
  const [importingPast, setImportingPast] = useState(false);
  const [pastFilter, setPastFilter] = useState({
    examType: "utme",
    subject: "mathematics",
    year: "",
    count: 10,
  });

  const [newQuiz, setNewQuiz] = useState({
    title: "",
    subject: "",
    exam_type: "UTME (JAMB)",
    duration_minutes: 15,
    pass_mark: 70,
    instructions: "",
    shuffle_questions: false,
    shuffle_options: false,
    questions: [createBlankQuestion()],
  });

  const loadQuizzesAndAttempts = useCallback(async () => {
    setLoading(true);
    try {
      let attemptsQuery = Promise.resolve({ data: [] });
      if (user) {
        const baseAttempts = supabase
          .from("quiz_attempts")
          .select("*")
          .order("completed_at", { ascending: false });

        attemptsQuery = isStaff
          ? baseAttempts.limit(500)
          : baseAttempts.eq("student_id", user.id);
      }

      const [
        { data: quizRows, error: quizErr },
        { data: attemptRows, error: attemptErr },
        { data: subjectRows },
      ] = await Promise.all([
        supabase
          .from("quizzes")
          .select("*, quiz_questions(id)")
          .order("created_at", { ascending: false }),
        attemptsQuery,
        supabase
          .from("subjects")
          .select("id, name, category")
          .eq("is_active", true)
          .order("name", { ascending: true }),
      ]);

      if (quizErr) throw quizErr;
      if (attemptErr) throw attemptErr;

      const activeSubjects = subjectRows || [];
      setQuizzes(quizRows || []);
      setAttempts(attemptRows || []);
      setSubjectBank(activeSubjects);

      setNewQuiz((prev) => ({
        ...prev,
        subject: prev.subject || activeSubjects[0]?.name || "",
      }));
    } catch (err) {
      toast.error(
        err.message ||
          "Could not load quizzes. Confirm the quiz tables exist in Supabase.",
        "Load Failed"
      );
    } finally {
      setLoading(false);
    }
  }, [user, isStaff, toast]);

  useEffect(() => {
    loadQuizzesAndAttempts();
  }, [loadQuizzesAndAttempts]);

  const quizzesById = useMemo(() => {
    const map = {};
    quizzes.forEach((q) => {
      map[q.id] = q;
    });
    return map;
  }, [quizzes]);

  const myAttempts = useMemo(() => {
    if (!user) return [];
    return attempts.filter((a) => a.student_id === user.id);
  }, [attempts, user]);

  const lobbySubjects = useMemo(() => {
    const names = new Set(["All"]);
    subjectBank.forEach((s) => {
      if (s.name) names.add(s.name);
    });
    quizzes.forEach((q) => {
      if (q.subject) names.add(q.subject);
    });
    return Array.from(names);
  }, [subjectBank, quizzes]);

  const filteredQuizzes = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    return quizzes.filter((q) => {
      const matchesSubject =
        subjectFilter === "All" ||
        String(q.subject || "").toLowerCase() === subjectFilter.toLowerCase();
      const matchesTerm =
        !term ||
        String(q.title || "").toLowerCase().includes(term) ||
        String(q.subject || "").toLowerCase().includes(term) ||
        String(q.exam_type || "").toLowerCase().includes(term);
      return matchesSubject && matchesTerm;
    });
  }, [quizzes, searchTerm, subjectFilter]);

  const enrichedAttempts = useMemo(() => {
    return attempts.map((att) => {
      const quiz = quizzesById[att.quiz_id] || null;
      const total = Math.max(1, Number(att.total_questions) || 1);
      const score = Number(att.score) || 0;
      const pct = Math.round((score / total) * 100);
      const passMark = Number(quiz?.pass_mark) || 70;
      return {
        ...att,
        _quizTitle: quiz?.title || "CBT Practice Test",
        _subject: quiz?.subject || "General",
        _examType: quiz?.exam_type || "",
        _studentName:
          att.student_name ||
          att.student_email?.split("@")[0] ||
          `Student (${String(att.student_id || "").slice(0, 6)})`,
        _studentEmail: att.student_email || "",
        _pct: pct,
        _passMark: passMark,
        _passed: pct >= passMark,
      };
    });
  }, [attempts, quizzesById]);

  const filteredScoreboard = useMemo(() => {
    const term = boardSearch.trim().toLowerCase();
    return enrichedAttempts.filter((row) => {
      const matchesQuiz =
        boardQuizFilter === "all" || row.quiz_id === boardQuizFilter;
      const matchesSubject =
        boardSubjectFilter === "All" ||
        row._subject.toLowerCase() === boardSubjectFilter.toLowerCase();
      const matchesTier =
        boardTierFilter === "all" ||
        (boardTierFilter === "passed" ? row._passed : !row._passed);
      const matchesSearch =
        !term ||
        row._studentName.toLowerCase().includes(term) ||
        row._studentEmail.toLowerCase().includes(term) ||
        row._quizTitle.toLowerCase().includes(term) ||
        row._subject.toLowerCase().includes(term);

      return matchesQuiz && matchesSubject && matchesTier && matchesSearch;
    });
  }, [
    enrichedAttempts,
    boardQuizFilter,
    boardSubjectFilter,
    boardTierFilter,
    boardSearch,
  ]);

  const scoreboardStats = useMemo(() => {
    const count = filteredScoreboard.length;
    if (count === 0) {
      return { total: 0, uniqueStudents: 0, avgPct: 0, passRate: 0 };
    }
    const uniqueStudents = new Set(
      filteredScoreboard.map((r) => r.student_id)
    ).size;
    const avgPct = Math.round(
      filteredScoreboard.reduce((sum, r) => sum + r._pct, 0) / count
    );
    const passedCount = filteredScoreboard.filter((r) => r._passed).length;
    const passRate = Math.round((passedCount / count) * 100);
    return { total: count, uniqueStudents, avgPct, passRate };
  }, [filteredScoreboard]);

  // ==========================
  // START & MANAGE CBT EXAM
  // ==========================
  async function startQuiz(quiz) {
    const { data, error } = await supabase
      .from("quiz_questions")
      .select("*")
      .eq("quiz_id", quiz.id)
      .order("sort_order", { ascending: true });

    if (error || !data || data.length === 0) {
      toast.warning("This quiz has no questions yet.", "Cannot Start");
      return;
    }

    // Prepare display options (supports 4 or 5 options + optional shuffling while preserving originalIndex)
    let prepared = data.map((q) => {
      const rawOpts = Array.isArray(q.options) ? q.options : [];
      const mappedOpts = rawOpts
        .map((text, idx) => ({ text: String(text ?? "").trim(), originalIndex: idx }))
        .filter((o) => o.text !== "");

      return {
        ...q,
        displayOptions: quiz.shuffle_options
          ? shuffleArray(mappedOpts)
          : mappedOpts,
      };
    });

    if (quiz.shuffle_questions) {
      prepared = shuffleArray(prepared);
    }

    // Check for an auto-saved unfinished attempt in localStorage
    const storageKey = getExamStorageKey(user?.id, quiz.id);
    let restoredAnswers = {};
    let restoredFlagged = {};
    let restoredTimeLeft = (Number(quiz.duration_minutes) || 10) * 60;
    let restoredIdx = 0;

    try {
      const savedRaw = localStorage.getItem(storageKey);
      if (savedRaw) {
        const saved = JSON.parse(savedRaw);
        const ageMs = Date.now() - (saved.savedAt || 0);
        if (
          ageMs < 3 * 60 * 60 * 1000 &&
          Number(saved.timeLeft) > 5 &&
          saved.answers
        ) {
          restoredAnswers = saved.answers || {};
          restoredFlagged = saved.flagged || {};
          restoredTimeLeft = Math.min(restoredTimeLeft, Number(saved.timeLeft));
          restoredIdx = Math.min(
            prepared.length - 1,
            Math.max(0, Number(saved.currentIdx) || 0)
          );
          toast.info(
            "Restored your in-progress answers and remaining timer.",
            "Session Resumed"
          );
        } else {
          localStorage.removeItem(storageKey);
        }
      }
    } catch {
      // Ignore storage errors
    }

    hasAutoSubmitted.current = false;
    setActiveQuiz(quiz);
    setQuestions(prepared);
    setCurrentIdx(restoredIdx);
    setAnswers(restoredAnswers);
    setFlagged(restoredFlagged);
    setResult(null);
    setReviewFilter("all");
    setTabSwitches(0);
    setShowCalculator(false);
    setConfirmSubmitOpen(false);
    setStartedAtMs(Date.now());
    setTimeLeft(restoredTimeLeft);
  }

  // Persist exam progress in localStorage to protect against network drops / accidental reloads
  useEffect(() => {
    if (!activeQuiz || result || questions.length === 0) return;
    const storageKey = getExamStorageKey(user?.id, activeQuiz.id);
    try {
      localStorage.setItem(
        storageKey,
        JSON.stringify({
          answers,
          flagged,
          timeLeft,
          currentIdx,
          savedAt: Date.now(),
        })
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [activeQuiz, result, questions.length, user?.id, answers, flagged, timeLeft, currentIdx]);

  // Gentle exam focus awareness
  useEffect(() => {
    if (!activeQuiz || result) return;
    function onVisibilityChange() {
      if (document.hidden) {
        setTabSwitches((c) => c + 1);
      }
    }
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () =>
      document.removeEventListener("visibilitychange", onVisibilityChange);
  }, [activeQuiz, result]);

  const submitQuiz = useCallback(async () => {
    if (!activeQuiz || submitting || result) return;
    setSubmitting(true);
    setConfirmSubmitOpen(false);

    let score = 0;
    questions.forEach((q) => {
      if (answers[q.id] === q.correct_index) {
        score += 1;
      }
    });

    const total = questions.length;
    const percentage = total > 0 ? Math.round((score / total) * 100) : 0;
    const passMark = Number(activeQuiz.pass_mark) || 70;
    const elapsedSeconds = startedAtMs
      ? Math.max(1, Math.round((Date.now() - startedAtMs) / 1000))
      : Math.max(1, (Number(activeQuiz.duration_minutes) || 10) * 60 - timeLeft);

    try {
      localStorage.removeItem(getExamStorageKey(user?.id, activeQuiz.id));
    } catch {
      // ignore
    }

    if (user) {
      const { error: saveErr } = await supabase.from("quiz_attempts").insert({
        quiz_id: activeQuiz.id,
        student_id: user.id,
        student_name:
          profile?.full_name || user.email?.split("@")[0] || "Student",
        student_email: profile?.email || user.email || null,
        score,
        total_questions: total,
        answers,
      });

      if (saveErr) {
        toast.error(
          saveErr.message || "Score graded, but could not save to history.",
          "Save Warning"
        );
      } else {
        await loadQuizzesAndAttempts();
        toast.success(
          `Scored ${score}/${total} (${percentage}%) on ${activeQuiz.title}.`,
          percentage >= passMark ? "Passed!" : "Test Submitted"
        );
      }
    }

    setResult({
      score,
      total,
      percentage,
      passMark,
      elapsedSeconds,
    });
    setShowCalculator(false);
    setSubmitting(false);
  }, [
    activeQuiz,
    submitting,
    result,
    questions,
    answers,
    startedAtMs,
    timeLeft,
    user,
    profile,
    toast,
    loadQuizzesAndAttempts,
  ]);

  // Countdown timer
  useEffect(() => {
    if (!activeQuiz || result) return;

    if (timeLeft <= 0) {
      if (!hasAutoSubmitted.current) {
        hasAutoSubmitted.current = true;
        submitQuiz();
      }
      return;
    }

    const timer = setInterval(() => {
      setTimeLeft((prev) => Math.max(0, prev - 1));
    }, 1000);

    return () => clearInterval(timer);
  }, [activeQuiz, result, timeLeft, submitQuiz]);

  // Keyboard shortcuts during active exam (A–E, ArrowLeft/ArrowRight, F for Flag, Escape)
  useEffect(() => {
    if (!activeQuiz || result || questions.length === 0) return;

    function onKeyDown(e) {
      if (
        zoomImageUrl ||
        confirmSubmitOpen ||
        showCalculator ||
        ["INPUT", "TEXTAREA", "SELECT"].includes(e.target?.tagName)
      ) {
        if (e.key === "Escape") {
          setZoomImageUrl(null);
          setConfirmSubmitOpen(false);
          setShowCalculator(false);
        }
        return;
      }

      const key = e.key.toUpperCase();
      const q = questions[currentIdx];
      if (!q) return;

      if (e.key === "ArrowRight") {
        e.preventDefault();
        setCurrentIdx((i) => Math.min(questions.length - 1, i + 1));
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        setCurrentIdx((i) => Math.max(0, i - 1));
      } else if (key === "F") {
        e.preventDefault();
        setFlagged((prev) => ({ ...prev, [q.id]: !prev[q.id] }));
      } else {
        const letterIdx = OPTION_LETTERS.indexOf(key);
        if (
          letterIdx >= 0 &&
          q.displayOptions &&
          q.displayOptions[letterIdx]
        ) {
          e.preventDefault();
          const origIdx = q.displayOptions[letterIdx].originalIndex;
          setAnswers((prev) => ({ ...prev, [q.id]: origIdx }));
        }
      }
    }

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    activeQuiz,
    result,
    questions,
    currentIdx,
    zoomImageUrl,
    confirmSubmitOpen,
    showCalculator,
  ]);

  async function exitQuiz() {
    if (activeQuiz && !result && Object.keys(answers).length > 0) {
      const ok = await confirm({
        title: "Leave this CBT exam?",
        message:
          "Your answers are auto-saved on this device if you want to resume later, or you can exit without submitting now.",
        confirmText: "Leave Exam",
        tone: "danger",
      });
      if (!ok) return;
    }

    setActiveQuiz(null);
    setQuestions([]);
    setAnswers({});
    setFlagged({});
    setResult(null);
    setCurrentIdx(0);
    setShowCalculator(false);
    setConfirmSubmitOpen(false);
  }

  // --- CSV TEMPLATE DOWNLOAD & BULK UPLOAD (SUPPORTS A–E, IMAGE URL & PASSAGE) ---
  function handleDownloadCsvTemplate() {
    const blob = new Blob(["\uFEFF" + CSV_TEMPLATE_CONTENT], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "efficient-tutors-quiz-template-A-E.csv";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    toast.info(
      "Downloaded CSV template supporting Options A–E, LaTeX math ($...$), diagram URLs, and passages.",
      "Template Ready"
    );
  }

  function handleExportScoreboardCsv() {
    if (filteredScoreboard.length === 0) {
      toast.warning("No student attempts to export.", "Nothing to Export");
      return;
    }

    const header =
      "Student Name,Student Email,Quiz Title,Subject,Exam Type,Score,Total Questions,Percentage,Status,Completed At";
    const lines = filteredScoreboard.map((r) =>
      [
        r._studentName,
        r._studentEmail,
        r._quizTitle,
        r._subject,
        r._examType,
        r.score,
        r.total_questions,
        `${r._pct}%`,
        r._passed ? "Passed" : "Needs Review",
        r.completed_at ? new Date(r.completed_at).toLocaleString() : "",
      ]
        .map(csvEscape)
        .join(",")
    );

    const csv = [header, ...lines].join("\r\n");
    const blob = new Blob(["\uFEFF" + csv], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `cbt-scoreboard-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    toast.success(
      `Exported ${filteredScoreboard.length} CBT result rows to CSV.`,
      "Scoreboard Exported"
    );
  }

  async function handleCsvUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const text = await file.text();
      const rows = parseCsvRows(text);

      if (rows.length < 2) {
        toast.error(
          "The CSV file needs a header row and at least one question row.",
          "Invalid CSV"
        );
        return;
      }

      const headers = rows[0].map(normalizeHeader);
      const findCol = (aliases) =>
        headers.findIndex((h) => aliases.includes(h));

      const qCol = findCol(["question_text", "question", "prompt"]);
      const aCol = findCol(["option_a", "a", "opt_a", "option_1", "option1"]);
      const bCol = findCol(["option_b", "b", "opt_b", "option_2", "option2"]);
      const cCol = findCol(["option_c", "c", "opt_c", "option_3", "option3"]);
      const dCol = findCol(["option_d", "d", "opt_d", "option_4", "option4"]);
      const eCol = findCol(["option_e", "e", "opt_e", "option_5", "option5"]);
      const ansCol = findCol([
        "correct_option",
        "correct_answer",
        "correct",
        "answer",
        "correct_index",
      ]);
      const expCol = findCol(["explanation", "solution", "reason", "note"]);
      const imgCol = findCol(["image_url", "diagram_url", "image", "diagram"]);
      const passCol = findCol(["section_passage", "passage", "section", "preamble"]);

      if (
        qCol === -1 ||
        aCol === -1 ||
        bCol === -1 ||
        cCol === -1 ||
        dCol === -1 ||
        ansCol === -1
      ) {
        toast.error(
          "Missing required CSV columns. Keep headers: question_text, option_a, option_b, option_c, option_d, (optional option_e), correct_option, explanation.",
          "CSV Header Mismatch"
        );
        return;
      }

      const imported = [];
      let skippedCount = 0;

      for (let i = 1; i < rows.length; i++) {
        const cols = rows[i];
        const qText = (cols[qCol] || "").trim();
        const opts = [
          (cols[aCol] || "").trim(),
          (cols[bCol] || "").trim(),
          (cols[cCol] || "").trim(),
          (cols[dCol] || "").trim(),
          eCol !== -1 ? (cols[eCol] || "").trim() : "",
        ];
        const correctIdx = parseCorrectOption(cols[ansCol], opts);
        const explanation = expCol !== -1 ? (cols[expCol] || "").trim() : "";
        const image_url = imgCol !== -1 ? (cols[imgCol] || "").trim() : "";
        const section_passage =
          passCol !== -1 ? (cols[passCol] || "").trim() : "";

        if (!qText || opts.slice(0, 4).some((o) => !o) || correctIdx === null) {
          skippedCount += 1;
          continue;
        }

        imported.push({
          question_text: qText,
          section_passage,
          image_url,
          options: opts,
          correct_index: correctIdx,
          explanation,
        });
      }

      if (imported.length === 0) {
        toast.error(
          "No valid questions found. Verify each row has a question, at least 4 options (A–D), and correct_option (A–E).",
          "Import Empty"
        );
        return;
      }

      setNewQuiz((prev) => {
        const hasOnlyEmptyStarter =
          prev.questions.length === 1 &&
          !prev.questions[0].question_text.trim() &&
          prev.questions[0].options.every((o) => !o.trim());

        return {
          ...prev,
          questions: hasOnlyEmptyStarter
            ? imported
            : [...prev.questions, ...imported],
        };
      });

      toast.success(
        `Imported ${imported.length} ${
          imported.length === 1 ? "question" : "questions"
        } from ${file.name}${
          skippedCount > 0 ? ` (${skippedCount} incomplete skipped)` : ""
        }.`,
        "CSV Imported"
      );
    } catch (err) {
      toast.error(err.message || "Could not read CSV file.", "Upload Failed");
    } finally {
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  }

  // --- JAMB / WAEC / NECO PAST QUESTIONS API IMPORT ---
  async function handleImportPastQuestions() {
    setImportingPast(true);
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session?.access_token) {
        throw new Error("Session expired. Please log in again.");
      }

      const res = await fetch("/api/quizzes/import-past-questions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify(pastFilter),
      });

      const payload = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(payload.error || "Could not fetch past questions.");
      }

      const fetched = payload.questions || [];
      if (fetched.length === 0) {
        throw new Error("No questions returned for this selection.");
      }

      setNewQuiz((prev) => {
        const hasOnlyEmptyStarter =
          prev.questions.length === 1 &&
          !prev.questions[0].question_text.trim() &&
          prev.questions[0].options.every((o) => !o.trim());

        const subjLabel =
          ALOC_SUBJECTS.find((s) => s.value === pastFilter.subject)?.label ||
          pastFilter.subject;
        const examLabel = pastFilter.examType.toUpperCase();
        const autoTitle =
          prev.title.trim() ||
          `${examLabel} ${subjLabel} ${
            pastFilter.year ? `${pastFilter.year} ` : ""
          }Past Questions`;

        return {
          ...prev,
          title: autoTitle,
          questions: hasOnlyEmptyStarter
            ? fetched
            : [...prev.questions, ...fetched],
        };
      });

      setShowPastImport(false);
      toast.success(
        `Loaded ${fetched.length} official past questions into the builder. Review and click Publish when ready.`,
        "Past Questions Imported"
      );
    } catch (err) {
      toast.error(
        err.message || "Could not import past questions.",
        "Import Failed"
      );
    } finally {
      setImportingPast(false);
    }
  }

  // --- DIAGRAM UPLOAD HANDLER ---
  async function handleDiagramUpload(qIdx, e) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !user?.id) return;

    if (!["image/jpeg", "image/png", "image/webp", "image/gif"].includes(file.type)) {
      toast.error("Upload a JPG, PNG, WebP, or GIF diagram.", "Unsupported File");
      return;
    }
    if (file.size > MAX_DIAGRAM_BYTES) {
      toast.error("Please choose a diagram smaller than 5 MB.", "Image Too Large");
      return;
    }

    setUploadingImageIdx(qIdx);
    try {
      const { blob, ext, mime } = await compressDiagramImage(file);
      const path = `${user.id}/${Date.now()}-${Math.random()
        .toString(36)
        .slice(2, 7)}.${ext}`;

      const { error: upErr } = await supabase.storage
        .from("quiz-diagrams")
        .upload(path, blob, {
          contentType: mime,
          cacheControl: "31536000",
          upsert: false,
        });

      if (upErr) throw upErr;

      const {
        data: { publicUrl },
      } = supabase.storage.from("quiz-diagrams").getPublicUrl(path);

      updateBuilderQuestion(qIdx, "image_url", publicUrl);
      toast.success("Diagram uploaded and attached to question.", "Diagram Ready");
    } catch (err) {
      toast.error(
        err.message ||
          "Upload failed. Confirm the 'quiz-diagrams' bucket exists in Supabase Storage.",
        "Upload Failed"
      );
    } finally {
      setUploadingImageIdx(null);
    }
  }

  // --- BUILDER QUESTION CONTROLS ---
  function resetBuilder() {
    setEditingQuizId(null);
    setRichOptionIndices({});
    setPassageOpenIndices({});
    setNewQuiz({
      title: "",
      subject: subjectBank[0]?.name || "",
      exam_type: "UTME (JAMB)",
      duration_minutes: 15,
      pass_mark: 70,
      instructions: "",
      shuffle_questions: false,
      shuffle_options: false,
      questions: [createBlankQuestion()],
    });
  }

  async function openEditQuiz(quiz) {
    setLoadingEditQuiz(quiz.id);
    try {
      const { data: qRows, error } = await supabase
        .from("quiz_questions")
        .select("*")
        .eq("quiz_id", quiz.id)
        .order("sort_order", { ascending: true });

      if (error) throw error;

      const mapped = (qRows || []).map((row) => {
        const opts = Array.isArray(row.options) ? row.options : [];
        return {
          question_text: row.question_text || "",
          section_passage: row.section_passage || "",
          image_url: row.image_url || "",
          options: [
            opts[0] || "",
            opts[1] || "",
            opts[2] || "",
            opts[3] || "",
            opts[4] || "",
          ],
          correct_index: Number(row.correct_index) || 0,
          explanation: row.explanation || "",
        };
      });

      setEditingQuizId(quiz.id);
      setNewQuiz({
        title: quiz.title || "",
        subject: quiz.subject || subjectBank[0]?.name || "",
        exam_type: quiz.exam_type || "UTME (JAMB)",
        duration_minutes: Number(quiz.duration_minutes) || 15,
        pass_mark: Number(quiz.pass_mark) || 70,
        instructions: quiz.instructions || "",
        shuffle_questions: Boolean(quiz.shuffle_questions),
        shuffle_options: Boolean(quiz.shuffle_options),
        questions: mapped.length > 0 ? mapped : [createBlankQuestion()],
      });

      const passageMap = {};
      mapped.forEach((m, idx) => {
        if (m.section_passage) passageMap[idx] = true;
      });
      setPassageOpenIndices(passageMap);
      setRichOptionIndices({});
      setStaffTab("quizzes");
      setShowBuilder(true);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      toast.error(err.message || "Could not load quiz for editing.", "Load Failed");
    } finally {
      setLoadingEditQuiz(null);
    }
  }

  function updateBuilderQuestion(qIdx, field, value) {
    setNewQuiz((prev) => {
      const updated = [...prev.questions];
      updated[qIdx] = { ...updated[qIdx], [field]: value };
      return { ...prev, questions: updated };
    });
  }

  function updateBuilderOption(qIdx, optIdx, value) {
    setNewQuiz((prev) => {
      const updated = [...prev.questions];
      const opts = [...updated[qIdx].options];
      while (opts.length < 5) opts.push("");
      opts[optIdx] = value;

      let nextCorrect = updated[qIdx].correct_index;
      // If Option E was cleared while selected as correct, fall back to A
      if (optIdx === 4 && !value.trim() && nextCorrect === 4) {
        nextCorrect = 0;
      }

      updated[qIdx] = {
        ...updated[qIdx],
        options: opts,
        correct_index: nextCorrect,
      };
      return { ...prev, questions: updated };
    });
  }

  function addBuilderQuestion() {
    setNewQuiz((prev) => ({
      ...prev,
      questions: [...prev.questions, createBlankQuestion()],
    }));
  }

  function duplicateBuilderQuestion(qIdx) {
    setNewQuiz((prev) => {
      const clone = {
        ...prev.questions[qIdx],
        options: [...prev.questions[qIdx].options],
      };
      const updated = [...prev.questions];
      updated.splice(qIdx + 1, 0, clone);
      return { ...prev, questions: updated };
    });
  }

  function moveBuilderQuestion(qIdx, dir) {
    setNewQuiz((prev) => {
      const target = qIdx + dir;
      if (target < 0 || target >= prev.questions.length) return prev;
      const updated = [...prev.questions];
      [updated[qIdx], updated[target]] = [updated[target], updated[qIdx]];
      return { ...prev, questions: updated };
    });
  }

  function removeBuilderQuestion(qIdx) {
    setNewQuiz((prev) => ({
      ...prev,
      questions: prev.questions.filter((_, i) => i !== qIdx),
    }));
  }

  function clearAllBuilderQuestions() {
    setNewQuiz((prev) => ({
      ...prev,
      questions: [createBlankQuestion()],
    }));
    toast.info("Cleared all questions in the builder.", "Reset");
  }

  async function handleSaveQuiz(e) {
    e.preventDefault();
    if (!newQuiz.title.trim()) return;
    if (!newQuiz.subject) {
      toast.error(
        "Select a subject from the Subject Bank before publishing.",
        "Missing Subject"
      );
      return;
    }

    const validRows = newQuiz.questions
      .filter((q) => q.question_text.trim())
      .map((q, idx) => {
        const baseFour = q.options
          .slice(0, 4)
          .map((o) => String(o || "").trim() || "Option");
        const optE = String(q.options[4] || "").trim();
        const finalOptions = optE ? [...baseFour, optE] : baseFour;
        let correctIdx = Number(q.correct_index) || 0;
        if (correctIdx >= finalOptions.length) correctIdx = 0;

        return {
          question_text: q.question_text.trim(),
          section_passage: q.section_passage?.trim() || null,
          image_url: q.image_url?.trim() || null,
          options: finalOptions,
          correct_index: correctIdx,
          explanation: q.explanation?.trim() || "",
          sort_order: idx + 1,
        };
      });

    if (validRows.length === 0) {
      toast.error(
        "Add, import, or upload at least one question before publishing.",
        "No Questions"
      );
      return;
    }

    setSavingQuiz(true);

    try {
      const quizMeta = {
        title: newQuiz.title.trim(),
        subject: newQuiz.subject,
        exam_type: newQuiz.exam_type,
        duration_minutes: Math.max(1, Number(newQuiz.duration_minutes) || 15),
        pass_mark: Math.min(100, Math.max(1, Number(newQuiz.pass_mark) || 70)),
        instructions: newQuiz.instructions.trim() || null,
        shuffle_questions: Boolean(newQuiz.shuffle_questions),
        shuffle_options: Boolean(newQuiz.shuffle_options),
        is_published: true,
      };

      let quizId = editingQuizId;

      if (editingQuizId) {
        const { error: updErr } = await supabase
          .from("quizzes")
          .update(quizMeta)
          .eq("id", editingQuizId);
        if (updErr) throw updErr;

        const { error: delQErr } = await supabase
          .from("quiz_questions")
          .delete()
          .eq("quiz_id", editingQuizId);
        if (delQErr) throw delQErr;
      } else {
        const { data: createdQuiz, error: qErr } = await supabase
          .from("quizzes")
          .insert({
            ...quizMeta,
            created_by: user?.id || null,
          })
          .select()
          .single();

        if (qErr) throw qErr;
        quizId = createdQuiz.id;
      }

      const rowsWithQuizId = validRows.map((row) => ({
        ...row,
        quiz_id: quizId,
      }));

      const { error: itemsErr } = await supabase
        .from("quiz_questions")
        .insert(rowsWithQuizId);
      if (itemsErr) throw itemsErr;

      const savedTitle = quizMeta.title;
      const wasEdit = Boolean(editingQuizId);
      setShowBuilder(false);
      resetBuilder();
      await loadQuizzesAndAttempts();

      toast.success(
        `${wasEdit ? "Updated" : "Published"} "${savedTitle}" with ${
          validRows.length
        } ${validRows.length === 1 ? "question" : "questions"}.`,
        wasEdit ? "CBT Quiz Updated" : "CBT Quiz Published"
      );
    } catch (err) {
      toast.error(err.message || "Failed to save quiz.", "Save Failed");
    } finally {
      setSavingQuiz(false);
    }
  }

  async function handleDeleteQuiz(quiz) {
    const ok = await confirm({
      title: `Delete "${quiz.title}"?`,
      message:
        "This permanently deletes the mock quiz, all of its questions, and any student attempts recorded under it.",
      confirmText: "Delete Quiz",
      tone: "danger",
    });
    if (!ok) return;

    setDeletingQuizId(quiz.id);
    try {
      const { error } = await supabase
        .from("quizzes")
        .delete()
        .eq("id", quiz.id);
      if (error) throw error;

      setQuizzes((prev) => prev.filter((q) => q.id !== quiz.id));
      setAttempts((prev) => prev.filter((a) => a.quiz_id !== quiz.id));
      toast.success(`Deleted "${quiz.title}".`, "Quiz Deleted");
    } catch (err) {
      toast.error(err.message || "Could not delete quiz.", "Delete Failed");
    } finally {
      setDeletingQuizId(null);
    }
  }

  // ==========================
  // VIEW 1: RESULTS & REVIEW
  // ==========================
  if (activeQuiz && result) {
    const passed = result.percentage >= (result.passMark || 70);
    const reviewItems = questions
      .map((q, idx) => ({
        q,
        idx,
        chosen: answers[q.id],
        isCorrect: answers[q.id] === q.correct_index,
      }))
      .filter((item) => {
        if (reviewFilter === "missed") return !item.isCorrect;
        if (reviewFilter === "correct") return item.isCorrect;
        return true;
      });

    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-10 pb-24 space-y-8">
        <div className="rounded-3xl bg-navy text-cream p-8 sm:p-10 shadow-xl text-center space-y-4">
          <div
            className={`w-14 h-14 rounded-2xl flex items-center justify-center mx-auto ${
              passed
                ? "bg-emerald-500/20 text-emerald-300"
                : "bg-gold/20 text-gold"
            }`}
          >
            <Award className="w-8 h-8" />
          </div>
          <span className="inline-block px-3 py-1 rounded-full bg-white/10 text-gold text-xs font-bold uppercase tracking-wider">
            {activeQuiz.exam_type} • {activeQuiz.subject}
          </span>
          <h1 className="text-3xl sm:text-4xl font-bold text-white">
            {result.score} / {result.total} ({result.percentage}%)
          </h1>

          <div className="flex flex-wrap justify-center gap-2 text-xs">
            <span
              className={`px-3 py-1 rounded-full font-bold ${
                passed
                  ? "bg-emerald-500/20 text-emerald-200 border border-emerald-400/30"
                  : "bg-amber-500/20 text-amber-200 border border-amber-400/30"
              }`}
            >
              {passed ? "Passed" : "Needs Review"} (Pass Mark:{" "}
              {result.passMark || 70}%)
            </span>
            {result.elapsedSeconds && (
              <span className="px-3 py-1 rounded-full bg-white/10 text-cream/85 font-semibold">
                Time Used: {formatTimer(result.elapsedSeconds)}
              </span>
            )}
          </div>

          <p className="text-cream/80 text-sm max-w-md mx-auto">
            {passed
              ? "Strong performance! Keep drilling timed past questions to stay sharp for exam day."
              : "Good attempt! Review the missed questions and step-by-step explanations below, then retake."}
          </p>

          <div className="flex flex-wrap justify-center gap-3 pt-3">
            <button
              type="button"
              onClick={() => startQuiz(activeQuiz)}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-gold text-navy font-bold text-sm hover:bg-gold-light transition-colors"
            >
              <RotateCcw className="w-4 h-4" /> Retake Mock Test
            </button>
            <button
              type="button"
              onClick={exitQuiz}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl border border-white/25 text-cream font-semibold text-sm hover:border-gold hover:text-gold transition-colors"
            >
              <ArrowLeft className="w-4 h-4" /> All Mock Tests
            </button>
          </div>
        </div>

        {/* Question-by-Question Review with Filter */}
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-xl font-bold text-navy">
              Answer Review &amp; Explanations
            </h2>
            <div className="inline-flex p-1 rounded-xl bg-white border border-navy/15 text-xs font-bold">
              {[
                { key: "all", label: `All (${questions.length})` },
                {
                  key: "missed",
                  label: `Missed (${result.total - result.score})`,
                },
                { key: "correct", label: `Correct (${result.score})` },
              ].map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setReviewFilter(tab.key)}
                  className={`px-3 py-1.5 rounded-lg transition-colors ${
                    reviewFilter === tab.key
                      ? "bg-navy text-cream"
                      : "text-navy/70 hover:text-navy"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {reviewItems.length === 0 ? (
            <div className="p-8 rounded-2xl bg-white border border-navy/10 text-center text-sm text-ink/70">
              No questions in this filter.
            </div>
          ) : (
            reviewItems.map(({ q, idx, chosen, isCorrect }) => {
              const opts = Array.isArray(q.options)
                ? q.options.filter((o) => String(o ?? "").trim() !== "")
                : [];

              return (
                <div
                  key={q.id}
                  className="p-6 rounded-2xl bg-white border border-navy/10 shadow-sm space-y-3.5"
                >
                  {q.section_passage && (
                    <div className="p-3.5 rounded-xl bg-amber-50/70 border border-amber-200/80 text-xs sm:text-sm text-navy/90">
                      <RichMathText text={q.section_passage} />
                    </div>
                  )}

                  <div className="flex items-start justify-between gap-3">
                    <div className="font-bold text-navy text-sm sm:text-base">
                      <span className="mr-1.5">{idx + 1}.</span>
                      <RichMathText text={q.question_text} />
                    </div>
                    {isCorrect ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-700 text-xs font-bold shrink-0">
                        <CheckCircle2 className="w-3.5 h-3.5" /> Correct
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-rose-100 text-rose-700 text-xs font-bold shrink-0">
                        <XCircle className="w-3.5 h-3.5" />{" "}
                        {chosen === undefined ? "Unanswered" : "Missed"}
                      </span>
                    )}
                  </div>

                  {q.image_url && (
                    <button
                      type="button"
                      onClick={() => setZoomImageUrl(q.image_url)}
                      className="group relative inline-block rounded-2xl overflow-hidden border border-navy/15 bg-slate-50"
                    >
                      <img
                        src={q.image_url}
                        alt={`Diagram for question ${idx + 1}`}
                        className="max-h-60 object-contain"
                      />
                      <span className="absolute bottom-2 right-2 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-navy/85 text-cream text-[10px] font-bold">
                        <ZoomIn className="w-3 h-3 text-gold" /> Zoom
                      </span>
                    </button>
                  )}

                  <div className="grid sm:grid-cols-2 gap-2 text-xs sm:text-sm">
                    {opts.map((opt, optIdx) => {
                      const isRightOpt = optIdx === q.correct_index;
                      const isUserWrong = chosen === optIdx && !isRightOpt;
                      return (
                        <div
                          key={optIdx}
                          className={`px-3.5 py-2.5 rounded-xl border flex items-start gap-1.5 ${
                            isRightOpt
                              ? "bg-emerald-50 border-emerald-400 text-emerald-900 font-semibold"
                              : isUserWrong
                              ? "bg-rose-50 border-rose-300 text-rose-900"
                              : "bg-cream/40 border-navy/10 text-ink/75"
                          }`}
                        >
                          <span className="font-bold shrink-0">
                            {OPTION_LETTERS[optIdx]}.
                          </span>
                          <RichMathText text={opt} />
                        </div>
                      );
                    })}
                  </div>

                  {q.explanation && (
                    <div className="p-3.5 rounded-xl bg-cream/80 border border-navy/10 text-xs sm:text-sm text-navy/85">
                      <span className="font-bold text-navy">Explanation: </span>
                      <RichMathText text={q.explanation} />
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Diagram Zoom Lightbox */}
        {zoomImageUrl && (
          <div
            className="fixed inset-0 z-50 bg-navy/85 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={() => setZoomImageUrl(null)}
          >
            <button
              type="button"
              onClick={() => setZoomImageUrl(null)}
              className="absolute top-4 right-4 p-2.5 rounded-full bg-white/15 hover:bg-white/25 text-white"
            >
              <X className="w-5 h-5" />
            </button>
            <img
              src={zoomImageUrl}
              alt="Zoomed diagram"
              onClick={(e) => e.stopPropagation()}
              className="max-w-full max-h-[88vh] rounded-2xl bg-white p-2 shadow-2xl object-contain"
            />
          </div>
        )}
      </div>
    );
  }

  // ==========================
  // VIEW 2: ACTIVE CBT EXAM
  // ==========================
  if (activeQuiz && questions.length > 0) {
    const q = questions[currentIdx];
    const displayOpts = q.displayOptions || [];
    const answeredCount = Object.keys(answers).length;
    const flaggedCount = Object.values(flagged).filter(Boolean).length;
    const unansweredCount = questions.length - answeredCount;
    const isLowTime = timeLeft <= 60;
    const isFlagged = Boolean(flagged[q.id]);

    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 pb-24 space-y-5">
        {/* Top Exam Bar */}
        <div className="bg-navy text-cream rounded-2xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4 shadow-md">
          <div className="min-w-0">
            <p className="text-[11px] uppercase tracking-widest text-gold font-bold">
              {activeQuiz.exam_type} • {activeQuiz.subject}
            </p>
            <h1 className="text-lg sm:text-xl font-bold text-white truncate">
              {activeQuiz.title}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowCalculator((s) => !s)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border transition-colors ${
                showCalculator
                  ? "bg-gold text-navy border-gold"
                  : "border-white/20 text-cream hover:border-gold hover:text-gold"
              }`}
              title="Open CBT Calculator"
            >
              <Calculator className="w-3.5 h-3.5" /> Calc
            </button>

            <div
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl font-mono font-bold text-sm ${
                isLowTime
                  ? "bg-rose-500 text-white animate-pulse"
                  : "bg-white/10 text-gold"
              }`}
            >
              <Clock className="w-4 h-4" />
              {formatTimer(timeLeft)}
            </div>

            <button
              type="button"
              onClick={() => setConfirmSubmitOpen(true)}
              className="px-3.5 py-2 rounded-xl bg-gold text-navy text-xs font-bold hover:bg-gold-light"
            >
              Submit
            </button>

            <button
              type="button"
              onClick={exitQuiz}
              className="px-3 py-2 rounded-xl border border-white/20 text-xs font-semibold hover:border-gold hover:text-gold"
            >
              Exit
            </button>
          </div>
        </div>

        {/* Instructions Banner (if configured) */}
        {activeQuiz.instructions && (
          <div className="px-4 py-3 rounded-2xl bg-cream border border-gold/40 text-xs sm:text-sm text-navy flex items-start gap-2">
            <FileText className="w-4 h-4 text-gold shrink-0 mt-0.5" />
            <span>
              <strong>Instructions:</strong> {activeQuiz.instructions}
            </span>
          </div>
        )}

        {tabSwitches > 0 && !isStaff && (
          <div className="px-4 py-2.5 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>
              Stay on this exam tab to avoid losing focus ({tabSwitches}{" "}
              {tabSwitches === 1 ? "tab switch" : "tab switches"} noted).
            </span>
          </div>
        )}

        {/* Question Palette */}
        <div className="bg-white rounded-2xl border border-navy/10 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap items-center gap-3 font-semibold text-navy/75">
              <span>
                Answered:{" "}
                <strong className="text-emerald-700">
                  {answeredCount}/{questions.length}
                </strong>
              </span>
              {flaggedCount > 0 && (
                <span>
                  Flagged:{" "}
                  <strong className="text-amber-700">{flaggedCount}</strong>
                </span>
              )}
            </div>
            <span className="hidden sm:inline-flex items-center gap-1 text-[11px] text-ink/55">
              <Keyboard className="w-3.5 h-3.5" /> Keys: A–E to answer • ←/→
              navigate • F to flag
            </span>
          </div>

          <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto py-0.5">
            {questions.map((item, idx) => {
              const isCurrent = idx === currentIdx;
              const isAnswered = answers[item.id] !== undefined;
              const isItemFlagged = Boolean(flagged[item.id]);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setCurrentIdx(idx)}
                  className={`relative w-9 h-9 rounded-lg text-xs font-bold transition-colors ${
                    isCurrent
                      ? "bg-navy text-gold ring-2 ring-gold"
                      : isItemFlagged
                      ? "bg-amber-100 text-amber-900 border border-amber-400"
                      : isAnswered
                      ? "bg-emerald-100 text-emerald-800 border border-emerald-300"
                      : "bg-cream text-navy border border-navy/15 hover:border-gold"
                  }`}
                >
                  {idx + 1}
                  {isItemFlagged && (
                    <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-amber-500 border border-white" />
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Active Question Card */}
        <div className="bg-white rounded-3xl border border-navy/10 p-6 sm:p-8 shadow-sm space-y-6">
          <div className="flex items-center justify-between gap-3">
            <span className="text-xs uppercase tracking-wider font-bold text-gold">
              Question {currentIdx + 1} of {questions.length}
            </span>
            <button
              type="button"
              onClick={() =>
                setFlagged((prev) => ({ ...prev, [q.id]: !prev[q.id] }))
              }
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors ${
                isFlagged
                  ? "bg-amber-100 border-amber-400 text-amber-900"
                  : "bg-cream/60 border-navy/15 text-navy/75 hover:border-amber-400"
              }`}
            >
              <Flag className="w-3.5 h-3.5" />
              {isFlagged ? "Flagged for Review" : "Flag for Review"}
            </button>
          </div>

          {q.section_passage && (
            <div className="p-4 rounded-2xl bg-amber-50/75 border border-amber-200 text-xs sm:text-sm text-navy leading-relaxed">
              <RichMathText text={q.section_passage} />
            </div>
          )}

          <div className="text-base sm:text-xl font-bold text-navy leading-relaxed">
            <RichMathText text={q.question_text} />
          </div>

          {q.image_url && (
            <div className="flex justify-center">
              <button
                type="button"
                onClick={() => setZoomImageUrl(q.image_url)}
                className="group relative rounded-2xl overflow-hidden border border-navy/15 bg-slate-50 max-w-full"
              >
                <img
                  src={q.image_url}
                  alt={`Question ${currentIdx + 1} diagram`}
                  className="max-h-72 object-contain mx-auto"
                />
                <span className="absolute bottom-2 right-2 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-navy/85 text-cream text-[11px] font-bold">
                  <ZoomIn className="w-3.5 h-3.5 text-gold" /> Tap to Zoom
                </span>
              </button>
            </div>
          )}

          <div className="space-y-3">
            {displayOpts.map((optObj, displayIdx) => {
              const selected = answers[q.id] === optObj.originalIndex;
              return (
                <button
                  key={`${q.id}-${optObj.originalIndex}`}
                  type="button"
                  onClick={() =>
                    setAnswers((prev) => ({
                      ...prev,
                      [q.id]: optObj.originalIndex,
                    }))
                  }
                  className={`w-full text-left p-4 rounded-2xl border transition-all flex items-center gap-3.5 ${
                    selected
                      ? "bg-navy text-cream border-navy shadow-md"
                      : "bg-cream/40 text-navy border-navy/15 hover:border-gold"
                  }`}
                >
                  <span
                    className={`w-8 h-8 rounded-lg flex items-center justify-center text-xs font-bold shrink-0 ${
                      selected
                        ? "bg-gold text-navy"
                        : "bg-white text-navy border border-navy/15"
                    }`}
                  >
                    {OPTION_LETTERS[displayIdx]}
                  </span>
                  <span className="text-sm sm:text-base font-medium min-w-0">
                    <RichMathText text={optObj.text} />
                  </span>
                </button>
              );
            })}
          </div>

          {/* Navigation Controls */}
          <div className="pt-4 border-t border-navy/10 flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              disabled={currentIdx === 0}
              onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
              className="px-5 py-2.5 rounded-xl border border-navy/15 text-sm font-bold text-navy hover:border-gold disabled:opacity-40"
            >
              Previous
            </button>

            <div className="flex items-center gap-3">
              {currentIdx < questions.length - 1 ? (
                <button
                  type="button"
                  onClick={() =>
                    setCurrentIdx((i) => Math.min(questions.length - 1, i + 1))
                  }
                  className="px-6 py-2.5 rounded-xl bg-navy text-cream text-sm font-bold hover:bg-navy-light"
                >
                  Next Question
                </button>
              ) : (
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => setConfirmSubmitOpen(true)}
                  className="px-7 py-2.5 rounded-xl bg-gold text-navy text-sm font-bold hover:bg-gold-light disabled:opacity-50"
                >
                  {submitting ? "Grading..." : "Review & Submit"}
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Built-in Calculator */}
        {showCalculator && (
          <CbtCalculator onClose={() => setShowCalculator(false)} />
        )}

        {/* Diagram Zoom Lightbox */}
        {zoomImageUrl && (
          <div
            className="fixed inset-0 z-50 bg-navy/85 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={() => setZoomImageUrl(null)}
          >
            <button
              type="button"
              onClick={() => setZoomImageUrl(null)}
              className="absolute top-4 right-4 p-2.5 rounded-full bg-white/15 hover:bg-white/25 text-white"
            >
              <X className="w-5 h-5" />
            </button>
            <img
              src={zoomImageUrl}
              alt="Zoomed diagram"
              onClick={(e) => e.stopPropagation()}
              className="max-w-full max-h-[88vh] rounded-2xl bg-white p-2 shadow-2xl object-contain"
            />
          </div>
        )}

        {/* Pre-Submit Summary Modal */}
        {confirmSubmitOpen && (
          <div
            className="fixed inset-0 z-50 bg-navy/60 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={() => !submitting && setConfirmSubmitOpen(false)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-navy/10 space-y-5"
            >
              <div>
                <span className="text-xs uppercase tracking-widest text-gold font-bold">
                  Final Confirmation
                </span>
                <h3 className="text-xl font-bold text-navy mt-1">
                  Submit Your CBT Test?
                </h3>
              </div>

              <div className="grid grid-cols-3 gap-2.5 text-center">
                <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200">
                  <p className="text-lg font-bold text-emerald-800">
                    {answeredCount}
                  </p>
                  <p className="text-[11px] font-bold text-emerald-700">
                    Answered
                  </p>
                </div>
                <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200">
                  <p className="text-lg font-bold text-rose-800">
                    {unansweredCount}
                  </p>
                  <p className="text-[11px] font-bold text-rose-700">
                    Unanswered
                  </p>
                </div>
                <div className="p-3 rounded-2xl bg-amber-50 border border-amber-200">
                  <p className="text-lg font-bold text-amber-900">
                    {flaggedCount}
                  </p>
                  <p className="text-[11px] font-bold text-amber-800">
                    Flagged
                  </p>
                </div>
              </div>

              {unansweredCount > 0 && (
                <p className="text-xs text-rose-700 bg-rose-50 px-3.5 py-2.5 rounded-xl border border-rose-200">
                  You still have <strong>{unansweredCount}</strong> unanswered{" "}
                  {unansweredCount === 1 ? "question" : "questions"}. You can go
                  back or submit now.
                </p>
              )}

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-navy/10">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => setConfirmSubmitOpen(false)}
                  className="px-4 py-2.5 rounded-xl border border-navy/15 text-navy text-xs font-bold hover:border-gold"
                >
                  Keep Checking
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={submitQuiz}
                  className="px-5 py-2.5 rounded-xl bg-navy text-cream text-xs sm:text-sm font-bold hover:bg-navy-light disabled:opacity-50"
                >
                  {submitting ? "Grading..." : "Confirm & Submit"}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // ==========================
  // VIEW 3: QUIZ LOBBY + STAFF SCOREBOARD
  // ==========================
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 pb-24 space-y-8">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-2">
          <Link
            to="/dashboard"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-navy/70 hover:text-gold"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Back to Dashboard
          </Link>
          <div className="flex items-center gap-2 text-xs uppercase tracking-widest text-gold font-bold">
            <Sparkles className="w-3.5 h-3.5" /> UTME, WAEC, NECO, IGCSE &amp;
            SAT Exam Engine
          </div>
          <h1 className="text-3xl sm:text-4xl font-bold text-navy">
            CBT Mock Tests &amp; Practice Drills
          </h1>
          <p className="text-sm sm:text-base text-ink/75 max-w-2xl">
            {isStaff
              ? "Build professional A–E CBT exams with natural math equations, diagrams, CSV uploads, and past-question imports."
              : "Practice under real timed exam conditions with built-in calculator, review flags, and step-by-step explanations."}
          </p>
        </div>

        {isStaff && (
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <div className="inline-flex p-1 rounded-2xl bg-white border border-navy/15">
              <button
                type="button"
                onClick={() => setStaffTab("quizzes")}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-colors ${
                  staffTab === "quizzes"
                    ? "bg-navy text-cream"
                    : "text-navy/75 hover:text-navy"
                }`}
              >
                <BookOpen className="w-3.5 h-3.5 text-gold" />
                Mock Tests ({quizzes.length})
              </button>
              <button
                type="button"
                onClick={() => {
                  setStaffTab("scoreboard");
                  setShowBuilder(false);
                }}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-colors ${
                  staffTab === "scoreboard"
                    ? "bg-navy text-cream"
                    : "text-navy/75 hover:text-navy"
                }`}
              >
                <BarChart3 className="w-3.5 h-3.5 text-gold" />
                Student Scoreboard ({attempts.length})
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                setStaffTab("quizzes");
                if (showBuilder) {
                  setShowBuilder(false);
                  resetBuilder();
                } else {
                  resetBuilder();
                  setShowBuilder(true);
                }
              }}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-navy text-cream text-xs sm:text-sm font-bold hover:bg-navy-light transition-colors"
            >
              <Plus className="w-4 h-4 text-gold" />
              {showBuilder ? "Close Builder" : "New CBT Quiz"}
            </button>
          </div>
        )}
      </div>

      {/* ================= STAFF STUDENT SCOREBOARD TAB ================= */}
      {isStaff && staffTab === "scoreboard" ? (
        <div className="space-y-6">
          {/* KPI Summary Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="p-5 rounded-2xl bg-white border border-navy/10 shadow-sm flex items-center justify-between">
              <div>
                <p className="text-[11px] uppercase tracking-wider font-bold text-navy/60">
                  Attempts Shown
                </p>
                <p className="text-2xl font-bold text-navy mt-1">
                  {scoreboardStats.total}
                </p>
              </div>
              <BarChart3 className="w-6 h-6 text-gold" />
            </div>

            <div className="p-5 rounded-2xl bg-white border border-navy/10 shadow-sm flex items-center justify-between">
              <div>
                <p className="text-[11px] uppercase tracking-wider font-bold text-navy/60">
                  Unique Students
                </p>
                <p className="text-2xl font-bold text-navy mt-1">
                  {scoreboardStats.uniqueStudents}
                </p>
              </div>
              <Users className="w-6 h-6 text-gold" />
            </div>

            <div className="p-5 rounded-2xl bg-white border border-navy/10 shadow-sm flex items-center justify-between">
              <div>
                <p className="text-[11px] uppercase tracking-wider font-bold text-navy/60">
                  Average Score
                </p>
                <p className="text-2xl font-bold text-navy mt-1">
                  {scoreboardStats.total > 0 ? `${scoreboardStats.avgPct}%` : "—"}
                </p>
              </div>
              <TrendingUp className="w-6 h-6 text-gold" />
            </div>

            <div className="p-5 rounded-2xl bg-white border border-navy/10 shadow-sm flex items-center justify-between">
              <div>
                <p className="text-[11px] uppercase tracking-wider font-bold text-navy/60">
                  Pass Rate
                </p>
                <p className="text-2xl font-bold text-emerald-700 mt-1">
                  {scoreboardStats.total > 0
                    ? `${scoreboardStats.passRate}%`
                    : "—"}
                </p>
              </div>
              <Award className="w-6 h-6 text-emerald-600" />
            </div>
          </div>

          {/* Filters + Export */}
          <div className="bg-white rounded-3xl border border-navy/10 p-6 sm:p-7 shadow-sm space-y-5">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div>
                <span className="text-xs uppercase tracking-widest text-gold font-bold">
                  {isAdmin
                    ? "Platform-Wide CBT Results"
                    : "Assigned Students CBT Results"}
                </span>
                <h2 className="text-xl font-bold text-navy mt-0.5">
                  Student CBT Scoreboard
                </h2>
              </div>

              <button
                type="button"
                onClick={handleExportScoreboardCsv}
                disabled={filteredScoreboard.length === 0}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-navy text-cream text-xs font-bold hover:bg-navy-light disabled:opacity-45 self-start lg:self-auto"
              >
                <Download className="w-3.5 h-3.5 text-gold" /> Export Results CSV
              </button>
            </div>

            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="relative">
                <Search className="w-4 h-4 text-navy/40 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={boardSearch}
                  onChange={(e) => setBoardSearch(e.target.value)}
                  placeholder="Search student or quiz..."
                  className="w-full pl-10 pr-3 py-2 rounded-xl border border-navy/15 text-sm focus:outline-none focus:border-gold"
                />
              </div>

              <select
                value={boardQuizFilter}
                onChange={(e) => setBoardQuizFilter(e.target.value)}
                className="px-3.5 py-2 rounded-xl border border-navy/15 bg-white text-sm font-semibold text-navy focus:outline-none focus:border-gold"
              >
                <option value="all">All Mock Tests</option>
                {quizzes.map((q) => (
                  <option key={q.id} value={q.id}>
                    {q.title}
                  </option>
                ))}
              </select>

              <select
                value={boardSubjectFilter}
                onChange={(e) => setBoardSubjectFilter(e.target.value)}
                className="px-3.5 py-2 rounded-xl border border-navy/15 bg-white text-sm font-semibold text-navy focus:outline-none focus:border-gold"
              >
                {lobbySubjects.map((s) => (
                  <option key={s} value={s}>
                    {s === "All" ? "All Subjects" : s}
                  </option>
                ))}
              </select>

              <select
                value={boardTierFilter}
                onChange={(e) => setBoardTierFilter(e.target.value)}
                className="px-3.5 py-2 rounded-xl border border-navy/15 bg-white text-sm font-semibold text-navy focus:outline-none focus:border-gold"
              >
                <option value="all">All Scores</option>
                <option value="passed">Passed</option>
                <option value="review">Needs Review</option>
              </select>
            </div>

            {loading ? (
              <div className="py-10 text-center text-sm text-navy/60">
                Loading student results...
              </div>
            ) : filteredScoreboard.length === 0 ? (
              <div className="py-12 text-center bg-cream/50 rounded-2xl border border-navy/10 space-y-2">
                <Award className="w-9 h-9 text-gold mx-auto" />
                <p className="text-sm font-bold text-navy">
                  {attempts.length === 0
                    ? "No student CBT attempts recorded yet."
                    : "No attempts match your current filters."}
                </p>
                <p className="text-xs text-ink/70 max-w-md mx-auto">
                  {attempts.length === 0
                    ? "Scores appear here automatically as soon as your students complete any CBT mock test."
                    : "Try clearing your search or switching quiz/subject filters."}
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-navy/10 text-xs uppercase tracking-wider text-navy/60">
                      <th className="py-3 pr-4">Student</th>
                      <th className="py-3 pr-4">Mock Test &amp; Subject</th>
                      <th className="py-3 pr-4">Score</th>
                      <th className="py-3 pr-4">Status</th>
                      <th className="py-3 text-right">Completed</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-navy/5">
                    {filteredScoreboard.map((row) => {
                      const pctBadge = row._passed
                        ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                        : row._pct >= 50
                        ? "bg-amber-50 text-amber-900 border-amber-200"
                        : "bg-rose-50 text-rose-700 border-rose-200";

                      return (
                        <tr key={row.id} className="hover:bg-cream/40">
                          <td className="py-3.5 pr-4">
                            <p className="font-bold text-navy">
                              {row._studentName}
                            </p>
                            {row._studentEmail && (
                              <p className="text-xs text-ink/65">
                                {row._studentEmail}
                              </p>
                            )}
                          </td>

                          <td className="py-3.5 pr-4">
                            <p className="font-semibold text-navy">
                              {row._quizTitle}
                            </p>
                            <p className="text-xs text-gold font-semibold">
                              {row._subject}
                              {row._examType ? ` • ${row._examType}` : ""}
                            </p>
                          </td>

                          <td className="py-3.5 pr-4">
                            <div className="flex items-center gap-2">
                              <span className="font-bold text-navy">
                                {row.score}/{row.total_questions}
                              </span>
                              <span
                                className={`px-2 py-0.5 rounded-full text-xs font-bold border ${pctBadge}`}
                              >
                                {row._pct}%
                              </span>
                            </div>
                          </td>

                          <td className="py-3.5 pr-4">
                            {row._passed ? (
                              <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700">
                                <CheckCircle2 className="w-3.5 h-3.5" /> Passed
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-xs font-bold text-rose-700">
                                <XCircle className="w-3.5 h-3.5" /> Needs Review
                              </span>
                            )}
                          </td>

                          <td className="py-3.5 text-right text-xs text-ink/65 whitespace-nowrap">
                            {row.completed_at
                              ? new Date(row.completed_at).toLocaleString([], {
                                  month: "short",
                                  day: "numeric",
                                  hour: "numeric",
                                  minute: "2-digit",
                                })
                              : "—"}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      ) : (
        <>
          {/* Tutor/Admin Quiz Builder */}
          {isStaff && showBuilder && (
            <form
              onSubmit={handleSaveQuiz}
              className="bg-white rounded-3xl border border-navy/15 p-6 sm:p-8 shadow-sm space-y-6"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <span className="text-xs uppercase tracking-widest text-gold font-bold">
                    {editingQuizId
                      ? "Editing Published Quiz"
                      : "Staff Assessment Builder"}
                  </span>
                  <h2 className="text-xl font-bold text-navy">
                    {editingQuizId
                      ? `Edit "${newQuiz.title}"`
                      : "Create New CBT Mock Quiz"}
                  </h2>
                </div>
                <span className="px-3 py-1 rounded-full bg-cream border border-navy/10 text-xs font-bold text-navy self-start sm:self-auto">
                  {newQuiz.questions.length}{" "}
                  {newQuiz.questions.length === 1 ? "Question" : "Questions"}{" "}
                  Loaded
                </span>
              </div>

              {subjectBank.length === 0 && (
                <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs sm:text-sm flex flex-wrap items-center justify-between gap-3">
                  <span>
                    No active subjects found in the{" "}
                    <strong>Subject Bank</strong>. Add subjects first so you can
                    assign this quiz to a subject.
                  </span>
                  {isAdmin && (
                    <Link
                      to="/dashboard/admin"
                      className="px-3.5 py-1.5 rounded-xl bg-navy text-cream text-xs font-bold shrink-0"
                    >
                      Open Subject Bank
                    </Link>
                  )}
                </div>
              )}

              {/* Quiz Metadata */}
              <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-4">
                <div className="sm:col-span-2 lg:col-span-2">
                  <label className="block text-xs font-bold text-navy mb-1">
                    Quiz Title *
                  </label>
                  <input
                    type="text"
                    required
                    value={newQuiz.title}
                    onChange={(e) =>
                      setNewQuiz({ ...newQuiz, title: e.target.value })
                    }
                    placeholder="e.g. UTME Physics Motion Drill"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-navy/15 text-sm focus:outline-none focus:border-gold"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-navy mb-1">
                    Subject *
                  </label>
                  <select
                    required
                    value={newQuiz.subject}
                    onChange={(e) =>
                      setNewQuiz({ ...newQuiz, subject: e.target.value })
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl border border-navy/15 bg-white text-sm font-semibold text-navy focus:outline-none focus:border-gold"
                  >
                    <option value="">Select subject...</option>
                    {subjectBank.map((subj) => (
                      <option key={subj.id} value={subj.name}>
                        {subj.name} ({subj.category || "General"})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-navy mb-1">
                    Exam Type
                  </label>
                  <select
                    value={newQuiz.exam_type}
                    onChange={(e) =>
                      setNewQuiz({ ...newQuiz, exam_type: e.target.value })
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl border border-navy/15 bg-white text-sm focus:outline-none focus:border-gold"
                  >
                    {EXAM_TYPES.map((exam) => (
                      <option key={exam} value={exam}>
                        {exam}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-xs font-bold text-navy mb-1">
                      Mins
                    </label>
                    <input
                      type="number"
                      min="1"
                      max="180"
                      value={newQuiz.duration_minutes}
                      onChange={(e) =>
                        setNewQuiz({
                          ...newQuiz,
                          duration_minutes: e.target.value,
                        })
                      }
                      className="w-full px-3 py-2.5 rounded-xl border border-navy/15 text-sm font-semibold focus:outline-none focus:border-gold"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-navy mb-1">
                      Pass %
                    </label>
                    <input
                      type="number"
                      min="10"
                      max="100"
                      value={newQuiz.pass_mark}
                      onChange={(e) =>
                        setNewQuiz({
                          ...newQuiz,
                          pass_mark: e.target.value,
                        })
                      }
                      className="w-full px-3 py-2.5 rounded-xl border border-navy/15 text-sm font-semibold focus:outline-none focus:border-gold"
                    />
                  </div>
                </div>
              </div>

              {/* Exam Settings & Instructions */}
              <div className="grid lg:grid-cols-3 gap-4 items-center p-4 rounded-2xl bg-slate-50 border border-navy/10">
                <div className="lg:col-span-2">
                  <label className="block text-xs font-bold text-navy mb-1">
                    Exam Instructions (Optional — shown at top of exam)
                  </label>
                  <input
                    type="text"
                    value={newQuiz.instructions}
                    onChange={(e) =>
                      setNewQuiz({ ...newQuiz, instructions: e.target.value })
                    }
                    placeholder="e.g. Attempt all questions. Take g = 10 m/s² where required."
                    className="w-full px-3.5 py-2 rounded-xl border border-navy/15 bg-white text-sm focus:outline-none focus:border-gold"
                  />
                </div>

                <div className="flex flex-wrap gap-4 pt-1 lg:pt-5">
                  <label className="inline-flex items-center gap-2 text-xs font-bold text-navy cursor-pointer">
                    <input
                      type="checkbox"
                      checked={newQuiz.shuffle_questions}
                      onChange={(e) =>
                        setNewQuiz({
                          ...newQuiz,
                          shuffle_questions: e.target.checked,
                        })
                      }
                      className="w-4 h-4 accent-navy rounded"
                    />
                    <Shuffle className="w-3.5 h-3.5 text-gold" /> Shuffle
                    Questions
                  </label>

                  <label className="inline-flex items-center gap-2 text-xs font-bold text-navy cursor-pointer">
                    <input
                      type="checkbox"
                      checked={newQuiz.shuffle_options}
                      onChange={(e) =>
                        setNewQuiz({
                          ...newQuiz,
                          shuffle_options: e.target.checked,
                        })
                      }
                      className="w-4 h-4 accent-navy rounded"
                    />
                    Shuffle Options
                  </label>
                </div>
              </div>

              {/* Bulk CSV + JAMB/WAEC Past Questions Import Bar */}
              <div className="p-5 rounded-2xl bg-cream/80 border border-gold/40 space-y-4">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  <div className="flex items-start gap-3">
                    <div className="w-10 h-10 rounded-xl bg-navy text-gold flex items-center justify-center shrink-0">
                      <FileSpreadsheet className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-navy">
                        Fast Question Import (CSV A–E &amp; Official Past
                        Questions)
                      </h3>
                      <p className="text-xs text-ink/75 mt-0.5 leading-relaxed">
                        Upload Excel/CSV sheets with{" "}
                        <strong className="text-navy">Options A–E</strong> and
                        LaTeX math (e.g.{" "}
                        <code className="px-1 py-0.5 rounded bg-white border border-navy/10 font-mono text-[11px]">
                          $\frac&#123;a&#125;&#123;b&#125;$
                        </code>
                        ), or auto-fetch verified JAMB / WAEC / NECO past
                        questions.
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => setShowPastImport((v) => !v)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gold text-navy text-xs font-bold hover:bg-gold-light transition-colors"
                    >
                      <Database className="w-3.5 h-3.5" /> Import JAMB / WAEC
                      API
                    </button>

                    <button
                      type="button"
                      onClick={handleDownloadCsvTemplate}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-navy/15 text-navy text-xs font-bold hover:border-gold transition-colors"
                    >
                      <Download className="w-3.5 h-3.5 text-gold" /> CSV
                      Template
                    </button>

                    <label className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-navy text-cream text-xs font-bold hover:bg-navy-light transition-colors cursor-pointer">
                      <Upload className="w-3.5 h-3.5 text-gold" /> Upload CSV
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept=".csv,text/csv"
                        onChange={handleCsvUpload}
                        className="hidden"
                      />
                    </label>
                  </div>
                </div>

                {/* Collapsible Past-Questions API Panel */}
                {showPastImport && (
                  <div className="p-4 rounded-2xl bg-white border border-navy/15 space-y-3">
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-bold uppercase tracking-wider text-navy">
                        Auto-Fetch Official Past Questions (ALOC Bank)
                      </p>
                      <button
                        type="button"
                        onClick={() => setShowPastImport(false)}
                        className="text-navy/50 hover:text-navy"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
                      <div>
                        <label className="block text-[11px] font-bold text-navy/70 mb-1">
                          Exam
                        </label>
                        <select
                          value={pastFilter.examType}
                          onChange={(e) =>
                            setPastFilter((p) => ({
                              ...p,
                              examType: e.target.value,
                            }))
                          }
                          className="w-full px-3 py-2 rounded-xl border border-navy/15 text-xs font-bold text-navy bg-white"
                        >
                          <option value="utme">JAMB / UTME</option>
                          <option value="wassce">WAEC / WASSCE</option>
                          <option value="neco">NECO</option>
                          <option value="post-utme">Post-UTME</option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-[11px] font-bold text-navy/70 mb-1">
                          Subject
                        </label>
                        <select
                          value={pastFilter.subject}
                          onChange={(e) =>
                            setPastFilter((p) => ({
                              ...p,
                              subject: e.target.value,
                            }))
                          }
                          className="w-full px-3 py-2 rounded-xl border border-navy/15 text-xs font-bold text-navy bg-white"
                        >
                          {ALOC_SUBJECTS.map((s) => (
                            <option key={s.value} value={s.value}>
                              {s.label}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="block text-[11px] font-bold text-navy/70 mb-1">
                          Year (Optional)
                        </label>
                        <input
                          type="number"
                          min="1988"
                          max="2026"
                          placeholder="Any year"
                          value={pastFilter.year}
                          onChange={(e) =>
                            setPastFilter((p) => ({
                              ...p,
                              year: e.target.value,
                            }))
                          }
                          className="w-full px-3 py-2 rounded-xl border border-navy/15 text-xs text-navy"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-bold text-navy/70 mb-1">
                          Questions
                        </label>
                        <select
                          value={pastFilter.count}
                          onChange={(e) =>
                            setPastFilter((p) => ({
                              ...p,
                              count: Number(e.target.value),
                            }))
                          }
                          className="w-full px-3 py-2 rounded-xl border border-navy/15 text-xs font-bold text-navy bg-white"
                        >
                          {[5, 10, 15, 20, 30, 40].map((n) => (
                            <option key={n} value={n}>
                              {n} Questions
                            </option>
                          ))}
                        </select>
                      </div>

                      <button
                        type="button"
                        disabled={importingPast}
                        onClick={handleImportPastQuestions}
                        className="px-4 py-2 rounded-xl bg-navy text-cream text-xs font-bold hover:bg-navy-light disabled:opacity-50"
                      >
                        {importingPast ? "Fetching..." : "Fetch Questions"}
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Questions Editor List */}
              <div className="space-y-5">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-bold uppercase tracking-wider text-navy/70">
                    Questions ({newQuiz.questions.length})
                  </p>
                  {newQuiz.questions.length > 1 && (
                    <button
                      type="button"
                      onClick={clearAllBuilderQuestions}
                      className="text-xs font-semibold text-rose-600 hover:underline"
                    >
                      Reset Questions
                    </button>
                  )}
                </div>

                {newQuiz.questions.map((q, qIdx) => {
                  const hasOptionE = Boolean(String(q.options[4] || "").trim());
                  const showRichOpts = Boolean(richOptionIndices[qIdx]);
                  const showPassage =
                    Boolean(passageOpenIndices[qIdx]) ||
                    Boolean(q.section_passage);

                  return (
                    <div
                      key={qIdx}
                      className="p-5 rounded-2xl bg-cream/60 border border-navy/10 space-y-4"
                    >
                      {/* Question Header Controls */}
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-bold uppercase tracking-wider text-navy">
                          Question {qIdx + 1}
                        </span>

                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              setPassageOpenIndices((prev) => ({
                                ...prev,
                                [qIdx]: !showPassage,
                              }))
                            }
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold border ${
                              showPassage
                                ? "bg-amber-100 border-amber-300 text-amber-900"
                                : "bg-white border-navy/15 text-navy/75 hover:border-gold"
                            }`}
                          >
                            <FileText className="w-3 h-3" /> Passage
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              setRichOptionIndices((prev) => ({
                                ...prev,
                                [qIdx]: !prev[qIdx],
                              }))
                            }
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold border ${
                              showRichOpts
                                ? "bg-navy text-gold border-navy"
                                : "bg-white border-navy/15 text-navy/75 hover:border-gold"
                            }`}
                          >
                            <Sigma className="w-3 h-3" /> Math on Options
                          </button>

                          <button
                            type="button"
                            title="Move up"
                            disabled={qIdx === 0}
                            onClick={() => moveBuilderQuestion(qIdx, -1)}
                            className="p-1 rounded-lg bg-white border border-navy/15 text-navy disabled:opacity-35"
                          >
                            <ChevronUp className="w-3.5 h-3.5" />
                          </button>

                          <button
                            type="button"
                            title="Move down"
                            disabled={qIdx === newQuiz.questions.length - 1}
                            onClick={() => moveBuilderQuestion(qIdx, 1)}
                            className="p-1 rounded-lg bg-white border border-navy/15 text-navy disabled:opacity-35"
                          >
                            <ChevronDown className="w-3.5 h-3.5" />
                          </button>

                          <button
                            type="button"
                            title="Duplicate question"
                            onClick={() => duplicateBuilderQuestion(qIdx)}
                            className="p-1 rounded-lg bg-white border border-navy/15 text-navy hover:border-gold"
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>

                          {newQuiz.questions.length > 1 && (
                            <button
                              type="button"
                              onClick={() => removeBuilderQuestion(qIdx)}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-rose-50 text-rose-600 text-xs font-semibold hover:bg-rose-100"
                            >
                              <Trash2 className="w-3.5 h-3.5" /> Remove
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Optional Passage / Instruction Preamble */}
                      {showPassage && (
                        <MathToolbarInput
                          label="Reading Passage / Diagram Preamble (Optional)"
                          value={q.section_passage || ""}
                          onChange={(val) =>
                            updateBuilderQuestion(qIdx, "section_passage", val)
                          }
                          multiline
                          rows={2}
                          compact
                          placeholder="e.g. Use the circuit diagram below to answer the question..."
                        />
                      )}

                      {/* Rich Math Question Prompt */}
                      <MathToolbarInput
                        label="Question Prompt *"
                        required
                        multiline
                        rows={2}
                        value={q.question_text}
                        onChange={(val) =>
                          updateBuilderQuestion(qIdx, "question_text", val)
                        }
                        placeholder="Type question or click a/b, √x, xⁿ, or Symbols to insert math..."
                      />

                      {/* Diagram Upload / Image URL */}
                      <div className="p-3.5 rounded-xl bg-white border border-navy/10 space-y-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-navy/80">
                            <ImageIcon className="w-3.5 h-3.5 text-gold" />{" "}
                            Question Diagram / Figure (Optional)
                          </span>

                          <div className="flex items-center gap-2">
                            <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-navy text-cream text-[11px] font-bold hover:bg-navy-light cursor-pointer">
                              <Upload className="w-3 h-3 text-gold" />
                              {uploadingImageIdx === qIdx
                                ? "Uploading..."
                                : "Upload Diagram"}
                              <input
                                type="file"
                                accept="image/jpeg,image/png,image/webp,image/gif"
                                disabled={uploadingImageIdx === qIdx}
                                onChange={(e) => handleDiagramUpload(qIdx, e)}
                                className="hidden"
                              />
                            </label>

                            {q.image_url && (
                              <button
                                type="button"
                                onClick={() =>
                                  updateBuilderQuestion(qIdx, "image_url", "")
                                }
                                className="px-2.5 py-1.5 rounded-lg border border-rose-200 text-rose-600 text-[11px] font-bold hover:bg-rose-50"
                              >
                                Remove
                              </button>
                            )}
                          </div>
                        </div>

                        <input
                          type="url"
                          value={q.image_url || ""}
                          onChange={(e) =>
                            updateBuilderQuestion(
                              qIdx,
                              "image_url",
                              e.target.value
                            )
                          }
                          placeholder="Or paste an image URL (https://...)"
                          className="w-full px-3 py-1.5 rounded-lg border border-navy/15 text-xs text-navy focus:outline-none focus:border-gold"
                        />

                        {q.image_url && (
                          <img
                            src={q.image_url}
                            alt={`Preview for question ${qIdx + 1}`}
                            className="max-h-40 rounded-xl border border-navy/10 object-contain bg-slate-50"
                          />
                        )}
                      </div>

                      {/* Options A - E (E is optional) */}
                      <div className="grid sm:grid-cols-2 gap-3">
                        {OPTION_LETTERS.map((letter, optIdx) => {
                          const isOptionalE = optIdx === 4;
                          const optVal = q.options[optIdx] || "";
                          const hasInlineRich = /\$|\*\*|\*|__/.test(optVal);

                          return (
                            <div
                              key={letter}
                              className={isOptionalE ? "sm:col-span-2" : ""}
                            >
                              {showRichOpts ? (
                                <MathToolbarInput
                                  label={`Option ${letter}${
                                    isOptionalE ? " (Optional — WAEC/NECO)" : " *"
                                  }`}
                                  required={!isOptionalE}
                                  compact
                                  value={optVal}
                                  onChange={(val) =>
                                    updateBuilderOption(qIdx, optIdx, val)
                                  }
                                  placeholder={
                                    isOptionalE
                                      ? "Leave blank for a 4-option (A–D) question"
                                      : `Option ${letter}`
                                  }
                                />
                              ) : (
                                <div className="space-y-1">
                                  <input
                                    type="text"
                                    required={!isOptionalE}
                                    value={optVal}
                                    onChange={(e) =>
                                      updateBuilderOption(
                                        qIdx,
                                        optIdx,
                                        e.target.value
                                      )
                                    }
                                    placeholder={
                                      isOptionalE
                                        ? "Option E (Optional — leave blank for A–D only)"
                                        : `Option ${letter} *`
                                    }
                                    className="w-full px-3.5 py-2 rounded-xl border border-navy/15 bg-white text-sm text-navy focus:outline-none focus:border-gold"
                                  />
                                  {hasInlineRich && (
                                    <div className="px-3 py-1 rounded-lg bg-emerald-50/70 border border-emerald-200/70 text-xs text-navy">
                                      <RichMathText text={optVal} />
                                    </div>
                                  )}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>

                      {/* Correct Answer & Explanation */}
                      <div className="grid sm:grid-cols-3 gap-3 items-start">
                        <div>
                          <label className="block text-xs font-bold uppercase tracking-wider text-navy/70 mb-1.5">
                            Correct Option
                          </label>
                          <select
                            value={q.correct_index}
                            onChange={(e) =>
                              updateBuilderQuestion(
                                qIdx,
                                "correct_index",
                                Number(e.target.value)
                              )
                            }
                            className="w-full px-3 py-2.5 rounded-xl border border-navy/15 bg-white text-sm font-bold text-navy"
                          >
                            {OPTION_LETTERS.map((letter, idx) => {
                              if (idx === 4 && !hasOptionE) return null;
                              return (
                                <option key={letter} value={idx}>
                                  Option {letter}
                                </option>
                              );
                            })}
                          </select>
                        </div>

                        <div className="sm:col-span-2">
                          <MathToolbarInput
                            label="Step-by-Step Explanation (Shown After Test)"
                            compact
                            value={q.explanation}
                            onChange={(val) =>
                              updateBuilderQuestion(qIdx, "explanation", val)
                            }
                            placeholder="Explain the formula or reasoning..."
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-navy/10">
                <button
                  type="button"
                  onClick={addBuilderQuestion}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-navy/20 text-xs font-bold text-navy hover:border-gold"
                >
                  <Plus className="w-4 h-4" /> Add Question Manually
                </button>

                <div className="flex items-center gap-2">
                  {editingQuizId && (
                    <button
                      type="button"
                      onClick={() => {
                        setShowBuilder(false);
                        resetBuilder();
                      }}
                      className="px-4 py-2.5 rounded-xl border border-navy/15 text-xs font-bold text-navy"
                    >
                      Cancel Edit
                    </button>
                  )}
                  <button
                    type="submit"
                    disabled={savingQuiz || subjectBank.length === 0}
                    className="px-6 py-2.5 rounded-xl bg-gold text-navy text-sm font-bold hover:bg-gold-light disabled:opacity-50"
                  >
                    {savingQuiz
                      ? "Saving..."
                      : editingQuizId
                      ? `Save Changes (${newQuiz.questions.length} Questions)`
                      : `Publish CBT Quiz (${newQuiz.questions.length} ${
                          newQuiz.questions.length === 1
                            ? "Question"
                            : "Questions"
                        })`}
                  </button>
                </div>
              </div>
            </form>
          )}

          {/* Search & Subject Filter Bar */}
          {quizzes.length > 0 && (
            <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
              <div className="relative flex-1 max-w-md">
                <Search className="w-4 h-4 text-navy/40 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Search quiz title, subject, or exam..."
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-navy/15 bg-white text-sm focus:outline-none focus:border-gold"
                />
              </div>

              <div className="flex gap-1.5 overflow-x-auto pb-1">
                {lobbySubjects.map((subj) => (
                  <button
                    key={subj}
                    type="button"
                    onClick={() => setSubjectFilter(subj)}
                    className={`shrink-0 px-3.5 py-2 rounded-xl text-xs font-bold transition-colors ${
                      subjectFilter === subj
                        ? "bg-navy text-cream"
                        : "bg-white text-navy border border-navy/15 hover:border-gold"
                    }`}
                  >
                    {subj}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Available Quizzes Grid */}
          {loading ? (
            <div className="p-10 text-center text-sm text-navy/60">
              Loading CBT Mock Tests...
            </div>
          ) : filteredQuizzes.length === 0 ? (
            <div className="p-10 rounded-3xl bg-white border border-navy/10 text-center space-y-2">
              <BookOpen className="w-8 h-8 text-gold mx-auto" />
              <p className="font-bold text-navy">
                {quizzes.length === 0
                  ? "No CBT quizzes published yet."
                  : "No quizzes match your current filter."}
              </p>
              <p className="text-sm text-ink/70">
                {quizzes.length === 0
                  ? isStaff
                    ? "Click New CBT Quiz above to build manually, upload a CSV, or import JAMB/WAEC past questions."
                    : "Your tutors are preparing practice drills. Check back shortly."
                  : "Try clearing your search or switching subject filters."}
              </p>
            </div>
          ) : (
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredQuizzes.map((quiz) => {
                const qCount = quiz.quiz_questions?.length || 0;
                const userAttempts = myAttempts.filter(
                  (a) => a.quiz_id === quiz.id
                );
                const bestPct =
                  userAttempts.length > 0
                    ? Math.max(
                        ...userAttempts.map((a) =>
                          Math.round(
                            (a.score / Math.max(1, a.total_questions)) * 100
                          )
                        )
                      )
                    : null;

                const quizAllAttempts = isStaff
                  ? enrichedAttempts.filter((a) => a.quiz_id === quiz.id)
                  : [];
                const quizAvgPct =
                  quizAllAttempts.length > 0
                    ? Math.round(
                        quizAllAttempts.reduce((s, a) => s + a._pct, 0) /
                          quizAllAttempts.length
                      )
                    : null;
                const canManage = isAdmin || quiz.created_by === user?.id;

                return (
                  <div
                    key={quiz.id}
                    className="p-6 rounded-3xl bg-white border border-navy/10 shadow-sm hover:border-gold/50 transition-all flex flex-col justify-between space-y-5"
                  >
                    <div className="space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="px-3 py-1 rounded-full bg-gold/15 text-navy text-xs font-bold">
                          {quiz.exam_type}
                        </span>
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-navy/65">
                          <Clock className="w-3.5 h-3.5 text-gold" />
                          {quiz.duration_minutes} mins
                        </span>
                      </div>

                      <h2 className="text-xl font-bold text-navy leading-snug">
                        {quiz.title}
                      </h2>

                      <p className="text-xs sm:text-sm text-ink/75">
                        Subject:{" "}
                        <strong className="text-navy">{quiz.subject}</strong> •{" "}
                        {qCount} {qCount === 1 ? "question" : "questions"} •
                        Pass {quiz.pass_mark || 70}%
                      </p>

                      {!isStaff && bestPct !== null && (
                        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-emerald-50 text-emerald-700 text-xs font-bold">
                          <Award className="w-3.5 h-3.5" /> Best Score:{" "}
                          {bestPct}%
                        </div>
                      )}

                      {isStaff && (
                        <div className="flex flex-wrap items-center gap-2 pt-0.5">
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-cream border border-navy/10 text-xs font-bold text-navy">
                            <Users className="w-3.5 h-3.5 text-gold" />
                            {quizAllAttempts.length}{" "}
                            {quizAllAttempts.length === 1
                              ? "attempt"
                              : "attempts"}
                          </span>
                          {quizAvgPct !== null && (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-800 text-xs font-bold">
                              Avg: {quizAvgPct}%
                            </span>
                          )}
                          {(quiz.shuffle_questions || quiz.shuffle_options) && (
                            <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-navy/5 text-navy text-[11px] font-bold">
                              <Shuffle className="w-3 h-3 text-gold" /> Shuffled
                            </span>
                          )}
                        </div>
                      )}
                    </div>

                    <div className="space-y-2">
                      <button
                        type="button"
                        onClick={() => startQuiz(quiz)}
                        className="inline-flex items-center justify-center gap-2 w-full py-3 rounded-xl bg-navy text-cream text-sm font-bold hover:bg-navy-light transition-colors"
                      >
                        <Play className="w-4 h-4 text-gold" />
                        {isStaff ? "Preview CBT Mock" : "Start CBT Mock"}
                      </button>

                      {isStaff && (
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setBoardQuizFilter(quiz.id);
                              setBoardSubjectFilter("All");
                              setStaffTab("scoreboard");
                            }}
                            className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 rounded-xl bg-cream border border-navy/10 text-navy text-xs font-bold hover:border-gold"
                          >
                            <BarChart3 className="w-3.5 h-3.5 text-gold" />{" "}
                            Results
                          </button>

                          {canManage && (
                            <button
                              type="button"
                              disabled={loadingEditQuiz === quiz.id}
                              onClick={() => openEditQuiz(quiz)}
                              className="p-2 rounded-xl border border-navy/15 text-navy hover:border-gold disabled:opacity-50"
                              title="Edit quiz"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                          )}

                          {canManage && (
                            <button
                              type="button"
                              disabled={deletingQuizId === quiz.id}
                              onClick={() => handleDeleteQuiz(quiz)}
                              className="p-2 rounded-xl border border-rose-200 text-rose-600 hover:bg-rose-50 disabled:opacity-50"
                              title="Delete quiz"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Student Recent Attempts Table */}
          {!isStaff && myAttempts.length > 0 && (
            <div className="bg-white rounded-3xl border border-navy/10 p-6 sm:p-8 shadow-sm space-y-4">
              <h2 className="text-lg font-bold text-navy">
                Your Recent CBT Scores
              </h2>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-navy/10 text-xs uppercase tracking-wider text-navy/60">
                      <th className="py-2.5 pr-4">Mock Test</th>
                      <th className="py-2.5 pr-4">Score</th>
                      <th className="py-2.5">Date</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-navy/5">
                    {myAttempts.slice(0, 6).map((att) => {
                      const matched = quizzesById[att.quiz_id];
                      const pct = Math.round(
                        (att.score / Math.max(1, att.total_questions)) * 100
                      );
                      return (
                        <tr key={att.id}>
                          <td className="py-3 pr-4 font-semibold text-navy">
                            {matched?.title || "CBT Practice Test"}
                          </td>
                          <td className="py-3 pr-4">
                            <span className="font-bold text-navy">
                              {att.score}/{att.total_questions}
                            </span>{" "}
                            <span className="text-xs text-ink/60">
                              ({pct}%)
                            </span>
                          </td>
                          <td className="py-3 text-xs text-ink/65">
                            {new Date(att.completed_at).toLocaleDateString()}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}