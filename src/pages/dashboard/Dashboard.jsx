import { Link, Navigate, useNavigate } from "react-router-dom";
import { BookOpen, Video, MessageSquare, LogOut, Shield, ShieldCheck } from "lucide-react";
import { useAuth } from "../../lib/AuthContext";

export default function Dashboard() {
  const { user, profile, loading, signOut } = useAuth();
  const navigate = useNavigate();

  if (loading) {
    return (
      <div className="py-24 text-center text-navy font-semibold">
        Loading your portal...
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  const isSuperAdmin = profile?.role === "super_admin";
  const isTutor =
    profile?.role === "tutor" ||
    profile?.role === "admin" ||
    profile?.role === "super_admin";

  async function handleLogout() {
    await signOut();
    navigate("/");
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
      {/* Top Banner */}
      <div className="bg-navy text-cream rounded-3xl p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6 shadow-lg">
        <div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-gold/20 text-gold text-xs font-bold uppercase tracking-wider">
            <Shield className="w-3.5 h-3.5" />{" "}
            {profile?.role?.replace("_", " ") || "student"} Portal
          </span>
          <h1 className="text-3xl font-bold text-white mt-3">
            Welcome, {profile?.full_name || user.email}
          </h1>
          <p className="text-sm text-cream/75 mt-1">
            {isSuperAdmin
              ? "You have full Super Admin oversight across all users, tutors, courses, and enrollments."
              : isTutor
              ? "Manage your courses, upload study materials, launch live classes, and chat with students."
              : "Access your enrolled courses, recorded videos, live classes, and direct tutor chat."}
          </p>
        </div>

        <button
          onClick={handleLogout}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-cream text-sm font-semibold transition-colors self-start sm:self-center"
        >
          <LogOut className="w-4 h-4" /> Log Out
        </button>
      </div>

      {/* Super Admin Highlight Bar */}
      {isSuperAdmin && (
        <div className="rounded-2xl bg-gold/15 border border-gold p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-navy text-gold flex items-center justify-center shrink-0">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-navy">Super Admin Control Center</h2>
              <p className="text-sm text-ink/75">
                Oversee all users, assign tutor roles, manage all courses, and audit revenue.
              </p>
            </div>
          </div>
          <Link
            to="/dashboard/admin"
            className="px-6 py-2.5 rounded-xl bg-navy text-cream text-sm font-bold hover:bg-navy-light transition-colors text-center shrink-0"
          >
            Open Control Center →
          </Link>
        </div>
      )}

      {/* Portal Module Cards */}
      <div className="grid md:grid-cols-3 gap-6">
        <Link
          to="/dashboard/courses"
          className="p-7 rounded-2xl bg-white border border-navy/10 hover:border-gold shadow-sm space-y-3 transition-all block"
        >
          <div className="w-11 h-11 rounded-xl bg-navy text-gold flex items-center justify-center">
            <BookOpen className="w-5 h-5" />
          </div>
          <h2 className="text-xl font-bold text-navy">
            {isTutor ? "Manage Courses & Videos" : "My Courses & Materials"}
          </h2>
          <p className="text-sm text-ink/70">
            {isTutor
              ? "Create courses, add recorded video lessons, and attach downloadable PDF worksheets."
              : "Watch recorded lessons and download study notes anytime."}
          </p>
          <span className="inline-block text-xs font-bold text-gold pt-2">
            Open Learning Hub →
          </span>
        </Link>

        <Link
          to="/dashboard/live"
          className="p-7 rounded-2xl bg-white border border-navy/10 hover:border-gold shadow-sm space-y-3 transition-all block"
        >
          <div className="w-11 h-11 rounded-xl bg-navy text-gold flex items-center justify-center">
            <Video className="w-5 h-5" />
          </div>
          <h2 className="text-xl font-bold text-navy">Live Online Classes</h2>
          <p className="text-sm text-ink/70">
            {isTutor
              ? "Schedule and launch interactive in-browser sessions with one click."
              : "Join your scheduled live classes directly here—no WhatsApp links needed."}
          </p>
          <span className="inline-block text-xs font-bold text-gold pt-2">
            Open Live Classes →
          </span>
        </Link>

        <Link
          to="/dashboard/chat"
          className="p-7 rounded-2xl bg-white border border-navy/10 hover:border-gold shadow-sm space-y-3 transition-all block"
        >
          <div className="w-11 h-11 rounded-xl bg-navy text-gold flex items-center justify-center">
            <MessageSquare className="w-5 h-5" />
          </div>
          <h2 className="text-xl font-bold text-navy">In-App Tutor Chat</h2>
          <p className="text-sm text-ink/70">
            Real-time messaging between students and tutors inside a calm, distraction-free space.
          </p>
          <span className="inline-block text-xs font-bold text-gold pt-2">
            Open Tutor Chat →
          </span>
        </Link>
      </div>
    </div>
  );
}