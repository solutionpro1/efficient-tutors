import { useEffect, useState } from "react";
import { Link, Navigate } from "react-router-dom";
import { ArrowLeft, ShieldCheck, Users, BookOpen, CreditCard, Trash2 } from "lucide-react";
import { supabase } from "../../lib/supabase";
import { useAuth } from "../../lib/AuthContext";

export default function SuperAdmin() {
  const { user, profile, loading } = useAuth();
  const [profiles, setProfiles] = useState([]);
  const [courses, setCourses] = useState([]);
  const [enrollments, setEnrollments] = useState([]);
  const [activeTab, setActiveTab] = useState("users");
  const [error, setError] = useState("");
  const [statusMsg, setStatusMsg] = useState("");

  const isSuperAdmin = profile?.role === "super_admin";

  async function loadAllData() {
    setError("");
    const [pRes, cRes, eRes] = await Promise.all([
      supabase.from("profiles").select("*").order("created_at", { ascending: false }),
      supabase.from("courses").select("*").order("created_at", { ascending: false }),
      supabase.from("enrollments").select("*").order("enrolled_at", { ascending: false }),
    ]);

    if (pRes.error) setError(pRes.error.message);
    else setProfiles(pRes.data || []);

    if (cRes.error) setError(cRes.error.message);
    else setCourses(cRes.data || []);

    if (eRes.error) setError(eRes.error.message);
    else setEnrollments(eRes.data || []);
  }

  useEffect(() => {
    if (isSuperAdmin) loadAllData();
  }, [isSuperAdmin]);

  if (loading) {
    return <div className="py-24 text-center text-navy font-semibold">Loading control center...</div>;
  }
  if (!user) return <Navigate to="/login" replace />;
  if (profile && !isSuperAdmin) return <Navigate to="/dashboard" replace />;

  async function handleRoleChange(targetId, newRole) {
    setError("");
    setStatusMsg("");
    const { error: err } = await supabase
      .from("profiles")
      .update({ role: newRole })
      .eq("id", targetId);

    if (err) {
      setError(err.message);
      return;
    }

    setProfiles(profiles.map((p) => (p.id === targetId ? { ...p, role: newRole } : p)));
    setStatusMsg("User role updated successfully.");
  }

  async function handleTogglePublish(course) {
    const { error: err } = await supabase
      .from("courses")
      .update({ is_published: !course.is_published })
      .eq("id", course.id);

    if (err) {
      setError(err.message);
      return;
    }

    setCourses(
      courses.map((c) => (c.id === course.id ? { ...c, is_published: !c.is_published } : c))
    );
  }

  async function handleDeleteCourse(courseId) {
    if (!window.confirm("Delete this course and all its lessons permanently?")) return;
    const { error: err } = await supabase.from("courses").delete().eq("id", courseId);
    if (err) {
      setError(err.message);
      return;
    }
    setCourses(courses.filter((c) => c.id !== courseId));
    setStatusMsg("Course removed.");
  }

  const totalRevenue = enrollments.reduce((sum, e) => sum + (e.amount_ngn || 0), 0);
  const studentCount = profiles.filter((p) => p.role === "student").length;
  const tutorCount = profiles.filter((p) => p.role === "tutor").length;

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
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="w-7 h-7 text-gold" />
            <h1 className="text-3xl font-bold text-navy">Super Admin Control Center</h1>
          </div>
          <p className="text-sm text-ink/70 mt-1">
            Full system oversight for SolutionPRO & Efficient Tutors leadership.
          </p>
        </div>

        <button
          onClick={loadAllData}
          className="px-4 py-2 rounded-xl border border-navy/15 bg-white text-sm font-semibold text-navy hover:border-gold self-start"
        >
          Refresh Data
        </button>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm">
          {error}
        </div>
      )}
      {statusMsg && (
        <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm">
          {statusMsg}
        </div>
      )}

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-6 rounded-2xl bg-white border border-navy/10 shadow-sm">
          <p className="text-xs uppercase tracking-wider font-bold text-ink/60">Total Users</p>
          <p className="text-3xl font-bold font-serif text-navy mt-1">{profiles.length}</p>
          <p className="text-xs text-ink/60 mt-1">
            {studentCount} students · {tutorCount} tutors
          </p>
        </div>

        <div className="p-6 rounded-2xl bg-white border border-navy/10 shadow-sm">
          <p className="text-xs uppercase tracking-wider font-bold text-ink/60">Total Courses</p>
          <p className="text-3xl font-bold font-serif text-navy mt-1">{courses.length}</p>
          <p className="text-xs text-ink/60 mt-1">
            {courses.filter((c) => c.is_published).length} published
          </p>
        </div>

        <div className="p-6 rounded-2xl bg-white border border-navy/10 shadow-sm">
          <p className="text-xs uppercase tracking-wider font-bold text-ink/60">Enrollments</p>
          <p className="text-3xl font-bold font-serif text-navy mt-1">{enrollments.length}</p>
          <p className="text-xs text-ink/60 mt-1">Active & pending records</p>
        </div>

        <div className="p-6 rounded-2xl bg-navy text-cream border border-gold/30 shadow-sm">
          <p className="text-xs uppercase tracking-wider font-bold text-gold">Recorded Revenue</p>
          <p className="text-3xl font-bold font-serif text-white mt-1">
            ₦{totalRevenue.toLocaleString()}
          </p>
          <p className="text-xs text-cream/70 mt-1">From portal enrollments</p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-navy/10 pb-3">
        {[
          { id: "users", label: `Users & Roles (${profiles.length})`, icon: Users },
          { id: "courses", label: `All Courses (${courses.length})`, icon: BookOpen },
          { id: "enrollments", label: `Enrollments (${enrollments.length})`, icon: CreditCard },
        ].map((tab) => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition-colors ${
                activeTab === tab.id
                  ? "bg-navy text-cream"
                  : "bg-white text-navy/80 border border-navy/10 hover:border-gold"
              }`}
            >
              <Icon className="w-4 h-4 text-gold" /> {tab.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: USERS & ROLES */}
      {activeTab === "users" && (
        <div className="bg-white rounded-2xl border border-navy/10 overflow-x-auto shadow-sm">
          <table className="w-full text-left text-sm">
            <thead className="bg-cream border-b border-navy/10 text-xs uppercase text-navy/70">
              <tr>
                <th className="px-5 py-3.5">Full Name</th>
                <th className="px-5 py-3.5">Email</th>
                <th className="px-5 py-3.5">Role</th>
                <th className="px-5 py-3.5">Change Role</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-navy/5">
              {profiles.map((p) => (
                <tr key={p.id} className="hover:bg-cream/40">
                  <td className="px-5 py-4 font-semibold text-navy">{p.full_name}</td>
                  <td className="px-5 py-4 text-ink/75">{p.email}</td>
                  <td className="px-5 py-4">
                    <span
                      className={`px-2.5 py-1 rounded-full text-xs font-bold ${
                        p.role === "super_admin"
                          ? "bg-navy text-gold"
                          : p.role === "tutor"
                          ? "bg-gold/20 text-navy"
                          : "bg-navy/5 text-navy/75"
                      }`}
                    >
                      {p.role}
                    </span>
                  </td>
                  <td className="px-5 py-4">
                    <select
                      value={p.role}
                      disabled={p.id === user.id}
                      onChange={(e) => handleRoleChange(p.id, e.target.value)}
                      className="px-3 py-1.5 rounded-lg border border-navy/15 bg-white text-xs font-semibold disabled:opacity-50"
                    >
                      <option value="student">student</option>
                      <option value="tutor">tutor</option>
                      <option value="admin">admin</option>
                      <option value="super_admin">super_admin</option>
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* TAB 2: ALL COURSES */}
      {activeTab === "courses" && (
        <div className="bg-white rounded-2xl border border-navy/10 overflow-x-auto shadow-sm">
          <table className="w-full text-left text-sm">
            <thead className="bg-cream border-b border-navy/10 text-xs uppercase text-navy/70">
              <tr>
                <th className="px-5 py-3.5">Course Title</th>
                <th className="px-5 py-3.5">Age Group</th>
                <th className="px-5 py-3.5">Price (NGN)</th>
                <th className="px-5 py-3.5">Status</th>
                <th className="px-5 py-3.5">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-navy/5">
              {courses.length === 0 ? (
                <tr>
                  <td colSpan="5" className="px-5 py-8 text-center text-ink/60">
                    No courses created yet.
                  </td>
                </tr>
              ) : (
                courses.map((c) => (
                  <tr key={c.id} className="hover:bg-cream/40">
                    <td className="px-5 py-4 font-semibold text-navy">{c.title}</td>
                    <td className="px-5 py-4 text-ink/75">{c.age_group}</td>
                    <td className="px-5 py-4 font-semibold">₦{(c.price_ngn || 0).toLocaleString()}</td>
                    <td className="px-5 py-4">
                      <span
                        className={`px-2.5 py-1 rounded-full text-xs font-bold ${
                          c.is_published
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-amber-100 text-amber-800"
                        }`}
                      >
                        {c.is_published ? "Published" : "Hidden"}
                      </span>
                    </td>
                    <td className="px-5 py-4 flex items-center gap-3">
                      <button
                        onClick={() => handleTogglePublish(c)}
                        className="text-xs font-bold text-navy hover:text-gold underline"
                      >
                        {c.is_published ? "Hide" : "Publish"}
                      </button>
                      <button
                        onClick={() => handleDeleteCourse(c.id)}
                        className="text-red-600 hover:text-red-800"
                        title="Delete Course"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* TAB 3: ENROLLMENTS */}
      {activeTab === "enrollments" && (
        <div className="bg-white rounded-2xl border border-navy/10 overflow-x-auto shadow-sm">
          <table className="w-full text-left text-sm">
            <thead className="bg-cream border-b border-navy/10 text-xs uppercase text-navy/70">
              <tr>
                <th className="px-5 py-3.5">Payment Ref</th>
                <th className="px-5 py-3.5">Amount</th>
                <th className="px-5 py-3.5">Status</th>
                <th className="px-5 py-3.5">Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-navy/5">
              {enrollments.length === 0 ? (
                <tr>
                  <td colSpan="4" className="px-5 py-8 text-center text-ink/60">
                    No enrollments recorded yet.
                  </td>
                </tr>
              ) : (
                enrollments.map((en) => (
                  <tr key={en.id}>
                    <td className="px-5 py-4 font-mono text-xs">{en.payment_reference || "—"}</td>
                    <td className="px-5 py-4 font-semibold">₦{(en.amount_ngn || 0).toLocaleString()}</td>
                    <td className="px-5 py-4 capitalize">{en.status}</td>
                    <td className="px-5 py-4 text-ink/70">
                      {new Date(en.enrolled_at).toLocaleDateString()}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}