import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowLeft,
  Shield,
  Users,
  BookOpen,
  ClipboardCheck,
  Inbox,
  Search,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  Lock,
} from "lucide-react";
import { useAuth } from "../../lib/AuthContext";
import { supabase } from "../../lib/supabase";
import { SITE } from "../../data/siteContent";
import BrandLogo from "../../components/BrandLogo";
import LeadsManager from "../../components/LeadsManager";

const ROLE_BADGES = {
  super_admin: "bg-navy text-gold border-navy",
  admin: "bg-gold/20 text-navy border-gold/40",
  tutor: "bg-sky-100 text-sky-800 border-sky-200",
  student: "bg-emerald-50 text-emerald-800 border-emerald-200",
};

export default function SuperAdmin() {
  const { user, profile, loading: authLoading } = useAuth();
  const isAdmin = ["admin", "super_admin"].includes(profile?.role);
  const isSuperAdmin = profile?.role === "super_admin";

  const [users, setUsers] = useState([]);
  const [stats, setStats] = useState({
    users: 0,
    courses: 0,
    quizzes: 0,
    newLeads: 0,
  });
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  const [activeTab, setActiveTab] = useState("all"); // all | users | leads
  const [updatingId, setUpdatingId] = useState(null);
  const [feedback, setFeedback] = useState({ type: "", text: "" });

  async function loadAdminData() {
    setLoading(true);
    setFeedback({ type: "", text: "" });

    try {
      const [
        { data: profileRows, error: profilesErr },
        { count: coursesCount },
        { count: quizzesCount },
        { count: newLeadsCount },
      ] = await Promise.all([
        supabase
          .from("profiles")
          .select("*")
          .order("created_at", { ascending: false }),
        supabase.from("courses").select("id", { count: "exact", head: true }),
        supabase.from("quizzes").select("id", { count: "exact", head: true }),
        supabase
          .from("inquiries")
          .select("id", { count: "exact", head: true })
          .eq("status", "new"),
      ]);

      if (profilesErr) throw profilesErr;

      const list = profileRows || [];
      setUsers(list);
      setStats({
        users: list.length,
        courses: coursesCount || 0,
        quizzes: quizzesCount || 0,
        newLeads: newLeadsCount || 0,
      });
    } catch (err) {
      setFeedback({
        type: "error",
        text: err.message || "Could not load admin data from Supabase.",
      });
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (isAdmin) {
      loadAdminData();
    } else if (!authLoading) {
      setLoading(false);
    }
  }, [isAdmin, authLoading]);

  async function handleRoleChange(targetUser, nextRole) {
    if (targetUser.id === user?.id) {
      setFeedback({
        type: "error",
        text: "You cannot change your own role from this panel.",
      });
      return;
    }

    if (nextRole === "super_admin" && !isSuperAdmin) {
      setFeedback({
        type: "error",
        text: "Only a Super Admin can assign the Super Admin role.",
      });
      return;
    }

    setUpdatingId(targetUser.id);
    setFeedback({ type: "", text: "" });

    try {
      const { error } = await supabase
        .from("profiles")
        .update({ role: nextRole })
        .eq("id", targetUser.id);

      if (error) throw error;

      setUsers((prev) =>
        prev.map((u) => (u.id === targetUser.id ? { ...u, role: nextRole } : u))
      );
      setFeedback({
        type: "success",
        text: `Updated ${targetUser.full_name || targetUser.email || "user"} to ${nextRole.replace("_", " ")}.`,
      });
    } catch (err) {
      setFeedback({
        type: "error",
        text: err.message || "Failed to update role. Check Supabase RLS policies on profiles.",
      });
    } finally {
      setUpdatingId(null);
    }
  }

  if (authLoading) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-20 text-center text-sm text-navy/60">
        Verifying admin access...
      </div>
    );
  }

  if (!user || !isAdmin) {
    return (
      <div className="max-w-xl mx-auto px-4 py-20 text-center space-y-5">
        <div className="w-14 h-14 rounded-2xl bg-navy text-gold flex items-center justify-center mx-auto">
          <Lock className="w-7 h-7" />
        </div>
        <h1 className="text-3xl font-bold text-navy">Admin Access Required</h1>
        <p className="text-sm text-ink/75">
          This control center is restricted to {SITE.brandName} administrators.
        </p>
        <Link
          to="/dashboard"
          className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-navy text-cream text-sm font-bold hover:bg-navy-light transition-colors"
        >
          <ArrowLeft className="w-4 h-4" /> Return to Dashboard
        </Link>
      </div>
    );
  }

  const filteredUsers = users.filter((u) => {
    const matchesRole = roleFilter === "all" || u.role === roleFilter;
    const term = search.trim().toLowerCase();
    const matchesSearch =
      !term ||
      String(u.full_name || "").toLowerCase().includes(term) ||
      String(u.email || "").toLowerCase().includes(term) ||
      String(u.role || "").toLowerCase().includes(term);
    return matchesRole && matchesSearch;
  });

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-10">
      {/* Header Banner */}
      <section className="rounded-3xl bg-navy text-cream p-7 sm:p-10 shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="flex items-start gap-4">
          <BrandLogo size="md" darkBg />
          <div className="space-y-1.5">
            <Link
              to="/dashboard"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-gold hover:text-gold-light"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Back to Dashboard
            </Link>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl sm:text-3xl font-bold text-white">
                Admin Control Center
              </h1>
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-gold text-navy text-xs font-bold uppercase tracking-wider">
                <Shield className="w-3 h-3" />
                {isSuperAdmin ? "Super Admin" : "Admin"}
              </span>
            </div>
            <p className="text-sm text-cream/75 max-w-xl">
              Manage student &amp; tutor roles, monitor platform activity, and
              follow up on Online, In-Person, and International tutoring leads.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={loadAdminData}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white/10 text-cream text-xs sm:text-sm font-bold hover:bg-white/20 transition-colors shrink-0"
        >
          <RefreshCw className={`w-4 h-4 text-gold ${loading ? "animate-spin" : ""}`} />
          Refresh All
        </button>
      </section>

      {/* Top KPI Cards */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 rounded-2xl bg-white border border-navy/10 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs uppercase tracking-wider font-bold text-navy/60">
              Total Accounts
            </p>
            <p className="text-2xl sm:text-3xl font-bold text-navy mt-1">
              {stats.users}
            </p>
          </div>
          <Users className="w-7 h-7 text-gold shrink-0" />
        </div>

        <div className="p-5 rounded-2xl bg-white border border-navy/10 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs uppercase tracking-wider font-bold text-navy/60">
              Courses
            </p>
            <p className="text-2xl sm:text-3xl font-bold text-navy mt-1">
              {stats.courses}
            </p>
          </div>
          <BookOpen className="w-7 h-7 text-gold shrink-0" />
        </div>

        <div className="p-5 rounded-2xl bg-white border border-navy/10 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs uppercase tracking-wider font-bold text-navy/60">
              CBT Quizzes
            </p>
            <p className="text-2xl sm:text-3xl font-bold text-navy mt-1">
              {stats.quizzes}
            </p>
          </div>
          <ClipboardCheck className="w-7 h-7 text-gold shrink-0" />
        </div>

        <div className="p-5 rounded-2xl bg-white border border-navy/10 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs uppercase tracking-wider font-bold text-navy/60">
              New Leads
            </p>
            <p className="text-2xl sm:text-3xl font-bold text-navy mt-1">
              {stats.newLeads}
            </p>
          </div>
          <Inbox className="w-7 h-7 text-gold shrink-0" />
        </div>
      </section>

      {/* View Switcher */}
      <div className="flex flex-wrap gap-2">
        {[
          { key: "all", label: "Show All Panels" },
          { key: "leads", label: `Contact Leads (${stats.newLeads} New)` },
          { key: "users", label: `Users & Roles (${stats.users})` },
        ].map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setActiveTab(tab.key)}
            className={`px-4 py-2 rounded-full text-xs sm:text-sm font-bold transition-colors ${
              activeTab === tab.key
                ? "bg-navy text-cream"
                : "bg-white text-navy border border-navy/15 hover:border-gold"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Feedback Banner */}
      {feedback.text && (
        <div
          className={`p-4 rounded-2xl border text-sm flex items-center gap-2.5 ${
            feedback.type === "error"
              ? "bg-rose-50 border-rose-200 text-rose-800"
              : "bg-emerald-50 border-emerald-200 text-emerald-800"
          }`}
        >
          {feedback.type === "error" ? (
            <AlertCircle className="w-4 h-4 shrink-0" />
          ) : (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* LEADS & INQUIRIES PANEL */}
      {(activeTab === "all" || activeTab === "leads") && <LeadsManager />}

      {/* USERS & ROLE MANAGEMENT PANEL */}
      {(activeTab === "all" || activeTab === "users") && (
        <section className="bg-white rounded-3xl border border-navy/10 p-6 sm:p-8 shadow-sm space-y-6">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div>
              <span className="text-xs uppercase tracking-widest text-gold font-bold">
                Access Control
              </span>
              <h2 className="text-2xl font-bold text-navy mt-1">
                Users &amp; Role Management
              </h2>
              <p className="text-xs sm:text-sm text-ink/70 mt-0.5">
                Promote verified instructors to Tutor or Admin, or manage student
                accounts.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row gap-3">
              <div className="relative">
                <Search className="w-4 h-4 text-navy/40 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search name or email..."
                  className="pl-10 pr-4 py-2 rounded-xl border border-navy/15 text-sm focus:outline-none focus:border-gold w-full sm:w-64"
                />
              </div>

              <select
                value={roleFilter}
                onChange={(e) => setRoleFilter(e.target.value)}
                className="px-3.5 py-2 rounded-xl border border-navy/15 bg-white text-sm font-semibold text-navy focus:outline-none focus:border-gold"
              >
                <option value="all">All Roles</option>
                <option value="student">Students</option>
                <option value="tutor">Tutors</option>
                <option value="admin">Admins</option>
                <option value="super_admin">Super Admins</option>
              </select>
            </div>
          </div>

          {loading ? (
            <div className="py-10 text-center text-sm text-navy/60">
              Loading user accounts...
            </div>
          ) : filteredUsers.length === 0 ? (
            <div className="py-10 text-center text-sm text-ink/70 bg-cream/50 rounded-2xl border border-navy/10">
              No accounts match your search filter.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-navy/10 text-xs uppercase tracking-wider text-navy/60">
                    <th className="py-3 pr-4">User</th>
                    <th className="py-3 pr-4">Role</th>
                    <th className="py-3 pr-4">Joined</th>
                    <th className="py-3 text-right">Change Role</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-navy/5">
                  {filteredUsers.map((account) => {
                    const isSelf = account.id === user?.id;
                    const roleKey = account.role || "student";
                    return (
                      <tr key={account.id} className="hover:bg-cream/40">
                        <td className="py-3.5 pr-4">
                          <p className="font-bold text-navy">
                            {account.full_name || "Unnamed User"}
                            {isSelf && (
                              <span className="ml-2 text-[11px] font-semibold text-gold">
                                (You)
                              </span>
                            )}
                          </p>
                          <p className="text-xs text-ink/65">
                            {account.email || `ID: ${account.id.slice(0, 8)}...`}
                          </p>
                        </td>

                        <td className="py-3.5 pr-4">
                          <span
                            className={`inline-block px-2.5 py-1 rounded-full text-xs font-bold border capitalize ${
                              ROLE_BADGES[roleKey] || ROLE_BADGES.student
                            }`}
                          >
                            {roleKey.replace("_", " ")}
                          </span>
                        </td>

                        <td className="py-3.5 pr-4 text-xs text-ink/65">
                          {account.created_at
                            ? new Date(account.created_at).toLocaleDateString()
                            : "—"}
                        </td>

                        <td className="py-3.5 text-right">
                          <select
                            disabled={isSelf || updatingId === account.id}
                            value={roleKey}
                            onChange={(e) =>
                              handleRoleChange(account, e.target.value)
                            }
                            className="px-3 py-1.5 rounded-lg border border-navy/15 bg-white text-xs font-bold text-navy focus:outline-none focus:border-gold disabled:opacity-45"
                          >
                            <option value="student">Student</option>
                            <option value="tutor">Tutor</option>
                            <option value="admin">Admin</option>
                            {isSuperAdmin && (
                              <option value="super_admin">Super Admin</option>
                            )}
                          </select>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}
    </div>
  );
}