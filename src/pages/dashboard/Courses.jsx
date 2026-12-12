import { useEffect, useState } from "react";
import { Link, Navigate } from "react-router-dom";
import { ArrowLeft, Plus, PlayCircle, FileText, BookOpen } from "lucide-react";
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
  const [selectedCourse, setSelectedCourse] = useState(null);
  const [lessons, setLessons] = useState([]);
  const [activeLesson, setActiveLesson] = useState(null);

  // Tutor / Super Admin forms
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

  const [error, setError] = useState("");
  const isTutor =
    profile?.role === "tutor" ||
    profile?.role === "admin" ||
    profile?.role === "super_admin";

  async function fetchCourses() {
    const { data, error: err } = await supabase
      .from("courses")
      .select("*")
      .order("created_at", { ascending: false });
    if (err) setError(err.message);
    else setCourses(data || []);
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
    if (user) fetchCourses();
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

    const { data, error: err } = await supabase
      .from("lessons")
      .insert([
        {
          course_id: selectedCourse.id,
          title: lessonForm.title,
          video_url: lessonForm.video_url || null,
          material_url: lessonForm.material_url || null,
          sort_order: lessons.length + 1,
        },
      ])
      .select()
      .single();

    if (err) {
      setError(err.message);
      return;
    }

    const updated = [...lessons, data];
    setLessons(updated);
    setActiveLesson(data);
    setLessonForm({ title: "", video_url: "", material_url: "" });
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

      {/* Tutor / Super Admin: Create Course Form */}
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

      {/* Main Layout: Course List (Left) + Lesson Player (Right) */}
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
            courses.map((course) => (
              <button
                key={course.id}
                onClick={() => setSelectedCourse(course)}
                className={`w-full text-left p-5 rounded-2xl border transition-all ${
                  selectedCourse?.id === course.id
                    ? "bg-navy text-cream border-navy shadow-md"
                    : "bg-white text-navy border-navy/10 hover:border-gold"
                }`}
              >
                <span
                  className={`inline-block text-[11px] font-bold px-2.5 py-0.5 rounded-full mb-2 ${
                    selectedCourse?.id === course.id
                      ? "bg-gold/20 text-gold"
                      : "bg-navy/5 text-navy/70"
                  }`}
                >
                  {course.age_group}
                </span>
                <h3 className="font-bold text-lg leading-snug">{course.title}</h3>
                {course.description && (
                  <p
                    className={`text-xs mt-1.5 line-clamp-2 ${
                      selectedCourse?.id === course.id ? "text-cream/75" : "text-ink/70"
                    }`}
                  >
                    {course.description}
                  </p>
                )}
              </button>
            ))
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

              {/* Tutor / Super Admin: Add Lesson Form */}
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
                  <input
                    type="url"
                    placeholder="Study Material URL (PDF / Google Drive link)"
                    value={lessonForm.material_url}
                    onChange={(e) =>
                      setLessonForm({ ...lessonForm, material_url: e.target.value })
                    }
                    className="w-full px-4 py-2.5 rounded-xl border border-navy/15 bg-white text-sm"
                  />
                  <button
                    type="submit"
                    className="px-5 py-2 rounded-xl bg-navy text-cream text-sm font-bold hover:bg-navy-light"
                  >
                    Save Lesson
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
                      <FileText className="w-4 h-4 text-gold" /> Open Study Material / Worksheet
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
                        <span className="text-xs font-semibold text-navy/60">PDF included</span>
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