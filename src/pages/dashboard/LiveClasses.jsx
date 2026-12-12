import { useEffect, useState } from "react";
import { Link, Navigate } from "react-router-dom";
import { ArrowLeft, Video, Plus, Calendar, Radio, X } from "lucide-react";
import { supabase } from "../../lib/supabase";
import { useAuth } from "../../lib/AuthContext";

export default function LiveClasses() {
  const { user, profile, loading } = useAuth();
  const [sessions, setSessions] = useState([]);
  const [courses, setCourses] = useState([]);
  const [activeRoom, setActiveRoom] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [error, setError] = useState("");

  const [form, setForm] = useState({
    course_id: "",
    title: "",
    scheduled_at: "",
  });

  const isTutor =
    profile?.role === "tutor" ||
    profile?.role === "admin" ||
    profile?.role === "super_admin";

  async function fetchData() {
    setError("");
    const [sRes, cRes] = await Promise.all([
      supabase
        .from("live_sessions")
        .select("*, courses(title)")
        .order("scheduled_at", { ascending: true }),
      supabase.from("courses").select("id, title").order("created_at", { ascending: false }),
    ]);

    if (sRes.error) setError(sRes.error.message);
    else setSessions(sRes.data || []);

    if (cRes.error) setError(cRes.error.message);
    else {
      setCourses(cRes.data || []);
      if (cRes.data?.length && !form.course_id) {
        setForm((prev) => ({ ...prev, course_id: cRes.data[0].id }));
      }
    }
  }

  useEffect(() => {
    if (user) fetchData();
  }, [user]);

  if (loading) {
    return <div className="py-24 text-center text-navy font-semibold">Loading live classes...</div>;
  }
  if (!user) return <Navigate to="/login" replace />;

  async function handleSchedule(e) {
    e.preventDefault();
    setError("");

    if (!form.course_id) {
      setError("Please create at least one course in the Learning Hub first.");
      return;
    }

    const slug = `EfficientTutors-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

    const { data, error: err } = await supabase
      .from("live_sessions")
      .insert([
        {
          course_id: form.course_id,
          tutor_id: user.id,
          title: form.title,
          room_name: slug,
          scheduled_at: new Date(form.scheduled_at).toISOString(),
          status: "scheduled",
        },
      ])
      .select("*, courses(title)")
      .single();

    if (err) {
      setError(err.message);
      return;
    }

    setSessions([...sessions, data]);
    setForm({ course_id: courses[0]?.id || "", title: "", scheduled_at: "" });
    setShowForm(false);
  }

  async function handleStatusChange(sessionId, newStatus) {
    const { error: err } = await supabase
      .from("live_sessions")
      .update({ status: newStatus })
      .eq("id", sessionId);

    if (err) {
      setError(err.message);
      return;
    }

    setSessions(
      sessions.map((s) => (s.id === sessionId ? { ...s, status: newStatus } : s))
    );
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
          <h1 className="text-3xl font-bold text-navy">Live Online Classes</h1>
          <p className="text-sm text-ink/70 mt-1">
            Join interactive classes directly inside your browser—no external links needed.
          </p>
        </div>

        {isTutor && (
          <button
            onClick={() => setShowForm(!showForm)}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-navy text-cream text-sm font-bold hover:bg-navy-light transition-colors self-start"
          >
            <Plus className="w-4 h-4 text-gold" /> Schedule Live Class
          </button>
        )}
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm">
          {error}
        </div>
      )}

      {/* Embedded In-Browser Classroom */}
      {activeRoom && (
        <div className="bg-navy rounded-3xl overflow-hidden border border-gold/40 shadow-2xl">
          <div className="px-6 py-4 flex items-center justify-between bg-navy text-cream border-b border-white/10">
            <div className="flex items-center gap-2.5">
              <Radio className="w-4 h-4 text-emerald-400 animate-pulse" />
              <span className="font-bold text-sm sm:text-base">{activeRoom.title}</span>
            </div>
            <button
              onClick={() => setActiveRoom(null)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-bold"
            >
              <X className="w-4 h-4" /> Leave Class
            </button>
          </div>
          <div className="w-full h-[70vh] min-h-[480px] bg-black">
            <iframe
              src={`https://meet.jit.si/${activeRoom.room_name}#userInfo.displayName="${encodeURIComponent(
                profile?.full_name || user.email
              )}"`}
              title={activeRoom.title}
              allow="camera; microphone; fullscreen; display-capture; autoplay"
              className="w-full h-full border-0"
            />
          </div>
        </div>
      )}

      {/* Tutor: Schedule Session Form */}
      {isTutor && showForm && (
        <form
          onSubmit={handleSchedule}
          className="bg-white p-6 rounded-2xl border border-navy/10 shadow-sm space-y-4"
        >
          <h2 className="text-lg font-bold text-navy">Schedule a Live Session</h2>
          <div className="grid sm:grid-cols-3 gap-4">
            <select
              required
              value={form.course_id}
              onChange={(e) => setForm({ ...form, course_id: e.target.value })}
              className="px-4 py-2.5 rounded-xl border border-navy/15 bg-white text-sm"
            >
              <option value="">Select Course...</option>
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title}
                </option>
              ))}
            </select>

            <input
              type="text"
              required
              placeholder="Session Title (e.g. Live Algebra Revision)"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              className="px-4 py-2.5 rounded-xl border border-navy/15 text-sm"
            />

            <input
              type="datetime-local"
              required
              value={form.scheduled_at}
              onChange={(e) => setForm({ ...form, scheduled_at: e.target.value })}
              className="px-4 py-2.5 rounded-xl border border-navy/15 text-sm"
            />
          </div>

          <div className="flex gap-3">
            <button
              type="submit"
              className="px-6 py-2.5 rounded-xl bg-gold text-navy font-bold text-sm hover:bg-gold-light"
            >
              Save Session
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

      {/* Sessions List */}
      <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
        {sessions.length === 0 ? (
          <div className="md:col-span-2 lg:col-span-3 p-12 rounded-3xl bg-white border border-navy/10 text-center space-y-2">
            <Video className="w-10 h-10 text-gold mx-auto" />
            <h2 className="text-xl font-bold text-navy">No Live Classes Scheduled</h2>
            <p className="text-sm text-ink/70">
              {isTutor
                ? "Click 'Schedule Live Class' above to create your first in-browser session."
                : "Your upcoming live classes will appear here as soon as your tutor schedules them."}
            </p>
          </div>
        ) : (
          sessions.map((session) => (
            <div
              key={session.id}
              className="p-6 rounded-2xl bg-white border border-navy/10 shadow-sm flex flex-col justify-between space-y-5"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-gold uppercase tracking-wider">
                    {session.courses?.title || "Course Session"}
                  </span>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase ${
                      session.status === "live"
                        ? "bg-emerald-100 text-emerald-800"
                        : session.status === "ended"
                        ? "bg-gray-100 text-gray-600"
                        : "bg-amber-100 text-amber-800"
                    }`}
                  >
                    {session.status}
                  </span>
                </div>

                <h3 className="text-xl font-bold text-navy">{session.title}</h3>
                <p className="inline-flex items-center gap-1.5 text-xs text-ink/70">
                  <Calendar className="w-3.5 h-3.5 text-gold" />
                  {new Date(session.scheduled_at).toLocaleString()}
                </p>
              </div>

              <div className="space-y-2.5 pt-2 border-t border-navy/5">
                {session.status !== "ended" && (
                  <button
                    onClick={() => setActiveRoom(session)}
                    className="w-full py-2.5 rounded-xl bg-navy text-cream text-sm font-bold hover:bg-navy-light transition-colors flex items-center justify-center gap-2"
                  >
                    <Video className="w-4 h-4 text-gold" /> Join Live Classroom
                  </button>
                )}

                {isTutor && (
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <button
                      onClick={() => handleStatusChange(session.id, "live")}
                      className="flex-1 py-1.5 rounded-lg bg-emerald-50 text-emerald-700 font-semibold hover:bg-emerald-100"
                    >
                      Mark Live
                    </button>
                    <button
                      onClick={() => handleStatusChange(session.id, "ended")}
                      className="flex-1 py-1.5 rounded-lg bg-gray-100 text-gray-700 font-semibold hover:bg-gray-200"
                    >
                      End Class
                    </button>
                  </div>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}