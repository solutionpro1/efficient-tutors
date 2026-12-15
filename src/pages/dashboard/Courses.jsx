import { useEffect, useState } from "react";
import { Link, Navigate } from "react-router-dom";
import {
  ArrowLeft,
  Plus,
  PlayCircle,
  FileText,
  BookOpen,
  Upload,
  CheckCircle2,
  Lock,
} from "lucide-react";
import { supabase } from "../../lib/supabase";
import { useAuth } from "../../lib/AuthContext";

function getEmbedUrl(url) {
  if (!url) return "";
  if (url.includes("youtube.com/watch?v=")) {
    const id = url.split("v=")[1].split("&")[0];
    return `https://www.youtube.com/embed/${id}`;
  }
  if (url.includes("youtu.be/")) {
    const id = url.split("youtu.be/")[1].split("?")[0];
    return `https://www.youtube.com/embed/${id}`;
  }
  return url;
}

export default function Courses() {
  const { user, profile, loading } = useAuth();
  const [courses, setCourses] = useState([]);
  const [enrolledIds, setEnrolledIds] = useState([]);
  const [enrolling, setEnrolling] = useState(false);

  const [selectedCourse, setSelectedCourse] = useState(null);
  const [lessons, setLessons] = useState([]);
  const [activeLesson, setActiveLesson] = useState(null);

  const [showCourseForm, setShowCourseForm] = useState(false);
  const [courseForm, setCourseForm] = useState({
    title: "",
    description: "",
    age_group: "Ages 14 – 18",
    price_ngn: 15000,
  });

  const [showLessonForm, setShowLessonForm] = useState(false);
  const [lessonForm, setLessonForm] = useState({
    title: "",
    video_url: "",
    material_url: "",
  });
  const [selectedFile, setSelectedFile] = useState(null);
  const [uploading, setUploading] = useState(false);

  const [error, setError] = useState("");
  const isTutor =
    profile?.role === "tutor" ||
    profile?.role === "admin" ||
    profile?.role === "super_admin";

  async function fetchCoursesAndEnrollments() {
    setError("");
    const [cRes, eRes] = await Promise.all([
      supabase.from("courses").select("*").order("created_at", { ascending: false }),
      supabase.from("enrollments").select("course_id").eq("student_id", user.id),
    ]);

    if (cRes.error) setError(cRes.error.message);
    else setCourses(cRes.data || []);

    if (eRes.error) setError(eRes.error.message);
    else setEnrolledIds((eRes.data || []).map((row) => row.course_id));
  }

  async function fetchLessons(courseId) {
    const { data, error: err } = await supabase
      .from("lessons")
      .select("*")
      .eq("course_id", courseId)
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: true });
    if (err) setError(err.message);
    else {
      setLessons(data || []);
      setActiveLesson(data?.[0] || null);
    }
  }

  useEffect(() => {
    if (user) fetchCoursesAndEnrollments();
  }, [user]);

  useEffect(() => {
    if (selectedCourse) fetchLessons(selectedCourse.id);
  }, [selectedCourse]);

  if (loading) {
    return (
      <div className="py-24 text-center text-navy font-semibold">
        Loading courses...
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace />;

  const isEnrolled =
    isTutor || (selectedCourse && enrolledIds.includes(selectedCourse.id));

  async function handleEnroll(course) {
    setError("");
    setEnrolling(true);

    const { error: err } = await supabase.from("enrollments").insert([
      {
        student_id: user.id,
        course_id: course.id,
        amount_ngn: course.price_ngn || 0,
        status: "active",
        payment_reference: `OPEN-${Date.now()}`,
      },
    ]);

    setEnrolling(false);

    if (err) {
      setError(err.message);
      return;
    }

    setEnrolledIds((prev) => [...prev, course.id]);
  }

  async function handleCreateCourse(e) {
    e.preventDefault();
    setError("");
    const { data, error: err } = await supabase
      .from("courses")
      .insert([
        {
          ...courseForm,
          price_ngn: Number(courseForm.price_ngn) || 0,
          tutor_id: user.id,
          is_published: true,
        },
      ])
      .select()
      .single();

    if (err) {
      setError(err.message);
      return;
    }

    setCourses([data, ...courses]);
    setSelectedCourse(data);
    setCourseForm({
      title: "",
      description: "",
      age_group: "Ages 14 – 18",
      price_ngn: 15000,
    });
    setShowCourseForm(false);
  }

  async function handleAddLesson(e) {
    e.preventDefault();
    if (!selectedCourse) return;
    setError("");
    setUploading(true);

    let finalMaterialUrl = lessonForm.material_url || null;

    if (selectedFile) {
      const safeName = selectedFile.name.replace(/[^a-zA-Z0-9._-]/g, "_");
      const filePath = `${selectedCourse.id}/${Date.now()}-${safeName}`;

      const { error: uploadErr } = await supabase.storage
        .from("course-materials")
        .upload(filePath, selectedFile, { upsert: false });

      if (uploadErr) {
        setUploading(false);
        setError(`File upload failed: ${uploadErr.message}`);
        return;
      }

      const { data: publicData } = supabase.storage
        .from("course-materials")
        .getPublicUrl(filePath);

      finalMaterialUrl = publicData.publicUrl;
    }

    const { data, error: err } = await supabase
      .from("lessons")
      .insert([
        {
          course_id: selectedCourse.id,
          title: lessonForm.title,
          video_url: lessonForm.video_url || null,
          material_url: finalMaterialUrl,
          sort_order: lessons.length + 1,
        },
      ])
      .select()
      .single();

    setUploading(false);

    if (err) {
      setError(err.message);
      return;
    }

    const updated = [...lessons, data];
    setLessons(updated);
    setActiveLesson(data);
    setLessonForm({ title: "", video_url: "", material_url: "" });
    setSelectedFile(null);
    setShowLessonForm(false);
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <Link
            to="/dashboard"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-navy/70 hover:text-gold mb-2"
          >
            <ArrowLeft className="w-4 h-4" /> Back to Dashboard
          </Link>
          <h1 className="text-3xl font-bold text-navy">Courses & Study Materials</h1>
        </div>

        {isTutor && (
          <button
            onClick={() => setShowCourseForm(!showCourseForm)}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-navy text-cream text-sm font-bold hover:bg-navy-light transition-colors self-start"
          >
            <Plus className="w-4 h-4 text-gold" /> New Course
          </button>
        )}
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm">
          {error}
        </div>
      )}

      {/* Create Course Form */}
      {isTutor && showCourseForm && (
        <form
          onSubmit={handleCreateCourse}
          className="bg-white p-6 rounded-2xl border border-navy/10 shadow-sm space-y-4"
        >
          <h2 className="text-lg font-bold text-navy">Create a New Course</h2>
          <div className="grid sm:grid-cols-3 gap-4">
            <input
              type="text"
              required
              placeholder="Course Title (e.g. WAEC Mathematics)"
              value={courseForm.title}
              onChange={(e) => setCourseForm({ ...courseForm, title: e.target.value })}
              className="px-4 py-2.5 rounded-xl border border-navy/15 focus:outline-none focus:border-gold"
            />
            <select
              value={courseForm.age_group}
              onChange={(e) => setCourseForm({ ...courseForm, age_group: e.target.value })}
              className="px-4 py-2.5 rounded-xl border border-navy/15 bg-white focus:outline-none focus:border-gold"
            >
              <option>Ages 8 – 13</option>
              <option>Ages 14 – 18</option>
              <option>Ages 19 – 29</option>
            </select>
            <input
              type="number"
              min="0"
              placeholder="Price in NGN (e.g. 15000)"
              value={courseForm.price_ngn}
              onChange={(e) => setCourseForm({ ...courseForm, price_ngn: e.target.value })}
              className="px-4 py-2.5 rounded-xl border border-navy/15 focus:outline-none focus:border-gold"
            />
          </div>
          <textarea
            rows="2"
            placeholder="Brief course description..."
            value={courseForm.description}
            onChange={(e) => setCourseForm({ ...courseForm, description: e.target.value })}
            className="w-full px-4 py-2.5 rounded-xl border border-navy/15 focus:outline-none focus:border-gold"
          />
          <div className="flex gap-3">
            <button
              type="submit"
              className="px-6 py-2.5 rounded-xl bg-gold text-navy font-bold hover:bg-gold-light"
            >
              Publish Course
            </button>
            <button
              type="button"
              onClick={() => setShowCourseForm(false)}
              className="px-4 py-2.5 text-sm font-semibold text-ink/70 hover:text-navy"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {/* Main Layout */}
      <div className="grid lg:grid-cols-12 gap-8 items-start">
        {/* Left: Courses Sidebar */}
        <div className="lg:col-span-4 space-y-3">
          <h2 className="text-sm uppercase tracking-wider font-bold text-navy/60">
            Available Courses ({courses.length})
          </h2>

          {courses.length === 0 ? (
            <div className="p-6 rounded-2xl bg-white border border-navy/10 text-sm text-ink/70">
              {isTutor
                ? "No courses yet. Click 'New Course' above to publish your first one."
                : "No courses published yet. Check back shortly!"}
            </div>
          ) : (
            courses.map((course) => {
              const studentHasCourse = enrolledIds.includes(course.id);
              const isSelected = selectedCourse?.id === course.id;
              return (
                <button
                  key={course.id}
                  onClick={() => setSelectedCourse(course)}
                  className={`w-full text-left p-5 rounded-2xl border transition-all ${
                    isSelected
                      ? "bg-navy text-cream border-navy shadow-md"
                      : "bg-white text-navy border-navy/10 hover:border-gold"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span
                      className={`inline-block text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
                        isSelected
                          ? "bg-gold/20 text-gold"
                          : "bg-navy/5 text-navy/70"
                      }`}
                    >
                      {course.age_group}
                    </span>

                    {!isTutor && studentHasCourse && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-500">
                        <CheckCircle2 className="w-3.5 h-3.5" /> Enrolled
                      </span>
                    )}
                  </div>

                  <h3 className="font-bold text-lg leading-snug">{course.title}</h3>
                  {course.description && (
                    <p
                      className={`text-xs mt-1.5 line-clamp-2 ${
                        isSelected ? "text-cream/75" : "text-ink/70"
                      }`}
                    >
                      {course.description}
                    </p>
                  )}
                </button>
              );
            })
          )}
        </div>

        {/* Right: Active Course & Lessons */}
        <div className="lg:col-span-8 space-y-6">
          {!selectedCourse ? (
            <div className="p-12 rounded-3xl bg-white border border-navy/10 text-center space-y-3">
              <BookOpen className="w-10 h-10 text-gold mx-auto" />
              <h2 className="text-xl font-bold text-navy">Select a Course</h2>
              <p className="text-sm text-ink/70">
                Choose a course on the left to view its recorded lessons and study notes.
              </p>
            </div>
          ) : !isEnrolled ? (
            /* Student Enrollment Gate */
            <div className="bg-white rounded-3xl border border-navy/10 p-8 sm:p-10 shadow-sm text-center space-y-5">
              <div className="w-14 h-14 rounded-2xl bg-navy text-gold flex items-center justify-center mx-auto">
                <Lock className="w-7 h-7" />
              </div>
              <div className="space-y-2 max-w-md mx-auto">
                <span className="text-xs font-bold text-gold uppercase tracking-wider">
                  {selectedCourse.age_group}
                </span>
                <h2 className="text-2xl font-bold text-navy">{selectedCourse.title}</h2>
                <p className="text-sm text-ink/75">
                  {selectedCourse.description ||
                    "Enroll now to unlock all video lessons, downloadable worksheets, and tutor support."}
                </p>
                <p className="text-lg font-bold text-navy pt-2">
                  ₦{(selectedCourse.price_ngn || 0).toLocaleString()}{" "}
                  <span className="text-xs font-semibold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full ml-1">
                    Open Enrollment
                  </span>
                </p>
              </div>
              <button
                onClick={() => handleEnroll(selectedCourse)}
                disabled={enrolling}
                className="px-8 py-3.5 rounded-xl bg-navy text-cream font-bold hover:bg-navy-light transition-colors disabled:opacity-60"
              >
                {enrolling ? "Enrolling..." : "Enroll Now & Unlock Lessons"}
              </button>
            </div>
          ) : (
            <div className="bg-white rounded-3xl border border-navy/10 p-6 sm:p-8 shadow-sm space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-navy/10 pb-5">
                <div>
                  <span className="text-xs font-bold text-gold uppercase tracking-wider">
                    {selectedCourse.age_group}
                  </span>
                  <h2 className="text-2xl font-bold text-navy">{selectedCourse.title}</h2>
                </div>
                {isTutor && (
                  <button
                    onClick={() => setShowLessonForm(!showLessonForm)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gold text-navy text-xs font-bold hover:bg-gold-light self-start"
                  >
                    <Plus className="w-4 h-4" /> Add Lesson
                  </button>
                )}
              </div>

              {/* Add Lesson Form with Direct PDF Upload */}
              {isTutor && showLessonForm && (
                <form
                  onSubmit={handleAddLesson}
                  className="p-5 rounded-2xl bg-cream border border-navy/10 space-y-3"
                >
                  <h3 className="text-sm font-bold text-navy">
                    Add Video Lesson / Study Material
                  </h3>
                  <input
                    type="text"
                    required
                    placeholder="Lesson Title (e.g. Week 1: Quadratic Equations)"
                    value={lessonForm.title}
                    onChange={(e) => setLessonForm({ ...lessonForm, title: e.target.value })}
                    className="w-full px-4 py-2.5 rounded-xl border border-navy/15 bg-white text-sm"
                  />
                  <input
                    type="url"
                    placeholder="Video URL (YouTube, Vimeo, or embed link)"
                    value={lessonForm.video_url}
                    onChange={(e) => setLessonForm({ ...lessonForm, video_url: e.target.value })}
                    className="w-full px-4 py-2.5 rounded-xl border border-navy/15 bg-white text-sm"
                  />

                  <div className="p-4 rounded-xl bg-white border border-dashed border-navy/25 space-y-2">
                    <label className="flex items-center gap-2 text-xs font-bold text-navy cursor-pointer">
                      <Upload className="w-4 h-4 text-gold" />
                      Upload Worksheet / PDF from your computer
                    </label>
                    <input
                      type="file"
                      accept=".pdf,.doc,.docx,.ppt,.pptx"
                      onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
                      className="block w-full text-xs text-ink/70 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-navy file:text-cream file:font-semibold hover:file:bg-navy-light"
                    />
                    {selectedFile && (
                      <p className="text-xs text-emerald-700 font-semibold">
                        Selected: {selectedFile.name}
                      </p>
                    )}
                  </div>

                  <input
                    type="url"
                    placeholder="Or paste an external Material URL (Google Drive / PDF link)"
                    value={lessonForm.material_url}
                    onChange={(e) =>
                      setLessonForm({ ...lessonForm, material_url: e.target.value })
                    }
                    className="w-full px-4 py-2.5 rounded-xl border border-navy/15 bg-white text-sm"
                  />

                  <button
                    type="submit"
                    disabled={uploading}
                    className="px-5 py-2 rounded-xl bg-navy text-cream text-sm font-bold hover:bg-navy-light disabled:opacity-60"
                  >
                    {uploading ? "Uploading & Saving..." : "Save Lesson"}
                  </button>
                </form>
              )}

              {/* Active Lesson Video Player */}
              {activeLesson && (
                <div className="space-y-4">
                  <h3 className="text-lg font-bold text-navy">{activeLesson.title}</h3>
                  {activeLesson.video_url ? (
                    <div className="aspect-video rounded-2xl overflow-hidden bg-navy">
                      <iframe
                        src={getEmbedUrl(activeLesson.video_url)}
                        title={activeLesson.title}
                        className="w-full h-full"
                        allowFullScreen
                      />
                    </div>
                  ) : (
                    <div className="p-6 rounded-2xl bg-cream text-sm text-ink/70">
                      No video attached to this lesson.
                    </div>
                  )}

                  {activeLesson.material_url && (
                    <a
                      href={activeLesson.material_url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-navy/5 text-navy text-sm font-bold hover:bg-gold/20 transition-colors"
                    >
                      <FileText className="w-4 h-4 text-gold" /> Download / Open Study Material
                    </a>
                  )}
                </div>
              )}

              {/* Lesson Playlist */}
              <div className="space-y-2 pt-2">
                <h3 className="text-xs uppercase tracking-wider font-bold text-navy/60">
                  Lessons ({lessons.length})
                </h3>
                {lessons.length === 0 ? (
                  <p className="text-sm text-ink/70">No lessons added to this course yet.</p>
                ) : (
                  lessons.map((lesson, idx) => (
                    <button
                      key={lesson.id}
                      onClick={() => setActiveLesson(lesson)}
                      className={`w-full flex items-center justify-between p-3.5 rounded-xl border text-left transition-colors ${
                        activeLesson?.id === lesson.id
                          ? "bg-gold/15 border-gold text-navy font-bold"
                          : "bg-cream/60 border-navy/10 text-navy/85 hover:border-gold/50"
                      }`}
                    >
                      <span className="flex items-center gap-2.5 text-sm">
                        <PlayCircle className="w-4 h-4 text-gold shrink-0" />
                        {idx + 1}. {lesson.title}
                      </span>
                      {lesson.material_url && (
                        <span className="text-xs font-semibold text-navy/60">File attached</span>
                      )}
                    </button>
                  ))
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}