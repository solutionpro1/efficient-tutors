import { useState, useEffect, useMemo, useRef } from "react";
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
  AlertCircle,
} from "lucide-react";
import { supabase } from "../../lib/supabase";
import { useAuth } from "../../lib/AuthContext";

const OPTION_LETTERS = ["A", "B", "C", "D"];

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

const CSV_TEMPLATE_CONTENT = [
  "question_text,option_a,option_b,option_c,option_d,correct_option,explanation",
  '"Solve for x: 2x + 6 = 14",2,4,6,8,B,"Subtract 6 from both sides to get 2x = 8, then divide by 2 to get x = 4."',
  '"Which organelle is known as the powerhouse of the cell?",Nucleus,Ribosome,Mitochondrion,Chloroplast,C,"Mitochondria generate most of the cell\'s ATP supply used for energy."',
].join("\r\n");

function formatTimer(totalSeconds) {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

function createBlankQuestion() {
  return {
    question_text: "",
    options: ["", "", "", ""],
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
  if (val === "0") return 0;

  // Fallback: match exact text of one of the 4 options
  const matchedIdx = options.findIndex(
    (opt) => String(opt || "").trim().toUpperCase() === val
  );
  return matchedIdx >= 0 ? matchedIdx : null;
}

export default function Quizzes() {
  const { user, profile } = useAuth();
  const isStaff = ["tutor", "admin", "super_admin"].includes(profile?.role);
  const isAdmin = ["admin", "super_admin"].includes(profile?.role);

  const [quizzes, setQuizzes] = useState([]);
  const [attempts, setAttempts] = useState([]);
  const [subjectBank, setSubjectBank] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");

  // Lobby filter state
  const [searchTerm, setSearchTerm] = useState("");
  const [subjectFilter, setSubjectFilter] = useState("All");

  // Active CBT session state
  const [activeQuiz, setActiveQuiz] = useState(null);
  const [questions, setQuestions] = useState([]);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState({});
  const [timeLeft, setTimeLeft] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState(null);
  const hasAutoSubmitted = useRef(false);

  // Tutor / Admin quiz builder state
  const [showBuilder, setShowBuilder] = useState(false);
  const [savingQuiz, setSavingQuiz] = useState(false);
  const [csvFeedback, setCsvFeedback] = useState({ type: "", text: "" });
  const fileInputRef = useRef(null);
  const [newQuiz, setNewQuiz] = useState({
    title: "",
    subject: "",
    exam_type: "UTME (JAMB)",
    duration_minutes: 10,
    questions: [createBlankQuestion()],
  });

  async function loadQuizzesAndAttempts() {
    setLoading(true);
    setErrorMsg("");
    try {
      const [
        { data: quizRows, error: quizErr },
        { data: attemptRows },
        { data: subjectRows },
      ] = await Promise.all([
        supabase
          .from("quizzes")
          .select("*, quiz_questions(id)")
          .order("created_at", { ascending: false }),
        user
          ? supabase
              .from("quiz_attempts")
              .select("*")
              .eq("student_id", user.id)
              .order("completed_at", { ascending: false })
          : Promise.resolve({ data: [] }),
        supabase
          .from("subjects")
          .select("id, name, category")
          .eq("is_active", true)
          .order("name", { ascending: true }),
      ]);

      if (quizErr) throw quizErr;

      const activeSubjects = subjectRows || [];
      setQuizzes(quizRows || []);
      setAttempts(attemptRows || []);
      setSubjectBank(activeSubjects);

      setNewQuiz((prev) => ({
        ...prev,
        subject: prev.subject || activeSubjects[0]?.name || "",
      }));
    } catch (err) {
      setErrorMsg(
        err.message ||
          "Could not load quizzes. Confirm the quiz tables exist in Supabase."
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadQuizzesAndAttempts();
  }, [user]);

  // Lobby filter options (merge Subject Bank + any existing quiz subjects)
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

  async function startQuiz(quiz) {
    setErrorMsg("");
    const { data, error } = await supabase
      .from("quiz_questions")
      .select("*")
      .eq("quiz_id", quiz.id)
      .order("sort_order", { ascending: true });

    if (error || !data || data.length === 0) {
      setErrorMsg("This quiz has no questions yet.");
      return;
    }

    hasAutoSubmitted.current = false;
    setActiveQuiz(quiz);
    setQuestions(data);
    setCurrentIdx(0);
    setAnswers({});
    setResult(null);
    setTimeLeft((quiz.duration_minutes || 5) * 60);
  }

  async function submitQuiz() {
    if (!activeQuiz || submitting || result) return;
    setSubmitting(true);

    let score = 0;
    questions.forEach((q) => {
      if (answers[q.id] === q.correct_index) {
        score += 1;
      }
    });

    const total = questions.length;
    const percentage = total > 0 ? Math.round((score / total) * 100) : 0;

    if (user) {
      await supabase.from("quiz_attempts").insert({
        quiz_id: activeQuiz.id,
        student_id: user.id,
        score,
        total_questions: total,
        answers,
      });
      await loadQuizzesAndAttempts();
    }

    setResult({ score, total, percentage });
    setSubmitting(false);
  }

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
  }, [activeQuiz, result, timeLeft]);

  function exitQuiz() {
    setActiveQuiz(null);
    setQuestions([]);
    setAnswers({});
    setResult(null);
    setCurrentIdx(0);
  }

  // --- CSV TEMPLATE DOWNLOAD & BULK UPLOAD ---
  function handleDownloadCsvTemplate() {
    const blob = new Blob(["\uFEFF" + CSV_TEMPLATE_CONTENT], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "efficient-tutors-quiz-template.csv";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  async function handleCsvUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;

    setCsvFeedback({ type: "", text: "" });
    setErrorMsg("");

    try {
      const text = await file.text();
      const rows = parseCsvRows(text);

      if (rows.length < 2) {
        setCsvFeedback({
          type: "error",
          text: "The CSV file needs a header row and at least one question row.",
        });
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
      const ansCol = findCol([
        "correct_option",
        "correct_answer",
        "correct",
        "answer",
        "correct_index",
      ]);
      const expCol = findCol(["explanation", "solution", "reason", "note"]);

      if (
        qCol === -1 ||
        aCol === -1 ||
        bCol === -1 ||
        cCol === -1 ||
        dCol === -1 ||
        ansCol === -1
      ) {
        setCsvFeedback({
          type: "error",
          text: "Missing required CSV columns. Download the template and keep headers: question_text, option_a, option_b, option_c, option_d, correct_option, explanation.",
        });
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
        ];
        const correctIdx = parseCorrectOption(cols[ansCol], opts);
        const explanation = expCol !== -1 ? (cols[expCol] || "").trim() : "";

        if (!qText || opts.some((o) => !o) || correctIdx === null) {
          skippedCount += 1;
          continue;
        }

        imported.push({
          question_text: qText,
          options: opts,
          correct_index: correctIdx,
          explanation,
        });
      }

      if (imported.length === 0) {
        setCsvFeedback({
          type: "error",
          text: "No valid questions found in this CSV. Check that every row has a question, 4 options, and a valid correct_option (A, B, C, or D).",
        });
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

      setCsvFeedback({
        type: "success",
        text: `Imported ${imported.length} ${
          imported.length === 1 ? "question" : "questions"
        } from ${file.name}${
          skippedCount > 0
            ? ` (${skippedCount} incomplete ${
                skippedCount === 1 ? "row" : "rows"
              } skipped)`
            : ""
        }. Review below and click Publish CBT Quiz.`,
      });
    } catch (err) {
      setCsvFeedback({
        type: "error",
        text: err.message || "Could not read CSV file.",
      });
    } finally {
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  }

  // --- BUILDER QUESTION CONTROLS ---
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
      opts[optIdx] = value;
      updated[qIdx] = { ...updated[qIdx], options: opts };
      return { ...prev, questions: updated };
    });
  }

  function addBuilderQuestion() {
    setNewQuiz((prev) => ({
      ...prev,
      questions: [...prev.questions, createBlankQuestion()],
    }));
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
    setCsvFeedback({ type: "", text: "" });
  }

  async function handleCreateQuiz(e) {
    e.preventDefault();
    if (!newQuiz.title.trim()) return;
    if (!newQuiz.subject) {
      setErrorMsg(
        "Select a subject from the Subject Bank before publishing this quiz."
      );
      return;
    }

    const validRows = newQuiz.questions
      .filter((q) => q.question_text.trim())
      .map((q, idx) => ({
        question_text: q.question_text.trim(),
        options: q.options.map((o) => o.trim() || "Option"),
        correct_index: Number(q.correct_index) || 0,
        explanation: q.explanation.trim(),
        sort_order: idx + 1,
      }));

    if (validRows.length === 0) {
      setErrorMsg("Add or upload at least one question before publishing.");
      return;
    }

    setSavingQuiz(true);
    setErrorMsg("");

    try {
      const { data: createdQuiz, error: qErr } = await supabase
        .from("quizzes")
        .insert({
          title: newQuiz.title.trim(),
          subject: newQuiz.subject,
          exam_type: newQuiz.exam_type,
          duration_minutes: Number(newQuiz.duration_minutes) || 10,
          is_published: true,
          created_by: user?.id || null,
        })
        .select()
        .single();

      if (qErr) throw qErr;

      const rowsWithQuizId = validRows.map((row) => ({
        ...row,
        quiz_id: createdQuiz.id,
      }));

      const { error: itemsErr } = await supabase
        .from("quiz_questions")
        .insert(rowsWithQuizId);
      if (itemsErr) throw itemsErr;

      setShowBuilder(false);
      setCsvFeedback({ type: "", text: "" });
      setNewQuiz({
        title: "",
        subject: subjectBank[0]?.name || "",
        exam_type: "UTME (JAMB)",
        duration_minutes: 10,
        questions: [createBlankQuestion()],
      });
      await loadQuizzesAndAttempts();
    } catch (err) {
      setErrorMsg(err.message || "Failed to create quiz.");
    } finally {
      setSavingQuiz(false);
    }
  }

  // ==========================
  // VIEW 1: RESULTS & REVIEW
  // ==========================
  if (activeQuiz && result) {
    const passed = result.percentage >= 70;

    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-10 space-y-8">
        <div className="rounded-3xl bg-navy text-cream p-8 sm:p-10 shadow-xl text-center space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-gold/20 text-gold flex items-center justify-center mx-auto">
            <Award className="w-8 h-8" />
          </div>
          <span className="inline-block px-3 py-1 rounded-full bg-white/10 text-gold text-xs font-bold uppercase tracking-wider">
            {activeQuiz.exam_type} • {activeQuiz.subject}
          </span>
          <h1 className="text-3xl sm:text-4xl font-bold text-white">
            {result.score} / {result.total} ({result.percentage}%)
          </h1>
          <p className="text-cream/80 text-sm max-w-md mx-auto">
            {passed
              ? "Strong performance! Keep drilling timed past questions to stay sharp for exam day."
              : "Good attempt! Review the explanations below and retake this drill to push above 70%."}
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

        {/* Question-by-Question Review */}
        <div className="space-y-4">
          <h2 className="text-xl font-bold text-navy">
            Answer Review &amp; Explanations
          </h2>
          {questions.map((q, idx) => {
            const opts = Array.isArray(q.options) ? q.options : [];
            const chosen = answers[q.id];
            const isCorrect = chosen === q.correct_index;

            return (
              <div
                key={q.id}
                className="p-6 rounded-2xl bg-white border border-navy/10 shadow-sm space-y-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <p className="font-bold text-navy text-sm sm:text-base">
                    {idx + 1}. {q.question_text}
                  </p>
                  {isCorrect ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-700 text-xs font-bold shrink-0">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Correct
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-rose-100 text-rose-700 text-xs font-bold shrink-0">
                      <XCircle className="w-3.5 h-3.5" /> Missed
                    </span>
                  )}
                </div>

                <div className="grid sm:grid-cols-2 gap-2 text-xs sm:text-sm">
                  {opts.map((opt, optIdx) => {
                    const isRightOpt = optIdx === q.correct_index;
                    const isUserWrong = chosen === optIdx && !isRightOpt;
                    return (
                      <div
                        key={optIdx}
                        className={`px-3.5 py-2.5 rounded-xl border ${
                          isRightOpt
                            ? "bg-emerald-50 border-emerald-400 text-emerald-900 font-semibold"
                            : isUserWrong
                            ? "bg-rose-50 border-rose-300 text-rose-900"
                            : "bg-cream/40 border-navy/10 text-ink/75"
                        }`}
                      >
                        <span className="font-bold mr-1.5">
                          {OPTION_LETTERS[optIdx]}.
                        </span>
                        {opt}
                      </div>
                    );
                  })}
                </div>

                {q.explanation && (
                  <div className="p-3.5 rounded-xl bg-cream/80 border border-navy/10 text-xs sm:text-sm text-navy/85">
                    <span className="font-bold text-navy">Explanation: </span>
                    {q.explanation}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  // ==========================
  // VIEW 2: ACTIVE CBT EXAM
  // ==========================
  if (activeQuiz && questions.length > 0) {
    const q = questions[currentIdx];
    const opts = Array.isArray(q.options) ? q.options : [];
    const answeredCount = Object.keys(answers).length;
    const isLowTime = timeLeft <= 60;

    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 space-y-6">
        {/* Top Exam Bar */}
        <div className="bg-navy text-cream rounded-2xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4 shadow-md">
          <div>
            <p className="text-[11px] uppercase tracking-widest text-gold font-bold">
              {activeQuiz.exam_type} • {activeQuiz.subject}
            </p>
            <h1 className="text-lg sm:text-xl font-bold text-white">
              {activeQuiz.title}
            </h1>
          </div>

          <div className="flex items-center gap-3">
            <div
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl font-mono font-bold text-sm ${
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
              onClick={exitQuiz}
              className="px-3 py-2 rounded-xl border border-white/20 text-xs font-semibold hover:border-gold hover:text-gold"
            >
              Exit
            </button>
          </div>
        </div>

        {/* Question Palette */}
        <div className="bg-white rounded-2xl border border-navy/10 p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            {questions.map((item, idx) => {
              const isCurrent = idx === currentIdx;
              const isAnswered = answers[item.id] !== undefined;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setCurrentIdx(idx)}
                  className={`w-9 h-9 rounded-lg text-xs font-bold transition-colors ${
                    isCurrent
                      ? "bg-navy text-gold ring-2 ring-gold"
                      : isAnswered
                      ? "bg-emerald-100 text-emerald-800 border border-emerald-300"
                      : "bg-cream text-navy border border-navy/15 hover:border-gold"
                  }`}
                >
                  {idx + 1}
                </button>
              );
            })}
          </div>
          <span className="text-xs font-semibold text-navy/70">
            Answered: {answeredCount} / {questions.length}
          </span>
        </div>

        {/* Active Question Card */}
        <div className="bg-white rounded-3xl border border-navy/10 p-6 sm:p-8 shadow-sm space-y-6">
          <div className="space-y-2">
            <span className="text-xs uppercase tracking-wider font-bold text-gold">
              Question {currentIdx + 1} of {questions.length}
            </span>
            <h2 className="text-lg sm:text-xl font-bold text-navy leading-snug">
              {q.question_text}
            </h2>
          </div>

          <div className="space-y-3">
            {opts.map((opt, optIdx) => {
              const selected = answers[q.id] === optIdx;
              return (
                <button
                  key={optIdx}
                  type="button"
                  onClick={() =>
                    setAnswers((prev) => ({ ...prev, [q.id]: optIdx }))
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
                    {OPTION_LETTERS[optIdx]}
                  </span>
                  <span className="text-sm sm:text-base font-medium">
                    {opt}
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
                  onClick={submitQuiz}
                  className="px-7 py-2.5 rounded-xl bg-gold text-navy text-sm font-bold hover:bg-gold-light disabled:opacity-50"
                >
                  {submitting ? "Grading..." : "Submit CBT Test"}
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ==========================
  // VIEW 3: QUIZ LOBBY
  // ==========================
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-10">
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
            <Sparkles className="w-3.5 h-3.5" /> UTME, WAEC, IGCSE &amp; SAT Exam
            Engine
          </div>
          <h1 className="text-3xl sm:text-4xl font-bold text-navy">
            CBT Mock Tests &amp; Practice Drills
          </h1>
          <p className="text-sm sm:text-base text-ink/75 max-w-2xl">
            Practice under real timed exam conditions with instant scoring and
            step-by-step explanations.
          </p>
        </div>

        {isStaff && (
          <button
            type="button"
            onClick={() => {
              setShowBuilder((v) => !v);
              setCsvFeedback({ type: "", text: "" });
            }}
            className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-navy text-cream text-sm font-bold hover:bg-navy-light transition-colors shrink-0"
          >
            <Plus className="w-4 h-4 text-gold" />
            {showBuilder ? "Close Quiz Builder" : "Create New CBT Quiz"}
          </button>
        )}
      </div>

      {errorMsg && (
        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-sm flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Tutor/Admin Quiz Builder */}
      {isStaff && showBuilder && (
        <form
          onSubmit={handleCreateQuiz}
          className="bg-white rounded-3xl border border-navy/15 p-6 sm:p-8 shadow-sm space-y-6"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <span className="text-xs uppercase tracking-widest text-gold font-bold">
                Staff Assessment Builder
              </span>
              <h2 className="text-xl font-bold text-navy">
                Create New CBT Mock Quiz
              </h2>
            </div>
            <span className="px-3 py-1 rounded-full bg-cream border border-navy/10 text-xs font-bold text-navy self-start sm:self-auto">
              {newQuiz.questions.length}{" "}
              {newQuiz.questions.length === 1 ? "Question" : "Questions"} Loaded
            </span>
          </div>

          {subjectBank.length === 0 && (
            <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs sm:text-sm flex flex-wrap items-center justify-between gap-3">
              <span>
                No active subjects found in the <strong>Subject Bank</strong>.
                Add subjects first so you can assign this quiz to a subject.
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
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="sm:col-span-2 lg:col-span-1">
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
                Subject (From Subject Bank) *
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

            <div>
              <label className="block text-xs font-bold text-navy mb-1">
                Duration (mins)
              </label>
              <input
                type="number"
                min="1"
                max="180"
                value={newQuiz.duration_minutes}
                onChange={(e) =>
                  setNewQuiz({ ...newQuiz, duration_minutes: e.target.value })
                }
                className="w-full px-3.5 py-2.5 rounded-xl border border-navy/15 text-sm font-semibold focus:outline-none focus:border-gold"
              />
            </div>
          </div>

          {/* Bulk CSV Template Download & Upload Panel */}
          <div className="p-5 rounded-2xl bg-cream/80 border border-gold/40 space-y-3">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-navy text-gold flex items-center justify-center shrink-0">
                  <FileSpreadsheet className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-navy">
                    Bulk Upload Questions via CSV
                  </h3>
                  <p className="text-xs text-ink/75 mt-0.5 leading-relaxed">
                    Download the CSV template, fill in your questions in Excel
                    or Google Sheets (use{" "}
                    <code className="px-1 py-0.5 rounded bg-white border border-navy/10 font-mono text-[11px]">
                      A
                    </code>
                    ,{" "}
                    <code className="px-1 py-0.5 rounded bg-white border border-navy/10 font-mono text-[11px]">
                      B
                    </code>
                    ,{" "}
                    <code className="px-1 py-0.5 rounded bg-white border border-navy/10 font-mono text-[11px]">
                      C
                    </code>{" "}
                    or{" "}
                    <code className="px-1 py-0.5 rounded bg-white border border-navy/10 font-mono text-[11px]">
                      D
                    </code>{" "}
                    for{" "}
                    <code className="px-1 py-0.5 rounded bg-white border border-navy/10 font-mono text-[11px]">
                      correct_option
                    </code>
                    ), then upload it here.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleDownloadCsvTemplate}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white border border-navy/15 text-navy text-xs font-bold hover:border-gold transition-colors"
                >
                  <Download className="w-3.5 h-3.5 text-gold" /> Download CSV
                  Template
                </button>

                <label className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-navy text-cream text-xs font-bold hover:bg-navy-light transition-colors cursor-pointer">
                  <Upload className="w-3.5 h-3.5 text-gold" /> Upload CSV File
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

            {csvFeedback.text && (
              <div
                className={`p-3 rounded-xl border text-xs font-medium flex items-center gap-2 ${
                  csvFeedback.type === "error"
                    ? "bg-rose-50 border-rose-200 text-rose-800"
                    : "bg-emerald-50 border-emerald-200 text-emerald-800"
                }`}
              >
                {csvFeedback.type === "error" ? (
                  <AlertCircle className="w-4 h-4 shrink-0" />
                ) : (
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                )}
                <span>{csvFeedback.text}</span>
              </div>
            )}
          </div>

          {/* Questions Editor List */}
          <div className="space-y-4">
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

            {newQuiz.questions.map((q, qIdx) => (
              <div
                key={qIdx}
                className="p-5 rounded-2xl bg-cream/60 border border-navy/10 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-navy">
                    Question {qIdx + 1}
                  </span>
                  {newQuiz.questions.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removeBuilderQuestion(qIdx)}
                      className="text-xs text-rose-600 inline-flex items-center gap-1 font-semibold"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> Remove
                    </button>
                  )}
                </div>

                <input
                  type="text"
                  required
                  value={q.question_text}
                  onChange={(e) =>
                    updateBuilderQuestion(qIdx, "question_text", e.target.value)
                  }
                  placeholder="Enter question text..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-navy/15 bg-white text-sm"
                />

                <div className="grid sm:grid-cols-2 gap-3">
                  {q.options.map((opt, optIdx) => (
                    <input
                      key={optIdx}
                      type="text"
                      required
                      value={opt}
                      onChange={(e) =>
                        updateBuilderOption(qIdx, optIdx, e.target.value)
                      }
                      placeholder={`Option ${OPTION_LETTERS[optIdx]}`}
                      className="w-full px-3.5 py-2 rounded-xl border border-navy/15 bg-white text-sm"
                    />
                  ))}
                </div>

                <div className="grid sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-navy mb-1">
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
                      className="w-full px-3 py-2 rounded-xl border border-navy/15 bg-white text-sm"
                    >
                      {OPTION_LETTERS.map((letter, idx) => (
                        <option key={letter} value={idx}>
                          Option {letter}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-bold text-navy mb-1">
                      Short Explanation (shown after test)
                    </label>
                    <input
                      type="text"
                      value={q.explanation}
                      onChange={(e) =>
                        updateBuilderQuestion(
                          qIdx,
                          "explanation",
                          e.target.value
                        )
                      }
                      placeholder="Brief step-by-step explanation..."
                      className="w-full px-3.5 py-2 rounded-xl border border-navy/15 bg-white text-sm"
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <button
              type="button"
              onClick={addBuilderQuestion}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-navy/20 text-xs font-bold text-navy hover:border-gold"
            >
              <Plus className="w-4 h-4" /> Add Question Manually
            </button>

            <button
              type="submit"
              disabled={savingQuiz || subjectBank.length === 0}
              className="px-6 py-2.5 rounded-xl bg-gold text-navy text-sm font-bold hover:bg-gold-light disabled:opacity-50"
            >
              {savingQuiz
                ? "Publishing..."
                : `Publish CBT Quiz (${newQuiz.questions.length} ${
                    newQuiz.questions.length === 1 ? "Question" : "Questions"
                  })`}
            </button>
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
                ? "Click Create New CBT Quiz above and upload a CSV template to publish your first test."
                : "Your tutors are preparing practice drills. Check back shortly."
              : "Try clearing your search or switching subject filters."}
          </p>
        </div>
      ) : (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredQuizzes.map((quiz) => {
            const qCount = quiz.quiz_questions?.length || 0;
            const userAttempts = attempts.filter((a) => a.quiz_id === quiz.id);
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
                    {qCount} {qCount === 1 ? "question" : "questions"}
                  </p>

                  {bestPct !== null && (
                    <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-emerald-50 text-emerald-700 text-xs font-bold">
                      <Award className="w-3.5 h-3.5" /> Best Score: {bestPct}%
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => startQuiz(quiz)}
                  className="inline-flex items-center justify-center gap-2 w-full py-3 rounded-xl bg-navy text-cream text-sm font-bold hover:bg-navy-light transition-colors"
                >
                  <Play className="w-4 h-4 text-gold" /> Start CBT Mock
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* Recent Attempts Table */}
      {attempts.length > 0 && (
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
                {attempts.slice(0, 6).map((att) => {
                  const matched = quizzes.find((q) => q.id === att.quiz_id);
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
                        <span className="text-xs text-ink/60">({pct}%)</span>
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
    </div>
  );
}